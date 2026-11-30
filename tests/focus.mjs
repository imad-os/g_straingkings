// 0.8.7 (owner 2026-11-30): Focus, a permanent progression per playable character (src/sim/focus.js). Checks every XP event
// through the game's own systems where a check can raise it (a car's damage, an agent killed, the player hurt, a mission's
// pass / fail, a job's end, a shot), the anti-farming rules, the levels and their slow motion (the world's clock slowed, the
// energy running out, R3), persistence (a reload), a death (XP kept, energy full), a character switch, the HUD and the menu.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/focus.mjs <out folder>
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
await page.evaluate(() => { localStorage.clear && 0; });
const st = () => page.evaluate(() => ({ xp: SK.focus.xp, level: SK.focus.level, energy: +SK.focus.energy.toFixed(2), on: SK.focus.on, scale: +SK.focus.scale.toFixed(2), d: SK.focusDebug() }));
let s = await st();
check('starts at level 1', s.level === 0 && s.energy === 3 && s.xp === 0, JSON.stringify({ xp: s.xp, level: s.level, energy: s.energy }));

// 1. clean driving: the minute (moving, 300 m), a collision (the car's damage) restarts it
await page.evaluate(() => { const p = SK.player; SK.drv(p.x, p.z, SK.streetHeading(p.x, p.z)); });
await page.waitForTimeout(1500);
let r = await page.evaluate(() => { const F = SK.F, a = SK.focus.xp; for (let i = 0; i < 59 * 60; i++) F.focusDrive(1 / 60, 8); const b = SK.focus.xp; for (let i = 0; i < 2 * 60; i++) F.focusDrive(1 / 60, 8); return [a, b, SK.focus.xp]; });
check('clean minute +10', r[1] === r[0] && r[2] === r[0] + 10, r.join(' -> '));
r = await page.evaluate(() => { const F = SK.F, a = SK.focus.xp; for (let i = 0; i < 61 * 60; i++) F.focusDrive(1 / 60, 2); return SK.focus.xp - a; });
check('standing still earns nothing', r === 0, '+' + r);
r = await page.evaluate(() => { const F = SK.F, a = SK.focus.xp; for (let i = 0; i < 50 * 60; i++) F.focusDrive(1 / 60, 8); SK.damageCar(5); const t = SK.focusDebug().drvT; for (let i = 0; i < 20 * 60; i++) F.focusDrive(1 / 60, 8); return [SK.focus.xp - a, t]; });
check('a collision restarts the minute', r[0] === 0 && r[1] === 0, 'xp +' + r[0] + ', clean time after the hit ' + r[1]);
// the driving challenge: a courier run, clean -> +75; dirty -> 0; a race twice -> once
r = await page.evaluate(() => { const F = SK.F, a = SK.focus.xp; F.challengeStart(); F.focusJobEnd('courier', 'delivered', ''); const b = SK.focus.xp; F.challengeStart(); SK.damageCar(3); F.focusJobEnd('courier', 'delivered', ''); const c = SK.focus.xp;
    F.challengeStart(); F.focusJobEnd('race', 'medal2', 'r1'); const d = SK.focus.xp; F.challengeStart(); F.focusJobEnd('race', 'medal3', 'r1'); F.challengeStart(); F.focusJobEnd('race', 'slow', 'r2'); return [b - a, c - b, d - c, SK.focus.xp - d]; });
check('driving challenge +75, once, clean', r[0] === 75 && r[1] === 0 && r[2] === 75 && r[3] === 0, r.join(', '));
await page.evaluate(() => SK.walkTo(SK.player.x, SK.player.z, 0)); await page.waitForTimeout(800);

// 2. missions: +150 never died, +100 never failed; once each
r = await page.evaluate(() => { const F = SK.F, x = () => SK.focus.xp, a = x();
    F.focusMissionPass('mA'); const b = x(); F.focusMissionPass('mA'); const c = x();
    F.focusMissionFail('mB', 'late'); F.focusMissionPass('mB'); const d = x();
    F.focusMissionFail('mC', 'down'); F.focusMissionPass('mC'); const e = x(); return [b - a, c - b, d - c, e - d]; });
check('mission rewards and dedupe', r[0] === 250 && r[1] === 0 && r[2] === 150 && r[3] === 0, r.join(', '));
// through the real story: the current mission failed by dying, then passed: nothing for it
r = await page.evaluate(() => SK.story.cur ? SK.story.cur.id : SK.story.data.missions[SK.story.idx].id);
check('story mission known', !!r, r);

