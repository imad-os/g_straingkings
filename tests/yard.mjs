// (0.88.0, Act 3) the container yard (src/world/sets.js), built only while a mission needs it: he walks through its gate, between the containers and into the office with the stick, the
// fence, the containers and the shut door hold him, and it adds little to what a frame draws there.   SDK=... node tests/yard.mjs <out folder>   PART=walk|load|pics  TOD=0|1|2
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
const ONLY = (process.env.PART || 'walk,load').split(','), part = (n) => ONLY.includes(n);
const until = (fn, ms, a) => page.waitForFunction(fn, a, { polling: 60, timeout: ms }).then(() => true).catch(() => false);
const open = async (gfx, tod) => { await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&arms&gfx=${gfx}&res=1280&tod=${tod}&weather=clear&nosound&nodesync`); await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 500, timeout: 60000 }); };
const settle = async () => { await page.waitForTimeout(500); await until(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), 40000); await page.waitForTimeout(400); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
// the yard's own axes: a along the street, c < 0 into the yard
const put = async (a, c, la, lc) => { await page.evaluate(([a, c, la, lc]) => { const K = window.SK, F = K.yard, at = (a, c) => [F.x + F.ux * a - F.uz * c, F.z + F.uz * a + F.ux * c], W = at(a, c), V = at(la, lc), h = Math.atan2(V[0] - W[0], V[1] - W[1]); K.walkTo(W[0], W[1], h); K.player.camYaw = h; K.player.camPitch = 0.18; K.player.lookT = 0; }, [a, c, la, lc]); await settle(); };
const walk = (pts, ms, near) => page.evaluate(async ([pts, ms, near]) => {
    const K = window.SK, F = K.yard, p = K.player, t0 = performance.now(); let i = 0, hop = 0, y0 = p.y;
    while (i < pts.length && performance.now() - t0 < ms) {
        const [a, c] = pts[i], dx = F.x + F.ux * a - F.uz * c - p.x, dz = F.z + F.uz * a + F.ux * c - p.z, d = Math.hypot(dx, dz); if (d < near) { i++; continue; }
        p.camYaw = Math.atan2(dx, dz); p.lookT = 0; window.__pad.axes = [0, d < 1.5 ? -0.5 : -0.95, 0, 0]; window.__pad.timestamp++; hop = Math.max(hop, Math.abs(p.y - y0)); y0 = p.y;
        await new Promise(r => setTimeout(r, 40));
    }
    window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; await new Promise(r => setTimeout(r, 400));
    const dx = p.x - F.x, dz = p.z - F.z, a = dx * F.ux + dz * F.uz, c = dz * F.ux - dx * F.uz; return { there: i === pts.length, at: i, s: +((performance.now() - t0) / 1000).toFixed(1), a: +a.toFixed(2), c: +c.toFixed(2), hop: +hop.toFixed(2), over: +(p.y - F.y).toFixed(2) };
}, [pts, ms, near || 0.6]);
const cam = async (n, e, l) => { await page.evaluate(([e, l]) => { const K = window.SK, F = K.yard, at = ([a, c, h]) => [F.x + F.ux * a - F.uz * c, F.y + h, F.z + F.uz * a + F.ux * c], E = at(e), L = at(l), C = K.cine; for (let i = 0; i < 3; i++) { C.e0[i] = C.e1[i] = E[i]; C.l0[i] = C.l1[i] = L[i]; } C.t = 0; C.dur = 1e6; C.on = true; }, [e, l]); await page.waitForTimeout(900); await shot(n); };
await open(1, +(process.env.TOD || 0)); await page.evaluate(() => window.SK.walkTo(437, -622, 0)); await settle();
const made = await page.evaluate(() => { const K = window.SK, n = K.world.chunks.length, was = K.yard.on, t0 = performance.now(); K.putSet('yard', true); K.putSet('ydoor', true); return { was, n, now: K.world.chunks.length, ms: Math.round(performance.now() - t0)}; });
check('it is there only when asked for', !made.was && made.now === made.n + 2, 'made in ' + made.ms + ' ms');
if (part('pics')) {
    for (const [n, e, l] of [['y1_air', [-34, 26, 26], [2, -20, 0]], ['y2_gate', [1, 11, 1.7], [-3, -10, 1.6]], ['y3_aisle', [-11, -8, 1.7], [-12.6, -30, 1.4]], ['y4_rig', [9, -24, 1.7], [20, -30, 2]], ['y5_back', [22, -39, 1.8], [-14, -30, 1.4]], ['y6_door', [-13, -27.2, 1.7], [-13, -31, 1.4]]]) await cam(n, e, l);
    await page.evaluate(() => { window.SK.putSet('ydoor', false); window.SK.putSet('yopen', true); }); await cam('y7_open', [-12.4, -27.6, 1.7], [-13.4, -33, 1.3]); await cam('y8_office', [-12.2, -32, 1.65], [-14.6, -36, 1.4]);
    await page.evaluate(() => { window.SK.putSet('yopen', false); window.SK.putSet('ydoor', true); window.SK.cine.on = false; });
}
if (part('walk')) {
    await put(0, 7, 0, 0); let r = await walk([[0, -4], [-11, -7.4], [-11, -28], [-13, -30.2]], 40000); await shot('1_door'); check('through the gate, between the containers, to the office door', r.there && r.hop < 0.25, JSON.stringify(r));
    r = await walk([[-13, -34]], 2600); check('the shut door holds him', r.c > -31.2, JSON.stringify(r));
    for (const [n, a, c, la, lc, ok] of [['the fence', -12, 3, -12, -20, r => r.c > 0], ['a container', -11.4, -12, -24, -12, r => r.a > -12.6], ['the back fence', 6, -39, 6, -60, r => r.c > -42], ['the side fence', 22, -20, 40, -20, r => r.a < 24], ['the office wall', -11, -29, -11, -36, r => r.c > -31.2]]) { await put(a, c, la, lc); const q = await walk([[la, lc]], 2600); check(n + ' holds him', ok(q), JSON.stringify([q.a, q.c])); }
    await page.evaluate(() => { window.SK.putSet('ydoor', false); window.SK.putSet('yopen', true); }); await put(-13, -29, -13, -33); r = await walk([[-13, -33.4], [-13.6, -34]], 12000, 0.45); await shot('2_office'); check('open: he walks in, to the board', r.there && Math.abs(r.over) < 0.1, JSON.stringify(r));
    const S = await page.evaluate(() => { const K = window.SK, F = K.yard, at = (a, c, h) => [F.x + F.ux * a - F.uz * c, F.y + h, F.z + F.uz * a + F.ux * c], see = (p, q) => !K.sightBlocked(...at(...p), ...at(...q)); return { gate: see([0, 6, 1.6], [0, -8, 1.4]), fence: see([-14, 5, 1.6], [-14, -8, 1.4]), box: see([-11, -14, 1.6], [-21, -13, 1.4]), wall: see([-12, -29, 1.6], [-12, -34, 1.4]) }; }); check('looks: in through the gate yes, through the fence, a container, the wall no', S.gate && !S.fence && !S.box && !S.wall, JSON.stringify(S));
}
if (part('load')) {                                                    // the same places and looks with the yard and without it
    const L = await page.evaluate(async () => { const K = window.SK, F = K.yard, all = [], wait = (ms) => new Promise(r => setTimeout(r, ms)); K.cine.on = false;
        for (const on of [true, false]) { K.putSet('yard', on); const out = []; all.push(out);
            for (const [n, a, c] of [['street', 0, 7], ['gate', 0, -3], ['aisle', -11, -20], ['middle', 9, -21], ['back', 20, -38]]) { K.walkTo(F.x + F.ux * a - F.uz * c, F.z + F.uz * a + F.ux * c, 0); await wait(1300); for (let k = 0; k < 8; k++) { K.player.camYaw = k * 0.7854; await wait(280); out.push([n, K.stats.tris / 1000, K.stats.draws]); } } }
        K.putSet('yard', true); return all; });
    let t = 0, d = 0, most = 0; L[0].forEach((q, i) => { t = Math.max(t, q[1] - L[1][i][1]); d = Math.max(d, q[2] - L[1][i][2]); most = Math.max(most, q[1]); });
    check('it adds little to what a frame draws there', t < 20 && d < 24, 'at most ' + t.toFixed(1) + 'k triangles and ' + d + ' draws more than without it; the most there: ' + most.toFixed(0) + 'k');
}
const gone = await page.evaluate(() => { const K = window.SK, n = K.world.chunks.length, F = K.yard, y = K.footAt(F.x, F.z - 12); for (const k of ['yard', 'ydoor', 'yopen']) K.putSet(k, false); return { on: F.on, chunk: n - K.world.chunks.length, y: +(y - K.footAt(F.x, F.z - 12)).toFixed(2) }; }); check('taken away: the free ground is left', !gone.on && gone.chunk === 2, JSON.stringify(gone));
check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
