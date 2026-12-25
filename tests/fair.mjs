// 0.9.7 (owner 2026-12-01): fair play. (1) The law at 1-2 stars is no longer as deadly as at 4: the harm three officers do to
// him in the same time, at 1, 2 and 4 stars (they never ram at 1-2). (2) A punch plants him: running, then striking, he
// covers far less ground than running on. (3) In Focus the aim turns in real time: the right stick held for the same real
// time turns the camera about as far with Focus on as off. A fake controller (navigator.getGamepads), as tests/controls.mjs.
//   SDK=/path/to/mypc-sdk.js node tests/fair.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(30) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&arms&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForTimeout(2500);
const axes = (a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
const btn = (i, on) => page.evaluate(([i, on]) => window.__press(i, on), [i, on]);
const gameT = () => page.evaluate(() => window.SK.world.time);
async function simWait(sec) { const t0 = await gameT(); for (let k = 0; k < 400; k++) { await page.waitForTimeout(250); if ((await gameT()) - t0 >= sec) break; } }

// ---------------------------------------------------------------- 1. the law's harm by stars
const harm = {};
for (const L of [1, 2, 4]) {
    await page.evaluate((L) => {
        const K = window.SK, p = K.player; K.resetPolice(); K.clearAgents && K.clearAgents(); K.setWanted(L); K.agents.armedSeen = true;
        for (let i = 0; i < 3; i++) { const a = i * 2.1, A = K.spawnAgent(0, 2, p.x + Math.sin(a) * 12, p.z + Math.cos(a) * 12, a + Math.PI); if (A) { K.setHostile(A, true); A.arrest = false; } }
        p.hp = 1e6; window.__t0 = K.world.time;
    }, L);
    await simWait(20);
    const r = await page.evaluate(() => { const K = window.SK; return { lost: 1e6 - K.player.hp, t: K.world.time - window.__t0, n: K.agents.list.filter(a => a.on && a.role === 0 && a.hostile).length }; });
    harm[L] = r.lost / r.t;
    console.log('     ' + L + ' star(s): ' + r.lost.toFixed(0) + ' harm in ' + r.t.toFixed(1) + ' s, ' + r.n + ' officers');
}
check('1 star much gentler than 4', harm[1] < harm[4] * 0.35, (harm[1] * 10).toFixed(0) + ' vs ' + (harm[4] * 10).toFixed(0) + ' per 10 s');
check('2 stars gentler than 4', harm[2] < harm[4] * 0.6, (harm[2] * 10).toFixed(0) + ' vs ' + (harm[4] * 10).toFixed(0) + ' per 10 s');
await page.evaluate(() => { const K = window.SK; K.resetPolice(); K.clearAgents && K.clearAgents(); K.player.hp = 100; });
await page.waitForTimeout(1500);

// ---------------------------------------------------------------- 2. a punch plants him
async function travel(strike) {
    await axes([0, -1, 0, 0]); await simWait(1.6);
    const a = await page.evaluate(() => [window.SK.player.x, window.SK.player.z, window.SK.world.time]);
    if (strike) { await btn(3, true); await simWait(0.15); await btn(3, false); }
    await simWait(0.5);
    const b = await page.evaluate(() => [window.SK.player.x, window.SK.player.z, window.SK.world.time, window.SK.player.strike]);
    await axes([0, 0, 0, 0]); await simWait(1);
    return Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(0.01, b[2] - a[2]);
}
await page.evaluate(() => { window.SK.arms.cur = 0; });                     // (fists)
const run = await travel(false), hit = await travel(true);
check('a punch plants him', hit < run * 0.5, 'running ' + run.toFixed(2) + ' m/s, striking ' + hit.toFixed(2) + ' m/s');

// ---------------------------------------------------------------- 3. in Focus the aim turns in real time
async function turn(focusOn) {
    if (focusOn) await page.evaluate(() => { const K = window.SK; K.F.debugAward && K.F.debugAward(3000); K.focus.energy = 99; if (!K.focus.on) K.F.toggleFocus(); });
    await page.waitForTimeout(800);
    await btn(6, true); await page.waitForTimeout(700);                       // ZL: aim over the shoulder
    const y0 = await page.evaluate(() => window.SK.player.camYaw), t0 = Date.now();
    await axes([0, 0, 0.8, 0]); await page.waitForTimeout(1500);
    const y1 = await page.evaluate(() => window.SK.player.camYaw), t1 = Date.now();
    const sc = await page.evaluate(() => window.SK.focus.scale);
    await axes([0, 0, 0, 0]); await btn(6, false);
    if (focusOn) { await page.screenshot({ path: path.join(OUT, 'focus-aim.png') }); await page.evaluate(() => { const K = window.SK; if (K.focus.on) K.F.toggleFocus(); }); }
    return { rate: Math.abs(y1 - y0) / ((t1 - t0) / 1000), sc };
}
const off = await turn(false), on = await turn(true);
check('Focus on', on.sc < 0.6, 'the world at ' + on.sc.toFixed(2));
check('aim in real time in Focus', on.rate > off.rate * 0.7, 'turn ' + off.rate.toFixed(2) + ' rad/s off, ' + on.rate.toFixed(2) + ' rad/s in Focus');
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
