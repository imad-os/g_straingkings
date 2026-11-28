// The fight club (0.4.7, src/sim/jobs.js): at night the promoter and a crowd wait at Le Hangar; OK at the promoter opens its
// screen, OK there starts a fight; the remote's OK punches; a win pays the purse and moves on to the next fighter; knocked out
// = he falls and gets up (no hospital); out of the circle = forfeit; by day it is closed. Screenshots of each moment.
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
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = [];
page.on('pageerror', e => errors.push(e.message));
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(14) + ' ' + info); if (!ok) fails++; }
const wait = (fn, arg, ms) => page.waitForFunction(fn, arg, { polling: 250, timeout: ms || 60000 }).then(() => true).catch(() => false);
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 }).catch(() => {});

await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=3&gfx=2&res=3&tod=2`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(640, 360).catch(() => {});
// to Le Hangar: in front of the promoter, facing him and the ring
await page.evaluate(() => { const K = window.SK, S = K.jobs.venue, dx = S.px - S.cx, dz = S.pz - S.cz, d = Math.hypot(dx, dz); K.placePlayer(S.px + dx / d * 2.2, S.pz + dz / d * 2.2, Math.atan2(-dx, -dz)); });
const crowd = await wait(() => window.SK.jobs.crowdOn && window.SK.jobs.crowd.length >= 8, null, 60000);
await page.waitForTimeout(4000);
const prompt = await page.textContent('#hud .prompt').catch(() => '');
await shot('ring-arrive');
check('crowd', crowd && /Hangar/.test(prompt), 'promoter + ' + (await page.evaluate(() => window.SK.jobs.crowd.length - 1)) + ' people · prompt: ' + prompt);

// OK: the promoter's screen; OK: fight
await page.keyboard.press('Enter');
const menu = await wait(() => !!document.querySelector('.gm.on .gm-item.f'), null, 20000);
await page.waitForTimeout(500);
const row = await page.textContent('.gm-item.f').catch(() => '');
await shot('ring-menu');
check('screen', menu && /Bilal/.test(row) && /250 DH/.test(row), row);
const money0 = await page.evaluate(() => window.SK.game.money);
await page.keyboard.press('Enter');
const started = await wait(() => window.SK.jobs.kind === 'fight', null, 20000);
await page.waitForTimeout(1500);
await shot('ring-start');
check('start', started, await page.textContent('#hud .ply .obj').catch(() => ''));

// the bell, then OK punches (the remote: full aim at the nearest threat) until he is down
await wait(() => window.SK.jobs.t > 0.2, null, 60000);
let won = false;
for (let i = 0; i < 160 && !won; i++) {
    await page.keyboard.press('Enter'); await page.waitForTimeout(350);
    if (i === 6) await shot('ring-fight');
    won = await page.evaluate(() => window.SK.jobs.kind !== 'fight');
}
await page.waitForTimeout(1500);
await shot('ring-win');
const W = await page.evaluate(() => ({ money: window.SK.game.money, ring: window.SK.jobs.ring, hp: window.SK.player.hp, over: window.SK.game.over, ban: document.querySelector('.mban.on b') ? document.querySelector('.mban.on b').textContent : '' }));
check('win', won && W.ring === 1 && W.money === money0 + 250 && !W.over && /winner/i.test(W.ban), 'purse ' + (W.money - money0) + ' DH, next fighter ' + W.ring + ', his health ' + Math.round(W.hp) + ', banner "' + W.ban + '"');

// the next fight: he is nearly out, the opponent knocks him down: he falls and gets up, no hospital
await page.evaluate(() => { const K = window.SK, S = K.jobs.venue; K.startFight(S, true); });
await wait(() => window.SK.jobs.t > 0.2, null, 60000);
await page.evaluate(() => { window.SK.player.hp = 4; window.SK.player.armour = 0; });
const ko = await wait(() => window.SK.jobs.koT > 0, null, 120000);
await page.waitForTimeout(1200);
const koBan = await page.evaluate(() => document.querySelector('.mban.on b') ? document.querySelector('.mban.on b').textContent : '');
await shot('ring-ko');
const up = await wait(() => window.SK.jobs.koT <= 0 && window.SK.player.act === null, null, 120000);
const K1 = await page.evaluate(() => ({ hp: window.SK.player.hp, over: window.SK.game.over, kind: window.SK.jobs.kind, ring: window.SK.jobs.ring, spar: window.SK.game.spar }));
check('knockout', ko && up && !K1.over && K1.hp >= 30 && !K1.kind && K1.ring === 1 && !K1.spar && /knocked out/i.test(koBan), 'down and up again, health ' + Math.round(K1.hp) + ', fate "' + K1.over + '", banner "' + koBan + '"');

// out of the circle: forfeit
await page.evaluate(() => { const K = window.SK, S = K.jobs.venue; K.startFight(S, true); });
await wait(() => window.SK.jobs.t > 0.2, null, 60000);
await page.evaluate(() => { const K = window.SK, S = K.jobs.venue; K.placePlayer(S.cx + 14, S.cz, 0); });
const out = await wait(() => window.SK.jobs.kind === '' , null, 30000);
check('forfeit', out && !(await page.evaluate(() => window.SK.arms.ring)), 'left the circle: fight over, fists rule lifted');

// by day: closed
await page.evaluate(() => { const K = window.SK, S = K.jobs.venue, dx = S.px - S.cx, dz = S.pz - S.cz, d = Math.hypot(dx, dz); K.setTod(0); K.placePlayer(S.px + dx / d * 2.2, S.pz + dz / d * 2.2, Math.atan2(-dx, -dz)); });
await page.waitForTimeout(3000);
await page.keyboard.press('Enter');
await wait(() => !!document.querySelector('.gm.on .gm-item.f'), null, 20000);
await page.waitForTimeout(500);
const closed = await page.textContent('.gm-item.f').catch(() => '');
await shot('ring-day');
await page.keyboard.press('Escape');
check('closed', /sunset/i.test(closed), closed);
check('page', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
