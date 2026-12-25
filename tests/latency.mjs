// 0.87.1 (owner, on an Xbox: "it is reaching 60fps on ultra, but I feel like it is delayed and not responsive as normal games"): how long from the
// controller to the picture, inside the game: the part of a step the picture is drawn behind, frames waiting on the chip, the time he needs to
// start / stop / turn round, how far the camera trails the right stick. Prints the numbers; LIMITS=1 (default) also checks them.
//   PWCHROME=... SDK=/path/to/mypc-sdk.js node tests/latency.mjs <out folder>     (GFX=3 Ultra 60, RES=0: the picture held at RES[0], 1920x1080; PART=feel | queue)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js'), GFX = process.env.GFX || '3', RES = process.env.RES || '0', LIMITS = process.env.LIMITS !== '0';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(name, ok, info) { if (!LIMITS) { console.log('     ' + name.padEnd(52) + ' ' + info); return; } console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(52) + ' ' + info); if (!ok) fails++; }
const part = (p) => !process.env.PART || process.env.PART === p;
const FAKE = `(() => { const B = []; for (let i = 0; i < 17; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad; Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] }); })();`;
const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }), page = await ctx.newPage(), errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
if (process.env.GAMEJS) await page.route('**/dist/game.js*', r => r.fulfill({ path: process.env.GAMEJS, contentType: 'text/javascript' }));      // (another build, to compare)
await page.goto(`http://localhost:${server.address().port}/index.html?dev&nostory&fresh&nosound&tod=0&gfx=${GFX}${RES.length < 2 ? '&res=' + RES : '&opt=res:' + RES}`);
await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 });
await page.waitForTimeout(1500);
const med = 'const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; }, p90 = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * .9)] : NaN; };';
const run = (body) => page.evaluate(`(async () => { ${med} const K = window.SK, P = K.player, pad = window.__pad, raf = () => new Promise(r => requestAnimationFrame(r)); ${body} })()`);

