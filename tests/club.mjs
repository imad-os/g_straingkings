// Le Phare inside (0.8.1, src/world/interior.js, src/sim/club.js): his club bought, A at its door fades to black and puts him
// inside; the hall by night (the bar, the dance floor and its lights, the DJ under the sign, the booths, the people), walking to
// the office, the safe opens the club's screen, the door takes him back out to the street; by day the club is nearly empty.
// Screenshots of each. Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/club.mjs <out folder>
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    window.__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1, locale: 'en-GB' });
const page = await ctx.newPage();
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=1&gfx=2&res=5&tod=2&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);
const shot = (n) => page.screenshot({ path: path.join(OUT, 'club-' + n + '.png'), timeout: 120000 });
const tap = async (i) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(250); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(300); };
// in the room at local (x, z) facing local heading a, the camera behind him
const at = (x, z, a, dist, pitch) => page.evaluate(([x, z, a, dist, pitch]) => { const K = window.SK, c = K.club, p = K.player;
    K.placePlayer(c.ox + c.ax * x + c.zx * z, c.oz + c.az * x + c.zz * z, c.h + a); p.camYaw = c.h + a; p.camDist = dist || 3.6; p.camPitch = pitch || 0.18; p.camInit = false; }, [x, z, a, dist, pitch]);
// his club, at its door
await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'phare'); K.story.idx = 16; K.shops.owned.phare = true; K.resetPolice(); K.walkTo(S.px - Math.cos(S.h) * 0.2, S.pz + Math.sin(S.h) * 0.2, S.h + Math.PI / 2); });
await page.waitForFunction(() => !!window.SK.SHOPS.find(s => s.id === 'phare').front, null, { polling: 1000, timeout: 240000 }).catch(() => {});
// (0.16.0: the door goes to a real wall once its building is there: to where it is now)
await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'phare'); K.walkTo(S.px, S.pz, S.h + Math.PI); });
await page.waitForTimeout(2000);
const pr0 = await page.evaluate(() => { const e = document.querySelector('#hud .prompt'); return e && e.style.display !== 'none' ? e.textContent : ''; });
await tap(0);
await page.waitForFunction(() => window.SK.room.on && window.SK.inside.fade === 0, null, { polling: 500, timeout: 120000 }).catch(() => {});
const in1 = await page.evaluate(() => { const K = window.SK; return { room: K.room.on, people: K.crowd.extra.filter(P => P.on && P.inRoom).length, y: Math.round(K.player.y - K.club.oy) }; });
await page.waitForTimeout(1500);
await shot('1-entrance');
check('in by night', in1.room && in1.people >= 20 && in1.y === 0, 'prompt "' + pr0 + '" ' + JSON.stringify(in1));
await at(1, 4, 0, 4.2, 0.12); await page.waitForTimeout(2500); await shot('2-dancefloor');
await at(-5.5, 9, -1.2, 3, 0.1); await page.waitForTimeout(2500); await shot('3-bar');
await at(4.5, 9, 0.55, 3.4, 0.15); await page.waitForTimeout(2500); await shot('4-dj');
// walls hold: walking at the back wall from the dance floor stops at it
await at(0.5, 12, 0, 3); await page.evaluate(() => { window.__pad.axes = [0, -1, 0, 0]; window.__pad.timestamp++; }); await page.waitForTimeout(4000); await page.evaluate(() => { window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });   // (the stick: 0.9.1 the D-pad does not walk)
const wall = await page.evaluate(() => { const K = window.SK, c = K.club, dx = K.player.x - c.ox, dz = K.player.z - c.oz; return [dx * c.ax + dz * c.az, dx * c.zx + dz * c.zz].map(v => Math.round(v * 10) / 10); });
check('walls hold', wall[1] < 15.6 && wall[1] > 13, 'he stopped at ' + wall.join(', ') + ' (the DJ riser starts at z 15.5)');
// the office: the safe
await at(7.1, 19, 0, 2.6, 0.25); await page.waitForTimeout(1500);
await at(8, 21.4, 0.3, 2.4, 0.3); await page.waitForTimeout(2000);
const pr1 = await page.evaluate(() => { const e = document.querySelector('#hud .prompt'); return e && e.style.display !== 'none' ? e.textContent : ''; });
await shot('5-office');
await tap(0); await page.waitForTimeout(1200);
const rows = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .l')].map(e => e.textContent));
await shot('6-safe');
check('the safe', /safe/i.test(pr1) && rows.length === 3 && /takings/i.test(rows[0]), 'prompt "' + pr1 + '" rows ' + rows.join(' | '));
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
// out at the door
await at(0, 1.4, Math.PI, 3); await page.waitForTimeout(1500);
const pr2 = await page.evaluate(() => { const e = document.querySelector('#hud .prompt'); return e && e.style.display !== 'none' ? e.textContent : ''; });
await tap(0);
await page.waitForFunction(() => !window.SK.room.on && window.SK.inside.fade === 0, null, { polling: 500, timeout: 120000 }).catch(() => {});
await page.waitForTimeout(2500);
const out = await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'phare'); return { room: K.room.on, d: Math.round(Math.hypot(K.player.x - S.px, K.player.z - S.pz) * 10) / 10, drawnOnly: K.crowd.only }; });
await shot('7-out');
check('back out', /Leave/.test(pr2) && !out.room && out.d < 1 && !out.drawnOnly, 'prompt "' + pr2 + '" ' + JSON.stringify(out));
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
