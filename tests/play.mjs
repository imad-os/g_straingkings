// On foot in play (0.4.7): the HUD with the minimap drawn inside the WebGL frame, by day and by night, and the browser's
// memory held flat while he walks (the GPU and page processes: a low-latency canvas that runs ahead of the chip piles up one
// full-screen image a frame, src/engine/gl.js gpuBehind). Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/play.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// the GPU process + the page's process, MB (Linux)
function mem() {
    try { return execSync("ps -eo rss,args | grep -E 'type=(gpu-process|renderer)' | grep -v grep | awk '{print $1}'").toString().trim().split('\n').reduce((a, x) => a + (+x || 0), 0) / 1024; }
    catch (e) { return 0; }
}
let fails = 0;
for (const [name, q] of [['foot-day', 'dev&fresh&gfx=0&res=0&tod=0'], ['foot-night', 'dev&fresh&gfx=0&res=0&tod=2']]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    try { await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 }); }
    catch (e) { console.log('FAIL', name, 'never ready', errors.slice(0, 3).join(' | ')); fails++; await page.close(); continue; }
    await page.waitForTimeout(3000);
    const m0 = mem(), w0 = await page.evaluate(() => window.SK.gpu.waits), p0 = await page.evaluate(() => [window.SK.player.x, window.SK.player.z]);
    await page.mouse.click(640, 360).catch(() => {});                       // (focus for the keys)
    await page.keyboard.down('ArrowUp');                                    // he walks down the boulevard
    await page.waitForTimeout(20000);
    await page.keyboard.up('ArrowUp');
    const m1 = mem();
    await page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 120000 });
    const info = await page.evaluate(() => ({ fps: +window.SK.stats.fps.toFixed(1), waits: window.SK.gpu.waits, x: window.SK.player.x, z: window.SK.player.z,
        mm: !!document.querySelector('.mm') && getComputedStyle(document.querySelector('.ply')).display !== 'none', canvases: document.querySelectorAll('#hud canvas').length }));
    const grew = m1 - m0, walked = Math.hypot(info.x - p0[0], info.z - p0[1]), ok = !errors.length && grew < 80 && info.mm && info.canvases === 0 && walked > 5;
    console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(11) + ' memory ' + Math.round(m0) + ' -> ' + Math.round(m1) + ' MB (' + (grew >= 0 ? '+' : '') + Math.round(grew) + ')  frames held back '
        + (info.waits - w0) + '  ' + info.fps + ' fps  walked ' + walked.toFixed(1) + ' m  minimap ' + (info.mm ? 'shown' : 'missing') + ', canvases in the HUD ' + info.canvases + (errors.length ? '  ' + errors.slice(0, 3).join(' | ') : ''));
    if (!ok) fails++;
    await page.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
