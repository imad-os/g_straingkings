// (0.44.1) the police arm patch close up (owner: "it must look as one badge, not cut"): an urban officer 1.2 m before the camera,
// turned so each arm faces it, full resolution; crops of the patch.
//   SDK=/path/to/mypc-sdk.js node tests/patch.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 420000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && /shader|GLSL|compile/i.test(m.text())) errors.push(m.text()); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=0&tod=0&weather=clear&nosound&fresh&nostory`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const ev = (f, a) => page.evaluate(f, a);
const sleep = (ms) => page.waitForTimeout(ms);
await ev(() => { window.SK.setClock(12 * 60); if (window.SK.cop) window.SK.cop.nextT = 9999; });
await settle();
await ev(() => { const K = window.SK, r = K.roadAt(K.player.x + 30, K.player.z); if (r) K.walkTo(r[0], r[1], r[2]); });
await settle(); await sleep(3000); await settle();
// the officer: d m from the eye along the view, turned by yaw (0 = facing the camera), held there
const put = (d, yaw) => ev(([d, yaw]) => {
    const K = window.SK, p = K.player, h = Math.atan2(p.x - K.eye[0], p.z - K.eye[2]);
    for (const A of K.agents.list) if (A.tag === 'pt') { A.on = false; A.P.on = false; A.tag = ''; }
    K.agents.uni = 0; const A = K.spawnAgent(0, 0, K.eye[0] + Math.sin(h) * d, K.eye[2] + Math.cos(h) * d, h + Math.PI + yaw); K.agents.uni = -1;
    if (!A) return false; A.tag = 'pt'; A.friend = true; A.mode = 9; A.speed = 0; p.P.on = false; window.__pt = [A, h + Math.PI + yaw]; return true;
}, [d, yaw]);
const hold = async (n) => { for (let i = 0; i < n; i++) { await ev(() => { const [A, w] = window.__pt; A.h = A.P.h = A.P.rh = w; A.greetT = 99; }); await sleep(80); } };
for (const [n, yaw] of [['patch_right', -Math.PI / 2], ['patch_left', Math.PI / 2], ['patch_34', -Math.PI / 3]]) {
    check(await put(1.9, yaw), 'an officer for ' + n);
    await hold(12); await shot(n);
}
check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard);
await browser.close(); server.close();
process.exit(fails.length ? 1 : 0);
