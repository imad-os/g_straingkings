// Places and their rooms (0.11.0, owner 2026-12-01): how many of each kind, spread over the city; what places of a kind offer
// differs by one item; every kind's room entered (pictures inside, its people, its music); a café's order (paid, it heals);
// the respray garage driven into (his car in the booth, its screen, out again); a night club's front by night (neon, sign);
// texts in four languages. Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/places.mjs <out folder>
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
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(22) + ' ' + (info || '')); if (!ok) fails++; }
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => { errors.push(e.message); if (errors.length < 2) console.log('STACK', e.stack.split('\n').slice(0, 5).join(' / ')); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(1500);
// ---- counts, spread, offers
const sum = await page.evaluate(() => { const K = window.SK, S = K.SHOPS, n = {};
    for (const s of S) n[s.kind] = (n[s.kind] || 0) + 1;
    const clubs = S.filter(s => s.kind === 'club' || s.id === 'phare').length;
    let minD = 1e9; const C = S.filter(s => s.kind === 'club'); for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) minD = Math.min(minD, Math.hypot(C[i].px - C[j].px, C[i].pz - C[j].pz));
    const diff = (a, b) => a.filter(x => !b.includes(x)).length + b.filter(x => !a.includes(x)).length;
    const chains = {}; for (const k of ['club', 'biz', 'guns', 'courier']) { const L = S.filter(s => (k === 'club' ? s.kind === 'club' || s.id === 'phare' : s.kind === k && s.id !== 'phare') && s.offer); chains[k] = L.slice(1).map((s, i) => diff(L[i].offer, s.offer)); }
    const tpl = S.filter(s => s.kind !== 'race' && s.kind !== 'fight' && !s.tpl).map(s => s.id);
    return { n, clubs, minD: Math.round(minD), chains, tpl, offers: S.filter(s => s.offer).slice(0, 4).map(s => s.id + ':' + s.offer.join('/')) }; });
