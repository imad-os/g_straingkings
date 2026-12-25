// 0.16.4 (the owner's recordings): a message's banner plays the chosen notification sound, a call rings with the chosen
// ringtone until it is answered, Settings in the phone switch both (each heard once), a parked car hit sets off its alarm
// (three cars in five have one) which fades with the distance. Sound on (no ?nosound): SK.snd.log lists what played.
// Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/sounds.mjs <out folder>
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
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.mouse.click(640, 360);                                     // (a gesture: the browser lets the sound start)
await page.waitForFunction(() => window.SK.snd.ctx && window.SK.snd.buf.ring_1 && window.SK.snd.buf.car_alarm, null, { polling: 500, timeout: 60000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.talk.first = 1e9; K.snd.log = []; });
const loaded = await page.evaluate(() => ['ring_1', 'ring_2', 'note_1', 'note_2', 'car_alarm'].map(n => n + ':' + (window.SK.snd.buf[n] ? Math.round(window.SK.snd.buf[n].duration * 10) / 10 : 'none')));
check('the five recordings loaded', !loaded.some(s => /none/.test(s)), loaded.join(' '));
// a message: the notification sound
await page.evaluate(() => { const K = window.SK; K.snd.log = []; K.wuAdd('salma', { k: 'rl_text', p: 0, m: K.clock.min }); });
await page.evaluate(() => window.SK.notifyNow && window.SK.notifyNow());
await page.waitForTimeout(1500);
let log = await page.evaluate(() => window.SK.snd.log.slice());
check('a message: its sound', log.includes('note_1'), log.join(','));
// a call: the ringtone while it rings, none after it is answered
await page.evaluate(() => { const K = window.SK; K.snd.log = []; K.wuCall('salma', 0, 30); });
await page.waitForTimeout(2500);
log = await page.evaluate(() => window.SK.snd.log.slice());
const ringing = log.includes('ring_1');
await page.screenshot({ path: path.join(OUT, '01-call-ringing.png') });
await page.evaluate(() => { window.SK.wu.call = null; }); await page.waitForTimeout(800);
const after = await page.evaluate(() => window.SK.ringOn());
check('a call: the ringtone, stopped after', ringing && !after, log.join(',') + ' · ringing after: ' + after);
// Settings in the phone: ringtone 2, message sound 2 (each heard once)
await page.evaluate(() => { const K = window.SK; K.snd.log = []; K.openAppId('settings'); });
await page.waitForTimeout(600);
const rows = await page.evaluate(() => [...document.querySelectorAll('.ph-row .tx b')].map(e => e.textContent));
await page.evaluate(() => { const K = window.SK; K.phone.ring = 0; K.phone.tone = 0; });
for (const want of ['Ringtone', 'Message sound']) {
    for (let i = 0; i < 12; i++) { const f = await page.evaluate(() => (document.querySelector('.ph-row.f .tx b') || {}).textContent || ''); if (f === want) break; await page.evaluate(() => window.SK.phoneInput('down')); await page.waitForTimeout(120); }
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700);
}
await page.screenshot({ path: path.join(OUT, '02-phone-settings.png') });
log = await page.evaluate(() => window.SK.snd.log.slice());
const set = await page.evaluate(() => [window.SK.phone.ring, window.SK.phone.tone]);
check('Settings: ringtone 2, sound 2', rows.includes('Ringtone') && rows.includes('Message sound') && set[0] === 1 && set[1] === 1 && log.includes('ring_2') && log.includes('note_2'), JSON.stringify(set) + ' ' + log.join(','));
await page.evaluate(() => window.SK.openPhone(false));
// a parked car hit: its alarm (three in five), loud near, quiet far
const al = await page.evaluate(async () => { const K = window.SK, L = K.world.cars.parked.filter(c => c.on && ((((c.x * 7 + c.z * 3) | 0) % 5 + 5) % 5) < 3);
    if (!L.length) return { none: true }; const c = L[0]; K.walkTo(c.x + 4, c.z, 0); await new Promise(r => setTimeout(r, 1500)); K.snd.log = []; K.carDamage(c, 5);
    await new Promise(r => setTimeout(r, 1500)); return { log: K.snd.log.slice(), on: K.alarmOn(), x: c.x, z: c.z }; });
await page.screenshot({ path: path.join(OUT, '03-car-alarm.png') });
check('a parked car hit: its alarm', !al.none && al.log.includes('car_alarm') && al.on, JSON.stringify(al));
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
