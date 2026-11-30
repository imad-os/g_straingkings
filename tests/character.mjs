// 0.8.8 (owner 2026-11-30): one character level, 1-20, from one XP pool (src/sim/focus.js). Checks every reward of 0.8.7's Focus
// now going into it (through the game's own events where a check can raise them), the full sprint, the XP curve, level-ups and
// every ability following the level (HP, real melee damage, sprint / stamina, Focus), death and arrest (the progress lost once,
// the level kept, the old penalties still there), a 0.8.7 save turned into levels, a reload, level 20, slow motion, a second
// character and Pause menu > Character. Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/character.mjs <out>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(30) + ' ' + (info || '')); if (!ok) fails++; }
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ': ' + e.message.split('\n')[0] + ')'));
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad; window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-GB' });
async function open(q) {
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.mouse.click(640, 360).catch(() => {});
    await page.waitForTimeout(2500);
    await page.evaluate(() => { SK.world.noTraffic = true; SK.resetPolice(); });
    return page;
}
const T0 = Date.now();
const Q = 'dev&fresh&story=1&arms&gfx=2&res=5&tod=0&weather=clear&nosound';
let page = await open(Q);
const st = () => page.evaluate(() => ({ level: SK.focus.level, xp: SK.focus.xp, total: SK.focus.total, hp: Math.round(SK.player.hp), S: Object.assign({}, SK.F.stats), energy: +SK.focus.energy.toFixed(2), on: SK.focus.on, scale: +SK.focus.scale.toFixed(2) }));
const gained = (fn) => page.evaluate(fn);
let s = await st();
await page.waitForTimeout(1500);
let bars = await page.evaluate(() => [getComputedStyle(document.querySelector('.fo:not(.sta)')).display, getComputedStyle(document.querySelector('.fo.sta')).display]);
check('bars hidden while full', bars[0] === 'none' && bars[1] === 'none', bars.join(', '));
check('starts at level 1', s.level === 1 && s.xp === 0 && s.S.hp === 100 && s.S.sprint === 20 && s.S.focus === 3 && s.hp === 100 && s.energy === 3, JSON.stringify({ level: s.level, hp: s.hp, S: s.S }));
// the curve: growing, configurable
let r = await page.evaluate(() => { const N = Array.from(SK.F.NEXT_XP); let up = true; for (let l = 2; l < 20; l++) if (N[l] <= N[l - 1]) up = false; return { n: N.slice(1, 20), up, sum: N.reduce((a, b) => a + b, 0) }; });
check('XP curve grows each level', r.up && r.n[0] === 150 && r.n[18] > r.n[0] * 20, 'L1->2 ' + r.n[0] + ', L10->11 ' + r.n[9] + ', L19->20 ' + r.n[18] + ', total ' + r.sum);

// 1. the 0.8.7 rewards into the one pool (deltas of the total given)
await page.evaluate(() => { const p = SK.player; SK.drv(p.x, p.z, SK.streetHeading(p.x, p.z)); });
await page.waitForTimeout(1500);
r = await gained(() => { const F = SK.F, a = SK.focus.total; for (let i = 0; i < 61 * 60; i++) F.focusDrive(1 / 60, 8); const b = SK.focus.total; for (let i = 0; i < 50 * 60; i++) F.focusDrive(1 / 60, 8); SK.damageCar(5); for (let i = 0; i < 20 * 60; i++) F.focusDrive(1 / 60, 8); return [b - a, SK.focus.total - b]; });
check('clean minute +10, a crash resets', r[0] === 10 && r[1] === 0, r.join(', '));
r = await gained(() => { const F = SK.F, a = SK.focus.total; F.challengeStart(); F.focusJobEnd('courier', 'delivered', ''); const b = SK.focus.total; F.challengeStart(); SK.damageCar(3); F.focusJobEnd('courier', 'delivered', ''); const c = SK.focus.total;
    F.challengeStart(); F.focusJobEnd('race', 'medal2', 'r1'); const d = SK.focus.total; F.challengeStart(); F.focusJobEnd('race', 'medal3', 'r1'); return [b - a, c - b, d - c, SK.focus.total - d]; });
check('driving challenge +75 once, clean', r.join() === '75,0,75,0', r.join(', '));
await page.evaluate(() => SK.walkTo(SK.player.x, SK.player.z, 0)); await page.waitForTimeout(800);
r = await gained(() => { const F = SK.F, x = () => SK.focus.total, a = x(); F.focusMissionPass('mA'); const b = x(); F.focusMissionPass('mA'); const c = x();
    F.focusMissionFail('mB', 'late'); F.focusMissionPass('mB'); const d = x(); F.focusMissionFail('mC', 'down'); F.focusMissionPass('mC'); return [b - a, c - b, d - c, x() - d]; });
