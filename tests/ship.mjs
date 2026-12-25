// (0.87.0, Act 3) the ship in the bay (src/world/ship.js): he walks her decks, stairs, cabin and bridge with the stick, nothing lets him through her walls, he jumps off and climbs the
// rope ladder again, guards fight on her without falling in, and what a frame draws there stays inside the TV's budget.   SDK=... node tests/ship.mjs <out folder>   PART=walk|sea|fight|load|sneak
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js'), GAMEJS = process.env.GAMEJS;
const FAKE = `(() => { const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad; window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] }); })();`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = GAMEJS && u === '/dist/game.js' ? GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + ' ' + (info || '')); if (!ok) fails++; };
const browser = await chromium.launch({ executablePath: process.env.PWCHROME, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
await page.addInitScript(FAKE); await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' })); page.on('pageerror', e => errors.push(e.message));
const ONLY = (process.env.PART || 'walk,sea,fight,load,sneak').split(','), part = (n) => ONLY.includes(n);
const until = (fn, ms, a) => page.waitForFunction(fn, a, { polling: 60, timeout: ms }).then(() => true).catch(() => false);
const open = async (gfx, tod) => { await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&arms&gfx=${gfx}&res=1280&tod=${tod}&weather=clear&nosound&nodesync`); await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 500, timeout: 60000 }); };
const settle = async () => { await page.waitForTimeout(500); await until(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), 40000); await page.waitForTimeout(400); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
// he is put down at (a, c) of her own axes (a to the bow, c to starboard), looking to (la, lc)
const put = async (a, c, la, lc) => { await page.evaluate(([a, c, la, lc]) => { const K = window.SK, W = [0, 0], V = [0, 0]; K.shipXZ(a, c, W); K.shipXZ(la, lc, V); const h = Math.atan2(V[0] - W[0], V[1] - W[1]); K.walkTo(W[0], W[1], h); K.player.camYaw = h; K.player.camPitch = 0.18; K.player.lookT = 0; }, [a, c, la === undefined ? a + 5 : la, lc === undefined ? c : lc]); await settle(); };
// he walks through these places with the stick; true once at the last
const walk = (pts, ms, near) => page.evaluate(async ([pts, ms, near]) => {
    const K = window.SK, p = K.player, W = [0, 0], t0 = performance.now(); let i = 0, low = 1e9, high = -1e9, wet = false;
    while (i < pts.length && performance.now() - t0 < ms) {
        K.shipXZ(pts[i][0], pts[i][1], W); const dx = W[0] - p.x, dz = W[1] - p.z, d = Math.hypot(dx, dz); if (d < near) { i++; continue; }
        p.camYaw = Math.atan2(dx, dz); p.lookT = 0; window.__pad.axes = [0, d < 1.5 ? -0.5 : -0.95, 0, 0]; window.__pad.timestamp++; const y = p.y - K.ship.sea; low = Math.min(low, y); high = Math.max(high, y); wet = wet || p.swim;
        await new Promise(r => setTimeout(r, 40));
    }
    window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; await new Promise(r => setTimeout(r, 400));
    const dx = p.x - K.ship.x, dz = p.z - K.ship.z; return { there: i === pts.length, at: i, s: +((performance.now() - t0) / 1000).toFixed(1), a: +(dx * K.ship.ux + dz * K.ship.uz).toFixed(2), c: +(dz * K.ship.ux - dx * K.ship.uz).toFixed(2), y: +(p.y - K.ship.sea).toFixed(2), low: +low.toFixed(2), high: +high.toFixed(2), wet };
}, [pts, ms, near || 0.7]);
await open(1, 0);
const made = await page.evaluate(() => { const K = window.SK, n = K.world.chunks.length, was = K.ship.on, t0 = performance.now(); K.putShip(true); return { was, n, now: K.world.chunks.length, ms: Math.round(performance.now() - t0) }; });
check('she is there only when asked for', !made.was && made.now === made.n + 1, 'made in ' + made.ms + ' ms');
if (part('walk')) {
    await put(11.8, 7.7, -10, 7.7);
    let r = await walk([[0, 7.75], [-20, 7.75], [-41.4, 7.4], [-41.4, 0], [-44.6, 0], [-45.4, -2.4], [-49.9, -2.6]], 45000); await shot('1_cabin'); check('along the deck into the captain\'s cabin, to the safe', r.there && Math.abs(r.y - 4.6) < 0.05 && r.high < 4.75, JSON.stringify(r));
    r = await walk([[-45.4, -2.4], [-44.6, 0], [-41.6, 0], [-41.6, 5.65], [-30.4, 5.65], [-25.75, 5.4], [-25.75, 2.2]], 45000); await shot('2_bridge'); check('up the stairs onto the bridge, into the wheelhouse', r.there && Math.abs(r.y - 10) < 0.05, JSON.stringify(r));
    r = await walk([[-25.75, 5.4], [-30.4, 5.65], [-41.6, 5.65], [-41.6, 7.7], [-20, 7.75], [34.8, 7.7], [35.4, 6.4], [41.5, 6.4], [52, 1.2]], 70000); await shot('3_foredeck'); check('down again and up to the bow', r.there && Math.abs(r.y - 6.8) < 0.05 && !r.wet, JSON.stringify(r));
    for (const [n, a, c, la, lc, ok] of [['the rail', 0, 7.7, 0, 30, r => r.c < 8.5], ['a container', 6.6, 7.6, 6.6, -20, r => r.c > 6.2], ['the bridge block', -25, 7.7, -25, -20, r => r.c > 6.5 && r.y < 4.7], ['the stern rail', -53.6, 0, -90, 0, r => r.a > -55], ['the bow rail', 54, 0, 90, 0, r => r.a < 57.6], ['the cabin\'s wall', -47, 7.2, -47, -20, r => r.c > 4.6], ['the stairs\' side', -36, 7.6, -36, -20, r => r.c > 6.5 && r.y < 4.7]]) {
        await put(a, c, la, lc); const q = await walk([[la, lc]], 2600); check(n + ' holds him', ok(q) && !q.wet, JSON.stringify([q.a, q.c, q.y]));
    }
    const S = await page.evaluate(() => { const K = window.SK, W = [0, 0], V = [0, 0], see = (a, c, y, b, d, z) => { K.shipXZ(a, c, W); K.shipXZ(b, d, V); return !K.sightBlocked(W[0], K.ship.sea + y, W[1], V[0], K.ship.sea + z, V[1]); }; return { over: see(-10, 7.7, 6.2, -10, 30, 5), box: see(6.6, 7.6, 6.2, 6.6, -7.6, 6), glass: see(-27, 0, 11.6, -8, 0, 11.1), floor: !see(-27, 0, 11.6, -10, 0, 6), cabin: see(-47, 7.6, 6.2, -47, 0, 6) }; });
    check('looks: over the rail yes, through a container no, out of the wheelhouse yes, down through its floor no, into the cabin no', S.over && !S.box && S.glass && S.floor && !S.cabin, JSON.stringify(S));
}
if (part('sea')) {
    await put(11.8, 7.7, 11.8, 20); const off = await walk([[11.8, 14]], 6000, 1.2); const sw = await until(() => window.SK.player.swim, 8000); await shot('4_water'); check('through the open rail he jumps into the sea', sw, JSON.stringify(off));
    const h = await walk([[-20, 13], [-20, 0]], 26000, 1); check('her side keeps a swimmer out', h.wet && h.c > 8.9 && h.y < 0, JSON.stringify([h.a, h.c, h.y]));
    await walk([[2, 13], [11.8, 10.4]], 40000, 1); const near = await until(() => window.SK.ladderNear(), 4000), P = await page.evaluate(() => { const e = document.querySelector('#hud .prompt'); return e ? e.textContent : ''; }); check('at the ladder: the prompt', near && /Climb/.test(P), P);
    await page.evaluate(() => { window.__press(1, true); setTimeout(() => window.__press(1, false), 120); }); let up = await until(() => window.SK.player.climb > 1.6, 4000); if (!up) { await page.evaluate(() => { window.__press(0, true); setTimeout(() => window.__press(0, false), 120); }); up = await until(() => window.SK.player.climb > 1.6, 4000); }
    await shot('5_climbing'); const on = await until(() => !window.SK.player.climb && !window.SK.player.swim, 9000), y = await page.evaluate(() => window.SK.player.y - window.SK.ship.sea); await page.waitForTimeout(500); await shot('6_aboard'); check('hand over hand up to the deck', up && on && Math.abs(y - 4.6) < 0.06, 'at ' + y.toFixed(2) + ' m');
    const b = await page.evaluate(() => { const K = window.SK, W = [0, 0]; K.shipXZ(0, 0, W); const inside = K.openSea(W[0], W[1]); K.shipXZ(0, 11, W); return { inside, beside: K.openSea(W[0], W[1]) }; }); check('no boat goes through her', !b.inside && b.beside, JSON.stringify(b));
}
if (part('fight') || part('load')) {
    await open(+(process.env.GFX || 1), 2); await page.evaluate(() => window.SK.putShip(true)); await put(-10, -7.7, 10, -7.7);
    const G = [[24, -7.6], [24, 0], [14, 5], [2.5, -7.4], [1.9, 7.6], [-6.8, 0.2], [-16.5, 5], [-17, -5], [-41.4, 6], [45, 4]];
    await page.evaluate((G) => { const K = window.SK, W = [0, 0]; G.forEach(([a, c], i) => { K.shipXZ(a, c, W); const A = K.spawnAgent(1, i % 3 ? 2 : 3, W[0], W[1], i); if (A) A.tag = 'deck'; }); }, G); await page.waitForTimeout(1500);
}
if (part('load')) {
    const L = await page.evaluate(async () => {
        const K = window.SK, W = [0, 0], out = [], wait = (ms) => new Promise(r => setTimeout(r, ms));
        for (const [n, a, c] of [['gate', 11.8, 7.7], ['cargo', 1.9, 0.6], ['before the bridge', -16.4, 7.4], ['bridge', -20.4, 0], ['stern', -41.4, 0], ['bow', 52, 0]]) { K.shipXZ(a, c, W); K.walkTo(W[0], W[1], 0); K.player.hp = 9999; await wait(900); let t = 0, d = 0; for (let k = 0; k < 8; k++) { K.player.camYaw = k * 0.7854; await wait(260); t = Math.max(t, K.stats.tris); d = Math.max(d, K.stats.draws); } out.push([n, Math.round(t / 1000), d]); }
        return { out, cpu: K.cpu ? K.cpu().map(v => +(+v).toFixed(2)) : null };
    });
    const lim = +(process.env.GFX || 1) === 2 ? 70 : 140; check('a frame on her stays inside the TV\'s budget, ten guards out', Math.max(...L.out.map(q => q[1])) < lim, L.out.map(q => q[0] + ' ' + q[1] + 'k/' + q[2]).join(', ') + '  ·  JavaScript ' + JSON.stringify(L.cpu));
    await put(-14, 0.4, 20, 0.4); await shot('7_night');
}
if (part('fight')) {
    await put(-16.4, 7.4, 20, 7.4);
    const F = await page.evaluate(async () => {
        const K = window.SK, sea = K.ship.sea, D = K.agents.list.filter(A => A.on && A.tag === 'deck'); K.player.hp = 9999; for (const A of D) K.setHostile(A, true); let wet = 0, low = 1e9, far = 0, closest = 1e9; const t0 = performance.now();
        while (performance.now() - t0 < 24000) { K.player.hp = 9999; for (const A of D) if (A.on && A.P.hp > 0) { if (K.openSea(A.x, A.z)) wet++; low = Math.min(low, A.y - sea); closest = Math.min(closest, Math.hypot(A.x - K.player.x, A.z - K.player.z)); } await new Promise(r => setTimeout(r, 100)); }
        return { n: D.length, wet, low: +low.toFixed(2), closest: +closest.toFixed(1), hurt: 9999 - K.player.hp, near: D.filter(A => A.on && Math.hypot(A.x - K.player.x, A.z - K.player.z) < 25).length };
    });
    await shot('8_fight'); check('ten guards fight on her, none falls in, they come to him', F.n >= 8 && !F.wet && F.low > 4.5 && F.closest < 14 && F.near >= 4, JSON.stringify(F));
}
const gone = await page.evaluate(() => { const K = window.SK, W = [0, 0], n = K.world.chunks.length; K.putShip(false); K.shipXZ(0, 0, W); return { on: K.ship.on, chunk: n - K.world.chunks.length, sea: K.openSea(W[0], W[1]) }; }); check('taken away: only the sea is left', !gone.on && gone.chunk === 1 && gone.sea, JSON.stringify(gone));
// (0.88.0) Sunday Night (m46): up the ladder and to the captain's cabin on foot, behind the containers, without the alarm; at once, and after a look round
if (part('sneak')) for (const look of [0, 4000]) {
    await page.evaluate(async () => { const K = window.SK; if (K.story.cur) K.missionFail('left'); K.ship.on || K.putShip(true); K.walkTo(2664, 518, 0); await new Promise(r => setTimeout(r, 600)); K.storyBegin(45); await new Promise(r => setTimeout(r, 500)); K.setWeather(3, true); K.weather.held = true; K.story.step = K.story.cur.steps.findIndex(q => q[0] === 'guards'); K.story.entered = false; });
    await until(() => window.SK.story.cur && window.SK.story.cur.steps[window.SK.story.step][0] === 'swim', 9000); await put(11.8, 12.5, 11.8, 0); await until(() => window.SK.ladderNear(), 8000); await page.evaluate(() => window.SK.climbLadder());
    const up = await until(() => window.SK.story.cur && window.SK.story.cur.steps[window.SK.story.step][0] === 'sneak', 20000); await shot('9_sneak_' + look);
    await page.evaluate(() => { window.__top = 0; window.__by = ''; let was = 0; window.__si = setInterval(() => { const K = window.SK, v = K.story.seen || 0, X = (o) => { const dx = o.x - K.ship.x, dz = o.z - K.ship.z; return Math.round(dx * K.ship.ux + dz * K.ship.uz) + ',' + Math.round(dz * K.ship.ux - dx * K.ship.uz); }; if (v > was && window.__by.length < 420 && Math.floor(v * 4) > Math.floor(was * 4)) window.__by += ' ' + v.toFixed(2) + ' he ' + X(K.player) + ' guards ' + K.agents.list.filter(A => A.on && A.tag === 'g46').map(X).join(' '); was = v; window.__top = Math.max(window.__top, v); }, 30); }); await page.waitForTimeout(look);
    await walk([[11.8, 7.7], [11.8, 1.8], [6.6, 1.2], [2.6, 2.4], [-2.2, 2.6], [-6.6, 1], [-11.4, -1.3], [-17.5, 0], [-20, 7.75], [-36, 7.7]], 60000);
    // behind the stairs: the man at the cabin's door comes and goes; when he turns his back, in
    const turned = await until(() => { const K = window.SK; for (const A of K.agents.list) if (A.on && A.tag === 'g46') { const dx = A.x - K.ship.x, dz = A.z - K.ship.z, a = dx * K.ship.ux + dz * K.ship.uz, c = dz * K.ship.ux - dx * K.ship.uz; if (a < -38 && c < 2 && c > -1.5 && Math.sin(A.h) * -K.ship.uz + Math.cos(A.h) * K.ship.ux < -0.7) return true; } return false; }, 25000);
    const r = await walk([[-41.4, 7.4], [-41.6, 0.6], [-43.4, 0], [-45.6, 0]], 20000);
    const q = await page.evaluate(() => { clearInterval(window.__si); const S = window.SK.story; return { by: window.__by, fog: +window.SK.weather.fog.toFixed(2), seen: +window.__top.toFixed(2), alarm: !!S.alarm, step: S.cur ? S.cur.steps[S.step][0] : '' }; });
    check('unseen to the captain\'s cabin' + (look ? ', after ' + look / 1000 + ' s on the deck' : ''), up && turned && r.at >= 3 && !q.alarm && q.seen < 1, JSON.stringify({ ...q, at: r.at, s: r.s, a: r.a, c: r.c })); await shot('9_sneak_end_' + look);
}
check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