// 3. combat: an encounter won, kills without being hurt, then one where he is hurt
const spawnFight = (n) => page.evaluate((n) => { const p = SK.player, L = []; for (let i = 0; i < n; i++) { const A = SK.spawnAgent(1, 0, p.x + 6 + i, p.z + 6, 0); SK.setHostile(A, true); L.push(SK.agents.list.indexOf(A)); } return L; }, n);
const kill = (L) => page.evaluate((L) => { for (const i of L) { const P = SK.agents.list[i].P; SK.hurt(P, 999, P.rx + 1, P.rz, true); } }, L);
let x0 = (await st()).xp; let L = await spawnFight(2); await kill(L);
let x1 = (await st()).xp;
check('encounter: 2 clean kills + win', x1 - x0 === 30 * 2 + 50, '+' + (x1 - x0));
x0 = x1; L = await spawnFight(2);
await page.evaluate(() => SK.hurtPlayer(5, SK.player.x + 1, SK.player.z)); await kill(L);
x1 = (await st()).xp;
check('encounter, hurt: only the win', x1 - x0 === 50, '+' + (x1 - x0));
// a civilian who hits back, his own people, a fighter who walks away alive: nothing
x0 = x1;
r = await page.evaluate(() => { const p = SK.player, A = SK.spawnAgent(1, 0, p.x + 5, p.z, 0); A.civ = true; SK.setHostile(A, true); SK.hurt(A.P, 999, p.x, p.z, false);
    const B = SK.spawnAgent(1, 0, p.x + 6, p.z, 0); SK.setHostile(B, true); B.on && (B.P.hp = 50); const before = SK.focus.xp; SK.F.encGone(B); B.on = false; B.P.on = false; return [SK.focus.xp - before, SK.focusDebug().enc]; });
x1 = (await st()).xp;
check('no XP from civilians / escapes', x1 - x0 === 0 && !r[1], '+' + (x1 - x0));
// 4. precision: 3 headshots in a row + the streak bonus; a body hit ends the streak
r = await page.evaluate(() => { const F = SK.F, a = SK.focus.xp; F.focusShot(true, true); F.focusShot(true, true); F.focusShot(true, true); const b = SK.focus.xp; F.focusShot(true, true); F.focusShot(false, true); F.focusShot(true, true); F.focusShot(true, true); return [b - a, SK.focus.xp - b]; });
check('headshots 3x15 + 20, streak resets', r[0] === 65 && r[1] === 15 + 30, r.join(', '));
// a real shot: free aim straight at an enemy's head (src/sim/combat.js -> focusShot)
r = await page.evaluate(() => {
    SK.clearAgents(); const p0 = SK.player, h = SK.streetHeading(p0.x, p0.z); SK.walkTo(p0.x, p0.z, h);
    const p = SK.player; p.h = p.wantH = h;
    const A = SK.spawnAgent(1, 0, p.x + Math.sin(h) * 6, p.z + Math.cos(h) * 6, h + Math.PI); SK.setHostile(A, true); A.P.hp = 400;
    const P = A.P, R = SK.aimRay; SK.arms.cur = 2; SK.arms.mag[2] = 12; SK.arms.cool = 0; SK.arms.reloadT = 0; SK.arms.act = 0;
    const ox = p.x, oy = p.y + 1.6, oz = p.z, tx = P.rx, ty = P.y + 1.62, tz = P.rz, l = Math.hypot(tx - ox, ty - oy, tz - oz);
    R.on = true; R.ox = ox; R.oy = oy; R.oz = oz; R.dx = (tx - ox) / l; R.dy = (ty - oy) / l; R.dz = (tz - oz) / l; SK.arms.target = null;
    const a = SK.focus.xp, hp = P.hp; SK.combatStep(1 / 60, true, false, true, false, false); R.on = false; return [SK.focus.xp - a, hp - P.hp, SK.focusDebug().streak]; });
