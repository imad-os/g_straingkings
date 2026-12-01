// The city bot's drive mode (0.10.9, todo.md 13): the test car drives itself (src/sim/botdrive.js) from a few starting places
// over the street network, taking the street driven least at each end, and lists what the car felt: wheels off the ground,
// in the air, jolts, bumps from below, walls on the street's line, stops against nothing, off the drawn asphalt, stuck spots,
// dead ends. Then a picture of the worst of each type (the car put back there, seen from behind), a map and the report.
//   SDK=/path/to/mypc-sdk.js node tools/citybot-drive.mjs <run folder> [--minutes 24] [--starts 6] [--shots 5] [--turbo 4]
// <run>/report.md, report.json, map.png (the streets driven in green, a dot per finding), shots/<type>-<n>.jpg.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), OUT = path.resolve(args.find(a => !a.startsWith('--')) || 'bot_log/drive');
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? +args[i + 1] : d; };
const MINUTES = opt('minutes', 24), STARTS = opt('starts', 6), SHOTS = opt('shots', 5), TURBO = opt('turbo', 4);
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound&opt=view:0`);
await page.waitForFunction(() => window.SK && window.SK.player.on && window.SK.world.area, null, { polling: 1000, timeout: 300000 });

// ---- the starts: the city's places spread over the map (the farthest from those chosen, in turn), each on its nearest street
const net = await page.evaluate(() => { const R = window.SK.world.area.roads; let km = 0, n = 0;
    for (const r of R) { if (r.steps || r.lane) continue; n++; for (let k = 3; k < r.p.length; k += 3) km += Math.hypot(r.p[k] - r.p[k - 3], r.p[k + 2] - r.p[k - 1]) / 1000; }
    return { km, n }; });
const places = await page.evaluate(() => window.SK.world.I.places.map(p => [p[0], p[2], p[3]]));
const starts = [places[0]];
while (starts.length < Math.min(STARTS, places.length)) {
    let best = null, bd = -1;
    for (const p of places) { if (starts.includes(p)) continue; const d = Math.min(...starts.map(s => (s[1] - p[1]) ** 2 + (s[2] - p[2]) ** 2)); if (d > bd) { bd = d; best = p; } }
    starts.push(best);
}
log('the network: ' + net.n + ' drivable streets, ' + net.km.toFixed(0) + ' km; starts: ' + starts.map(s => s[0]).join(', '));

// ---- drive
const per = MINUTES * 60000 / starts.length, trail = [];
for (const [name, x, z] of starts) {
    await page.evaluate(([x, z, T]) => { const K = window.SK, R = K.world.area.roads; let best = 1e18, bx = x, bz = z, h = 0;
        for (const r of R) { if (r.steps || r.lane || r.one) continue; for (let k = 0; k + 5 < r.p.length; k += 3) { const d = (r.p[k] - x) ** 2 + (r.p[k + 2] - z) ** 2; if (d < best) { best = d; bx = r.p[k]; bz = r.p[k + 2]; h = Math.atan2(r.p[k + 3] - bx, r.p[k + 5] - bz); } } }
        const keep = K.botDrive.F ? K.botDrive.F.visits : null, seen = new Map(K.botDrive.seen), why = Object.assign({}, K.botDrive.why), km = K.botDrive.km, t = K.botDrive.t, resets = K.botDrive.resets;
        K.botDriveStart(bx, bz, h);
        if (keep) { K.botDrive.F.visits.set(keep); for (const [k, v] of seen) K.botDrive.seen.set(k, v); K.botDrive.km += km; K.botDrive.t += t; K.botDrive.resets += resets; for (const w in why) K.botDrive.why[w] += why[w]; }
        K.botDrive.turbo = T; K.botDrive.draw = Math.max(4, T); }, [x, z, TURBO]);
    log('driving from ' + name);
    const end = Date.now() + per;
    while (Date.now() < end) {
        await page.waitForTimeout(5000);
        const s = await page.evaluate(() => { const K = window.SK, v = K.drive.veh; return [v.px, v.pz, K.botDrive.km]; }).catch(() => null);
        if (s) trail.push([Math.round(s[0]), Math.round(s[1])]);
    }
    log(JSON.stringify(await page.evaluate(() => { const B = window.SK.botDrive; return { km: +B.km.toFixed(1), game_min: +(B.t / 60).toFixed(1), streets: window.SK.botCoverage(), resets: B.resets, count: window.SK.bot.count }; })));
}
const R = await page.evaluate(() => { const K = window.SK, B = K.botDrive; K.botDrive.on = false; return { found: K.bot.found, count: K.bot.count, km: B.km, t: B.t, streets: K.botCoverage(), resets: B.resets, why: B.why,
    visited: Array.from(B.F.visits).map((v, i) => v ? i : -1).filter(i => i >= 0) }; });
log('driven ' + R.km.toFixed(1) + ' km, ' + R.streets + ' / ' + net.n + ' streets; found ' + JSON.stringify(R.count));
const district = (x, z) => { let b = '', bd = 1e18; for (const [n, px, pz] of places) { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; b = n; } } return b; };
for (const f of R.found) f.district = district(f.x, f.z);
R.found.sort((a, b) => b.sev - a.sev || a.type.localeCompare(b.type));
R.found.forEach((f, i) => { f.n = i + 1; f.url = '?dev&car&at=' + f.x + ',' + f.z + ',3,999'; });

// ---- pictures: the car stopped on the spot, the street ahead seen from behind and above
const byType = {};
for (const f of R.found) (byType[f.type] = byType[f.type] || []).push(f);
for (const [type, L] of Object.entries(byType)) for (const f of L.slice(0, SHOTS)) {
    await page.evaluate((f) => { const K = window.SK, h0 = K.streetHeading(f.x, f.z);   // (behind the spot along the street, 12 m back, 6 m up; not inside a building)
        let cx = f.x - 12 * Math.sin(h0), cz = f.z - 12 * Math.cos(h0);
        for (let a = 0; a < 8; a++) { const h = h0 + [0, Math.PI, 0.5, -0.5, Math.PI + 0.5, Math.PI - 0.5, 1.2, -1.2][a], x = f.x - 12 * Math.sin(h), z = f.z - 12 * Math.cos(h);
            if (!K.insideBuilding(x, K.heightAt(x, z) + 6, z) && !K.insideBuilding((x + f.x) / 2, K.heightAt(f.x, f.z) + 3, (z + f.z) / 2)) { cx = x; cz = z; break; } }
        K.at(cx, cz, 6, -0.4); K.lookAt(f.x, f.z); }, f);
    await page.waitForFunction(() => !window.SK.busy(), null, { polling: 300, timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1500);
    f.shot = 'shots/' + type + '-' + f.n + '.jpg';
    await page.screenshot({ path: path.join(OUT, f.shot), type: 'jpeg', quality: 72, timeout: 120000 }).catch(() => { f.shot = ''; });
}
log('pictures taken');

// ---- the map: every street grey, the driven ones green, a dot per finding
const COL = { wheelOff: '#ffcc00', airborne: '#ff3b30', jolt: '#ff9500', bump: '#a2845e', hitWall: '#ff2d55', stopNothing: '#bf5af2', offAsphalt: '#64d2ff', stuck: '#ffffff', deadEnd: '#5856d6', lost: '#d1d1d6', botOff: '#5b6574' };
const png = await page.evaluate(([found, COL, count, visited]) => {
    const W = window.SK.world, R = W.area.roads, x0 = W.bx, z0 = W.bz, w = W.NX * W.T, h = W.NZ * W.T, k = 2400 / w, V = new Set(visited);
    const c = document.createElement('canvas'); c.width = 2400; c.height = Math.round(h * k); const g = c.getContext('2d');
    g.fillStyle = '#10151d'; g.fillRect(0, 0, c.width, c.height); g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) R.forEach((r, i) => { if (pass !== (V.has(i) ? 1 : 0)) return; g.strokeStyle = pass ? '#2f9e5b' : '#4a525e'; g.lineWidth = Math.max(1, r.hw * k * 2) + pass;
        g.beginPath(); for (let j = 0; j < r.p.length; j += 3) { const X = (r.p[j] - x0) * k, Y = (r.p[j + 2] - z0) * k; j ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); });
    for (const f of found) { g.fillStyle = COL[f.type] || '#fff'; g.beginPath(); g.arc((f.x - x0) * k, (f.z - z0) * k, 3 + f.sev, 0, 6.2832); g.fill(); }
    g.font = 'bold 22px sans-serif'; let y = 34;
    for (const [t, col] of Object.entries(COL)) { g.fillStyle = col; g.fillRect(20, y - 16, 18, 18); g.fillStyle = '#fff'; g.fillText(t + ' ' + (count[t] || 0), 46, y); y += 28; }
    return c.toDataURL('image/png');
}, [R.found, COL, R.count, R.visited]);
fs.writeFileSync(path.join(OUT, 'map.png'), Buffer.from(png.split(',')[1], 'base64'));

// ---- the report
const DESC = { wheelOff: 'A wheel off the ground over 0.15 s, the wheel nearly straight (not a corner)', airborne: 'All four wheels off the ground',
    jolt: 'The body pitching or rolling faster than 1.4 rad/s (a step or a kink in the surface)', bump: 'The vertical speed changing over 3 m/s in a step (a knock from below)',
    hitWall: 'A building hit while on the street’s line', stopNothing: 'Over 4 m/s lost in 0.3 s, no brake, nothing hit', offAsphalt: 'Off the drawn asphalt over 0.6 s on the street’s line',
    stuck: 'Under 3 m in 6 s on the street’s asphalt (what holds it in the text; put back further on)', botOff: 'Stopped off the street’s line: the bot’s own miss (not counted as the city’s)', deadEnd: 'A street end with no way on for a car', lost: 'The car ended far from the street’s line (put back)' };
const md = ['# City bot: drive report', '', 'Run ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC, ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min: ' + R.km.toFixed(1) + ' km driven in '
    + (R.t / 60).toFixed(0) + ' game minutes, ' + R.streets + ' of ' + net.n + ' drivable streets (' + net.km.toFixed(0) + ' km of street), ' + R.resets + ' times put back (' + Object.entries(R.why || {}).map(([k, v]) => k + ' ' + v).join(', ') + '); starts: ' + starts.map(s => s[0]).join(', ') + '.', '',
    'Traffic and people were off (the street surface and the walls only). Each type is counted once per 30 m.', '', '![map](map.png)', '', '| Type | Count | What |', '|---|---:|---|'];
for (const t of Object.keys(DESC)) md.push('| ' + t + ' | ' + (R.count[t] || 0) + ' | ' + DESC[t] + ' |');
const dist = {}; for (const f of R.found) { const d = dist[f.district] = dist[f.district] || {}; d[f.type] = (d[f.type] || 0) + 1; }
md.push('', '## By district', '', '| District | Findings |', '|---|---|');
for (const [d, c] of Object.entries(dist).sort((a, b) => Object.values(b[1]).reduce((s, v) => s + v, 0) - Object.values(a[1]).reduce((s, v) => s + v, 0))) md.push('| ' + d + ' | ' + Object.entries(c).map(([t, v]) => t + ' ' + v).join(', ') + ' |');
for (const [type, L] of Object.entries(byType)) {
    md.push('', '## ' + type + ' (' + (R.count[type] || 0) + ')', '');
    for (const f of L.slice(0, 200)) md.push('- **' + f.n + '** sev ' + f.sev + ' · ' + f.info + ' · ' + (f.street || '(unnamed)') + ', ' + f.district + ' · `' + f.url + '`' + (f.shot ? ' · [picture](' + f.shot + ')' : ''));
}
fs.writeFileSync(path.join(OUT, 'report.md'), md.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ km: R.km, streets: R.streets, network: net, resets: R.resets, count: R.count, found: R.found, trail, visited: R.visited }, null, 1));
log('report written: ' + path.join(OUT, 'report.md') + (errors.length ? ' page errors: ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close(); server.close();
