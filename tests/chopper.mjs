// 0.21.0 (the owner: "add a small helicopter that can be driven by the player and add it to dev mode to spawn for tests"):
// spawned from the developer list; he walks to it, climbs in, the rotor spools up; a controller flies it (climb, forward,
// turn, views, sink, land, get out) and so does the remote (▲, CH + / CH -, OK); buildings stop it; its two recordings play
// and are under 2 MB. Screenshots. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/chopper.mjs <out folder>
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
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const errors = [];
const sizes = ['assets/audio/loop/fly_idle.ogg', 'assets/audio/loop/fly_run.ogg', 'assets/heli/light.bin'].map(f => fs.statSync(path.join(ROOT, f)).size);
check('sounds under 2 MB', sizes[0] < 2e6 && sizes[1] < 2e6, sizes.join(' ') + ' B (the last: the model)');
async function open(fake, extra) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    if (fake) await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear${extra || ''}`);
    await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await settle(page);
    await page.mouse.click(640, 360);
    await page.evaluate(() => { const K = window.SK, P = K.world.tour.path, a = P[3], b = P[6]; K.world.noTraffic = true; K.talk.first = 1e9; K.walkTo(a[0], a[2], Math.atan2(b[0] - a[0], b[2] - a[2])); });
    await page.waitForTimeout(1500); await settle(page);
    return { page, ctx };
}
const settle = (page) => page.waitForFunction(() => !window.SK.streamingBusy() && !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
const st = (page) => page.evaluate(() => { const K = window.SK, C = K.chop; return { cam: K.cam(), y: +(C.y - K.heightAt(C.x, C.z)).toFixed(1), x: +C.x.toFixed(1), z: +C.z.toFixed(1), h: +C.h.toFixed(2), v: Math.round(Math.hypot(C.vx, C.vz) * 3.6), rpm: +C.rpm.toFixed(2), ground: C.ground, hp: Math.round(C.hp), view: C.view }; });
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const until = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { polling: 200, timeout: ms || 40000 }).then(() => true).catch(() => false);
const wait = (page, ms) => page.waitForTimeout(ms);
{
    const { page, ctx } = await open(true);
    const ready = await page.evaluate(() => [window.SK.CHOP.ready, window.SK.CHOP.err]);
    check('the model loaded', ready[0], ready[1]);
    await page.evaluate(() => { const K = window.SK; K.spawnVehicle(K.SPAWN.findIndex(s => s[0] === 'heli')); });
    await wait(page, 800);
    const sp = await page.evaluate(() => ({ on: window.SK.chop.on, d: Math.hypot(window.SK.chop.x - window.SK.player.x, window.SK.chop.z - window.SK.player.z) }));
    check('developer spawn: it stands near him', sp.on && sp.d < 20, 'at ' + sp.d.toFixed(1) + ' m');
    await shot(page, '01-spawned');
    await page.evaluate(() => { const K = window.SK, C = K.chop; const h = K.player.h; K.walkTo(C.x - Math.sin(h) * 5, C.z - Math.cos(h) * 5, h); });
    await wait(page, 1200); await settle(page);
    const prompt = await page.evaluate(() => (document.querySelector('#hud .prompt') || {}).textContent);
    check('the prompt by it', /helicopter/i.test(prompt || ''), prompt);
    await shot(page, '02-beside');
    const press = async (i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await wait(page, ms || 200); await page.evaluate((i) => window.__press(i, false), i); await wait(page, 200); };
    const axes = (a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
    await press(0);
    let s = await st(page);
    check('A: he climbs in', s.cam === 7, JSON.stringify(s));
    await wait(page, 1500); await shot(page, '03-spooling');
    await until(page, () => window.SK.chop.rpm > 0.99, null, 15000);
    s = await st(page);
    check('rotor up, still on the ground', s.rpm > 0.99 && s.ground && s.y < 0.8, JSON.stringify(s));
    const g1 = await page.evaluate(() => [window.SK.snd.loop.fly_idle ? window.SK.snd.loop.fly_idle.gain.value : -1, window.SK.snd.loop.fly_run ? window.SK.snd.loop.fly_run.gain.value : -1]);
    await page.evaluate(() => window.__press(7, true)); await until(page, () => window.SK.chop.y - window.SK.heightAt(window.SK.chop.x, window.SK.chop.z) > 38); await page.evaluate(() => window.__press(7, false));
    await wait(page, 2500); await settle(page);
    s = await st(page);
    check('gas: it climbs, then hovers', s.y > 35 && s.y < 55 && !s.ground && s.v < 4, JSON.stringify(s));
    const g2 = await page.evaluate(() => [window.SK.snd.loop.fly_idle.gain.value, window.SK.snd.loop.fly_run.gain.value]);
    check('its sound: ground, then flight', g1[0] > 0.3 && g2[1] > 0.5 && g2[0] < 0.2, 'ground ' + g1.map(v => v.toFixed(2)) + ' air ' + g2.map(v => v.toFixed(2)));
    await shot(page, '04-hover');
    const a = await st(page);
    await axes([0, -1, 0, 0]); await wait(page, 3000); await shot(page, '05-forward'); const b = await st(page);
    check('stick forward: it flies', Math.hypot(b.x - a.x, b.z - a.z) > 30 && b.v > 60, Math.hypot(b.x - a.x, b.z - a.z).toFixed(0) + ' m, ' + b.v + ' km/h');
    await axes([0.8, -0.6, 0, 0]); await wait(page, 2000); await shot(page, '06-turn'); const c = await st(page);
    let dh = c.h - b.h; dh -= Math.round(dh / 6.283185) * 6.283185;
    check('stick right: it turns right', dh < -0.8, dh.toFixed(2) + ' rad');
    await axes([0, 0, 0, 0]); await wait(page, 3500);
    s = await st(page);
    check('stick let go: it stops', s.v < 8, s.v + ' km/h');
    await axes([0, 0, 1, 0]); await wait(page, 1200); await shot(page, '07-look-side'); await axes([0, 0, 0, 0]); await wait(page, 800);
    const cam = await page.evaluate(() => window.SK.chop.view);
    await page.evaluate(() => { window.SK.chop.view = 1; }); await wait(page, 1500); await shot(page, '08-view-far');
    await page.evaluate(() => { window.SK.chop.view = 2; }); await wait(page, 800); await shot(page, '09-view-nose');
    await page.evaluate(() => { window.SK.chop.view = 0; });
    await page.evaluate(() => window.SK.setTod ? window.SK.setTod(2) : 0); await wait(page, 1500); await shot(page, '10-night');
    await page.evaluate(() => window.SK.setTod ? window.SK.setTod(0) : 0);
    // a building in its way, at roof height and below: stopped
    const hit = await page.evaluate(async () => {
        const K = window.SK, C = K.chop; let best = null;
        for (const ch of K.world.chunks) for (const L of ch.lots) { const top = L.y + 5.3 + (L.n - 1) * 3.1, cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2; if (L.n >= 5 && L.x1 - L.x0 > 12 && L.z1 - L.z0 > 12 && K.insideBuilding(cx, L.y + 6, cz)) { const d = Math.hypot(cx - C.x, cz - C.z); if (!best || d < best.d) best = { d, cx, cz, y: L.y + 7, x0: L.x0, top }; } }
        if (!best) return { none: true };
        let x = best.x0 - 14; while (K.insideBuilding(x, best.y, best.cz) && x > best.x0 - 60) x -= 4;
        C.x = x; C.z = best.cz; C.y = best.y; C.h = Math.PI / 2; C.vx = 14; C.vz = 0; C.vy = 0; C.ground = false; C.hp = 100;
        let inside = false; const t0 = performance.now();
        while (performance.now() - t0 < 3000) { await new Promise(r => requestAnimationFrame(r)); if (K.insideBuilding(C.x, C.y + 0.6, C.z)) inside = true; }
        return { inside, hp: Math.round(C.hp), x: C.x, wall: best.x0 };
    });
    await shot(page, '11-against-building');
    check('a building stops it', !hit.none && !hit.inside && hit.hp < 100, JSON.stringify(hit));
    // back over the street and down
    await page.evaluate(() => { const K = window.SK, C = K.chop, P = K.world.tour.path, p = P[4], q = P[6]; C.x = p[0]; C.z = p[2]; C.y = K.heightAt(p[0], p[2]) + 18; C.h = Math.atan2(q[0] - p[0], q[2] - p[2]); C.vx = C.vy = C.vz = 0; C.ground = false; C.camInit = false; });
    await wait(page, 1500); await settle(page);
    await press(0);
    check('no getting out in the air', (await st(page)).cam === 7, '');
    await page.evaluate(() => window.__press(6, true)); const down = await until(page, () => window.SK.chop.ground, null, 20000); await page.evaluate(() => window.__press(6, false));
    await wait(page, 1000); s = await st(page);
    check('brake: down onto the ground', down && s.ground && s.y < 1.5, JSON.stringify(s));
    await shot(page, '12-landed');
    await press(0); await wait(page, 600);
    s = await st(page);
    check('A on the ground: he gets out', s.cam === 5, JSON.stringify(s));
    await shot(page, '13-out');
    await wait(page, 7500); s = await st(page);
    check('the rotor runs down', s.rpm < 0.05, 'rpm ' + s.rpm);
    await ctx.close();
}
{   // the TV remote
    const { page, ctx } = await open(false);
    await page.evaluate(() => { const K = window.SK; K.spawnChopper(); });
    await wait(page, 500);
    await page.evaluate(() => { const K = window.SK, C = K.chop, h = K.player.h; K.walkTo(C.x - Math.sin(h) * 5, C.z - Math.cos(h) * 5, h); });
    await wait(page, 1000); await settle(page);
    await page.keyboard.press('Enter'); await wait(page, 4000);
    let s = await st(page);
    check('remote: OK climbs in', s.cam === 7, JSON.stringify(s));
    await page.evaluate(() => { window.SK.input('pageUp'); window.SK.input('pageUp'); }); await wait(page, 7000);   // (CH + / CH -: sent as My PC sends them; a browser's keyboard has none)
    s = await st(page);
    check('remote: CH + twice climbs ~24 m', s.y > 16 && s.y < 34, JSON.stringify(s));
    const a = s; await page.keyboard.down('ArrowUp'); await wait(page, 2500); await page.keyboard.up('ArrowUp'); const b = await st(page);
    check('remote: up flies forward', Math.hypot(b.x - a.x, b.z - a.z) > 15, Math.hypot(b.x - a.x, b.z - a.z).toFixed(0) + ' m');
    await shot(page, '14-remote');
    await page.evaluate(() => { const K = window.SK, C = K.chop, P = K.world.tour.path; C.x = P[4][0]; C.z = P[4][2]; C.y = K.heightAt(C.x, C.z) + 25; C.vx = C.vz = C.vy = 0; C.ground = false; });   // (over the street again: he may be over a roof)
    await wait(page, 1500); const c = await st(page);
    await page.evaluate(() => window.SK.input('pageDown')); await wait(page, 4000);
    s = await st(page);
    check('remote: CH - sinks', s.y < c.y - 8, c.y + ' -> ' + s.y);
    await ctx.close();
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