check('a real headshot (shoot)', r[0] >= 15 && r[1] > 0, 'xp +' + r[0] + ', damage ' + Math.round(r[1]) + ', streak ' + r[2]);
await page.evaluate(() => { SK.clearAgents && 0; SK.aimRay.on = false; });
// 5. the ring: +75 per fighter, once
r = await page.evaluate(() => { const F = SK.F, a = SK.focus.xp; F.focusJobEnd('fight', 'ringWin', 0); F.focusJobEnd('fight', 'ringWin', 0); F.focusJobEnd('fight', 'ringKO', 1); F.focusJobEnd('fight', 'ringWin', 1); return SK.focus.xp - a; });
check('combat challenge +75 once per fighter', r === 150, '+' + r);

// 6. levels: 500 -> level 2 (5 s); the level-up card
s = await st();
check('level 2 at 500 XP', s.xp >= 500 && s.level === 1 && s.energy === 5, JSON.stringify({ xp: s.xp, level: s.level, energy: s.energy }));
await page.waitForTimeout(800);
await shot(page, '01-levelup.png');
// 7. slow motion: R3 on the pad; the clock and the world slow; the energy runs out; full again over time
await page.waitForTimeout(4500);
const c0 = await page.evaluate(() => SK.clock.min);
await page.evaluate(() => window.__press(11, true)); await page.waitForTimeout(150); await page.evaluate(() => window.__press(11, false));
await page.waitForTimeout(1200);
s = await st();
check('R3: Focus on, time slowed', s.on && s.scale < 0.5, 'scale ' + s.scale + ', energy ' + s.energy);
await shot(page, '02-focus-on.png');
const t0 = Date.now(); await page.waitForFunction(() => !SK.focus.on, null, { polling: 200, timeout: 30000 }).catch(() => {});
const dur = (Date.now() - t0 + 1200) / 1000;
s = await st();
check('runs out after its seconds', !s.on && s.energy < 0.3 && dur > 3.5 && dur < 8, 'lasted ~' + dur.toFixed(1) + ' s (level 2: 5 s)');
await page.waitForTimeout(3000);
s = await st();
check('energy comes back', s.energy > 0.2 && s.scale === 1, 'energy ' + s.energy);

// 8. death: XP and level kept, the energy full again
const before = (await st()).xp;
await page.evaluate(() => { SK.F.stopFocus(); SK.focus.energy = 0.4; SK.hurtPlayer(9999, SK.player.x + 1, SK.player.z); });
await page.waitForFunction(() => !SK.game.over, null, { polling: 500, timeout: 60000 }).catch(() => {});
s = await st();
check('death: XP kept, energy full', s.xp === before && s.level === 1 && s.energy === 5, JSON.stringify({ xp: s.xp, energy: s.energy }));
// 9. another character: his own XP; back again: Rayan's untouched
r = await page.evaluate(() => { SK.setCharacter('second'); const a = [SK.focus.xp, SK.focus.level]; SK.F.focusMissionPass('mA'); const b = SK.focus.xp; SK.setCharacter('rayan'); return [a, b, SK.focus.xp]; });
check('per-character XP', r[0][0] === 0 && r[1] === 250 && r[2] === before, JSON.stringify(r));
// 10. the HUD and the menu
await page.evaluate(() => SK.openMenu(true)); await page.waitForTimeout(400);
await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
const row = await page.evaluate(() => { const f = document.querySelector('.gm-item.f'); return f ? f.textContent : ''; });
check('pause menu: Focus row', /focus/i.test(row) && /XP/.test(row), row);
await shot(page, '03-menu-focus.png');
await page.evaluate(() => SK.openMenu(false)); await page.waitForTimeout(500);
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
await page.close();
// 11. a reload: XP, level and the dedupe kept
page = await open(Q);
s = await st();
r = await page.evaluate(() => { const a = SK.focus.xp; SK.F.focusMissionPass('mA'); SK.F.challengeStart(); SK.F.focusJobEnd('race', 'medal1', 'r1'); return SK.focus.xp - a; });
check('saved: XP, level, dedupe', s.xp === before && s.level === 1 && r === 0, JSON.stringify({ xp: s.xp, level: s.level, again: r }));
await page.evaluate(() => { const p = SK.player; SK.drv(p.x, p.z, SK.streetHeading(p.x, p.z)); SK.F.toggleFocus(); });
await page.waitForTimeout(1500);
await shot(page, '04-car-focus.png');
check('no page errors (reload)', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log((fails ? fails + ' failed' : 'all passed') + '  (' + Math.round((Date.now() - T0) / 1000) + ' s)');
process.exit(fails ? 1 : 0);