check('counts', sum.clubs === 20 && sum.n.biz === 11 && sum.n.guns === 2 && sum.n.courier === 3 && sum.n.race === 6 && sum.n.safe === 2 && sum.n.respray === 2, JSON.stringify(sum.n) + ' clubs ' + sum.clubs);
check('spread', sum.minD > 300, 'night clubs at least ' + sum.minD + ' m apart');
check('offers by one', Object.values(sum.chains).every(c => c.every(d => d === 1)), JSON.stringify(sum.chains) + ' · ' + sum.offers.join('  '));
check('every place a room', sum.tpl.length === 0, sum.tpl.join(', '));
// ---- each kind's room: in, a picture from inside, its people, its music, out
async function visit(id, night, name) {
    await page.evaluate(([id, night]) => { const K = window.SK, S = K.SHOPS.find(q => q.id === id); K.clock.min = night ? 22 * 60 : 11 * 60; K.setTod(night ? 2 : 0); K.walkTo(S.px, S.pz, S.h); }, [id, night]);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 500, timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(1200);
    if (night !== null) await page.screenshot({ path: path.join(OUT, 'front-' + name + '.png'), timeout: 120000 });
    await page.evaluate((id) => window.SK.enterPlace(id), id);
    const inOk = await page.waitForFunction(() => window.SK.room.on && !window.SK.inside.dir, null, { polling: 300, timeout: 30000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(2500);
    const st = await page.evaluate(() => { const K = window.SK; const p = K.player; p.camYaw = p.h; return { prompts: [...document.querySelectorAll('.prompt')].map(e => e.textContent + '|' + getComputedStyle(e).display + '|' + e.parentNode.id + '.' + e.parentNode.className), tpl: K.club.S.tpl, people: K.crowd.extra.filter(P => P.on && P.inRoom).length, music: K.inside.music, playing: K.snd.mus.name }; });
    await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(1200);      // (the same frame drawn again: no half-old frame in the picture)
    await page.screenshot({ path: path.join(OUT, 'room-' + name + '.png'), timeout: 120000 });
    await page.evaluate(() => window.SK.hold(false));
    return Object.assign({ inOk }, st);
}
const leave = async () => { await page.evaluate(() => window.SK.leaveClub()); await page.waitForFunction(() => !window.SK.room.on && !window.SK.inside.dir, null, { polling: 300, timeout: 20000 }).catch(() => {}); await page.waitForTimeout(500); };
const club = await page.evaluate(() => window.SK.SHOPS.find(s => s.kind === 'club').id);
let v = await visit(club, true, 'club'); check('room club', v.inOk && v.tpl === 'club' && v.people >= 8 && v.music.startsWith('club_'), JSON.stringify(v)); await leave();
const cafe = await page.evaluate(() => window.SK.SHOPS.find(s => s.id === 'cafe4').id);
v = await visit(cafe, false, 'cafe'); check('room café', v.inOk && v.tpl === 'cafe' && v.people >= 4 && v.music.startsWith('cafe_'), JSON.stringify(v));
// the order at the counter: walk to it, the menu, buy the first thing
const ord = await page.evaluate(async () => { const K = window.SK, W = new Float32Array(2); const c = K.club; const p = K.player; p.hp = 50; K.game.money = Math.max(K.game.money, 200);
    const ox = c.ox, oz = c.oz; const x = ox + c.ax * 0 + c.zx * 10.4, z = oz + c.az * 0 + c.zz * 10.4; p.x = x; p.z = z; p.P.x = p.P.rx = x; p.P.z = p.P.rz = z;
    await new Promise(r => setTimeout(r, 600)); const near = K.inside.near; K.roomInteract(); await new Promise(r => setTimeout(r, 600));
    const rows = K.shopRowsNow ? K.shopRowsNow() : null; return { near, at: K.shopAt(), m0: K.game.money, hp0: p.hp }; });
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, 'room-cafe-menu.png'), timeout: 120000 });
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
const ord2 = await page.evaluate(() => ({ m: window.SK.game.money, hp: window.SK.player.hp }));
check('café order', ord.near === 'menu' && ord.at === 'menu' && ord2.m < ord.m0 && ord2.hp > ord.hp0, JSON.stringify([ord, ord2]));
await page.keyboard.press('Escape').catch(() => {}); await page.evaluate(() => window.SK.openMenu(false)); await leave();
for (const [id, name, tpl, minP] of [['hakim', 'guns', 'guns', 2], ['colis', 'office', 'office', 1], ['home', 'flat', 'flat', 1]]) {
    v = await visit(id, false, name); check('room ' + name, v.inOk && v.tpl === tpl && v.people >= minP, JSON.stringify(v)); await leave();
}
// ---- the respray garage: driven in, his car in the booth, the screen, out
const gar = await page.evaluate(async () => { const K = window.SK, S = K.SHOPS.find(q => q.id === 'mourad'); K.clock.min = 11 * 60; K.drv(S.px, S.pz, S.h + Math.PI / 2); await new Promise(r => setTimeout(r, 2500)); return K.enterPlace('mourad'); });
const gIn = await page.waitForFunction(() => window.SK.room.on && window.SK.inside.garage && window.SK.club.cars.length === 1, null, { polling: 300, timeout: 30000 }).then(() => true).catch(() => false);
await page.waitForTimeout(2600);
await page.screenshot({ path: path.join(OUT, 'room-garage.png'), timeout: 120000 });
const gMenu = await page.evaluate(() => window.SK.menuState.open);
await page.evaluate(() => window.SK.openMenu(false));
const gOut = await page.waitForFunction(() => !window.SK.room.on && !window.SK.inside.dir && window.SK.drive.on, null, { polling: 300, timeout: 20000 }).then(() => true).catch(() => false);
check('garage', gar && gIn && gMenu && gOut, JSON.stringify({ gar, gIn, gMenu, gOut }));
// ---- texts
const tx = await page.evaluate(() => { const T = window.SK.TEXT || null; return T ? ['en', 'fr', 'es', 'ar'].map(l => ['tp_club', 'tp_cafe', 'in_menu', 'n_m_tea', 'p_m_harira', 'n_c_fragile', 'msg_ate'].filter(k => !T[l][k]).length) : null; });
check('texts', !tx || tx.every(n => n === 0), JSON.stringify(tx));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
