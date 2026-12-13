// (0.53.4, owner: "save my car's position ... in the police career too: shown on the map, spawned where I left it, gone when I
// take another from the station, in the phone's My cars so it can be delivered; only the latest one is mine")
//   SDK=/path/to/mypc-sdk.js PWCHROME=... node tests/police-car.mjs <out folder>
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
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 500000);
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
const sleep = (ms) => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a);
const boot = async (q) => { await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=2&tod=0&weather=clear&nosound${q}`); await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 1000, timeout: 300000 }); await ev(() => { window.SK.cop.nextT = 9999; }); await sleep(3000); };
const settle = async () => { await sleep(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await sleep(1500); };
const fails = []; const check = (ok, w) => { console.log((ok ? 'ok   ' : 'FAIL ') + w); if (!ok) fails.push(w); };
const cars = () => ev(() => window.SK.world.cars.left.filter(q => q.patrol).map(c => ({ x: Math.round(c.x), z: Math.round(c.z), mdl: c.mdl, hp: Math.round(c.hp) })));
const mine = () => ev(() => window.SK.world.cars.left.filter(q => q.own).map(c => ({ x: Math.round(c.x), z: Math.round(c.z) })));
await boot('&fresh');
await ev(() => { const K = window.SK; K.career.rank = 5; K.setClock(660); K.walkTo(-690, -600, 0); }); await settle();
await ev(() => { const K = window.SK; K.stationUse('shift'); K.stationUse('pv1'); }); await sleep(1000);
let c = await cars(); check(c.length === 1 && c[0].mdl === 2, 'one patrol car, the SUV taken at the station (' + JSON.stringify(c) + ')');
// get in, drive off, get out where he likes
await ev(() => { const K = window.SK, q = K.world.cars.left.find(q => q.patrol), s = Math.sin(q.h), k = Math.cos(q.h); K.walkTo(q.x + k * 1.9, q.z - s * 1.9, q.h); }); await sleep(800);
await page.keyboard.press('Enter'); await sleep(7000);
const inIt = await ev(() => ({ on: window.SK.drive.on, patrol: window.SK.drive.patrol })); check(inIt.on && inIt.patrol && (await cars()).length === 0, 'he gets in with the button: it is under him (' + JSON.stringify(inIt) + ')');
await page.keyboard.down('ArrowUp'); await sleep(4000); await page.keyboard.up('ArrowUp'); await page.keyboard.down('ArrowDown'); await sleep(900); await page.keyboard.up('ArrowDown'); await sleep(3000);
// quit while still at the wheel
await ev(() => window.SK.quitSave());
const at = await ev(() => { const v = window.SK.drive.veh; return window.SK.drive.on ? [Math.round(v.px), Math.round(v.pz)] : null; });
await boot(''); c = await cars();
check(at && c.length === 1 && c[0].mdl === 2 && Math.hypot(c[0].x - at[0], c[0].z - at[1]) < 3, 'quit at the wheel: back where he was, the same SUV (' + JSON.stringify(c) + ', was ' + at + ')');
// his own C3 moved, a damaged patrol car left across the city: both kept
await ev(() => { const K = window.SK; const q = K.world.cars.left.find(q => q.patrol); const a = K.roadAt(346, -488); q.x = a[0]; q.z = a[1]; q.h = a[2]; q.hp = 62; const o = K.world.cars.left.find(q => q.own); const b = K.roadAt(-300, -420); o.x = b[0]; o.z = b[1]; o.h = b[2]; }); 
const o0 = await mine(), c0 = await cars(); await ev(() => window.SK.quitSave()); await boot('');
const o1 = await mine(); c = await cars();
check(c.length === 1 && c[0].x === c0[0].x && c[0].z === c0[0].z && c[0].hp === 62 && c[0].mdl === 2, 'left in the street: there again, same condition (' + JSON.stringify(c) + ')');
check(o1.length === 1 && o0.length === 1 && Math.hypot(o1[0].x - o0[0].x, o1[0].z - o0[0].z) < 2, 'his own car too (' + JSON.stringify(o1) + ')');
// on the map, and in the phone's My vehicles; delivered to him
await ev(() => { window.SK.walkTo(-690, -800, 0); }); await settle();
await ev(() => window.SK.openBigmap(true)); await sleep(2500); await page.screenshot({ path: path.join(OUT, 'pc_map.png') }); await ev(() => window.SK.openBigmap(false)); await sleep(500);
await ev(() => window.SK.openPhone(true)); await sleep(1200); await ev(() => window.SK.openAppId('wink')); await sleep(800);
const press = async (a) => { await ev((a) => window.SK.phoneInput(a), a); await sleep(500); };
const text = () => ev(() => (document.querySelector('.ph') || document.body).innerText.replace(/\n+/g, ' | '));
await press('confirm'); const L = await text(); await page.screenshot({ path: path.join(OUT, 'pc_list.png') });
check(/Patrol SUV/.test(L) && /62%/.test(L), 'My vehicles lists the patrol car (' + L.slice(0, 160) + ')');
await press('confirm'); await page.screenshot({ path: path.join(OUT, 'pc_screen.png') });
await press('confirm'); await sleep(800); c = await cars();
const me = await ev(() => [window.SK.player.x, window.SK.player.z]);
check(c.length === 1 && c[0].hp === 62 && c[0].mdl === 2 && Math.hypot(c[0].x - me[0], c[0].z - me[1]) < 60, 'delivered to him: that same car (' + JSON.stringify(c) + ', he ' + me.map(Math.round) + ')');
// another from the station: the old one gone, the new one is the one kept
await ev(() => { window.SK.openPhone(false); window.SK.walkTo(-690, -600, 0); }); await settle();
await ev(() => { window.SK.career.rank = 5; window.SK.stationUse('pv2'); }); await sleep(800); c = await cars();
check(c.length === 1 && c[0].mdl === 3, 'another from the station: only the new one (' + JSON.stringify(c) + ')');
await ev(() => window.SK.quitSave()); await boot(''); const c2 = await cars();
check(c2.length === 1 && c2[0].mdl === 3 && c2[0].x === c[0].x && c2[0].z === c[0].z, 'after a restart: the latest one only (' + JSON.stringify(c2) + ')');
// the crime story has no patrol car
await ev(() => window.SK.switchCareer('underworld')); await settle(); const cr = await cars();
await ev(() => window.SK.switchCareer('badge')); await settle(); const back = await cars();
check(cr.length === 0 && back.length === 1 && back[0].mdl === 3, 'not in the crime story, back with the police (' + JSON.stringify([cr, back]) + ')');
check(errors.length === 0, 'no page errors ' + errors.slice(0, 2).join(' | '));
console.log(fails.length ? fails.length + ' failed' : 'all passed'); clearTimeout(hard); await browser.close(); server.close(); process.exit(fails.length ? 1 : 0);
