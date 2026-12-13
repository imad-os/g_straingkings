// (0.53.2, owner 2026-12-13: "in the police station, when I take a car from the menu it is spawned inside the wall") the patrol
// car at each of the three stations, every kind, taken from the menu: all of it on the street's asphalt, in no building and no
// other car, within a short walk of the door, along the street; also the one issued while he is far away.
//   SDK=/path/to/mypc-sdk.js PWCHROME=... node tests/station-car.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 400000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })).newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=2&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const sleep = (ms) => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a);
const settle = async () => { await sleep(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await sleep(1800); };
const fails = []; const check = (ok, w) => { console.log((ok ? 'ok   ' : 'FAIL ') + w); if (!ok) fails.push(w); };
await ev(() => { window.SK.setClock(11 * 60); window.SK.cop.nextT = 9999; window.SK.career.rank = 5; }); await settle();
// his patrol car: its footprint's corners and middle against the buildings, the asphalt and every other vehicle
const look = (id) => ev((id) => {
    const K = window.SK, S = K.SHOPS.find(q => q.id === id), c = K.world.cars.left.find(q => q.patrol); if (!c) return null;
    const s = Math.sin(c.h), k = Math.cos(c.h); let wall = 0, off = 0;
    for (const a of [-2.3, 0, 2.3]) for (const b of [-0.95, 0.95]) { const x = c.x + s * a + k * b, z = c.z + k * a - s * b; if (K.insideBuilding(x, c.y + 1, z)) wall++; if (!K.onStreet(x, z, 0.1)) off++; }
    let car = 99; for (const q of K.world.cars.left) if (q !== c) car = Math.min(car, Math.hypot(q.x - c.x, q.z - c.z)); for (const q of K.world.cars.parked) car = Math.min(car, Math.hypot(q.x - c.x, q.z - c.z));
    const dh = Math.abs(Math.sin(K.streetHeading(c.x, c.z) - c.h));
    return { st: c.style, mdl: c.mdl, wall, off, car: +car.toFixed(1), door: Math.round(Math.hypot((S.px || S.x) - c.x, (S.pz || S.z) - c.z)), along: +dh.toFixed(2), at: [Math.round(c.x), Math.round(c.z)], me: +Math.hypot(K.player.x - c.x, K.player.z - c.z).toFixed(1) };
}, id);
const good = (r) => r && r.wall === 0 && r.off === 0 && r.car > 2.2 && r.door < 45 && r.along < 0.2;
for (const id of ['police', 'police2', 'police3']) {
    await ev((id) => { const K = window.SK, S = K.SHOPS.find(q => q.id === id); K.walkTo(S.x, S.z, S.h || 0); }, id); await settle();
    await ev((id) => { const K = window.SK, S = K.SHOPS.find(q => q.id === id), h = S.h || 0; K.walkTo((S.px || S.x) + Math.sin(h) * 1.5, (S.pz || S.z) + Math.cos(h) * 1.5, h); }, id); await settle();
    for (let k = 0; k < 4; k++) { await ev(([id, k]) => window.SK.stationUse('pv' + k, id), [id, k]); await sleep(300); const r = await look(id); check(good(r), id + ', car ' + k + ': on the street, clear (' + JSON.stringify(r) + ')'); }
    // a picture: from the door, looking at it
    await ev(() => { const K = window.SK; K.walkTo(K.player.x, K.player.z, K.player.h); });
    await ev(() => { const K = window.SK, c = K.world.cars.left.find(q => q.patrol), p = K.player; p.camYaw = Math.atan2(c.x - p.x, c.z - p.z); p.h = p.camYaw; }); await sleep(1200);
    await page.screenshot({ path: path.join(OUT, 'station_' + id + '.png') });
}
// the one issued for the third station while he is across the city, then seen on arriving; and one called to him by phone, in five streets
await ev(() => { const K = window.SK; K.walkTo(-690, -600, 0); }); await settle(); await ev(() => window.SK.stationUse('pv0', 'police3'));
await ev(() => { const K = window.SK, S = K.SHOPS.find(q => q.id === 'police3'); K.walkTo(S.px, S.pz, S.h); }); await settle();
const f = await look('police3'), fy = await ev(() => { const K = window.SK, c = K.world.cars.left.find(q => q.patrol); return c ? +(c.y - K.heightAt(c.x, c.z)).toFixed(2) : 9; });
check(good(f) && Math.abs(fy) < 0.2, 'issued from afar: on the street too (' + JSON.stringify(f) + ', height ' + fy + ')');
await ev(() => window.SK.stationUse('shift'));
for (const [x, z] of [[-690, -800], [-300, -420], [346, -488], [2560, 860], [-1752, -586]]) {
    await ev(([x, z]) => window.SK.walkTo(x, z, 0), [x, z]); await settle(); await ev(() => window.SK.callPatrol()); await sleep(300);
    const r = await look('police'); check(r && r.wall === 0 && r.off === 0 && r.car > 2.2 && r.along < 0.2 && r.me < 60, 'called by phone at ' + x + ', ' + z + ' (' + JSON.stringify(r) + ')');
}
check(errors.length === 0, 'no page errors ' + errors.slice(0, 2).join(' | '));
console.log(fails.length ? fails.length + ' failed' : 'all passed'); clearTimeout(hard); await browser.close(); server.close(); process.exit(fails.length ? 1 : 0);
