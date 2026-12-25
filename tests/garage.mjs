// 0.14.0 (Step 3: his vehicles, Scooter Bros): a car at 60 % driven to his safehouse's door: "Into the garage", A / OK:
// stored and registered (a plate), he is out on foot; far away, WAiNK > My vehicles > the car > Bring it here: 150 DH, a
// courier drives it to him, parks it and walks off; it is his (in it: the same condition, the same paint); driven home
// again: back in the garage (no second entry); in the save; Arabic.
//   SDK=/path/to/mypc-sdk.js node tests/garage.mjs <out folder>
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
const ph = (page) => page.evaluate(() => { const K = window.SK, n = K.nav; return { open: K.phone.open, nav: n.on, name: n.name, rn: n.rn, walk: n.walk, left: Math.round(n.left), eta: Math.round(n.eta), turn: n.turn, off: Math.round(n.off), ver: n.ver,
    title: (document.querySelector('.ph-head b') || {}).textContent, rows: Array.from(document.querySelectorAll('.ph-row .tx b')).map(e => e.textContent), f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '',
    banner: document.querySelector('.ph-nav') && document.querySelector('.ph-nav').style.display !== 'none' ? document.querySelector('.ph-nav').textContent : '', note: (document.querySelector('.ph-note') || {}).textContent || '' }; });
async function pickRow(page, re, max) { for (let i = 0; i < (max || 20); i++) { const s = await ph(page); if (re.test(s.f)) return true; await page.evaluate(() => window.SK.phoneInput('down')); } return false; }
async function simWait(page, sec) { const t0 = await page.evaluate(() => window.SK.world.time); for (let k = 0; k < 400; k++) { await page.waitForTimeout(200); if ((await page.evaluate(() => window.SK.world.time)) - t0 >= sec) break; } }



