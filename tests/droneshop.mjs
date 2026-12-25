// 0.36.0 the drones are bought: nothing in the trunk until then (it says where), two drone shops on streets with their signs,
// buying one (money, saved with what he owns), the trunk offers only what he has, still his after a restart.
//   SDK=/path/to/mypc-sdk.js node tests/droneshop.mjs <out folder>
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
const ONLY = (process.env.ONLY || '19,30,29,33').split(',').map(Number);
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(40) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
const URL0 = `http://localhost:${server.address().port}/index.html?dev&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`;
const ready = async () => { await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on && window.SK.story.data, null, { polling: 1000, timeout: 300000 }); await page.waitForTimeout(1500); await settle(); };
const frames = (n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(3)]); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(500); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 90000 }).catch(() => {}); await page.waitForTimeout(800); };
const axes = (a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
const hold = async (a, ms) => { await axes(a); await page.waitForTimeout(ms); await axes([0, 0, 0, 0]); };
const own = () => page.evaluate(() => { const c = window.SK.world.cars.left.find(q => q.own); return c ? { x: +c.x.toFixed(1), z: +c.z.toFixed(1), h: +c.h.toFixed(2), hp: Math.round(c.hp), style: c.style } : null; });
const R = () => page.evaluate(() => { const K = window.SK, r = K.rc, o = r.o; return { on: r.on, kind: r.kind, cam: K.cam(), x: +o.x.toFixed(1), z: +o.z.toFixed(1), h: +(o.y - K.heightAt(o.x, o.z)).toFixed(1), v: +o.v.toFixed(1), man: o.manual, d: Math.round(r.d), air: K.airKind(), px: +K.player.x.toFixed(1), pz: +K.player.z.toFixed(1), pon: K.player.on }; });
const prompt = () => page.evaluate(() => { const e = document.querySelector('#hud .prompt'); return e && e.style.display !== 'none' ? e.textContent : ''; });
const jump = async (x, z) => { await page.evaluate(([x, z]) => { const K = window.SK, o = new Float32Array(4); if (K.nearestRoad(x, z, o)) { x = o[0]; z = o[2]; } K.walkTo(x, z, 0); }, [x, z]); await settle(); };
const text = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); return e ? e.textContent : ''; }, sel);
// beside the car (2.2 m off its side), facing along the street
const beside = async (side) => { await page.evaluate((side) => { const K = window.SK, c = K.world.cars.left.find(q => q.own); K.clearAgents(); K.walkTo(c.x + Math.cos(c.h) * side, c.z - Math.sin(c.h) * side, c.h); }, side || 2.4); await settle(); };
const launch = async (kind) => { await press(7); const open = await page.evaluate(() => window.SK.pick.open); for (let i = 0; i < 3 && await page.evaluate(() => window.SK.pick.i) !== kind; i++) await press(15); await press(0); await page.waitForTimeout(600); return open; };

await page.goto(URL0 + '&fresh&rcshop');
await ready();
await page.evaluate(() => window.SK.setClock(12 * 60));
const T = () => page.evaluate(() => { const e = document.querySelector('#hud .toast'); return e ? e.textContent : ''; });
const state = () => page.evaluate(() => { const K = window.SK; return { money: Math.round(K.game.money), own: [0, 1, 2].filter(k => K.shops.owned['rc' + k]), pick: K.pick.open ? K.pick.i : -1, flying: K.rc.on, kind: K.rc.kind }; });
await beside(); await press(7); let st = await state(); check('nothing bought: the trunk says where', st.pick < 0 && /Aéro Détroit|Pixel RC/.test(await T()), await T()); await shot('trunk-empty');
const L = await page.evaluate(() => window.SK.shopList.filter(S => S.kind === 'drones').map(S => ({ id: S.id, x: Math.round(S.px), z: Math.round(S.pz), nm: S.name.nm })));
check('two drone shops', L.length === 2, JSON.stringify(L));
for (const id of ['drones2', 'drones1']) {
    const at = () => page.evaluate((id) => { const K = window.SK, S = K.shopList.find(q => q.id === id); K.clearAgents(); K.walkTo(S.px, S.pz, S.h); return { front: !!S.front, x: +S.px.toFixed(1), z: +S.pz.toFixed(1) }; }, id);
    await at(); await settle(); await page.waitForTimeout(2500); const p = await at(); await settle(); await page.waitForTimeout(1500);
    check(id + ': a door and a sign, the prompt', p.front && /Enter|RC|troit/.test(await prompt()), JSON.stringify(p) + ' ' + await prompt()); await shot(id);
}
await press(0); await page.waitForTimeout(3000);
check('inside the shop', await page.evaluate(() => window.SK.room.on)); await shot('inside');
await page.evaluate(() => { const K = window.SK, c = K.club; K.walkTo(c.ox + c.zx * 3.2, c.oz + c.zz * 3.2, c.h); }); await page.waitForTimeout(1500);
await shot('display'); check('the display says see the drones', /See the drones/.test(await prompt()), await prompt());
await press(0); await page.waitForTimeout(1200);
const rows = () => page.evaluate(() => Array.from(document.querySelectorAll('.gm-item')).filter(e => e.offsetParent).map(e => e.textContent));
let r = await rows(); check('the shop screen: three vehicles, priced', r.length === 7 && /8.?500 DH/.test(r[0]) && /12.?000 DH/.test(r[1]) && /2.?500 DH/.test(r[2]), r.join(' | '));
await press(0); st = await state(); check('no money: nothing bought', !st.own.length && st.money < 8500, JSON.stringify(st) + ' ' + await T());
await page.evaluate(() => { window.SK.game.money = 12000; }); await page.waitForTimeout(500);
await press(0); st = await state(); check('quadcopter bought', st.own.join() === '0' && st.money === 3500, JSON.stringify(st) + ' ' + await T()); await shot('shop');
await press(0); st = await state(); check('not twice', st.money === 3500, JSON.stringify(st));
await press(13); await press(13); await press(0); st = await state(); check('the RC car too', st.own.join() === '0,2' && st.money === 1000, JSON.stringify(st));
check('saved with what he owns', await page.evaluate(() => { const s = window.MyPC.load('auto', null); return !!s && s.own.includes('rc0') && s.own.includes('rc2'); }));
await press(1); await page.waitForTimeout(700); await page.evaluate(() => window.SK.leaveClub()); await settle();
await beside(); await press(7); st = await state(); const seen = [st.pick]; for (let i = 0; i < 3; i++) { await press(15); seen.push((await state()).pick); }
check('the trunk: only his two', seen.join() === '0,2,0,2', seen.join()); await shot('trunk');
await press(14); await press(0); await page.waitForTimeout(900); st = await state(); check('it flies', st.flying && st.kind === 0, JSON.stringify(st)); await press(0); await page.waitForTimeout(700);
await page.evaluate(() => window.SK.openBigmap(true)); await page.waitForTimeout(2500); await shot('bigmap'); await page.evaluate(() => window.SK.openBigmap(false)); await page.waitForTimeout(400);
await page.goto(URL0 + '&rcshop'); await ready(); st = await state(); check('after a restart still his', st.own.join() === '0,2', JSON.stringify(st));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
