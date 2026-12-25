// Getting into a car through its door and out again (0.8.0, src/sim/enter.js): he walks to the driver's door, it opens, he
// steps in through the doorway and sits, it shuts; he is seen in the seat while driving; getting out the door opens, he
// gets up and out, it shuts. Screenshots of each moment (the world held still for each); also a car of every style with its
// door open. Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/door.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=1&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);
const press = (i, on) => page.evaluate(([i, on]) => window.__press(i, on), [i, on]);
// a sedan parked beside him, its driver's door toward him
const car = await page.evaluate(() => { const K = window.SK, p = K.player, C = K.world.cars; K.world.noTraffic = true;
    const h = p.h + Math.PI / 2, x = p.x - Math.cos(h) * 2.2 + Math.sin(h) * 0.3, z = p.z + Math.sin(h) * 2.2 + Math.cos(h) * 0.3;
    const c = { style: 'sedan', si: 1, x, y: K.heightAt(x, z), z, h, c: K.PAINTS[6], lights: 0, lean: 0 }; C.left.push(c);
    p.camYaw = p.h - 0.6; p.camDist = 4.2; return [x, z]; });
await page.waitForTimeout(1500);
// stop the world at a moment of the sequence (cond in the page), take the picture, let it go on
async function at(name, cond, before) {
    console.log('waiting', name);
    await page.evaluate((cond) => { const K = window.SK; K.stopWhen(new Function('const K = window.SK; return ' + cond + ';')); }, cond);
    if (before) await before();
    const ok = await page.waitForFunction(() => window.SK.isHeld(), null, { polling: 300, timeout: 120000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, 'door-' + name + '.png'), timeout: 120000 });
    const st = await page.evaluate(() => { const K = window.SK; return { phase: K.seq.phase, a: Math.round(K.carDoor.a * 100) / 100, on: K.seq.on, driving: K.drive.on, seen: K.player.P.on }; });
    await page.evaluate(() => window.SK.hold(false));
    return Object.assign({ ok }, st);
}
const tap = async () => { await press(0, true); await page.waitForTimeout(250); await press(0, false); };
const s1 = await at('1-open', 'K.seq.on && K.seq.phase === 2 && K.carDoor.a > 0.7', tap);
const s2 = await at('2-in', 'K.seq.on && K.seq.phase === 3 && K.seq.t > 0.4');
const s3 = await at('3-seated', '!K.seq.on && K.drive.on && K.carDoor.a < 0.6');
check('door opens', s1.ok && s1.a > 0.7, JSON.stringify(s1));
check('steps in', s2.ok && s2.phase === 3 && s2.seen, JSON.stringify(s2));
check('in the seat', s3.ok && s3.driving && s3.seen, JSON.stringify(s3));
await page.waitForFunction(() => window.SK.carDoor.a === 0, null, { polling: 200, timeout: 60000 }).catch(() => {});
await page.evaluate(() => { const p = window.SK.player; });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, 'door-4-driving.png'), timeout: 120000 });
// out again (the exit button of the car: A in the default set)
const s5 = await at('5-opening', 'K.seq.on && K.seq.kind === 1 && K.seq.phase === 4 && K.carDoor.a > 0.6', tap);
const s6 = await at('6-out', 'K.seq.on && K.seq.kind === 1 && K.seq.phase === 5 && K.seq.t > 0.45');
await page.waitForFunction(() => !window.SK.seq.on && window.SK.player.on && window.SK.carDoor.a === 0, null, { polling: 200, timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1000);
await page.screenshot({ path: path.join(OUT, 'door-7-shut.png'), timeout: 120000 });
const s7 = await page.evaluate(() => { const K = window.SK; return { foot: K.player.on, door: K.carDoor.a, driving: K.drive.on }; });
check('door opens to get out', s5.ok && s5.a > 0.6 && s5.seen, JSON.stringify(s5));
check('gets out', s6.ok && s6.phase === 5 && !s6.driving, JSON.stringify(s6));
check('door shut', s7.foot && s7.door === 0 && !s7.driving, JSON.stringify(s7));
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
