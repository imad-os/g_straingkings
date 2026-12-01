// The city bot (docs/TODO.md 1): scans the whole city with the game's own code and writes a report.
//   SDK=/path/to/mypc-sdk.js node tools/citybot.mjs <run folder> [--tiles N] [--shots N]
// <run>/report.md (counts by type and district, then each finding with its street and dev address), report.json,
// map.png (the streets with a numbered dot per finding, coloured by type), shots/<type>-<n>.png (the worst of each type,
// seen from 7 m up). It flies the free camera over every tile (the streaming reads each tile's props: src/sim/citybot.js
// tileData), then walks every street (the surface), every zebra crossing and the network. ~20-30 min in the cloud.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), OUT = path.resolve(args.find(a => !a.startsWith('--')) || 'bot_log/run');
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? +args[i + 1] : d; };
const MAXT = opt('tiles', 1e9), SHOTS = opt('shots', 6);
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5) + ' s ', ...a);
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&gfx=2&res=0&tod=0&weather=clear&nosound&opt=view:0`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.world.area, null, { polling: 1000, timeout: 300000 });
await page.evaluate(() => window.SK.botStart());
log('the city is loaded; flying over every tile');

// ---- every tile: the camera over it until the streaming has read it
const tiles = await page.evaluate(() => { const W = window.SK.world; return [...W.tiles.values()].map(t => [t.ti, t.tj, W.bx + (t.ti + 0.5) * W.T, W.bz + (t.tj + 0.5) * W.T]); });
tiles.sort((a, b) => a[1] - b[1] || (a[1] % 2 ? b[0] - a[0] : a[0] - b[0]));   // row by row, back and forth
let n = 0;
for (const [ti, tj, x, z] of tiles) {
    if (n >= MAXT) break;
    const st = await page.evaluate(([ti, tj]) => window.SK.world.tiles.get(ti * 1000 + tj).st, [ti, tj]);
    if (st < 3) {
        await page.evaluate(([x, z]) => window.SK.at(x, z, 120, -1.2), [x, z]);
        await page.waitForFunction(([ti, tj]) => window.SK.world.tiles.get(ti * 1000 + tj).st >= 3, [ti, tj], { polling: 200, timeout: 90000 }).catch(() => log('tile', ti, tj, 'not read in 90 s'));
    }
    if (++n % 50 === 0) log(n + ' / ' + tiles.length + ' tiles', JSON.stringify(await page.evaluate(() => window.SK.bot.count)));
}
log('tiles done; the streets, the crossings, the network');
await page.evaluate(() => { const K = window.SK; K.botRoads(); K.botCross(); K.botNet(); K.bot.done = true; });
const R = await page.evaluate(() => { const b = window.SK.bot; return { found: b.found, count: b.count, tiles: b.tiles, roads: b.roads, props: b.props, crossings: b.crossings, components: b.components, asphalt: b.asphalt, noPlace: b.noPlace }; });
// ---- the GPS (0.13.1): every place of the game from Place de France, walking and driving; the ones not reached are findings
{
    const G = await page.evaluate(() => window.SK.gpsCheck());
    for (const q of G.list) for (const m of ['walk', 'drive']) if (q[m] !== 1) { const t = 'unreachable'; R.found.push({ type: t, x: q.x, z: q.z, sev: q[m] < 0 ? 3 : 2, what: q.kind + ' ' + q.n + ' (' + m + (q[m] === 0 ? ': only near it' : ': no street') + ')' }); R.count[t] = (R.count[t] || 0) + 1; }
    R.gps = { places: G.list.length, build: G.build, walkMs: G.walkMs };
}
log('found', JSON.stringify(R.count));

// ---- districts (the nearest place name), the worst first
const places = await page.evaluate(() => window.SK.world.I.places.map(p => [p[0], p[2], p[3]]));
const district = (x, z) => { let b = '', bd = 1e18; for (const [n, px, pz] of places) { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; b = n; } } return b; };
for (const f of R.found) f.district = district(f.x, f.z);
R.found.sort((a, b) => b.sev - a.sev || a.type.localeCompare(b.type));
R.found.forEach((f, i) => { f.n = i + 1; f.url = '?dev&at=' + f.x + ',' + f.z + ',3,999'; });

// ---- pictures: the worst few of each type, from 7 m up, looking at the spot
const byType = {};
for (const f of R.found) { (byType[f.type] = byType[f.type] || []).push(f); }
for (const [type, L] of Object.entries(byType)) for (const f of L.slice(0, SHOTS)) {
    await page.evaluate((f) => { const K = window.SK; K.at(f.x - 9, f.z - 9, 7, -0.45); K.lookAt(f.x, f.z); }, f);
    await page.waitForFunction(() => !window.SK.busy(), null, { polling: 300, timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(800);
    f.shot = 'shots/' + type + '-' + f.n + '.jpg';
    await page.screenshot({ path: path.join(OUT, f.shot), type: 'jpeg', quality: 72, timeout: 120000 }).catch(() => { f.shot = ''; });
}
log('pictures taken');

// ---- the map: every street, a dot per finding
const COL = { drawnDriven: '#0a84ff', onAsphalt: '#ff3b30', inBuilding: '#ff9500', floating: '#af52de', sunk: '#5856d6', step: '#ffcc00', bump: '#a2845e', crossSlope: '#64d2ff', crossingShort: '#ffffff', crossingOver: '#d1d1d6', crossingHeight: '#30d158', cutOff: '#ff2d55', deadEnd: '#bf5af2', unreachable: '#ff375f' };
const png = await page.evaluate(([found, COL, count]) => {
    const W = window.SK.world, R = W.area.roads, x0 = W.bx, z0 = W.bz, w = W.NX * W.T, h = W.NZ * W.T, k = 2400 / w;
    const c = document.createElement('canvas'); c.width = 2400; c.height = Math.round(h * k); const g = c.getContext('2d');
    g.fillStyle = '#10151d'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#5b6574'; g.lineCap = 'round';
    for (const r of R) { g.lineWidth = Math.max(1, r.hw * k * 2); g.beginPath(); for (let i = 0; i < r.p.length; i += 3) { const X = (r.p[i] - x0) * k, Y = (r.p[i + 2] - z0) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); }
    for (const f of found) { g.fillStyle = COL[f.type] || '#fff'; g.beginPath(); g.arc((f.x - x0) * k, (f.z - z0) * k, 2 + f.sev, 0, 6.2832); g.fill(); }
    g.font = 'bold 22px sans-serif'; let y = 34;
    for (const [t, col] of Object.entries(COL)) { g.fillStyle = col; g.fillRect(20, y - 16, 18, 18); g.fillStyle = '#fff'; g.fillText(t + ' ' + (count[t] || 0), 46, y); y += 28; }   // (all counted; the dots: the first 1,500 of each)
    return c.toDataURL('image/png');
}, [R.found, COL, R.count]);
fs.writeFileSync(path.join(OUT, 'map.png'), Buffer.from(png.split(',')[1], 'base64'));

// ---- the report
const DESC = { drawnDriven: 'Where the car drives over or under the asphalt drawn (over 8 cm)', onAsphalt: 'Street lamps, palms and trees on the asphalt (or within its margin)', inBuilding: 'Props inside a building’s lot', floating: 'Props floating over the ground', sunk: 'Props sunk into the ground',
    step: 'Steps in the driven surface (over 6 cm between samples 0.5 m apart)', bump: 'Bumps (the second difference over 8 cm in 1 m)', crossSlope: 'Cross-slope over 8 %',
    crossingShort: 'Zebra crossings that stop short of a kerb', crossingOver: 'Zebra crossings running past the asphalt', crossingHeight: 'Zebra crossings off the street’s surface',
    cutOff: 'Streets cut off from the network', deadEnd: 'One-way streets that end nowhere', unreachable: 'Places of the game the GPS cannot reach (walking or driving)' };
const md = ['# City bot report', '', 'Run ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC, ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min: ' + R.tiles + ' tiles, ' + R.props + ' props, ' + R.roads + ' streets walked, ' + R.crossings + ' crossings (' + (R.noPlace || 0) + ' with no place for one), ' + (R.asphalt || 0) + ' asphalt triangles, ' + R.components + ' groups of drivable streets.', '',
    '![map](map.png)', '', '| Type | Count | What |', '|---|---:|---|'];
for (const t of Object.keys(DESC)) md.push('| ' + t + ' | ' + (R.count[t] || 0) + ' | ' + DESC[t] + ' |');
const dist = {}; for (const f of R.found) { const d = dist[f.district] = dist[f.district] || {}; d[f.type] = (d[f.type] || 0) + 1; }
md.push('', '## By district', '', '| District | Findings |', '|---|---|');
for (const [d, c] of Object.entries(dist).sort((a, b) => Object.values(b[1]).reduce((s, v) => s + v, 0) - Object.values(a[1]).reduce((s, v) => s + v, 0))) md.push('| ' + d + ' | ' + Object.entries(c).map(([t, v]) => t + ' ' + v).join(', ') + ' |');
for (const [type, L] of Object.entries(byType)) {
    md.push('', '## ' + type + ' (' + (R.count[type] || 0) + (R.count[type] > L.length ? ', the first ' + L.length + ' listed' : '') + ')', '');
    for (const f of L.slice(0, 200)) md.push('- **' + f.n + '** sev ' + f.sev + ' · ' + f.info + ' · ' + (f.street || '(unnamed)') + ', ' + f.district + ' · `' + f.url + '`' + (f.shot ? ' · [picture](' + f.shot + ')' : ''));
    if (L.length > 200) md.push('- … ' + (L.length - 200) + ' more in report.json');
}
fs.writeFileSync(path.join(OUT, 'report.md'), md.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ count: R.count, tiles: R.tiles, props: R.props, roads: R.roads, crossings: R.crossings, components: R.components, found: R.found }, null, 1));
log('report written:', path.join(OUT, 'report.md'), errors.length ? 'page errors: ' + errors.slice(0, 3).join(' | ') : '');
await browser.close(); server.close();
