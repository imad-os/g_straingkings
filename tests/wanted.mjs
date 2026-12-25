// The wanted level (0.8.4, src/sim/police.js, src/sim/heli.js, src/sim/agents.js): the owner's crime table (who saw it, the stars
// each brings, points adding up), the search times (30 / 45 / 60 / 75 / 90 s), the chase (cars on the streets by A*, roles,
// ramming), the crews on foot spread round him, the helicopter and its light (4 stars, night), the army (5 stars).
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/wanted.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(26) + ' ' + (info || '')); if (!ok) fails++; }

// a fake Xbox-style pad (standard mapping) the page can move: window.__pad.axes / buttons
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;



const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ')'));
async function open(q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-GB' });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForTimeout(2500);
    return { page, ctx };
}
// sim seconds (the frames are slow here: wait on the game's own clock)
const simWait = async (page, s) => { await page.evaluate(() => { window.__t0 = window.SK.clock.min; }); await page.waitForFunction((s) => (window.SK.clock.min - window.__t0) >= s || window.SK.clock.min < window.__t0, s, { polling: 300, timeout: 600000 }).catch(() => {}); };
const T0 = Date.now();
const { page, ctx } = await open('dev&fresh&story=1&arms&gfx=2&res=5&tod=0&weather=clear&nosound');
const st = () => page.evaluate(() => { const H = window.SK.heat; return { l: H.level, p: +H.pts.toFixed(1), left: Math.round(H.left), seen: H.seen, unseen: +H.unseen.toFixed(1) }; });
const reset = () => page.evaluate(() => { window.SK.resetPolice(); });
// a passer-by beside him (a witness who calls)
const witness = () => page.evaluate(() => { const K = window.SK, p = K.player, C = K.crowd; for (let i = 0; i < C.active; i++) { const P = C.list[i]; if (P.on && !P.agent && P.down <= 0) { P.x = P.rx = p.x + 4; P.z = P.rz = p.z + 2; P.free = 0; P.watch = 0; return true; } } return false; });
// ---------------------------------------------------------------- 1. the crime table
{
    await reset();
    // nothing for speeding / an accidental crash: no crime is reported for them (only a second crash in 20 s is one)
    const crashes = await page.evaluate(() => { const D = window.SK.drive; const r0 = D.rams; D.crashAt = -1e9; return r0; });
    // a punch with people near: a call, one star a few seconds later
    await witness();
    await page.evaluate(() => { const K = window.SK, p = K.player; K.crime(p.x, p.z, 1); });
    let a = await st();
    await simWait(page, 10);                                       // (0.16.12: a witness's call takes 5-9 s)
    let b = await st();
    check('punch: a call, 1 star', a.l === 0 && b.l === 1, 'at once ' + a.l + ', after the call ' + b.l + ' (' + b.p + ' points)');
    // more punches: 2 stars at 4 points
    await page.evaluate(() => { const K = window.SK, p = K.player; for (let i = 0; i < 3; i++) K.crime(p.x, p.z, 1); });
    await frames(page, 3); b = await st();
    check('punches add up: 2 stars', b.l === 2, b.l + ' stars, ' + b.p + ' points');
    await reset();
    // killing an officer: 3 stars at once
    await page.evaluate(() => { const K = window.SK, p = K.player; K.crime(p.x, p.z, 5); });
    await frames(page, 3); b = await st();
    check('officer killed: 3 stars', b.l === 3, b.l + ' stars');
    await page.evaluate(() => { const K = window.SK, p = K.player; K.crime(p.x, p.z, 5); K.crime(p.x, p.z, 5); });
    await frames(page, 3); b = await st();
    check('more officers: 4 stars', b.l === 4, b.l + ' stars, ' + b.p + ' points');
    await reset();
    // a punch on an officer: 2 stars; a police car taken: at least 1
    await page.evaluate(() => { const K = window.SK, p = K.player; K.crime(p.x, p.z, 4); });
    await frames(page, 3); b = await st();
    const c = await page.evaluate(() => { const K = window.SK, p = K.player; K.resetPolice(); K.crime(p.x, p.z, 9); return 0; });
    await frames(page, 3); let b2 = await st();
    check('officer punched 2, police car 1-2', b.l === 2 && b2.l >= 1 && b2.l <= 2, 'punch an officer ' + b.l + ', take a police car ' + b2.l);
    await reset();
    // killing pedestrians with the car: 2 then 3 stars
    await witness();
    await page.evaluate(() => { const K = window.SK, p = K.player; for (let i = 0; i < 2; i++) K.crime(p.x, p.z, 11); });
    await simWait(page, 10); b = await st();
    await page.evaluate(() => { const K = window.SK, p = K.player; for (let i = 0; i < 2; i++) K.crime(p.x, p.z, 11); });
    await frames(page, 3); b2 = await st();
    check('car kills: 2 then 3 stars', b.l === 2 && b2.l === 3, '2 killed ' + b.l + ', 4 killed ' + b2.l);
    await reset();
}
// ---------------------------------------------------------------- 2. the search times
{
    const want = [30, 45, 75, 115, 170], got = [];   // (0.33.0)
    for (let l = 1; l <= 5; l++) { await page.evaluate((l) => { window.SK.setWanted(l); window.SK.heat.unseen = 0.01; }, l); await frames(page, 2); const s = await page.evaluate(() => window.SK.heat.left); got.push(Math.round(s)); }
    check('search times', got.every((v, i) => Math.abs(v - want[i]) <= 1), got.join(' / ') + ' s');
    // out of sight long enough: lost
    await page.evaluate(() => { const K = window.SK; K.resetPolice(); K.setWanted(2); K.heat.cx += 5000; });   // (no helicopter left from the 5 stars above to see him)
    await page.evaluate(() => { window.SK.heat.unseen = 44; });                      // (outside the circle: the full rate)
    await simWait(page, 3);
    const s = await st();
    check('lost after the search', s.l === 0, s.l + ' stars ' + JSON.stringify(s) + ' ' + JSON.stringify(await page.evaluate(() => { const K = window.SK; return { cars: K.policeCars().filter(c => c.mode).map(c => c.mode + ':' + Math.round(Math.hypot(c.x - K.player.x, c.z - K.player.z)) + (c.sees ? 's' : '')), heli: K.heli && K.heli.on, agentsSeen: K.agents.seen }; })));
    await reset();
}
// (0.33.0) inside the search circle the count runs slower than outside it
{
    const rate = async (off) => { await page.evaluate((off) => { const K = window.SK; K.resetPolice(); K.setWanted(5); K.heat.cx += off; K.heat.unseen = 0.01; for (const c of K.policeCars()) c.sees = false; }, off);
        await page.evaluate(() => { window.__w = window.SK.world.time; window.__u = window.SK.heat.unseen; }); await page.waitForTimeout(2000);
        return page.evaluate(() => +((window.SK.heat.unseen - window.__u) / (window.SK.world.time - window.__w)).toFixed(2)); };
    const inside = await rate(0), outside = await rate(5000);
    check('the circle: slow inside', inside > 0.3 && inside < 0.55 && outside > 0.85, 'inside ' + inside + ', outside ' + outside);
    await reset();
}
// ---------------------------------------------------------------- 3. a chase at 3 stars: the cars come by the streets, roles, ramming
{
    await page.evaluate(() => { const K = window.SK, p = K.player; K.world.noTraffic = true; K.drv(p.x, p.z, K.streetHeading(p.x, p.z)); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.SK.setWanted(3));
    await simWait(page, 25);
    const r = await page.evaluate(() => { const C = window.SK.policeCars().filter(c => c.mode); return { n: C.length, modes: C.map(c => c.mode).join(''), roles: C.map(c => c.role).join(''), near: Math.round(Math.min(...C.map(c => c.near))) }; });
    check('3 stars: cars on the way', r.n >= 2, r.n + ' cars, modes ' + r.modes + ', roles ' + r.roles + ', nearest ' + r.near + ' m');
    await simWait(page, 20);
    const r2 = await page.evaluate(() => { const K = window.SK, v = K.drive.veh, C = K.policeCars().filter(c => c.mode), d = (x, z) => Math.hypot(x - v.px, z - v.pz);   // (real distances: c.near is kept only while a car drives)
        const offs = K.agents.list.filter(A => A.on && A.role === 0 && !A.inCar && A.P.hp > 0).map(A => Math.round(d(A.x, A.z)));
        return { n: C.length, near: Math.round(Math.min(...C.map(c => d(c.x, c.z)))), list: C.map(c => c.mode + ':' + Math.round(d(c.x, c.z))).join(' '), offs: Math.min(999, ...offs), seen: K.heat.seen }; });
    check('3 stars: they reach him', r2.near < 60 || r2.offs < 40, 'nearest car ' + r2.near + ' m, officer ' + r2.offs + ' m (' + r2.list + '), seen ' + r2.seen);
    await shot(page, 'wanted-1-chase.png');
}
// ---------------------------------------------------------------- 4. on foot at 2 stars: the crew out, spread round him
{
    await page.evaluate(() => { const K = window.SK, p = K.player; K.resetPolice(); K.walkTo(K.drive.veh.px + 3, K.drive.veh.pz, 0); });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.SK.setWanted(2));
    await page.evaluate(() => { window.SK.player.hp = 1e6; });
    await simWait(page, 40);
    const r = await page.evaluate(() => { const K = window.SK, p = K.player, A = K.agents.list.filter(a => a.on && a.role === 0 && !a.inCar && a.P.hp > 0); return { n: A.length, ang: A.map(a => Math.round(Math.atan2(a.x - p.x, a.z - p.z) * 57.3)), d: A.map(a => Math.round(Math.hypot(a.x - p.x, a.z - p.z))) }; });
    const spread = r.ang.length > 1 ? Math.max(...r.ang) - Math.min(...r.ang) : 0;
    check('2 stars on foot: the crew out', r.n >= 2, r.n + ' officers at ' + r.d.join(', ') + ' m, angles ' + r.ang.join(', ') + '°');
    await shot(page, 'wanted-2-foot.png');
}
// ---------------------------------------------------------------- 5. 4 stars at night: the helicopter and its light
{
    await page.evaluate(() => { const K = window.SK; K.resetPolice(); K.setClock(23 * 60); K.setWanted(4); });
    await simWait(page, 20);
    const h = await page.evaluate(() => { const H = window.SK.heli, p = window.SK.player; return { on: H.on, d: Math.round(Math.hypot(H.x - p.x, H.z - p.z)), alt: Math.round(H.y - p.y), light: Math.round(Math.hypot(H.lx - p.x, H.lz - p.z)), sees: H.sees }; });
    check('4 stars: the helicopter', h.on && h.d < 120, JSON.stringify(h));
    // a look up at it from where he stands (the world held, the camera aimed at it)
    await page.evaluate(() => { const K = window.SK, H = K.heli, p = K.player; K.hold(true); const a = H.h + 2.2; K.eye[0] = H.x + Math.sin(a) * 22; K.eye[1] = H.y + 6; K.eye[2] = H.z + Math.cos(a) * 22; K.look[0] = H.x; K.look[1] = H.y; K.look[2] = H.z; });
    await page.waitForTimeout(2500);
    await shot(page, 'wanted-3-heli-night.png');
    await page.evaluate(() => { const K = window.SK, H = K.heli; K.eye[0] = H.x + (H.x - H.lx) * 0.15; K.eye[1] = H.y + 4; K.eye[2] = H.z + (H.z - H.lz) * 0.15; K.look[0] = H.lx; K.look[1] = H.ly; K.look[2] = H.lz; });   // (from just behind the helicopter, down its light)
    await page.waitForTimeout(2500);
    await shot(page, 'wanted-4-searchlight.png');
    await page.evaluate(() => window.SK.hold(false));
}
// ---------------------------------------------------------------- 6. 5 stars: the army
{
    await page.evaluate(() => { const K = window.SK; K.setClock(12 * 60); K.setWanted(5); K.player.hp = 1e6; });
    await simWait(page, 45);
    const r = await page.evaluate(() => { const K = window.SK, C = K.policeCars().filter(c => c.mode), A = K.agents.list.filter(a => a.on && a.role === 0 && a.P.hp > 0); return { cars: C.map(c => c.unit + ':' + c.style).join(' '), soldiers: A.filter(a => a.unit === 2).length, heli: K.heli.on && K.heli.army }; });
    check('5 stars: the army', /2:(suv|pickup)/.test(r.cars) && r.heli, JSON.stringify(r));
    await shot(page, 'wanted-5-army.png');
    await page.evaluate(() => { const K = window.SK, A = K.agents.list.find(a => a.on && a.unit === 2 && !a.inCar); if (!A) return; K.hold(true); const p = K.player; K.eye[0] = A.x + Math.sin(A.h) * 3.5; K.eye[1] = A.y + 1.7; K.eye[2] = A.z + Math.cos(A.h) * 3.5; K.look[0] = A.x; K.look[1] = A.y + 1.2; K.look[2] = A.z; });
    await page.waitForTimeout(2000);
    await shot(page, 'wanted-6-soldier.png');
    await page.evaluate(() => window.SK.hold(false));
}
check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
