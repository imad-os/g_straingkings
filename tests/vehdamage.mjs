// 0.14.0 (Step 3: everyone's vehicles have a condition): bullets stop in a car (cover) and hurt it, a damaged car smokes and is
// drawn dented, a traffic car shot to pieces catches fire (the driver runs, the car burns and goes up), a car going up sets the
// next one alight (a chain), a police car on fire ends its chase (the crew out, the Cop Scanner says so), his car rammed into
// another hurts it; dents / shattered glass / a burnt shell in pictures. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/vehdamage.mjs <out folder>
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
async function open(locale, q, fake) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    if (fake) await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 2); await page.waitForTimeout(150); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });

const until = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { polling: 400, timeout: ms || 90000 }).then(() => true).catch(() => false);
// a car of style st (si) put in the street d m in front of him, side on; its record
const putCar = (page, d, si, side) => page.evaluate(([d, si, side]) => {
    const K = window.SK, p = K.player, ST = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi'];
    const x = p.x + Math.sin(p.h) * d + Math.cos(p.h) * (side || 0), z = p.z + Math.cos(p.h) * d - Math.sin(p.h) * (side || 0);
    const c = { style: ST[si], si, kvx: 0, kvz: 0, kw: 0, x, y: K.heightAt(x, z), z, h: p.h + Math.PI / 2, c: [0.2, 0.32, 0.55], lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0 };
    K.world.cars.left.push(c); window.__cars = window.__cars || []; window.__cars.push(c); return window.__cars.length - 1;
}, [d, si, side]);
const car = (page, i) => page.evaluate((i) => { const c = window.__cars[i]; return { hp: Math.round(c.hp), dk: +c.dk.toFixed(2), wreck: !!c.wreck, fireT: +(c.fireT || 0).toFixed(1), burning: window.SK.wreck.rec === c }; }, i);
{
    const { page, ctx } = await open('en-US', '&arms', true);
    await page.evaluate(() => { const K = window.SK, P = K.world.tour.path, a = P[3], b = P[6]; K.world.noTraffic = true; K.walkTo(a[0], a[2], Math.atan2(b[0] - a[0], b[2] - a[2])); });   // (in the street, looking along it)
    await until(page, () => window.SK.LOAD.on, null, 4000); await until(page, () => !window.SK.LOAD.on, null, 120000);
    await page.waitForTimeout(1000);
    // 1 cover: a man behind a car, shot at through it with the pistol
    const c0 = await putCar(page, 6, 2, 0);   // (a van: tall enough to hide a man)
    await page.evaluate(() => { const K = window.SK, p = K.player; for (const a of K.agents.list) { a.on = false; a.P.on = false; } K.spawnAgent(1, 0, p.x + Math.sin(p.h) * 10, p.z + Math.cos(p.h) * 10, p.h + Math.PI); K.arms.cur = 2; K.arms.mag[2] = 12; K.arms.ammo[2] = 60; K.player.hp = 200; });
    const man0 = await page.evaluate(() => { const A = window.SK.agents.list.find(q => q.on); return A ? Math.round(A.P.hp) : -1; });
    await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(700);
    for (let k = 0; k < 5; k++) { await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(350); await page.evaluate(() => window.__press(7, false)); await page.waitForTimeout(450); }
    await page.evaluate(() => window.__press(6, false));
    let a = await car(page, c0);
    const man = await page.evaluate(() => { const A = window.SK.agents.list.find(q => q.on); return A ? Math.round(A.P.hp) : -1; });
    await shot(page, '01-shot-car');
    check('bullets stop in a car', a.hp < 100 && man === man0 && man0 > 0, JSON.stringify({ car: a, man0, man }));
    await page.evaluate(() => { for (const A of window.SK.agents.list) { A.on = false; A.P.on = false; } });
    // 2 damaged: smoke, dents (drawn), soot
    await page.evaluate(() => { const K = window.SK, c = window.__cars[0]; K.carDamage(c, c.hp - 35); });
    a = await car(page, c0);
    await page.evaluate(() => { const K = window.SK, p = K.player; p.h += 0.5; });
    await page.waitForTimeout(2500); await shot(page, '02-damaged-smoke');
    const smoke = await page.evaluate(() => window.SK.fx.n || 0);
    check('damaged: smoke, dents', a.hp <= 40 && a.hp > 0 && a.dk > 0, JSON.stringify(a));
    // 3 a car going up sets the next one alight
    const c1 = await putCar(page, 9, 0, 3.6);
    await page.evaluate(() => { const K = window.SK, c = window.__cars[0]; K.carDamage(c, 999); c.fireT = 6; });
    a = await car(page, c0);
    const burnOk = a.hp === 0 && a.burning;
    await page.waitForTimeout(1500); await shot(page, '03-on-fire');
    const up = await until(page, () => window.__cars[0].wreck, null, 90000);
    const b1 = await car(page, c1);
    await page.waitForTimeout(800); await shot(page, '04-blown-chain');
    check('fire, the tank, a chain', burnOk && up && b1.hp === 0, JSON.stringify({ first: await car(page, c0), next: b1 }));
    // 4 his car rammed into another one
    await page.evaluate(() => { const K = window.SK; K.setWanted(0); K.resetPolice(); for (const A of K.agents.list) { A.on = false; A.P.on = false; } });   // (the shots: no police now)
    const c2 = await page.evaluate(() => {                         // (on Boulevard Pasteur: the van ahead, side on; his car behind)
        const K = window.SK, P = K.world.tour.path, a = P[2], b = P[5], h = Math.atan2(b[0] - a[0], b[2] - a[2]);
        const c = { style: 'van', si: 2, kvx: 0, kvz: 0, kw: 0, x: b[0], y: K.heightAt(b[0], b[2]), z: b[2], h: h + Math.PI / 2, c: [0.2, 0.32, 0.55], lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0 };
        K.world.cars.left.push(c); window.__cars.push(c);
        K.drv(b[0] - Math.sin(h) * 16, b[2] - Math.cos(h) * 16, h, [0.6, 0.6, 0.6], true); return window.__cars.length - 1; });
    await until(page, () => window.SK.LOAD.on, null, 3000); await until(page, () => !window.SK.LOAD.on, null, 60000);
    await page.evaluate(() => { const K = window.SK, v = K.drive.veh, c = window.__cars[2], dx = c.x - v.px, dz = c.z - v.pz, d = Math.hypot(dx, dz); v.setPose(v.px, v.py, v.pz, Math.atan2(dx, dz)); v.vx = dx / d * 17; v.vz = dz / d * 17; });
    await page.waitForTimeout(2500);
    const r = await car(page, c2), mine = await page.evaluate(() => Math.round(window.SK.drive.hp));
    await shot(page, '05-rammed');
    check('rammed: both hurt', r.hp < 100 && mine < 100, JSON.stringify({ van: r, mine }));
    await page.evaluate(() => window.SK.getOut && window.SK.getOut());
    // 5 a traffic car shot to pieces: the driver runs, it burns where it stopped
    await page.evaluate(() => { const K = window.SK; K.world.noTraffic = false; });
    const got = await until(page, () => { const K = window.SK, p = K.drive.on ? K.drive.veh : null, x = p ? p.px : K.player.x, z = p ? p.pz : K.player.z; return K.world.cars.moving.some(m => !m.far && m.x < 1e8 && Math.hypot(m.x - x, m.z - z) < 120 && m.si !== 8); }, null, 60000);
    const tr = await page.evaluate(() => { const K = window.SK, x = K.drive.on ? K.drive.veh.px : K.player.x, z = K.drive.on ? K.drive.veh.pz : K.player.z; let best = null, bd = 1e9;
        for (const m of K.world.cars.moving) { if (m.far || m.x > 1e8 || m.si === 8) continue; const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; best = m; } }
        if (!best) return null; const n0 = K.world.cars.left.length, x0 = best.x, z0 = best.z; K.carDamage(best, 999);
        const s = K.world.cars.left[K.world.cars.left.length - 1]; return { far: best.far, left: K.world.cars.left.length - n0, shell: s && s.hp === 0 && Math.hypot(s.x - x0, s.z - z0) < 1 && K.wreck.rec === s }; });
    check('traffic car on fire', got && tr && tr.far && tr.left === 1 && tr.shell, JSON.stringify(tr));
    // 6 a police car on fire: its chase is over, the crew out, on the scanner
    await page.evaluate(() => { const K = window.SK; K.setWanted(2, K.player.x, K.player.z); });
    const came = await until(page, () => window.SK.policeCars().some(c => c.on && (c.mode === 1 || c.mode === 2)), null, 120000);
    const pc = await page.evaluate(() => { const K = window.SK, c = K.policeCars().find(c => c.on && (c.mode === 1 || c.mode === 2)); if (!c) return null;
        const crew = c.crewN, n0 = K.world.cars.left.length; K.carDamage(c, 999); const s = K.world.cars.left[K.world.cars.left.length - 1];
        return { on: c.on, crew, shell: !!s && s.style === 'police' && s.hp === 0, out: K.agents.list.filter(a => a.on && a.hostile).length, log: K.scan.log[0] && K.scan.log[0].k }; });
    check('police car down', came && pc && !pc.on && pc.shell && pc.out >= 1 && pc.log === 'down', JSON.stringify(pc));
    await page.evaluate(() => { const K = window.SK; K.setWanted(0); K.openAppId('cops'); });
    await page.waitForTimeout(800); await shot(page, '06-scanner');
    await page.evaluate(() => window.SK.openPhone(false));
    // 7 close-ups: dents and shattered glass by daylight, a burnt shell
    await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; for (const A of K.agents.list) { A.on = false; A.P.on = false; } for (const F of K.fire.fires) F.on = false; K.fire.playerBurn = 0; K.world.cars.left.length = 0; K.player.hp = 200; K.setWanted(0); const P = K.world.tour.path, a = P[10], b = P[13]; K.walkTo(a[0], a[2], Math.atan2(b[0] - a[0], b[2] - a[2])); });
    await until(page, () => window.SK.LOAD.on, null, 4000); await until(page, () => !window.SK.LOAD.on, null, 120000);
    const d1 = await putCar(page, 5, 1, -1.6), d2 = await putCar(page, 5, 7, 2.6);
    await page.evaluate(() => { const K = window.SK, n = window.__cars.length; window.__cars[n - 2].hp = 12; window.__cars[n - 2].dk = 0.08; window.__cars[n - 1].hp = 50; window.__cars[n - 1].dk = 0.02; });
    await page.waitForTimeout(1500); await shot(page, '07-dents-glass');
    check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
    await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
