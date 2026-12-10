// (0.45.0, docs/ULTRA60.md) what each part of the picture costs the graphics chip: the game at Ultra 60 at 1920 x 1080 (W=
// another width), the 60 FPS limit lifted (the chip at full speed: its real ms, not a clock slowed to fill 16.7 ms), in a street
// by day (or `car`: in a car there; TOD=2 night). Each row: one part switched off live through SK.G for 3 s; the chip's ms per
// frame per pass from the dev profiler (main.js gt(), EXT_disjoint_timer_query_webgl2), triangles, draw calls.
//   PWCHROME=... SDK=... node tests/gpusplit.mjs <out> [calm|car] [rows: all|base]
// Run on the owner's PC GPU (ANGLE d3d11), one test at a time; compare before / after a change (GAMEJS= the other build).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots'), MODE = process.argv[3] || 'calm', ROWS = process.argv[4] || 'all';
const W = +(process.env.W || 1920), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 15 * 60 * 1000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = process.env.GAMEJS && u === '/dist/game.js' ? process.env.GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);
        if ((!f.startsWith(ROOT) && f !== process.env.GAMEJS) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=${process.env.GFX || 3}&res=${W}&tod=${process.env.TOD || 0}&weather=clear&nosound${process.env.Q || ""}`);   // (Q: more of the address, e.g. &nodesync)
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { const K = window.SK; K.setClock(K.clock.min); if (K.cop) K.cop.nextT = 9999; });
if (MODE === 'car') await ev(() => { const K = window.SK; K.drv(K.player.x, K.player.z, 0, 0); });
await page.waitForTimeout(800);
await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.waitForTimeout(3000);
const base = await ev(() => { const G = window.SK.G; return JSON.stringify({ shadow: G.shadow, nmap: G.nmap, lod: G.lod, pplL: G.pplL, carL: G.carL, far: G.far, cut: G.cut }); });
const rows = [];
const meas = async (name, set) => {
    await ev(([b, s]) => { const G = window.SK.G, B = JSON.parse(b); for (const k in B) G[k] = Array.isArray(B[k]) ? B[k].slice() : B[k]; new Function('G', s)(G); }, [base, set || '']);
    await page.waitForTimeout(1500);
    await ev(() => { window.SK.prof(1, true); window.__q = { t: 0, d: 0, n: 0 }; window.__qi = setInterval(() => { const S = window.SK.stats, Q = window.__q; Q.t += S.tris; Q.d += S.draws; Q.n++; }, 100); });
    await page.waitForTimeout(3000);
    const r = await ev(() => { clearInterval(window.__qi); const P = window.SK.prof(0), Q = window.__q; return { gpu: P.gpu, fps: +(P.frames / 3).toFixed(1), tris: Math.round(Q.t / Q.n / 1000), draws: Math.round(Q.d / Q.n) }; });
    if (!r.gpu) { console.log('FAIL no GPU timer on this driver'); process.exit(1); }
    let sum = 0; for (const k in r.gpu) if (k !== 'frames' && !k.startsWith('n_')) sum += r.gpu[k];
    r.name = name; r.total = +sum.toFixed(2); rows.push(r);
    console.log(`${MODE.padEnd(5)} ${name.padEnd(22)} GPU ${r.total.toFixed(2).padStart(6)} ms  tris ${String(r.tris).padStart(4)}k  draws ${String(r.draws).padStart(4)}  | ` + Object.entries(r.gpu).filter(([k]) => k !== 'frames' && !k.startsWith('n_')).map(([k, v]) => k + ' ' + v.toFixed(2) + '/' + r.gpu['n_' + k]).join(' '));   // (ms / draw calls)
};
await meas('all on');
if (ROWS === 'all') {
    await meas('no sun shadow', 'G.shadow = false');
    await meas('no surface detail', 'G.nmap = false');
    await meas('no people', 'G.pplL = [0, 0, 0]');
    await meas('no cars', 'G.carL = [0, 0, 0]');
    await meas('no detailed bldgs', 'G.lod = 0');
    await meas('no props', 'G.cut = 0');
    await meas('no far city', 'G.far = 0');
    await meas('only ground+lod1+sky', 'G.shadow = false; G.nmap = false; G.pplL = [0,0,0]; G.carL = [0,0,0]; G.lod = 0; G.cut = 0; G.far = 0');
    await meas('all on again');
}
await page.screenshot({ path: path.join(OUT, `gpusplit_${MODE}.png`) });
fs.writeFileSync(path.join(OUT, `gpusplit_${MODE}.json`), JSON.stringify(rows, null, 1));
if (errors.length) console.log('page errors: ' + errors.slice(0, 3).join(' | '));
clearTimeout(hard); await browser.close(); server.close();
