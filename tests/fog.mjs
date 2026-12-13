// (0.53.3, owner's bug report 9dt6v6daa7lzsaeag5uc: "very foggy, I can't see anything") that picture was not fog: the player's and
// the camera's positions were NaN. A driven car with no route got a NaN position, and the walking-into-cars test handed it to him.
//   SDK=/path/to/mypc-sdk.js PWCHROME=... node tests/fog.mjs <out folder>     (GJ=<an older game.js> to see it happen)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 400000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/dist/game.js' && process.env.GJ ? process.env.GJ : path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })).newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=2&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const sleep = (ms) => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a);
const settle = async () => { await sleep(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await sleep(1500); };
const fails = []; const check = (ok, w) => { console.log((ok ? 'ok   ' : 'FAIL ') + w); if (!ok) fails.push(w); };
await ev(() => { window.SK.setClock(11 * 60); window.SK.cop.nextT = 9999; }); await settle();
const state = () => ev(() => { const K = window.SK, p = K.player, bad = (L) => L.filter(c => !(isFinite(c.x) && isFinite(c.z))).length; return { me: isFinite(p.x) && isFinite(p.z), eye: p.eye.every ? Array.from(p.eye).every(isFinite) : false, cars: bad(K.world.cars.left) + bad(K.world.cars.police), at: [Math.round(p.x), Math.round(p.z)] }; });
const car = () => ev(() => { const K = window.SK, p = K.player; return { style: 'police', si: 3, kvx: 0, kvz: 0, kw: 0, x: p.x + 30, y: p.y, z: p.z, h: 0, c: [0.9, 0.9, 0.9], lights: 2, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0, npc: true, fixed: true }; });
// 1. a driven car with no route (what a prisoner's car could be given), 30 m from him
const c1 = await car(); await ev((c) => { window.SK.CUST.push({ A: null, N: { c, R: new Float32Array(1024), n: 0, i: 0, s: 0, v: 0, stuck: 0 }, st: 2, t: 1, wait: 0 }); window.SK.world.cars.left.push(c); }, c1);
await sleep(2000);
const a = await state(); await page.screenshot({ path: path.join(OUT, 'fog_noroute.png') });
check(a.me && a.eye && a.cars === 0, 'a car with no route stays where it is: he and the camera are fine (' + JSON.stringify(a) + ')');
// 2. a car with a NaN position, however it got one
const c2 = await car(); await ev((c) => { window.SK.CUST.length = 0; c.x = NaN; c.z = NaN; window.SK.world.cars.left.push(c); }, c2);
await sleep(2000);
const b = await state(); await page.screenshot({ path: path.join(OUT, 'fog_nancar.png') });
check(b.me && b.eye && b.cars === 0, 'a broken car is removed, he is not moved by it (' + JSON.stringify(b) + ')');
// 3. his own position broken: put back where he last stood
const before = (await state()).at; await ev(() => { window.SK.player.x = NaN; }); await sleep(2000);
const c = await state(); await page.screenshot({ path: path.join(OUT, 'fog_nanme.png') });
check(c.me && c.eye && Math.hypot(c.at[0] - before[0], c.at[1] - before[1]) < 3, 'a broken position is put back (' + JSON.stringify(c) + ', was ' + before + ')');
check(errors.length === 0, 'no page errors ' + errors.slice(0, 2).join(' | '));
console.log(fails.length ? fails.length + ' failed' : 'all passed'); clearTimeout(hard); await browser.close(); server.close(); process.exit(fails.length ? 1 : 0);
