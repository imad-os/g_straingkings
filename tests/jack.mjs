// Parked vehicles and carjacked drivers (0.10.8, owner 2026-12-01).
// 1. Parked vehicles: at most 4 within the drawn distance, 2 where there are a few buildings, none without buildings
//    (world.js parkStep, SK.parkInfo), at a few places of the city.
// 2. A driver pulled out of his car: 30 % try to stop him, 20 % attack, the rest run; none vanish in sight (main.js
//    carjacked, people.js vic, agents.js lostT). 40 drivers rolled (SK.jackNear), then one real carjack of a traffic car.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/jack.mjs <out folder>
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
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);

// ---- 1. parked vehicles at a few places
// (places of the city's list; each snapped onto the nearest street point, ONLY=a,b picks some)
const START = await page.evaluate(() => { const p = window.SK.player; return window.SK.TOUR0 = [p.x, p.z, p.h]; });
const PLACES = [['start', null], ['medina', [60, -641]], ['mountain', [-1500, -540]], ['mesnana golf', [-3940, 2040]], ['route de rabat', [-4455, 3797]],
    ['charf-mghogha', [2903, 3550]], ['el balia', [3838, 1027]]].filter(p => !process.env.ONLY || process.env.ONLY.split(',').includes(p[0]));
const seen = [];
for (const [name, at] of PLACES) {
    if (at) await page.evaluate(([x, z]) => { const K = window.SK; let best = 1e18, bx = x, bz = z, h = 0;
        for (const r of K.world.area.roads) for (let k = 0; k + 5 < r.p.length; k += 3) { const d = (r.p[k] - x) ** 2 + (r.p[k + 2] - z) ** 2; if (d < best) { best = d; bx = r.p[k]; bz = r.p[k + 2]; h = Math.atan2(r.p[k + 3] - bx, r.p[k + 5] - bz); } }
        K.walkTo(bx, bz, h); }, at);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 500, timeout: 120000 }).catch(() => {});
    const max = [];
    for (let k = 0; k < 8; k++) {                                     // 12 s: the count settles (one change every 0.5 s)
        await page.waitForTimeout(1500);
        max.push(await page.evaluate(() => { const I = window.SK.parkInfo; return [I.n, I.target, I.lots]; }));
    }
    const last = max[max.length - 1], top = Math.max(...max.map(m => m[0]));
    seen.push([name, last]);
    await page.screenshot({ path: path.join(OUT, 'park-' + name.replace(/ /g, '-') + '.png'), timeout: 120000 });
    check('parked ' + name, top <= 4 && last[0] <= last[1] + 1 && (last[1] > 0 || last[0] === 0), 'n ' + last[0] + ' target ' + last[1] + ' lots ' + last[2] + ' (most ' + top + ')');
}
check('parked: some places 2+', seen.some(s => s[1][0] >= 2), JSON.stringify(seen));

