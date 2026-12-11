// Phase 4 weapons (docs/wip/weapons.patch applied in 0.7.0): with a fake controller, each new weapon against a fighter in
// front of him (the knife, the pump shotgun, the assault rifle: he is hurt or down), a petrol bomb thrown (a fire burns
// where it lands), Hakim's shop with the new rows, and the save keeping all eight weapons. Screenshots of each.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/weapons.mjs <out folder>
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
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=1&arms&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);
const hold = async (i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(ms); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(300); };
// a fighter 'd' metres in front of him, standing still (not hostile: he does not shoot back during the check)
const foe = (d) => page.evaluate((d) => { const K = window.SK, p = K.player; K.world.noTraffic = true; p.hp = 100; p.armour = 100;
    for (const a of K.agents.list) { a.on = false; a.P.on = false; a.hostile = false; a.P.threat = false; }
    const A = K.spawnAgent(1, 0, p.x + Math.sin(p.h) * d, p.z + Math.cos(p.h) * d, p.h + Math.PI); return A ? 1 : 0; }, d);
const foeHp = () => page.evaluate(() => { const A = window.SK.agents.list.find(a => a.on); return A ? Math.round(A.P.hp) : -999; });
for (const [w, name, d] of [[4, 'knife', 1.1], [5, 'shotgun', 6], [6, 'rifle', 10]]) {
    await page.evaluate((w) => { window.SK.arms.cur = w; }, w);
    await foe(d); await page.waitForTimeout(800);
    if (w !== 4) {                                                  // the guns: ZL held, then the fighter put where the crosshair points
        await page.evaluate(() => window.__press(6, true)); await page.waitForFunction(() => window.SK.aimRay.on, null, { polling: 100, timeout: 8000 }).catch(() => {}); await page.waitForTimeout(400);
        await page.evaluate((d) => { const K = window.SK, R = K.aimRay, A = K.agents.list.find(a => a.on); if (A && R.on) { A.x = A.P.x = A.P.rx = R.ox + R.dx * d; A.z = A.P.z = A.P.rz = R.oz + R.dz * d; } }, d);
        await page.waitForTimeout(500);
    }
    const h0 = await foeHp();
    if (w === 4) { await hold(3, 450); await page.waitForTimeout(900); await hold(3, 450); await page.waitForTimeout(900); }   // (held long enough to be seen at the cloud's 4 frames a second)
    else {
        await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(w === 6 ? 3000 : 450);
        await page.evaluate(() => window.__press(7, false)); await page.waitForTimeout(400); await page.evaluate(() => window.__press(6, false));
    }
    await page.waitForFunction((h0) => { const A = window.SK.agents.list.find(a => a.on); return !A || A.P.hp < h0; }, h0, { polling: 200, timeout: 8000 }).catch(() => {});   // (slow frames in the cloud: the strike / the shot lands late)
    const h1 = await foeHp();
    await page.evaluate(() => { for (const a of window.SK.agents.list) { a.hostile = false; a.P.threat = false; } });   // (he must not shoot back between weapons)
    await page.screenshot({ path: path.join(OUT, 'weapon-' + name + '.png'), timeout: 120000 });
    const wpn = await page.evaluate(() => document.querySelector('.wcol') ? document.querySelector('.wcol').textContent : '');
    check(name, h1 < h0, 'fighter ' + h0 + ' -> ' + h1 + ' hp; HUD "' + wpn.trim() + '"');
}
// a petrol bomb: thrown with ZR, a fire where it lands
await page.evaluate(() => { const K = window.SK; for (const a of K.agents.list) { a.on = false; a.P.on = false; a.hostile = false; a.P.threat = false; } K.arms.cur = 7; });
const b0 = await page.evaluate(() => window.SK.arms.ammo[7]);
await hold(7, 300);
await page.waitForFunction(() => window.SK.fire.fires.some(f => f.on), null, { polling: 200, timeout: 12000 }).catch(() => {});
const fires = await page.evaluate(() => window.SK.fire.fires.filter(f => f.on).length), b1 = await page.evaluate(() => window.SK.arms.ammo[7]);
await page.screenshot({ path: path.join(OUT, 'weapon-molotov.png'), timeout: 120000 });
check('petrol bomb', fires > 0 && b1 === b0 - 1, 'bottles ' + b0 + ' -> ' + b1 + ', fires burning ' + fires);
// Hakim's back room: the new rows
await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'hakim'); K.walkTo(S.px, S.pz, 0); });
await page.waitForFunction(() => window.SK.LOAD.on, null, { polling: 200, timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 90000 }).catch(() => {});   // (0.12.0: a far jump waits behind the loading screen)
await page.evaluate(() => { const K = window.SK, S = K.SHOPS.find(s => s.id === 'hakim'); K.walkTo(S.px, S.pz, 0); });   // (0.15.5: the place's spot moves to its door once its building is found)
await page.waitForTimeout(3000);
await page.evaluate(() => { const K = window.SK; K.shops.near = K.SHOPS.find(s => s.id === 'hakim'); K.shopScreen(); });   // (0.11.0: his door leads into the room; the counter's screen itself)
await page.waitForTimeout(800);
const rows = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .l')].map(e => e.textContent));
for (let i = 0; i < 7; i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(120); }
await page.screenshot({ path: path.join(OUT, 'weapon-shop.png'), timeout: 120000 });
check('shop rows', rows.length === 12 && rows.some(r => /shotgun/i.test(r)) && rows.some(r => /Petrol/i.test(r)), rows.join(' | '));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// the save: all eight weapons and their rounds
const sv = await page.evaluate(() => { const K = window.SK; K.saveGame(); const s = MyPC.load('auto', null); const have = s.w.slice(); K.arms.have.fill(false); K.loadGame(); return [have, K.arms.have.map(b => b ? 1 : 0), s.ammo.length]; });
check('save 8 weapons', sv[0].length === 8 && sv[0].join() === sv[1].join() && sv[2] === 8, 'saved ' + sv[0].join('') + ', loaded ' + sv[1].join('') + ', ammo slots ' + sv[2]);
check('page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