check('missions 250 / 150 / 0, once', r.join() === '250,0,150,0', r.join(', '));
const spawnFight = (n) => page.evaluate((n) => { SK.clearAgents(); const p = SK.player, L = []; for (let i = 0; i < n; i++) { const A = SK.spawnAgent(1, 0, p.x + 6 + i, p.z + 6, 0); SK.setHostile(A, true); L.push(SK.agents.list.indexOf(A)); } return L; }, n);
const kill = (L) => page.evaluate((L) => { for (const i of L) { const P = SK.agents.list[i].P; SK.hurt(P, 999, P.rx + 1, P.rz, true); } }, L);
let t0 = (await st()).total; await kill(await spawnFight(2)); let t1 = (await st()).total;
check('encounter: 2 clean kills + win', t1 - t0 === 110, '+' + (t1 - t0));
t0 = t1; let L = await spawnFight(2); await page.evaluate(() => SK.hurtPlayer(5, SK.player.x + 1, SK.player.z)); await kill(L); t1 = (await st()).total;
check('encounter, hurt: the win only', t1 - t0 === 50, '+' + (t1 - t0));
r = await gained(() => { const F = SK.F, a = SK.focus.total; F.focusShot(true, true); F.focusShot(true, true); F.focusShot(true, true); F.focusShot(false, true); F.focusJobEnd('fight', 'ringWin', 0); F.focusJobEnd('fight', 'ringWin', 0); return SK.focus.total - a; });
check('headshots + streak, ring once', r === 45 + 20 + 75, '+' + r);

// 2. the full sprint: +10 once per emptying, only from (nearly) full; out of breath until 25 %
r = await gained(() => { const F = SK.F, S = SK.F.stamina, a = SK.focus.total; S.v = S.max; S.tired = false; S.run = 0; let n = 0, last = true;
    for (let i = 0; i < Math.ceil(S.max * 60) + 30; i++) { last = F.sprintStep(1 / 60, true); if (last) n++; }
    const one = SK.focus.total - a, tired = S.tired, again = F.sprintStep(1 / 60, true);
    for (let i = 0; i < 2 * 60; i++) F.sprintStep(1 / 60, false); const half = S.v;
    S.v = S.max * 0.5; S.tired = false; S.run = 0; for (let i = 0; i < S.max * 60; i++) F.sprintStep(1 / 60, true);
    return { one, sec: n / 60, tired, again, two: SK.focus.total - a - one, refill: half }; });
check('full sprint +10 once', r.one === 10 && r.tired && !r.again && r.two === 0 && Math.abs(r.sec - (await st()).S.sprint) < 0.2, JSON.stringify(r));

// 3. levels: the abilities follow; a new level heals the HP it adds
s = await st();
r = await page.evaluate(() => { const L0 = SK.focus.level, hp0 = SK.player.hp; SK.F.debugAward(20000); return { L0, L: SK.focus.level, xp: SK.focus.xp, hp0 }; });
await page.waitForTimeout(600);
s = await st();
const expect = (k, L) => page.evaluate(([k, L]) => SK.F.abilityAt(k, L), [k, L]);
check('levels up through the curve', s.level > r.L0 && s.level < 20 && s.xp < (await page.evaluate((l) => SK.F.NEXT_XP[l], s.level)), 'level ' + r.L0 + ' -> ' + s.level + ', ' + s.xp + ' XP into it');
check('abilities follow the level', s.S.hp === await expect('hp', s.level) && s.S.hp > 100 && s.S.hp < 150 && s.S.sprint > 20 && s.S.focus > 3 && s.S.melee > 1 && s.S.recov > 4, JSON.stringify(s.S));
const want = Math.min(s.S.hp, Math.round(r.hp0 + s.S.hp - (await expect('hp', r.L0))));
check('a new level heals the HP it adds', Math.abs(s.hp - want) <= 1, 'hp ' + Math.round(r.hp0) + ' -> ' + s.hp + ' (max ' + s.S.hp + ')');
r = await page.evaluate(() => { const v = []; for (let l = 1; l <= 20; l++) v.push(SK.F.abilityAt('hp', l)); let big = 0; for (let l = 1; l < 20; l++) big = Math.max(big, v[l] - v[l - 1]); return [v[0], v[19], big]; });
check('gradual: HP 100 -> 150, steps <= 3', r[0] === 100 && r[1] === 150 && r[2] <= 3, JSON.stringify(r));
await shot(page, '01-levelup.png');
// real melee damage: fists on a fighter in front, at this level and at level 1 (ratio = the melee factor)
const punch = () => page.evaluate(() => { SK.clearAgents(); const p = SK.player; SK.arms.cur = 0; SK.arms.act = 0; SK.arms.cool = 0; SK.aimRay.on = false;
    const A = SK.spawnAgent(1, 0, p.x + Math.sin(p.h) * 0.9, p.z + Math.cos(p.h) * 0.9, p.h + Math.PI); A.P.hp = 500; A.P.block = -1; const h0 = A.P.hp;
    SK.combatStep(1 / 60, false, false, false, true, false); for (let i = 0; i < 90 && A.P.hp === h0; i++) SK.combatStep(1 / 60, false, false, false, false, false); return h0 - A.P.hp; });
