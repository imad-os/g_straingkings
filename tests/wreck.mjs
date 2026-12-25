// Vehicle condition (0.7.1, src/sim/drive.js damageCar + src/sim/wreck.js): a car driven into a wall loses points, at 45 % it
// steams and pulls less, at 15 % it smokes and coughs, at 0 % it burns (the engine dead, a warning); he gets out, it burns on
// and the tank goes (a fireball, a pool of fire, he is hurt close by, a burnt-out shell left); a car that goes up with him
// inside kills him and its shell stays; a new car is whole again. Screenshots of each.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/wreck.mjs <out folder>   (TOD=2: at night)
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=1&gfx=2&res=5&tod=${process.env.TOD || 0}&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);
const press = (i, on) => page.evaluate(([i, on]) => window.__press(i, on), [i, on]);
const hold = async (i, ms) => { await press(i, true); await page.waitForTimeout(ms); await press(i, false); await page.waitForTimeout(300); };
const shot = (n) => page.screenshot({ path: path.join(OUT, 'wreck-' + n + '.png'), timeout: 120000 });
const st = () => page.evaluate(() => { const K = window.SK, d = K.drive, c = document.querySelector('#hud .speed .cond');
    let smoke = 0, flame = 0; for (let i = 0; i < K.fx.n; i++) { const dx = K.fx.x[i] - d.veh.px, dz = K.fx.z[i] - d.veh.pz; if (dx * dx + dz * dz < 64) { if (K.fx.kind[i] === 1) smoke++; else if (K.fx.kind[i] === 0) flame++; } }
    return { hp: Math.round(d.hp * 10) / 10, on: d.on, thr: d.veh.input.throttle, cut: !!d.veh.fuelCut, cls: c ? c.className : '', w: c ? c.querySelector('i').style.width : '', smoke, flame, fireT: d.fireT }; });
// 1. a car on the street where he stands, the bar full
await page.evaluate(() => { const K = window.SK, p = K.player; K.world.noTraffic = true; K.drv(p.x, p.z, p.h); });
await page.waitForTimeout(2500);
let s = await st();
check('fresh car', s.on && s.hp === 100 && /cond/.test(s.cls), JSON.stringify(s));
// 2. into a wall at ~45 km/h: the knock takes points off
const hit = await page.evaluate(() => { const K = window.SK, v = K.drive.veh; let best = 1e9, bx = 0, bz = 0;
    for (const ch of K.world.chunks) { const dx = ch.cx - v.px, dz = ch.cz - v.pz; if (dx * dx + dz * dz > 120 * 120) continue;
        for (const L of ch.lots) { const p = L.p; for (let i = 0; i < p.length; i += 2) { const d = (p[i] - v.px) ** 2 + (p[i + 1] - v.pz) ** 2; if (d < best) { best = d; bx = p[i]; bz = p[i + 1]; } } } }
    const dx = bx - v.px, dz = bz - v.pz, d = Math.sqrt(dx * dx + dz * dz);
    K.carHit = () => { v.vx = dx / d * 12.5; v.vz = dz / d * 12.5; };
    K.carHit(); return Math.round(d * 10) / 10; });
