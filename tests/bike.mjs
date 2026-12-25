// Two-wheelers (Phase 3, src/sim/bike.js, src/world/bike.js): OK next to a parked scooter gets him on it, ▲ rides, ◀ turns
// (the bike and he lean into it), ▼ stops, OK gets him off (the bike stays on its stand), a hard hit throws him off (the bike
// on its side, he falls and gets up, hurt), the motorbike at night with its lamp. Screenshots of each. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/bike.mjs <out folder>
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(12) + ' ' + info); if (!ok) fails++; }
async function open(tod) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => { page.errors.push(e.message); if (process.env.STACK) console.log('STACK', e.stack); });
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&inputlog&fresh&story=3&gfx=2&res=3&tod=${tod}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.mouse.click(640, 360).catch(() => {});
    await page.waitForTimeout(2500);
    return page;
}
const wait = (page, fn, ms) => page.waitForFunction(fn, null, { polling: 250, timeout: ms || 60000 }).then(() => true).catch(() => false);
const settle = async (page) => { await wait(page, () => window.SK.LOAD.on, 4000); await wait(page, () => !window.SK.LOAD.on, 120000); };   // (0.12.0: a teleport: the loading screen, then the place built)
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 }).catch(() => {});
const state = (page) => page.evaluate(() => { const K = window.SK, v = K.drive.veh; return { on: K.drive.on, bike: !!(v && v.bike), style: K.drive.style, cam: K.cam(), kmh: Math.round(K.drive.kmh), lean: v && v.bike ? +(v.lean * 57.3).toFixed(1) : 0, foot: K.player.on, hp: Math.round(K.player.hp), knock: +K.player.knockT.toFixed(2) }; });

