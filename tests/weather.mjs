// The weather set (0.5.0, src/world/rain.js): clear, cloudy, rain, sea fog and wind, by day on the Corniche (palms, the sea,
// the far city) and the sea fog at night; the sky's colour and how far one sees must differ the right way; the developer
// menu's Weather row changes it with the remote alone. Screenshots of each. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/weather.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(10) + ' ' + info); if (!ok) fails++; }
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&inputlog&fresh&story=3&gfx=2&res=3&tod=0&weather=clear`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(640, 360).catch(() => {});
// the camera: on the Corniche at 6 m, looking along the avenue (palms) toward the bay and the far city
await page.evaluate(() => { window.SK.at(1150, 360, 6); });
await page.waitForTimeout(4000);
// the picture's average colour: the sky (the top band) and the far middle (where the fog shows)
const sample = () => page.evaluate(() => new Promise(res => requestAnimationFrame(() => {
    const c = document.getElementById('c'), g = document.createElement('canvas'); g.width = 64; g.height = 36;
    const x = g.getContext('2d'); x.drawImage(c, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data;
    const band = (y0, y1, x1) => { let r = 0, gg = 0, b = 0, n = 0; for (let y = y0; y < y1; y++) for (let i = 0; i < (x1 || 64); i++) { const o = (y * 64 + i) * 4; r += d[o]; gg += d[o + 1]; b += d[o + 2]; n++; } return [r / n, gg / n, b / n].map(Math.round); };
    // (how much the far city stands out from the sky behind it: the spread of the light in the middle band; 0.16.19 made the clear day itself neutral: its colour tells nothing)
    let s = 0, s2 = 0, m = 0; for (let y = 14; y < 20; y++) for (let i = 0; i < 64; i++) { const o = (y * 64 + i) * 4, l = (d[o] + d[o + 1] + d[o + 2]) / 3; s += l; s2 += l * l; m++; }
    res({ sky: band(8, 22, 28), mid: band(14, 20), con: Math.sqrt(Math.max(0, s2 / m - (s / m) ** 2)) });   // (sky: the left half, clear of the buildings, under the title)
})));
const R = {};
for (const k of ['clear', 'cloudy', 'rain', 'fog', 'wind']) {
    await page.evaluate((k) => { const K = window.SK; K.setWeather(K.KINDS.indexOf(k), true); K.weather.held = true; }, k);
    await page.evaluate(() => window.SK.at(1150, 360, 6, 0.5)); await page.waitForTimeout(2500);   // looking up: the sky
    const up = await sample();
    await page.screenshot({ path: path.join(OUT, 'weather-' + k + '-sky.png'), timeout: 120000 });
    await page.evaluate(() => window.SK.at(1150, 360, 6)); await page.waitForTimeout(2500);        // level: the avenue, the far city
    R[k] = await sample(); R[k].sky = up.sky;
    R[k].w = await page.evaluate(() => { const W = window.SK.weather; return { cloud: +W.cloud.toFixed(2), rain: +W.rain.toFixed(2), fog: +W.fog.toFixed(2), wind: +W.wind.toFixed(2) }; });
    await page.screenshot({ path: path.join(OUT, 'weather-' + k + '.png'), timeout: 120000 });
    console.log('     ' + k.padEnd(7) + ' sky ' + R[k].sky + '  middle ' + R[k].mid + '  ' + JSON.stringify(R[k].w));
}
const sat = (c) => Math.max(...c) - Math.min(...c), lum = (c) => (c[0] + c[1] + c[2]) / 3;
check('clear', sat(R.clear.sky) > 25 && R.clear.sky[2] > R.clear.sky[0], 'a blue sky ' + R.clear.sky);
check('cloudy', sat(R.cloudy.sky) < sat(R.clear.sky) * 0.6 && lum(R.cloudy.mid) < lum(R.clear.mid), 'a grey sky ' + R.cloudy.sky + ' (clear ' + R.clear.sky + '), the street darker ' + R.cloudy.mid + ' (' + R.clear.mid + ')');
check('rain', R.rain.w.rain > 0.5 && sat(R.rain.sky) < sat(R.clear.sky) * 0.6, 'raining ' + R.rain.w.rain + ', a grey sky ' + R.rain.sky);
check('fog', R.fog.w.fog > 0.8 && R.fog.con < R.clear.con * 0.7 && lum(R.fog.mid) > lum(R.clear.mid) * 0.9 && sat(R.fog.sky) < 20, 'the far city pale: its contrast ' + R.fog.con.toFixed(1) + ' (clear ' + R.clear.con.toFixed(1) + '), middle ' + R.fog.mid + ' (' + R.clear.mid + '), sky ' + R.fog.sky);
check('wind', R.wind.w.wind > 0.9, 'wind ' + R.wind.w.wind);
// the sea fog at night
await page.evaluate(() => { const K = window.SK; K.setTod(2); K.setWeather(3, true); });
await page.waitForTimeout(4000);
await page.screenshot({ path: path.join(OUT, 'weather-fog-night.png'), timeout: 120000 });
// the developer menu: OK opens it, Developer tools, down to Weather, ▶ = the next kind (with the remote's keys)
await page.evaluate(() => { const K = window.SK; K.setTod(0); K.setWeather(0, true); K.at(1150, 360, 6); });   // (the free camera: OK opens the menu)
await page.waitForTimeout(2500);
await page.keyboard.press('Enter');
const opened = await page.waitForFunction(() => !!document.querySelector('.gm.on .gm-item.f'), null, { polling: 250, timeout: 20000 }).then(() => true).catch(() => false);
if (!opened) console.log('  inputs:', JSON.stringify(await page.evaluate(() => (window.SK_INPUT || []).slice(-6))), await page.evaluate(() => window.SK.cam()));
const goRow = async (re) => { for (let k = 0; k < 30 && !re.test(await page.textContent('.gm-item.f')); k++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(80); } };   // (0.48.0: rows by name)
await goRow(/Developer tools/); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
await goRow(/^Weather/);
const row0 = await page.textContent('.gm-item.f');
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500);
const row1 = await page.textContent('.gm-item.f'), kind = await page.evaluate(() => window.SK.weather.kind);
await page.screenshot({ path: path.join(OUT, 'weather-menu.png'), timeout: 120000 });
check('menu', /Weather/.test(row0) && /Clear/.test(row0) && /Cloudy/.test(row1) && kind === 1, '"' + row0 + '" -> "' + row1 + '"');
check('page', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
