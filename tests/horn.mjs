// 0.51.1: the horn sounds for as long as the button is held. Its recording is 0.3 s of honk and 0.7 s of silence; the game loops
// only the steady part of it. Renders 3 s of that loop offline and checks every 100 ms of it is loud (no gaps, no clicks).
//   PWCHROME=chrome.exe SDK=/path/to/mypc-sdk.js node tests/horn.mjs <out folder>      Must print "all passed".
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ogg': 'audio/ogg' };
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0;
const check = (n, ok, i) => { console.log((ok ? 'ok   ' : 'FAIL ') + n.padEnd(40) + ' ' + (i || '')); if (!ok) fails++; };
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270);
await page.waitForFunction(() => window.SK.snd.src && window.SK.snd.src.horn, null, { polling: 500, timeout: 60000 });
const r = await page.evaluate(async () => {
    const s = window.SK.snd.src.horn, b = s.buffer, o = new OfflineAudioContext(1, 44100 * 3, 44100), n = o.createBufferSource();
    n.buffer = b; n.loop = true; n.loopStart = s.loopStart; n.loopEnd = s.loopEnd; n.connect(o.destination); n.start(0, s.loopStart);
    const d = (await o.startRendering()).getChannelData(0), w = [];
    for (let t = 0; t < 30; t++) { let a = 0; for (let i = t * 4410; i < (t + 1) * 4410; i++) a += d[i] * d[i]; w.push(Math.sqrt(a / 4410)); }
    const ch = b.getChannelData(0), a0 = Math.round(s.loopStart * 44100), a1 = Math.round(s.loopEnd * 44100); let nat = 0; for (let i = a0 + 1; i < a1; i++) nat = Math.max(nat, Math.abs(ch[i] - ch[i - 1]));   // the recording's own steepest step inside the region
    let jump = 0; for (let i = 1; i < d.length; i++) jump = Math.max(jump, Math.abs(d[i] - d[i - 1]));
    let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    return { nat, ls: s.loopStart, le: s.loopEnd, loop: s.loop, min: Math.min(...w), max: Math.max(...w), jump, pk };
});
check('the horn loops its steady part', r.loop && r.ls > 0.1 && r.le < 0.3, JSON.stringify([r.ls, r.le]));
check('loud in every 100 ms of 3 s', r.min > 0.02 && r.min > r.max * 0.6, 'rms ' + r.min.toFixed(3) + '..' + r.max.toFixed(3));
check('no click at the loop point', r.jump <= r.nat * 1.3, 'biggest step ' + r.jump.toFixed(3) + ' vs the recording\'s own ' + r.nat.toFixed(3));
check('no page errors', errors.length === 0, errors.join('; '));
await browser.close(); server.close(); console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