{   // by day: a parked scooter, on, ride, turn, stop, off
    const page = await open(0);
    const found = await page.evaluate(() => {
        const K = window.SK, P = K.world.cars.parked; let b = null, bd = 1e9;
        for (const c of P) if (c.si === 4) { const d = Math.hypot(c.x - K.player.x, c.z - K.player.z); if (d < bd) { bd = d; b = c; } }
        if (!b || bd > 120) {                                         // (0.10.8: only 2-4 parked vehicles near him, rarely a scooter: one of them made a scooter)
            for (const c of P) { const d = Math.hypot(c.x - K.player.x, c.z - K.player.z); if (d < bd || !b) { bd = d; b = c; } }
            if (!b) return null; b.style = 'scooter'; b.si = K.world.cars.styles.indexOf('scooter');
        }
        const hx = Math.sin(b.h), hz = Math.cos(b.h); K.placePlayer(b.x + hz * 1.3, b.z - hx * 1.3, Math.atan2(-hz, hx)); return b.style;
    });
    await settle(page);
    await page.waitForTimeout(1500);
    const prompt = await page.textContent('#hud .prompt').catch(() => '');
    await page.keyboard.press('Enter');
    const on = await wait(page, () => window.SK.drive.on && window.SK.drive.veh.bike && window.SK.cam() === 3, 30000);
    await page.waitForTimeout(1200);
    await shot(page, 'bike-on');
    const S0 = await state(page);
    check('get on', found && /Ride/.test(prompt) && on && S0.style === 'scooter', 'prompt "' + prompt + '", riding a ' + S0.style);
    // the test ride on a long straight road with nothing parked on it: Avenue Mohammed VI along the Corniche
    await page.evaluate(() => { const K = window.SK, x = 980, z = 256, h = Math.atan2(142, 90);
        for (const L of [K.world.cars.parked, K.world.cars.left]) for (const c of L) if (Math.hypot(c.x - x, c.z - z) < 250 && !c.fixed) c.x += 1e4;
        for (const m of K.world.cars.moving) { m.far = true; m.x = 1e9; }        // (traffic placed again far from here: nothing to hit in the test)
        K.world.noTraffic = true;                                             // (and kept away: traffic comes back near the camera)
        K.enterCar(x, z, h, 'scooter', K.drive.paint, true); });
    await settle(page);
    await page.waitForTimeout(4000);
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(5000);
    const S1 = await state(page);
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(900);
    const S2 = await state(page);
    await shot(page, 'bike-turn');
    await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp');
    await page.evaluate(() => { const v = window.SK.drive.veh, h = Math.atan2(142, 90), sp = Math.max(0, v.fwdSpeed);   // (the lean is measured: pointed down the avenue again
        v.yawA = h; v.wTurn = v.wHit = 0; v.vx = Math.sin(h) * sp; v.vz = Math.cos(h) * sp; });                          // to brake and stop clear of the kerbs and buildings)
    check('ride', S1.kmh >= 15 && S2.lean < -8, S1.kmh + ' km/h ahead, leaning ' + S2.lean + '° in the turn at ' + S2.kmh + ' km/h');
    await page.keyboard.down('ArrowDown'); await wait(page, () => window.SK.drive.veh.fwdSpeed < 1, 20000); await page.keyboard.up('ArrowDown');
    await page.keyboard.press('Enter');
    const off = await wait(page, () => window.SK.player.on && !window.SK.drive.on && !window.SK.seq.on, 30000);
    if (!off) console.log('  inputs:', JSON.stringify(await page.evaluate(() => (window.SK_INPUT || []).slice(-10))), 'last knock', JSON.stringify(await page.evaluate(() => { const d = window.SK.drive; return [d.hitN, Math.round(d.hitX), Math.round(d.hitZ), Math.round(d.veh.px), Math.round(d.veh.pz)]; })));
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.SK.world.noTraffic = false; });
    const left = await page.evaluate(() => { const L = window.SK.world.cars.left, c = L[L.length - 1]; return c ? { si: c.si, lean: +(c.lean || 0).toFixed(2), n: L.length, style: c.style } : null; });
    await shot(page, 'bike-off');
    check('get off', off && left && left.si === 4 && left.lean < -0.05, 'on foot, the scooter left on its stand: ' + JSON.stringify(left));
    // a hard hit: the motorbike at 12 m/s into a parked car
    await page.evaluate(() => { const K = window.SK; K.placePlayer(1150, 360, Math.atan2(142, 90)); K.ride('moto'); });
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 90000 }).catch(() => {});   // (0.12.0: a far jump waits behind the loading screen)
    await page.waitForTimeout(800);
    await page.evaluate(() => {
        const K = window.SK, v = K.drive.veh, fx = Math.sin(v.yaw()), fz = Math.cos(v.yaw()); window.__hp0 = K.player.hp;
        K.world.cars.left.push({ style: 'sedan', si: 1, kvx: 0, kvz: 0, kw: 0, hp: 100, dk: 0, wreck: false, fireT: 0, x: v.px + fx * 4, y: v.py - 0.5, z: v.pz + fz * 4, h: v.yaw() + Math.PI / 2, c: K.PAINTS[2], lights: 0, lean: 0 });
        v.vx = fx * 12; v.vz = fz * 12;
    });
    const thrown = await wait(page, () => window.SK.cam() === 5 && window.SK.player.knockT > 0, 30000);
    await page.waitForTimeout(900);
    await shot(page, 'bike-crash');
    const lying = await page.evaluate(() => { const L = window.SK.world.cars.left; for (let i = L.length - 1; i >= 0; i--) if (L[i].si === 5) return +Math.abs(L[i].lean).toFixed(2); return 0; });
    const dbgL = await page.evaluate(() => window.SK.world.cars.left.map(c => c.si + ':' + (+(c.lean || 0).toFixed(2))).join(' ') + ' drive ' + window.SK.drive.on);
    const up = await wait(page, () => window.SK.player.knockT <= 0 && window.SK.player.act === null, 30000);
    const S3 = await state(page);
    check('crash', thrown && lying > 1.2 && up && S3.hp < (await page.evaluate(() => window.__hp0)) && S3.foot, 'thrown ' + thrown + ', the motorbike on its side (lean ' + lying + '), up again ' + up + ' with ' + S3.hp + ' health; left: ' + dbgL);
    check('page', !page.errors.length, page.errors.length ? page.errors.slice(0, 3).join(' | ') : 'no page errors');
    await page.close();
}
{   // at night: the motorbike's lamp
    const page = await open(2);
    await page.evaluate(() => { const K = window.SK, x = 980, z = 256, h = Math.atan2(142, 90);
        for (const L of [K.world.cars.parked, K.world.cars.left]) for (const c of L) if (Math.hypot(c.x - x, c.z - z) < 250 && !c.fixed) c.x += 1e4;
        K.placePlayer(x, z, h); K.ride('moto'); });
    await page.waitForTimeout(3000);
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2500); await page.keyboard.up('ArrowUp');
    await page.waitForTimeout(1500);
    await shot(page, 'bike-night');
    const S = await state(page);
    check('night', S.on && S.bike && S.style === 'moto' && !page.errors.length, 'riding the motorbike at night, ' + S.kmh + ' km/h ' + JSON.stringify(S) + (page.errors.length ? '  ' + page.errors[0] : ''));
    await page.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
