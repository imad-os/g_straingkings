// (0.77.0) the console bench (src/engine/conbench.js): what the chip can draw at 1080p, 1440p and 4K, each pass of the Console picture alone.
//   SDK=... PWCHROME=... node tests/conbench.mjs [out]      SIZE=1080 only up to that height   GAMEJS= another build   PIC=1 the finished picture
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2] || 'conbench-out', SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f.endsWith(path.sep) ? f + 'index.html' : f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), errors = []; let failed = 0;
const ok = (n, c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (m !== undefined ? '  ' + m : '')); if (!c) failed++; };
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|Automatic fallback|too many errors/.test(m.text()))) errors.push(m.text().slice(0, 400)); });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
if (process.env.GAMEJS) await page.route('**/dist/game.js*', r => r.fulfill({ path: process.env.GAMEJS, contentType: 'text/javascript' }));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&cam=0&tod=0&gfx=3`);
await page.waitForFunction(() => !!(window.SK && document.querySelector('#hud .title')), null, { polling: 500, timeout: 90000 });
await page.waitForTimeout(6000);
ok('nothing of it exists before it is asked for', await page.evaluate(() => !SK.post.on && !SK.post.fb));
const t0 = Date.now(), r = await page.evaluate((size) => SK.conBench(size), +(process.env.SIZE || 2160));
console.log(JSON.stringify(r, null, 1)); fs.writeFileSync(path.join(OUT, 'conbench.json'), JSON.stringify(r, null, 1));
ok('finished in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, no error', r.done && !r.err.length, r.err.join(' | '));
const S = r.sizes['1920x1080'] || {}; ok('every pass timed at 1080p', ['scene', 'ao', 'ssr', 'glow', 'rays', 'geo', 'lit', 'dof', 'move', 'final', 'ms4'].every(k => S[k] > 0), JSON.stringify(S));
ok('its pictures are gone again', await page.evaluate(() => !SK.post.on && !SK.post.fb));
await page.waitForTimeout(1500); await page.screenshot({ path: path.join(OUT, 'after.png') });
ok('the game draws again', await page.evaluate(async () => { const a = SK.stats.draws; await new Promise(r => setTimeout(r, 600)); return SK.stats.fps > 5 && SK.stats.draws > 20 || a; }));
ok('no page errors', !errors.length, errors.slice(0, 4).join(' | '));
await page.close();
// the whole way, as the owner does it: Measure and send on an Xbox (Edge there says so: src/device.js), then on a TV: nothing of it
if (!process.env.SHORT) for (const [kind, ua, left] of [['xbox', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edge/44.18363.8131', null],
    ['xbox', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edge/44.18363.8131', '2560x1440'],
    ['tv', 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 10.0) AppleWebKit/537.36 (KHTML, like Gecko) 130.0.6723.0/10.0 TV Safari/537.36', null]]) {
    const cx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, userAgent: ua }), q = await cx.newPage(), E = [], name = kind + (left ? ', cut short before' : '');
    q.on('pageerror', e => E.push(e.message));
    const sdk = fs.readFileSync(SDK, 'utf8') + (left ? `\n;(function () { var f = MyPC.load; MyPC.load = function (k, d) { return k === 'conb' ? { at: '${left}', sizes: {}, err: [] } : f.call(MyPC, k, d); }; })();` : '');   // (a save left by a run that never ended)
    await q.route('**/mypc-sdk.js', r => r.fulfill({ body: sdk, contentType: 'text/javascript' }));
    if (process.env.GAMEJS) await q.route('**/dist/game.js*', r => r.fulfill({ path: process.env.GAMEJS, contentType: 'text/javascript' }));
    await q.goto(`http://localhost:${server.address().port}/index.html?dev&cam=0&tod=0&bench=1`);
    await q.waitForFunction(() => !!(window.SK && document.querySelector('#hud .title')), null, { polling: 500, timeout: 90000 }); await q.waitForTimeout(4000);
    const saw = await q.evaluate(() => { window.__con = null; window.__steps = 0; const f = () => { if (SK.CB.on) window.__steps = Math.max(window.__steps, SK.CB.step); if (SK.CB.out) window.__con = SK.CB.out; }; window.__t = setInterval(f, 50); SK.startBench(); return SK.B.on; });
    await q.waitForFunction(() => !!document.querySelector('.mres') && !SK.B.on, null, { polling: 500, timeout: 120000 }).catch(() => {});
    const R = await q.evaluate(() => ({ runs: (window.SK_BENCH || []).length, con: window.__con, on: SK.post.on, card: (document.querySelector('.mres') || {}).innerText || '', pr: performance.getEntriesByType('resource').length }));
    if (kind === 'tv') ok('tv: 17 runs, no console bench, none of its pictures made', saw && R.runs === 17 && !R.con && !R.on, R.runs + ' runs');
    else {
        ok(name + ': its own 6 runs, then the bench', saw && R.runs === 6 && R.con && R.con.done, R.runs + ' runs, ' + (R.con ? Object.keys(R.con.sizes).join(' ') + ' ' + R.con.err.join(' | ') : 'none'));
        ok(name + ': the results on the card', left ? /1920 × 1080/.test(R.card) && !/3840/.test(R.card) : /1920 × 1080/.test(R.card) && /3840 × 2160/.test(R.card));
        if (left) ok('the size that ended it is not tried again', !R.con.sizes['2560x1440'] && R.con.err.some(e => /not tried again/.test(e)));
    }
    ok(name + ': the game goes on', await q.evaluate(async () => { const a = SK.world.time, d = SK.stats.fps; await new Promise(r => setTimeout(r, 1500)); return SK.stats.fps > 5; }) && !E.length, E.slice(0, 3).join(' | '));
    await q.screenshot({ path: path.join(OUT, 'card-' + kind + (left ? '-cut' : '') + '.png') }); await cx.close();
}
console.log(failed ? failed + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(failed ? 1 : 0);