if (process.env.PART === 'trace') {                                   // one turn round, frame by frame: ms, heading, wanted heading, speed, the camera's yaw, his place
    const l = await run(`pad.axes[1] = -1; await new Promise(r => setTimeout(r, 1100)); pad.axes[1] = 1; const t0 = performance.now(), l = []; while (performance.now() - t0 < 900) { await raf(); l.push([performance.now() - t0, P.h, P.wantH, P.speed, P.camYaw, P.x, P.z].map(v => +v.toFixed(2)).join(' ')); } return l;`);
    console.log(l.join('\n'));
}
if (process.env.PART === 'limits') {                                  // the chip behind: frames really drawn a second and the delay, for each number of frames that may wait (0 = by itself)
    for (const lim of [2, 3, 4, 6, 0, 2, 3, 0]) {
        const r = await run(`const T = K.TUNE, g = K.gpuQ; T.on = ${lim} === 0; if (T.on) { T.limit = 3; T.at = T.trial = T.retry = T.drawn = T.held = 0; } else T.limit = ${lim};
            const gl = [...document.querySelectorAll('canvas')].map(c => c.getContext('webgl2')).find(Boolean), F = [], W = [], S = []; let on = true, w0 = -1, s0 = -1;
            const watch = () => { const t = performance.now(); while (F.length && gl.getSyncParameter(F[0][0], gl.SYNC_STATUS) === gl.SIGNALED) { W.push(t - F[0][1]); gl.deleteSync(F[0][0]); F.shift(); } if (on || F.length) setTimeout(watch, 1); };
            const ch = new MessageChannel(); ch.port1.onmessage = () => { const d = g.lagN - g.waits; if (d !== w0) { w0 = d; F.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), performance.now()]); gl.flush(); } S.push(T.limit); };
            pad.axes[1] = -1; await new Promise(r => setTimeout(r, 1000)); const loop = () => { ch.port2.postMessage(0); if (on) requestAnimationFrame(loop); }; loop(); watch();
            const a = g.lagN, b = g.waits, t0 = performance.now(); await new Promise(r => setTimeout(r, ${lim === 0 ? 14000 : 5000})); const s = (performance.now() - t0) / 1000; on = false; pad.axes[1] = 0; await new Promise(r => setTimeout(r, 300));
            return { drawn: +((g.lagN - a - g.waits + b) / s).toFixed(1), held: +((g.waits - b) / s).toFixed(1), done: +med(W).toFixed(1), done90: +p90(W).toFixed(1), limits: S.filter((v, i) => !i || v !== S[i - 1]).join('>') };`);
        console.log('limit ' + (lim || 'by itself') + ' ' + JSON.stringify(r));
    }
}
if (part('queue')) {
    const q = await run(`
        const gl = document.querySelector('canvas').getContext('webgl2') || [...document.querySelectorAll('canvas')].map(c => c.getContext('webgl2')).find(Boolean);
        const D = [], W = [], L = []; let on = true, last = 0, late = 0, n = 0; const ch = new MessageChannel(), Q = []; ch.port1.onmessage = () => { const f = Q.shift(); if (f) f(); }; const post = f => { Q.push(f); ch.port2.postMessage(0); };
        const F = []; const watch = () => { const t = performance.now(); while (F.length && gl.getSyncParameter(F[0][0], gl.SYNC_STATUS) === gl.SIGNALED) { W.push(t - F[0][1]); gl.deleteSync(F[0][0]); F.shift(); } if (on || F.length) setTimeout(watch, 1); };
        const loop = ts => { if (last) { n++; if (ts - last > 22) late++; } last = ts; const a = K.LERP.a; D.push(K.LERP.ap === undefined ? (a > 0 && a < 1 ? (1 - a) * 16.67 : 0) : K.LERP.ap ? (1 - a) * 16.67 : 0); L.push(F.length); post(() => { F.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), performance.now()]); gl.flush(); }); if (on) requestAnimationFrame(loop); };
        pad.axes[1] = -1; requestAnimationFrame(loop); watch(); const t0 = performance.now(); await new Promise(r => setTimeout(r, 12000)); on = false; pad.axes[1] = 0; const T = performance.now() - t0;
        return { fps: +(n * 1000 / T).toFixed(1), late, drawnBehind: +med(D).toFixed(1), drawnBehind90: +p90(D).toFixed(1), chipDone: +med(W).toFixed(1), chipDone90: +p90(W).toFixed(1), waiting: med(L), waiting90: p90(L), size: gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight };`);
    console.log('queue ' + JSON.stringify(q));
    check('the picture is of now, not of the step before', q.drawnBehind < 2, q.drawnBehind + ' ms behind (90 %: ' + q.drawnBehind90 + ')');
    check('frames waiting on the chip', q.waiting90 <= 2, q.waiting + ' (90 %: ' + q.waiting90 + '), done ' + q.chipDone + ' ms after it was handed over (90 %: ' + q.chipDone90 + ')');
}
if (part('feel')) {
    const f = await run(`
        const until = async (fn, ms) => { const t0 = performance.now(); for (;;) { await raf(); if (fn()) return performance.now() - t0; if (performance.now() - t0 > ms) return NaN; } };
        const rest = async () => { pad.axes[0] = pad.axes[1] = pad.axes[2] = pad.axes[3] = 0; await until(() => P.speed < 0.05, 3000); await new Promise(r => setTimeout(r, 250)); };
        const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), A = { go: [], half: [], stop: [], turn: [], cam: [] };
        for (let k = 0; k < 4; k++) {
            await rest(); pad.axes[1] = -1; const h = until(() => P.speed > 1.8, 3000); A.go.push(await until(() => P.speed > 3.24, 3000)); A.half.push(await h);
            await new Promise(r => setTimeout(r, 300)); pad.axes[1] = 1; await raf(); await raf(); A.turn.push(33 + await until(() => Math.abs(wrap(P.wantH - P.h)) < 0.3, 3000));
            pad.axes[1] = 0; A.stop.push(await until(() => P.speed < 0.4, 3000));
            await rest(); pad.axes[2] = 1; await new Promise(r => setTimeout(r, 450)); const y0 = P.camYaw, t0 = performance.now(), g = []; let sum = 0;
            for (let i = 0; i < 12; i++) { await raf(); const az = Math.atan2(P.x - P.eye[0], P.z - P.eye[2]); g.push(Math.abs(wrap(P.camYaw - az))); }
            const rate = Math.abs(P.camYaw - y0) / (performance.now() - t0); pad.axes[2] = 0; await new Promise(r => setTimeout(r, 700)); const az0 = Math.abs(wrap(P.camYaw - Math.atan2(P.x - P.eye[0], P.z - P.eye[2]))); A.cam.push(Math.abs(med(g) - az0) / rate);
        }
        const o = {}; for (const k in A) o[k] = Math.round(med(A[k].filter(v => v === v))); o.raw = A; for (const k in A) A[k] = A[k].map(v => Math.round(v)); return o;`);
    console.log('feel ' + JSON.stringify(f));
    check('from rest to a full run', f.go < 420, f.go + ' ms (half way ' + f.half + ')');
    check('from a run to standing', f.stop < 330, f.stop + ' ms');
    check('turning round', f.turn < 420, f.turn + ' ms');
    check('the camera behind the right stick', f.cam < 20, f.cam + ' ms');
    await page.screenshot({ path: path.join(OUT, 'latency.png') });
}
check('no page errors', !errors.length, errors.join(' | ') || 'none');
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
