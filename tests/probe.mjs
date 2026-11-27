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
    // MOCKGPU=1: a fake GPU timer (5 ms a frame) to check the timer path, which SwiftShader does not have
    if (process.env.MOCKGPU) await page.addInitScript(() => {
        const P = WebGL2RenderingContext.prototype, gx = P.getExtension, bq = P.beginQuery, eq = P.endQuery, gq = P.getQueryParameter, gp = P.getParameter;
        P.getExtension = function (n) { return n === 'EXT_disjoint_timer_query_webgl2' ? { TIME_ELAPSED_EXT: 0x88BF, GPU_DISJOINT_EXT: 0x8FBB } : gx.call(this, n); };
        P.beginQuery = function (tg, q) { if (tg === 0x88BF) { if (this.__open) throw new Error('two timer queries open'); this.__open = 1; q.__t = 1; return; } return bq.call(this, tg, q); };
        P.endQuery = function (tg) { if (tg === 0x88BF) { if (!this.__open) throw new Error('no timer query open'); this.__open = 0; return; } return eq.call(this, tg); };
        P.getQueryParameter = function (q, p) { if (q && q.__t) return p === this.QUERY_RESULT_AVAILABLE ? true : 5e6; return gq.call(this, q, p); };
        P.getParameter = function (p) { return p === 0x8FBB ? false : gp.call(this, p); };
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://localhost:${port}/probe/index.html` + (process.env.FULL ? '' : '?quick'));
    return { page, errors, ctx };
}

const { page, errors, ctx } = await open('en-US');
await page.waitForSelector('.card.title', { timeout: 30000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, '1-title.png') });
ok((await page.getAttribute('.btn.f', 'data-id')) === 'smooth', 'title: the smoothness test is focused first');
await page.keyboard.press('ArrowRight');
ok((await page.getAttribute('.btn.f', 'data-id')) === 'full', 'title: the arrows move to the full test');

await page.keyboard.press('Enter');
await page.waitForSelector('.run .name', { state: 'visible', timeout: 10000 });
await page.waitForTimeout(2500);
await page.waitForSelector('.run .name', { state: 'visible', timeout: 60000 });   // the pacing stage hides the panel for a moment
await page.screenshot({ path: path.join(OUT, '2-running.png') });
ok(true, 'the test runs with its panel');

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
for (const k of ['refresh', 'pace', 'present', 'gl', 'draws', 'tris', 'fill', 'upload', 'city', 'shaders', 'cpu', 'audio', 'more', 'verdict']) ok(R && R[k] != null, 'results has ' + k);
ok(R.gl && R.gl.vtf === true, 'float texture read in the vertex shader (crowd animation) works: ' + (R.gl && R.gl.vtfRead));
ok(R.city && R.city.A && R.city.A.fps > 0, 'city street measured: A ' + JSON.stringify(R.city && R.city.A));
if (process.env.MOCKGPU) ok(R.city.A.gpu === 5 && R.refresh.gpuTimer && R.draws.steps.every(x => x[2] === 5), 'GPU timer path: chip 5 ms read back (' + R.city.A.gpu + ')');
ok(R.audio && R.audio.wav && R.audio.wav.ok, 'WAV decodes (audio path works): ' + JSON.stringify(R.audio));
console.log('     draws', JSON.stringify(R.draws), 'tris', JSON.stringify(R.tris), 'cpu', JSON.stringify(R.cpu), 'more', JSON.stringify(R.more));

ok(R.present && R.present.d720 && R.present.d720l30 && R.present.dbars, 'drawing paths measured: ' + JSON.stringify(R.present));
await page.keyboard.press('Enter');                    // "No, clean" is focused first: it is recorded, then the focus goes to Send
await page.waitForTimeout(300);
ok((await page.evaluate(() => window.SK_PROBE.tear)) === 'clean' && (await page.getAttribute('.btn.f', 'data-id')) === 'send', 'tearing answer recorded, focus on Send');
await page.keyboard.press('Enter');                    // Send: standalone says to use the TV
await page.waitForTimeout(500);
const status = await page.textContent('.status');
ok(/My PC/.test(status), 'send in standalone explains it needs the TV: ' + status);
await page.keyboard.press('ArrowRight');
ok((await page.getAttribute('.btn.f', 'data-id')) === 'again', 'arrows move the focus to Run again');
await page.keyboard.press('Escape');                   // Back -> the title
await page.waitForSelector('.card.title', { timeout: 5000 });
ok(true, 'Back from the results returns to the title');

// the 1-minute smoothness test (focused first on the title)
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForSelector('.card.res', { timeout: 10 * 60000 });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, '5-smooth.png') });
const S = await page.evaluate(() => window.SK_PROBE);
fs.writeFileSync(path.join(OUT, 'smooth.json'), JSON.stringify(S, null, 1));
ok(S.kind === 'smooth' && S.present && S.present.n720 && S.present.d720up && S.verdict && S.verdict.low720, 'smoothness test results: ' + JSON.stringify(S.verdict));
ok(!S.draws && !S.city, 'the smoothness test skips the long stages');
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