// ---- 2. drivers pulled out: the odds, and nobody vanishing
await page.evaluate(() => window.SK.walkTo(window.SK.TOUR0[0], window.SK.TOUR0[1], window.SK.TOUR0[2]));
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 500, timeout: 120000 }).catch(() => {});
await page.waitForTimeout(2000);
const odds = await page.evaluate(async () => {
    const K = window.SK, p = K.player; let made = 0;
    for (let i = 0; i < 40; i++) {
        if (K.jackNear(p.x + Math.sin(p.h) * 2.5, p.z + Math.cos(p.h) * 2.5)) made++;
        if (i % 4 === 3) { K.clearAgents(); }                         // (the agents' pool is small: clear it between rounds)
    }
    K.clearAgents();
    return { made, J: Object.assign({}, K.JACK) };
});
const J = odds.J;
check('jacked: odds', J.n === 40 && J.resist >= 4 && J.resist <= 22 && J.attack >= 2 && J.attack <= 16 && J.run >= 10, JSON.stringify(J));
// one of each, watched: the resister and the attacker come after him, the runner stays in the world
async function one(kind) {
    return page.evaluate(async (kind) => {
        const K = window.SK, p = K.player;
        for (let tries = 0; tries < 60; tries++) {
            K.clearAgents();
            const before = Object.assign({}, K.JACK);
            K.jackNear(p.x + Math.sin(p.h) * 2.5, p.z + Math.cos(p.h) * 2.5);
            if (K.JACK.last === kind) {
                const A = K.agents.list.find(a => a.on && a.civ);
                const P = kind === 'run' ? K.crowd.list.find(q => q.on && q.vic) : null;
                return { ok: true, hostile: A ? A.hostile : null, resist: A ? A.resist : null, dmgK: A ? A.dmgK : null, runner: !!P };
            }
        }
        return { ok: false };
    }, kind);
}
const r1 = await one('resist');
await page.waitForTimeout(1500);
const r1b = await page.evaluate(() => { const K = window.SK, A = K.agents.list.find(a => a.on && a.civ); return A ? { d: Math.hypot(A.x - K.player.x, A.z - K.player.z), hostile: A.hostile, hp: K.player.hp } : null; });
await page.screenshot({ path: path.join(OUT, 'jack-resist.png'), timeout: 120000 });
check('jacked: resists', r1.ok && r1.hostile && r1.resist && r1.dmgK < 0.5 && r1b && r1b.hostile && r1b.d < 6, JSON.stringify([r1, r1b]));
const r2 = await one('attack');
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, 'jack-attack.png'), timeout: 120000 });
check('jacked: attacks', r2.ok && r2.hostile && !r2.resist && r2.dmgK === 1, JSON.stringify(r2));
// he walks away fast: the attacker loses him and gives up (leaves), not vanishes
await page.evaluate(() => { const K = window.SK, p = K.player; K.walkTo(p.x + 60, p.z, 0); });
await page.waitForTimeout(8000);
const gaveUp = await page.evaluate(() => { const K = window.SK, A = K.agents.list.find(a => a.on && a.civ); return A ? { on: A.on, hostile: A.hostile, mode: A.mode, d: Math.hypot(A.x - K.player.x, A.z - K.player.z) } : null; });
check('jacked: gives up', !!gaveUp && !gaveUp.hostile && gaveUp.mode === 3, JSON.stringify(gaveUp));
const r3 = await one('run');
check('jacked: runs', r3.ok && r3.runner, JSON.stringify(r3));
// the runner: in the world for 20 s while near / in sight
let stays = true, d0 = 0;
for (let k = 0; k < 10; k++) {
    await page.waitForTimeout(2000);
    const s = await page.evaluate(() => { const K = window.SK, P = K.crowd.list.find(q => q.on && q.vic); return P ? Math.hypot(P.rx - K.player.x, P.rz - K.player.z) : -1; });
    if (k === 2) await page.screenshot({ path: path.join(OUT, 'jack-run.png'), timeout: 120000 });
    if (s < 0) { stays = false; console.log('runner gone at', k, 'last d', d0); break; }
    d0 = s;
}
check('jacked: runner stays', stays || d0 > 90, 'last distance ' + Math.round(d0));

// ---- 3. a real carjack: a traffic car held still beside him, A
const real = await page.evaluate(async () => {
    const K = window.SK, C = K.world.cars, p = K.player;
    const c = C.moving.filter(c => c.si !== 8 && !c.npc).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!c) return { ok: false, why: 'no traffic' };
    const hold = setInterval(() => { c.v = 0; }, 5);
    const h = c.h, x = c.x - Math.cos(h) * 1.9, z = c.z + Math.sin(h) * 1.9;
    K.walkTo(x, z, h + Math.PI / 2);
    window.__hold = hold; window.__car = c;
    return { ok: true, si: c.si };
});
check('real: a traffic car', real.ok, JSON.stringify(real));
if (real.ok) {
    const n0 = await page.evaluate(() => window.SK.JACK.n);
    for (let k = 0; k < 6; k++) {                                     // A until the sequence starts
        await page.keyboard.press('Enter'); await page.waitForTimeout(400);
        if (await page.evaluate(() => window.SK.seq.on)) break;
    }
    await page.waitForFunction((n0) => window.SK.JACK.n > n0, n0, { polling: 300, timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, 'jack-real.png'), timeout: 120000 });
    const st = await page.evaluate(() => { clearInterval(window.__hold); const K = window.SK; return { n: K.JACK.n, last: K.JACK.last, seq: K.seq.on, driving: K.drive.on }; });
    check('real: driver reacts', st.n > n0, JSON.stringify(st));
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
