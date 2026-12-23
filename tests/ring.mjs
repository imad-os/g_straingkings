// The fight clubs (0.4.7 Le Hangar outdoors; 0.12.1: 20 indoor halls, src/sim/jobs.js, src/world/interior.js 'fight'): 20 halls on
// the map; at night in through the door (the loading screen), the hall with its crowd; the promoter's screen (this hall's
// fighter and purse); OK starts a fight in the pit; the remote's OK punches; a win pays the purse and moves on to the next
// fighter; knocked out = he falls and gets up (no hospital); out of the pit = forfeit; another hall: its own fighters, harder,
// better paid; out of the hall: the ring's people gone; by day the door is shut. Screenshots of each moment.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/ring.mjs <out folder>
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
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = [];
page.on('pageerror', e => errors.push(e.message));
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + info); if (!ok) fails++; }
const wait = (fn, arg, ms) => page.waitForFunction(fn, arg, { polling: 250, timeout: ms || 60000 }).then(() => true).catch(() => false);
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 }).catch(() => {});

await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=3&gfx=2&res=3&tod=2`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(640, 360).catch(() => {});
const lifted = () => wait(() => !window.SK.LOAD.on, null, 90000);
await lifted();
const halls = await page.evaluate(() => window.SK.SHOPS.filter(S => S.kind === 'fight').map(S => S.id + ':' + (S.name && S.name.big)));
check('20 halls', halls.length === 20, halls.slice(0, 5).join(', ') + ' ...');
// at night: through Le Hangar's door
await page.evaluate(() => { const K = window.SK; K.setClock(22 * 60); K.enterPlace('ring'); });
const inn = await wait(() => window.SK.room.on && window.SK.club.S && window.SK.club.S.tpl === 'fight', null, 30000);
await lifted(); await page.waitForTimeout(1500);
const ppl = await page.evaluate(() => window.SK.crowd.extra.filter(P => P.on && P.inRoom).length);
await shot('hall-in');
check('in the hall', inn && ppl >= 15, ppl + ' people inside');
// the promoter's screen (A / OK at his table), then a fight
await page.evaluate(() => { const K = window.SK, S = K.club.S; K.placePlayer(S.fx, S.fz, S.a0 + Math.PI); K.player.y = K.room.y; });
await page.waitForTimeout(800);
const near = await page.evaluate(() => window.SK.inside.near);
await page.evaluate(() => window.SK.roomInteract());
const menu = await wait(() => !!document.querySelector('.gm.on .gm-item.f'), null, 20000);
await page.waitForTimeout(500);
const row = await page.textContent('.gm-item.f').catch(() => '');
await shot('hall-promoter');
check('promoter', near === 'fight' && menu && /Bilal/.test(row) && /1[ .,\u00a0\u202f]?500 DH/.test(row), near + ' · ' + row);
const money0 = await page.evaluate(() => window.SK.game.money);
await page.keyboard.press('Enter');
const started = await wait(() => window.SK.jobs.kind === 'fight', null, 20000);
await page.waitForTimeout(1500);
const pos = await page.evaluate(() => { const K = window.SK, A = K.jobs.foe; return { py: K.player.y - K.room.y, ay: A.y - K.room.y, inRoom: A.P.inRoom }; });
await shot('hall-start');
check('start', started && Math.abs(pos.py) < 0.05 && Math.abs(pos.ay) < 0.05 && pos.inRoom, await page.textContent('#hud .ply .obj').catch(() => '') + ' · ' + JSON.stringify(pos));
// the bell, then OK punches until he is down
await wait(() => window.SK.jobs.t > 0.2, null, 60000);
let won = false;
for (let i = 0; i < 200 && !won; i++) {
    await page.keyboard.press('Enter'); await page.waitForTimeout(350);
    if (i === 6) await shot('hall-fight');
    won = await page.evaluate(() => window.SK.jobs.kind !== 'fight');
}
await page.waitForTimeout(1500);
await shot('hall-win');
const W = await page.evaluate(() => ({ money: window.SK.game.money, ring: window.SK.jobs.ring, hp: window.SK.player.hp, over: window.SK.game.over, ban: document.querySelector('.mban.on b') ? document.querySelector('.mban.on b').textContent : '' }));
check('win', won && W.ring === 1 && W.money === money0 + 1500 && !W.over && /winner/i.test(W.ban), 'purse ' + (W.money - money0) + ' DH, next fighter ' + W.ring + ', his health ' + Math.round(W.hp) + ', banner "' + W.ban + '"');
// the next fight: nearly out, knocked down: he falls and gets up, no hospital
await page.evaluate(() => { const K = window.SK; K.startFight(K.club.S, true, K.TEXT.en, false); });
await wait(() => window.SK.jobs.t > 0.2, null, 60000);
await page.evaluate(() => { window.SK.player.hp = 4; window.SK.player.armour = 0; });
const ko = await wait(() => window.SK.jobs.koT > 0, null, 120000);
await page.waitForTimeout(1200);
const koBan = await page.evaluate(() => document.querySelector('.mban.on b') ? document.querySelector('.mban.on b').textContent : '');
await shot('hall-ko');
const up = await wait(() => window.SK.jobs.koT <= 0 && window.SK.player.act === null, null, 120000);
const K1 = await page.evaluate(() => ({ hp: window.SK.player.hp, over: window.SK.game.over, kind: window.SK.jobs.kind, ring: window.SK.jobs.ring, spar: window.SK.game.spar }));
check('knockout', ko && up && !K1.over && K1.hp >= 30 && !K1.kind && K1.ring === 1 && !K1.spar && /knocked out/i.test(koBan), 'down and up again, health ' + Math.round(K1.hp) + ', banner "' + koBan + '"');
// out of the pit: forfeit
await page.evaluate(() => { const K = window.SK; K.startFight(K.club.S, true, K.TEXT.en, false); });
await wait(() => window.SK.jobs.t > 0.2, null, 60000);
await page.evaluate(() => { const K = window.SK, S = K.club.S; K.placePlayer(S.fx, S.fz, 0); K.player.y = K.room.y; });
const out = await wait(() => window.SK.jobs.kind === '', null, 30000);
check('forfeit', out && !(await page.evaluate(() => window.SK.arms.ring)), 'left the pit: fight over, fists rule lifted');
// out of the hall: the ring's people gone
await page.evaluate(() => window.SK.leaveClub());
await wait(() => !window.SK.room.on, null, 20000); await lifted();
const left = await page.evaluate(() => window.SK.agents.list.filter(A => A.on && A.P.inRoom).length);
check('left the hall', left === 0, left + ' ring people left over');
// another hall: its own fighters, harder, better paid
await wait(() => !window.SK.inside.dir, null, 20000);
await page.evaluate(() => window.SK.enterPlace('ring12'));
await wait(() => window.SK.room.on, null, 30000); await lifted(); await page.waitForTimeout(1200);
await shot('hall-12');
await page.evaluate(() => { const K = window.SK, S = K.club.S; K.placePlayer(S.fx, S.fz, S.a0 + Math.PI); K.player.y = K.room.y; });
await page.waitForTimeout(600);
await page.evaluate(() => window.SK.roomInteract());
await wait(() => !!document.querySelector('.gm.on .gm-item.f'), null, 20000); await page.waitForTimeout(500);
const row2 = await page.textContent('.gm-item.f').catch(() => '');
await shot('hall-12-promoter');
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
const purse2 = +String((row2.match(/(\d[\d ]*) DH/) || [0, '0'])[1]).replace(/ /g, '');
check('another hall', !/Bilal/.test(row2) && purse2 > 1500, row2);
await page.evaluate(() => window.SK.leaveClub()); await wait(() => !window.SK.room.on, null, 20000); await lifted();
// by day: the door is shut
await wait(() => !window.SK.inside.dir, null, 20000);
await page.evaluate(() => { const K = window.SK; K.setClock(12 * 60); K.enterPlace('ring'); });
await page.waitForTimeout(2500);
check('closed by day', !(await page.evaluate(() => window.SK.room.on)), 'not let in at noon');
check('page', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
