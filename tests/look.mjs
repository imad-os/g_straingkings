// Opens the game in Chromium (standalone, SDK from a local copy) and saves screenshots of each camera, time and place (the
// medina, the corniche, a park, the test car), then checks the menu + Measure and send and the benchmark.
//   SDK=/path/to/mypc-sdk.js node tests/look.mjs <out folder> [shot names...]      (on the machine's own chip; SWIFT=1: on the processor, where there is no chip)
// Fails on page errors or when the game never becomes ready. SwiftShader (no GPU) is slow: frame rates mean nothing here.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const ONLY = process.argv.slice(3);
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const gpu = !process.env.SWIFT;
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: gpu ? ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] :
    ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SHOTS = [
    ['drive-day', 'dev&cam=0&tod=0&gfx=0&res=0', 6000], ['drive-sunset', 'dev&cam=0&tod=1&gfx=0&res=0', 4000], ['drive-night', 'dev&cam=0&tod=2&gfx=0&res=0', 4000],
    ['view-place', 'dev&cam=2&tod=0&gfx=0&res=0', 3000], ['performance-day', 'dev&cam=0&tod=0&gfx=2&res=3', 4000], ['auto-res', 'dev&cam=0&tod=0&gfx=0', 6000],
    ['ultra-day', 'dev&cam=0&tod=0&gfx=3&opt=fps:30&res=1280', 6000],      // Ultra detail; 1080p is too slow without a GPU
    ['people-close', 'dev&lineup=walk&gfx=0&res=0', 2000], ['people-night', 'dev&lineup=talk&tod=2&gfx=0&res=0', 4000],
    // 0.3.0: the medina's lanes, its roofs, the corniche and the sea, a park, a dense neighbourhood, the test car, night lanes
    ['medina-lane', 'dev&at=60,-641,1.7,999&gfx=0&res=0', 5000], ['medina-roofs', 'dev&at=-30,-780,80,135&gfx=2&res=3', 4000],
    ['corniche-sea', 'dev&at=1250,150,25,30&gfx=2&res=3', 4000], ['park', 'dev&at=-882,-950,18,60&gfx=2&res=3', 4000],
    ['bni-makada', 'dev&at=-645,3282,1.7,999&gfx=2&res=3', 4000], ['test-car', 'dev&car&gfx=2&res=3', 4000],
    ['medina-night', 'dev&at=60,-641,1.7,1000&tod=2&gfx=2&res=3', 4000]
];
let fails = 0;
{   // warm-up: the first page of a fresh headless browser sometimes never paints for screenshots (the game runs: checked
    // over DevTools); a light page first, then the real shots
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    await page.goto(`http://localhost:${server.address().port}/index.html?gfx=2&res=5`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 }).catch(() => {});
    await page.close();
}
for (const [name, q, wait] of SHOTS) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 300)); });
    const t0 = Date.now();
    // (0.85.0: nodesync, but for the two that show the speed: about one picture in twelve of the low-latency canvas is a half-drawn frame, with no sky, cars, people or glass)
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}${name === 'performance-day' || name === 'auto-res' ? '' : '&nodesync'}`);
    try { await page.waitForFunction(() => !!document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 }); }   // timer polling: very slow frames (no GPU) stall rAF polling
    catch (e) { console.log('FAIL', name, 'never ready', errors.slice(0, 5).join(' | ')); fails++; await page.close(); continue; }
    const loadS = ((Date.now() - t0) / 1000).toFixed(1);
    await page.waitForTimeout(wait);
    try { await page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 120000 }); }
    catch (e) { await page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 120000 }).catch(() => { errors.push('screenshot: ' + e.message.split('\n')[0]); }); }
    const stat = await page.textContent('#hud .stat').catch(() => '');
    const real = errors.filter(e => !/GPU stall|WebGL: too many errors|Automatic fallback/.test(e));
    const ppl = await page.evaluate(() => window.SK ? window.SK.crowd.drawn : -1);      // people drawn in the last frame (dev only)
    const noPeople = (name === 'drive-day' || name.startsWith('people')) && ppl < 1;
    console.log((real.length || noPeople ? 'FAIL ' : 'ok   ') + name.padEnd(16) + ' ready in ' + loadS + ' s  ' + stat + (ppl >= 0 ? '  · ' + ppl + ' people' : '') + (real.length ? '  ' + real.slice(0, 3).join(' | ') : ''));
    if (real.length || noPeople) fails++;
    await page.close();
}
// the menu (OK on the remote = Enter here) and "Measure and send" with 2-second runs
if (!ONLY.length || ONLY.includes('menu')) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&bench=2&res=3&gfx=0`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 });   // timer polling: very slow frames (no GPU) stall rAF polling
    await page.waitForFunction(() => window.SK && !window.SK.LOAD.on, null, { polling: 500, timeout: 120000 }).catch(() => {});   // (0.12.0: nothing pressed goes through the loading screen)
    await page.waitForTimeout(500);
    await page.keyboard.press('Enter');                                                          // OK: the menu
    await page.waitForFunction(() => !!document.querySelector('.gm.on .gm-item.f'), null, { polling: 250, timeout: 20000 });
    // 0.48.0: every menu on one layout; rows found by their names (they were moved and renamed over time)
    const focusTxt = () => page.textContent('.gm-item.f');
    const goRow = async (re) => { for (let k = 0; k < 40 && !re.test(await focusTxt()); k++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(60); } };
    await goRow(/Developer tools/); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    await goRow(/Teleport/); await page.keyboard.press('Enter'); await page.waitForTimeout(300);   // Teleport: its screen
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight');             // the next place, rooftops
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'menu-goto.png') });
    const went = await page.$$eval('.gm-chip.on', a => a.map(e => e.textContent).join());
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);                        // Back: Developer tools
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);                        // Back: the pause menu (on Developer tools)
    await goRow(/^Settings/); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    await goRow(/^Graphics/); await page.keyboard.press('Enter'); await page.waitForTimeout(300);   // the graphics page
    await goRow(/Quality preset/); await page.keyboard.press('ArrowLeft');                       // Detailed -> Light
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, 'menu-main.png') });
    const g = await focusTxt();
    await goRow(/Frame rate/); await page.keyboard.press('ArrowRight');                          // 30 -> 60
    await goRow(/Resolution/); await page.keyboard.press('ArrowRight');                          // automatic -> 768x432
    await goRow(/Sun shadows/);                                                                  // (described on the right)
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, 'menu.png') });
    const set = await page.$$eval('.gm-list .gm-item', a => a.map(e => e.textContent));
    const cards = set.find(x => /Quality preset/.test(x)) || '';
    const setOk = /Light/.test(cards) && set.some(x => /Frame rate.*60 FPS/.test(x)) && set.some(x => /Resolution.*768/.test(x)) && set.length >= 10;
    await page.keyboard.press('Escape');                                                         // Back: Settings (saved)
    await page.waitForTimeout(300);
    const back = await focusTxt();
    const S = await page.evaluate(() => ({ fps: window.SK.S.fps, res: window.SK.S.res, preset: window.SK.S.preset }));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);                        // the pause menu (on Settings)
    await goRow(/Developer tools/); await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    await goRow(/measure/i);                                                                     // Measure & send
    await page.keyboard.press('Enter');
    const runs = await page.waitForFunction(() => window.SK_BENCH && window.SK_BENCH.length === 17 ? window.SK_BENCH : null, null, { timeout: 900000 }).then(h => h.jsonValue()).catch(() => null);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'measured.png') });
    const toastText = await page.textContent('#hud .toast');
    const ok = runs && runs.every(r => r.fps > 0) && !errors.length && /Light/.test(g) && /Rooftops/.test(went) && setOk && /Graphics/i.test(back) && S.fps === 60 && S.res === 768 && S.preset === 0;
    console.log((ok ? 'ok   ' : 'FAIL ') + 'menu + measure  ' + g + '  |  ' + cards + ' / ' + set.join(' / ') + '  |  went: ' + went + '  |  back: ' + back + ' ' + JSON.stringify(S) + '  |  ' + (runs ? runs.map(r => r.mode + '/' + r.tod + (r.cut ? '[' + r.cut + ']' : '') + ' ' + r.fps + 'fps ' + r.res + ' ' + r.cpu + 'ms ' + r.people + 'p').join(', ') : 'no runs') + '  |  ' + toastText + (errors.length ? '  ' + errors.join(' | ') : ''));
    if (!ok) fails++;
    await page.close();
}
// the benchmark (2 s a stretch): the route through Centre-ville, the Medina and the Corniche by day and night, its results card
if (!ONLY.length || ONLY.includes('bench')) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&debug&route=2&gfx=2&res=5`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 });
    const R = await page.waitForFunction(() => window.SK_ROUTE || null, null, { polling: 2000, timeout: 900000 }).then(h => h.jsonValue()).catch(() => null);
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT, 'benchmark.png') });
    const ok = R && R.passes.length === 2 && R.passes.every(p => p.fps > 0 && p.frames > 10) && !errors.length;
    console.log((ok ? 'ok   ' : 'FAIL ') + 'benchmark       ' + (R ? R.passes.map(p => p.tod + ': ' + p.fps + ' fps, 1% ' + p.low + ', worst ' + p.worst + ' ms, ' + p.hitches + ' hitches, ' + p.frames + ' frames').join(' | ') + ' · memory ' + R.heap.join(' -> ') + ' MB' : 'no results') + (errors.length ? '  ' + errors.join(' | ') : ''));
    if (!ok) fails++;
    await page.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
