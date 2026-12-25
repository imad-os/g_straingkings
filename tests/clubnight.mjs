// 0.15.0 (owner: night clubs for adults): a club by night, the player 18+: the guests dressed for the night out (party dresses,
// sequins, shirts), two go-go dancers on their podiums in sequinned stage outfits, the doormen in black, the VIP behind its rope
// (closed: the opening blocks him; paid 500 DH: the doorman steps aside, he walks in). Pictures. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/clubnight.mjs <out folder>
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(22) + ' ' + (info || '')); if (!ok) fails++; }
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => { errors.push(e.message); if (errors.length < 2) console.log('STACK', e.stack.split('\n').slice(0, 5).join(' / ')); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(1500);

await page.evaluate(() => { const K = window.SK; K.age.v = 1; K.age.kid = false; K.setMature(true); K.applyAge(); K.game.money = 2000; });
const id = await page.evaluate(() => window.SK.SHOPS.find(s => s.kind === 'club').id);
await page.evaluate((id) => { const K = window.SK, S = K.SHOPS.find(q => q.id === id); K.clock.min = 23 * 60; K.setTod(2); K.walkTo(S.px, S.pz, S.h); }, id);
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 500, timeout: 90000 }).catch(() => {});
await page.waitForTimeout(1200);
await page.evaluate((id) => window.SK.enterPlace(id), id);
const inOk = await page.waitForFunction(() => window.SK.room.on && !window.SK.inside.dir, null, { polling: 300, timeout: 30000 }).then(() => true).catch(() => false);
await page.waitForTimeout(2500);
const ppl = await page.evaluate(() => { const K = window.SK, L = K.crowd.extra.filter(P => P.on && P.inRoom);
    return { n: L.length, pod: L.filter(P => P.role === 'pod').map(P => [P.fstyle, P.col[23]]), door: L.filter(P => P.role === 'door' || P.role === 'vip').map(P => [P.col[4], P.col[15]]),
        women: L.filter(P => P.body === 1 && !P.role).map(P => P.col[23]), men: L.filter(P => P.body === 0 && !P.role).map(P => P.col[7] & 1) }; });
check('in at night', inOk && ppl.n >= 10, JSON.stringify({ n: ppl.n }));
check('podium dancers, sequins', ppl.pod.length === 2 && ppl.pod.every(p => p[1] >= 5), JSON.stringify(ppl.pod));
check('doormen in black, heavy', ppl.door.length === 2 && ppl.door.every(d => d[0] < 30 && d[1] > 200), JSON.stringify(ppl.door));
check('guests dressed for it', ppl.women.length >= 1 && ppl.women.every(s => s >= 2) && ppl.men.every(m => m === 1), JSON.stringify(ppl));
// pictures: the dance floor and the podiums from the door, the VIP rope
const look = (x, z, lx, lz) => page.evaluate(([x, z, lx, lz]) => { const K = window.SK, W = new Float32Array(2), c = K.club; const p = K.player;
    const wx = c.ox + c.ax * x + c.zx * z, wz = c.oz + c.az * x + c.zz * z, tx = c.ox + c.ax * lx + c.zx * lz, tz = c.oz + c.az * lx + c.zz * lz;
    K.placePlayer(wx, wz, Math.atan2(tx - wx, tz - wz)); p.y = c.oy; p.camYaw = p.h; p.camInit = false; }, [x, z, lx, lz]);
await look(0.5, 4.5, 0.5, 13); await page.waitForTimeout(2500); await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(OUT, '01-dancefloor.png') }); await page.evaluate(() => window.SK.hold(false));
await look(2.6, 11.5, 6.5, 14.5); await page.waitForTimeout(2500); await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(OUT, '02-vip-rope.png') }); await page.evaluate(() => window.SK.hold(false));
// the VIP: closed (walking into the opening keeps him out), paid, open
const into = async () => { await look(4.0, 13.5, 8, 13.5); await page.waitForTimeout(400);
    return page.evaluate(async () => { const K = window.SK, c = K.club, p = K.player, W = new Float32Array(2);
        for (let k = 0; k < 40; k++) { p.x += Math.sin(p.h) * 0.08; p.z += Math.cos(p.h) * 0.08; K.room.collide(p, 0.3); }
        const dx = p.x - c.ox, dz = p.z - c.oz; return +(dx * c.ax + dz * c.az).toFixed(2); }); };
const xClosed = await into();
await look(4.25, 14.45, 8, 14.45); await page.waitForTimeout(400);
const near = await page.evaluate(() => window.SK.inside.near);
const m0 = await page.evaluate(() => window.SK.game.money);
await page.evaluate(() => window.SK.roomInteract()); await page.waitForTimeout(600);
const paid = await page.evaluate(() => ({ open: window.SK.club.vipOpen, money: window.SK.game.money }));
const xOpen = await into();
await page.evaluate(() => { const K = window.SK, p = K.player; p.h += Math.PI; p.camYaw = p.h - 0.3; }); await page.waitForTimeout(2500);
await page.evaluate(() => window.SK.hold(true)); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, '03-in-the-vip.png') }); await page.evaluate(() => window.SK.hold(false));
check('VIP: closed, 500 DH, open', near === 'vip' && xClosed < 4.4 && paid.open && m0 - paid.money === 500 && xOpen > 5.2, JSON.stringify({ near, xClosed, paid: m0 - paid.money, xOpen }));
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