const V = (page) => page.evaluate(() => { const K = window.SK, L = K.garage.list.filter(g => g.style !== 'c3'), g = L[0]; return { n: L.length, g: g ? { id: g.id, plate: g.plate, hp: g.hp, at: g.at, style: g.style } : null, drive: K.drive.on, own: K.drive.own, money: K.game.money, del: !!K.garage.del }; });
const settle = async (page) => { await page.waitForFunction(() => window.SK.LOAD.on, null, { polling: 200, timeout: 4000 }).catch(() => {}); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {}); };
{
    const { page, ctx } = await open('en-US', '', true);
    await page.evaluate(() => { const K = window.SK; K.garage.list.splice(0, K.garage.list.length, ...K.garage.list.filter(g => g.style !== 'c3')); const L = K.world.cars.left; for (let i = L.length - 1; i >= 0; i--) if (L[i].style === 'c3') L.splice(i, 1); });   // (0.16.28: his own C3 aside; this checks a car he stores)
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => { window.SK.game.money = 2000; });
    const S = await page.evaluate(() => { const S = window.SK.SHOPS.find(q => q.id === 'home'); return { x: S.px, z: S.pz, h: S.h }; });
    await page.evaluate((S) => { const K = window.SK; K.drv(S.x + Math.cos(S.h) * 3, S.z - Math.sin(S.h) * 3, S.h + 1.57, [0.62, 0.08, 0.06], true); K.setCondition(60);
        const G = { id: K.garage.next++, style: K.drive.style, plate: '12345 | \u0623 | 40', paint: 0, rgb: Array.from(K.drive.paint), hp: 60, at: '', up: 0, trk: 0 }; K.garage.list.push(G); K.drive.own = G.id; }, S);   // (since 0.39.0 only a registered car is stored: as garage.js regCar, paid at a workshop)
    await settle(page); await page.waitForTimeout(1500);
    const prompt = await page.textContent('#hud .prompt').catch(() => '');
    await shot(page, '01-at-the-garage');
    await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    let v = await V(page);
    check('stored and registered', /garage/i.test(prompt) && v.n === 1 && v.g.at === 'home' && Math.abs(v.g.hp - 60) <= 1 && /^\d{5} \| . \| 40$/.test(v.g.plate) && !v.drive, prompt + ' · ' + JSON.stringify(v.g));
    // far away: WAiNK > My vehicles > the car > Bring it here
    await page.evaluate(() => { const K = window.SK, a = K.world.tour.path[3]; K.walkTo(a[0] + 2.5, a[2] + 3.5, 0); }); await settle(page);   // (Boulevard Pasteur: a street for cars)
    await page.evaluate(() => window.SK.openAppId('wink')); await page.waitForTimeout(600);
    const r0 = await ph(page);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(500);
    await shot(page, '02-my-vehicles');
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(500);
    await shot(page, '03-the-car');
    const m0 = (await V(page)).money;
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(500);
    v = await V(page);
    check('WAiNK: My vehicles, bring it', r0.rows[0] === 'My vehicles' && v.del && v.money === m0 - 250, r0.rows.slice(0, 2).join(' | ') + ' · paid ' + (m0 - v.money));
    await page.evaluate(() => window.SK.openPhone(false));
    const came = await page.waitForFunction(() => { const D = window.SK.garage.del; if (D) window.__dt = Math.round(D.t); return !D; }, null, { polling: 500, timeout: 180000 }).then(() => true).catch(() => false);
    const car = await page.evaluate(() => { const K = window.SK, c = K.world.cars.left.find(q => q.own > 0), p = K.player; return c ? { d: Math.round(Math.hypot(c.x - p.x, c.z - p.z)), hp: c.hp, x: c.x, z: c.z, h: c.h, c: Array.from(c.c) } : null; });
    await page.waitForTimeout(800); await shot(page, '04-delivered');
    const cour = await page.evaluate(() => window.SK.agents.list.some(a => a.on && a.tag === 'courier'));
    check('delivered by him', came && car && car.d < 25 && cour, JSON.stringify({ came, t: await page.evaluate(() => window.__dt), d: car && car.d, courier: cour }));
    // in: his, the same condition and paint
    await page.evaluate((c) => { const K = window.SK; K.walkTo(c.x + Math.cos(c.h) * 1.7, c.z - Math.sin(c.h) * 1.7, c.h - 1.57); }, car);
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.SK.startEnter());
    await page.waitForFunction(() => window.SK.drive.on && !window.SK.seq.on, null, { polling: 300, timeout: 30000 }).catch(() => {});
    v = await V(page);
    const dv = await page.evaluate(() => ({ hp: Math.round(window.SK.drive.hp), paint: Array.from(window.SK.drive.paint).map(x => +x.toFixed(2)) }));
    check('his: condition and paint kept', v.drive && v.own === v.g.id && Math.abs(dv.hp - 60) <= 2 && dv.paint[0] === 0.62, JSON.stringify(dv));
    // home again: back in the garage
    await page.evaluate((S) => { const K = window.SK, v = K.drive.veh; v.setPose(S.x + Math.cos(S.h) * 3, K.heightAt(S.x, S.z) + 1, S.z - Math.sin(S.h) * 3, S.h + 1.57); v.vx = v.vz = 0; }, S);
    await settle(page); await page.waitForTimeout(1500);
    await page.waitForFunction(() => window.SK.drive.veh.speed < 0.5 && /Into the garage/.test((document.querySelector('#hud .prompt') || {}).textContent || ''), null, { polling: 200, timeout: 30000 }).catch(() => {});   // (stopped: not while it still rolls on its springs)
    await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    v = await V(page);
    check('back in the garage', v.n === 1 && v.g.at === 'home' && !v.drive, JSON.stringify(v.g));
    await page.evaluate(() => window.SK.saveGame());
    const sv = await page.evaluate(() => MyPC.load('auto', null).gv);
    check('in the save', sv && sv.l.length === 1 && sv.l[0][2] === v.g.plate, JSON.stringify(sv));
    await ctx.close();
}
{
    const { page, ctx } = await open('ar', '', true);
    await page.evaluate(() => { const K = window.SK; K.garage.list.splice(0, K.garage.list.length, ...K.garage.list.filter(g => g.style !== 'c3')); const L = K.world.cars.left; for (let i = L.length - 1; i >= 0; i--) if (L[i].style === 'c3') L.splice(i, 1); });   // (0.16.28: his own C3 aside; this checks a car he stores)
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => window.SK.openAppId('wink')); await page.waitForTimeout(600);
    const s = await ph(page);
    check('arabic', s.rows[0] === 'مركباتي', s.rows.slice(0, 2).join(' | '));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