const dHigh = await punch(), mHigh = (await st()).S.melee;
await page.evaluate(() => SK.F.debugLevel(1)); const dLow = await punch();
check('melee damage scales', dLow > 0 && Math.abs(dHigh / dLow - mHigh) < 0.02, 'level 1: ' + dLow.toFixed(1) + ', level ' + s.level + ': ' + dHigh.toFixed(1) + ' (x' + mHigh.toFixed(3) + ')');
await page.evaluate((l) => SK.F.debugLevel(l), s.level);

// 4. a real sprint with the controller (L3 + the stick): the stamina drains, the bar shows
await page.evaluate(() => { SK.clearAgents(); SK.F.stamina.v = SK.F.stamina.max; window.__pad.axes = [0, -1, 0, 0]; window.__pad.timestamp++; });
await page.evaluate(() => window.__press(10, true)); await page.waitForTimeout(150); await page.evaluate(() => window.__press(10, false));
await page.waitForTimeout(2500);
r = await page.evaluate(() => ({ v: SK.F.stamina.v, max: SK.F.stamina.max, speed: SK.player.speed, bar: getComputedStyle(document.querySelector('.fo.sta')).display }));
check('sprinting drains stamina, bar shown', r.v < r.max - 0.3 && r.bar !== 'none', JSON.stringify(r));
await shot(page, '02-sprint.png');
await page.evaluate(() => { window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });

// 5. death: the progress toward the next level lost, once; the level and its abilities kept; HP full at his maximum
await page.evaluate(() => SK.F.debugAward(Math.floor(SK.F.NEXT_XP[SK.focus.level] / 2)));
const pre = await st();
await page.evaluate(() => SK.hurtPlayer(99999, SK.player.x + 1, SK.player.z));
await page.waitForFunction(() => !SK.game.over, null, { polling: 500, timeout: 90000 }).catch(() => {});
s = await st();
check('death: XP to 0, level kept', pre.xp > 0 && s.xp === 0 && s.level === pre.level && s.S.hp === pre.S.hp && s.hp === s.S.hp, 'level ' + pre.level + ' ' + pre.xp + ' XP -> level ' + s.level + ' ' + s.xp + ' XP, hp ' + s.hp);
r = await page.evaluate(() => { SK.F.debugAward(40); const a = SK.focus.xp; SK.F.focusFate(SK.game.deaths * 4096 + SK.game.arrests); return [a, SK.focus.xp, SK.game.deaths]; });
check('no double penalty for one fate', r[0] === 40 && r[1] === 40, JSON.stringify(r));
const toast = await page.evaluate(() => { const e = document.querySelector('#hud .toast'); return e ? e.textContent : ''; });
// 6. arrest: the same, and the old penalty (the guns taken) still there
await page.evaluate(() => { SK.arms.have[2] = true; SK.fate('busted'); });
await page.waitForFunction(() => !SK.game.over, null, { polling: 500, timeout: 90000 }).catch(() => {});
r = await page.evaluate(() => ({ xp: SK.focus.xp, level: SK.focus.level, gun: SK.arms.have[2], arrests: SK.game.arrests }));
check('arrest: XP to 0, guns still taken', r.xp === 0 && r.level === s.level && !r.gun && r.arrests === 1, JSON.stringify(r));

