// Runs the TV test in Chromium (standalone, SDK from a local copy) with ?quick, checks the flow and saves screenshots.
//   SDK=/path/to/mypc-sdk.js node tests/probe.mjs <out folder>      (GPU=1: the machine's own graphics chip)
// Checks: title -> OK starts -> P pauses (nothing moves) and resumes -> results with every section -> Send (standalone
// message) -> Back returns to the title; no page errors; the Arabic title is mirrored.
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
    '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.webm': 'audio/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
fs.mkdirSync(OUT, { recursive: true });
if (!fs.existsSync(SDK)) { console.log('SDK not found: set SDK=/path/to/mypc-sdk.js'); process.exit(2); }

const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const port = server.address().port;
const gpu = !!process.env.GPU;
const browser = await chromium.launch({ args: gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] :
    ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };

async function open(locale) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://localhost:${port}/index.html` + (process.env.FULL ? '' : '?quick'));
    return { page, errors, ctx };
}

const { page, errors, ctx } = await open('en-US');
await page.waitForSelector('.card.title', { timeout: 30000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, '1-title.png') });
ok(await page.isVisible('.btn.f'), 'title shows the focused Start button');

await page.keyboard.press('Enter');
await page.waitForSelector('.run', { state: 'visible', timeout: 10000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(OUT, '2-running.png') });
ok(await page.isVisible('.run .name'), 'the test runs with its panel');

// pause (P in standalone = My PC's pause): nothing may move until resume
await page.keyboard.press('p');
await page.waitForTimeout(300);
const before = await page.textContent('.run');
await page.waitForTimeout(2500);
const after = await page.textContent('.run');
ok(before === after, 'paused: the test does not move (' + before.slice(0, 60) + ')');
await page.keyboard.press('p');

const t0 = Date.now();
await page.waitForSelector('.card.res', { timeout: 15 * 60000 });
console.log('     the run took ' + Math.round((Date.now() - t0) / 1000) + ' s after resume');
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, '3-results.png') });
const R = await page.evaluate(() => window.SK_PROBE);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(R, null, 1));
for (const k of ['refresh', 'gl', 'draws', 'tris', 'fill', 'upload', 'city', 'shaders', 'cpu', 'audio', 'more', 'verdict']) ok(R && R[k] != null, 'results has ' + k);
ok(R.gl && R.gl.vtf === true, 'float texture read in the vertex shader (crowd animation) works: ' + (R.gl && R.gl.vtfRead));
ok(R.city && R.city.A && R.city.A.fps > 0, 'city street measured: A ' + JSON.stringify(R.city && R.city.A));
ok(R.audio && R.audio.wav && R.audio.wav.ok, 'WAV decodes (audio path works): ' + JSON.stringify(R.audio));
console.log('     draws', JSON.stringify(R.draws), 'tris', JSON.stringify(R.tris), 'cpu', JSON.stringify(R.cpu), 'more', JSON.stringify(R.more));

await page.keyboard.press('Enter');                    // "Send to developer" is focused first: standalone says to use the TV
await page.waitForTimeout(500);
const status = await page.textContent('.status');
ok(/My PC/.test(status), 'send in standalone explains it needs the TV: ' + status);
await page.keyboard.press('ArrowRight');
ok((await page.getAttribute('.btn.f', 'data-id')) === 'again', 'arrows move the focus to Run again');
await page.keyboard.press('Escape');                   // Back -> the title
await page.waitForSelector('.card.title', { timeout: 5000 });
ok(true, 'Back from the results returns to the title');
ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await ctx.close();

const ar = await open('ar');
await ar.page.waitForSelector('.card.title', { timeout: 30000 });
await ar.page.waitForTimeout(1000);
await ar.page.screenshot({ path: path.join(OUT, '4-title-ar.png') });
ok((await ar.page.getAttribute('html', 'dir')) === 'rtl', 'Arabic: the page is right to left');
await ar.ctx.close();

await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