for (let i = 0; i < 40 && (await st()).hp === 100; i++) { await page.waitForTimeout(1000); await page.evaluate(() => window.SK.carHit()); }
await page.waitForTimeout(1500);
s = await st();
check('crash damage', s.hp < 100 && s.hp > 0, 'wall ' + hit + ' m away, condition ' + s.hp + ' (' + s.w + ')');
await shot('1-crash');
// 3. 50 %: steam, the bar amber; the pedal held: the engine gives less
const fresh = (hp) => page.evaluate((hp) => { const K = window.SK, p = K.player; K.drv(p.x, p.z, p.h); K.setCondition(hp); }, hp);
await fresh(45); await page.waitForTimeout(1000);
await press(7, true); await page.waitForTimeout(2500);
s = await st(); await press(7, false);
check('worn 45', s.smoke > 0 && /mid/.test(s.cls) && s.thr < 0.85 && s.thr > 0.3, JSON.stringify(s));
await shot('2-steam');
// 4. 15 %: thick smoke, the bar red and pulsing, the engine coughing
await fresh(15); await page.waitForTimeout(1000);
await press(7, true); await page.waitForTimeout(3000);
s = await st(); await press(7, false);
check('smoking 15', s.smoke > 3 && /low/.test(s.cls) && s.thr < 0.6, JSON.stringify(s));
await shot('3-smoke');
// 5. 0 %: on fire, the engine dead, the warning
await fresh(5); await page.waitForTimeout(500); await page.evaluate(() => window.SK.damageCar(50));
const toast = await page.waitForFunction(() => { const e = document.querySelector('#hud .toast'); return e && e.style.display !== 'none' && /fire/i.test(e.textContent) ? e.textContent : ''; }, null, { polling: 200, timeout: 90000 }).then(h => h.jsonValue()).catch(() => '');
await page.waitForTimeout(1500);
s = await st();
check('on fire', s.hp === 0 && s.cut && s.flame > 3 && /fire/.test(s.cls) && /fire/i.test(toast), JSON.stringify(s) + ' "' + toast + '"');
await shot('4-fire');
// 6. he gets out: it burns on where he left it, then the tank goes; he is hurt (close by), the shell cannot be taken
await page.evaluate(() => { window.SK.drive.fireT = 0; });
await hold(0, 200); await page.waitForTimeout(3000);
const out = await page.evaluate(() => { const K = window.SK, r = K.wreck.rec; return { foot: K.player.on, rec: !!r, burning: r ? r.fireT : -1 }; });
check('got out', out.foot && out.rec, JSON.stringify(out));
await shot('5-burning');
const hp0 = await page.evaluate(() => { const K = window.SK; K.player.hp = 100; K.player.armour = 0; K.wreck.rec.fireT = 8.6; return K.player.hp; });
await page.waitForTimeout(2500);
const bl = await page.evaluate(() => { const K = window.SK, L = K.world.cars.left, c = L[L.length - 1];
    return { blown: K.wreck.blown, shell: !!(c && c.wreck), dk: c ? c.dk : 0, pool: K.fire.fires.filter(f => f.on).length, hp: Math.round(K.player.hp) };
});
await shot('6-blown');
check('tank goes', bl.blown === 1 && bl.shell && bl.pool > 0 && bl.hp < hp0, JSON.stringify(bl));
await page.waitForTimeout(3000);
await shot('7-shell');
// 7. a second car that blows with him inside: he dies, its shell stays in the street after he is back on his feet
// (the blast was a crime: the police may have come for him; that is over first, then a quiet street)
await page.waitForFunction(() => !window.SK.game.over || (window.SK.game.overT = Math.max(window.SK.game.overT, 11.6), false), null, { polling: 1000, timeout: 300000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK, p = K.player; K.resetPolice(); K.arms.crimes = 0; p.hp = 100; K.drv(p.x, p.z, p.h); });
await page.waitForTimeout(2000);
await page.evaluate(() => { const K = window.SK; K.damageCar(500); K.drive.fireT = 8.7; });
await page.waitForTimeout(2500);
const dead = await page.evaluate(() => ({ over: window.SK.game.over, blown: window.SK.wreck.blown }));
await shot('8-inside');
check('dead inside', dead.over === 'dead' && dead.blown === 2, JSON.stringify(dead));
await page.evaluate(() => { window.SK.game.overT = 11.6; });   // (the hospital card's wait skipped: SwiftShader is slow)
await page.waitForFunction(() => !window.SK.game.over, null, { polling: 1000, timeout: 300000 }).catch(() => {});
const after = await page.evaluate(() => { const K = window.SK; return { foot: K.player.on, shells: K.world.cars.left.filter(c => c.wreck).length, driving: K.drive.on }; });
check('shell left', after.foot && after.shells === 2 && !after.driving, JSON.stringify(after));
// 8. a fresh car: full again
await page.evaluate(() => { const K = window.SK, p = K.player; K.drv(p.x, p.z, p.h); });
await page.waitForTimeout(1500);
s = await st();
check('new car full', s.hp === 100 && !s.cut && s.cls === 'cond', JSON.stringify(s));
// the burnt-out shells, looked at from the street
await page.evaluate(() => { const K = window.SK, c = K.world.cars.left.find(c => c.wreck); K.walkTo(c.x + Math.sin(c.h + 1.2) * 6, c.z + Math.cos(c.h + 1.2) * 6, c.h + 1.2 + Math.PI); });
await page.waitForTimeout(4000);
await shot('9-shells');
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