// 7. slow motion lasts the level's Focus
await page.evaluate(() => { SK.F.stopFocus(); SK.focus.energy = SK.F.stats.focus; });
await page.evaluate(() => window.__press(11, true)); await page.waitForTimeout(150); await page.evaluate(() => window.__press(11, false));
await page.waitForTimeout(800);
s = await st();
bars = await page.evaluate(() => getComputedStyle(document.querySelector('.fo:not(.sta)')).display);
check('Focus bar shown while in use', bars === 'block', bars);
check('Focus on (R3), time slowed', s.on && s.scale < 0.5 && s.energy <= s.S.focus, 'scale ' + s.scale + ', energy ' + s.energy + ' / ' + s.S.focus.toFixed(2));
await page.evaluate(() => SK.F.stopFocus());
await page.evaluate(() => { SK.focus.energy = SK.F.stats.focus; SK.F.stamina.v = SK.F.stamina.max; SK.F.stamina.tired = false; });
await page.waitForTimeout(4000);
bars = await page.evaluate(() => [getComputedStyle(document.querySelector('.fo:not(.sta)')).display, getComputedStyle(document.querySelector('.fo.sta')).display]);
check('bars gone again once full', bars[0] === 'none' && bars[1] === 'none', bars.join(', '));

// 8. Pause menu > Character
await page.evaluate(() => SK.openMenu(true)); await page.waitForTimeout(400);
const main = await page.evaluate(() => [...document.querySelectorAll('.gm-item .l')].map(e => e.textContent));
for (let i = 0; i < main.indexOf('Character'); i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(120); }
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
r = await page.evaluate(() => ({ title: document.querySelector('.gm-title').textContent, rows: [...document.querySelectorAll('.ch-row .l')].map(e => e.textContent), badge: (document.querySelector('.ch-badge b') || {}).textContent, xp: (document.querySelector('.ch-xpt') || {}).textContent }));
check('Character screen', r.title === 'Character' && r.rows.length === 4 && +r.badge === s.level, JSON.stringify(r));
await shot(page, '03-character-level.png');
for (const [i, f] of [[1, '04-strength.png'], [2, '05-stamina.png'], [3, '06-focus.png']]) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(350); await shot(page, f); }
r = await page.evaluate(() => [...document.querySelectorAll('.ch-stat .ch-sv')].map(e => e.textContent));
check('Focus card shows the duration', r.length === 1 && /s$/.test(r[0]), r.join());
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
r = await page.evaluate(() => ({ title: document.querySelector('.gm-title').textContent, f: (document.querySelector('.gm-item.f .l') || {}).textContent }));
check('Back: the pause menu, on Character', r.f === 'Character', JSON.stringify(r));
await page.evaluate(() => SK.openMenu(false));
// 9. level 20: MAX LEVEL, every ability at its top
await page.evaluate(() => SK.F.debugAward(999999)); await page.waitForTimeout(500);
s = await st();
check('level 20 = max', s.level === 20 && s.xp === 0 && s.S.hp === 150 && Math.abs(s.S.sprint - 55) < 1e-6 && Math.abs(s.S.focus - 10) < 1e-6 && Math.abs(s.S.melee - 1.3) < 1e-6, JSON.stringify(s.S));
await page.evaluate(() => SK.openMenu(true)); await page.waitForTimeout(300);
for (let i = 0; i < main.indexOf('Character'); i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(120); }
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
r = await page.evaluate(() => document.querySelector('.ch-badge span').textContent);
check('menu: MAX LEVEL', /max/i.test(r), r);
await shot(page, '07-max.png');
await page.evaluate(() => SK.openMenu(false));
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
await page.close();
// 10. a reload keeps the level, the XP and the dedupe; a 0.8.7 save becomes levels
page = await open(Q);
s = await st();
r = await page.evaluate(() => { const a = SK.focus.total; SK.F.focusMissionPass('mA'); SK.F.challengeStart(); SK.F.focusJobEnd('race', 'medal1', 'r1'); return SK.focus.total - a; });
check('saved: level 20, dedupe', s.level === 20 && s.hp === 150 && r === 0, JSON.stringify({ level: s.level, hp: s.hp, again: r }));
await page.evaluate(() => MyPC.save('focus', { v: 1, cur: 'rayan', c: { rayan: { xp: 1015, m: { mA: 4 } } } }));
await page.close();
page = await open(Q);
s = await st();
check('0.8.7 save -> level 4, 345 XP', s.level === 4 && s.xp === 345 && s.hp === s.S.hp, JSON.stringify({ level: s.level, xp: s.xp, hp: s.hp }));
r = await page.evaluate(() => { SK.setCharacter('second'); const a = [SK.focus.level, SK.focus.xp]; SK.setCharacter('rayan'); return [a, SK.focus.level]; });
check('per-character levels', r[0][0] === 1 && r[1] === 4, JSON.stringify(r));
check('no page errors (reload)', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log((fails ? fails + ' failed' : 'all passed') + '  (' + Math.round((Date.now() - T0) / 1000) + ' s)');
process.exit(fails ? 1 : 0);
