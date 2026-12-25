// Act 1 (0.6.0, src/sim/missions.js, assets/missions/act1*.json): every mission's text in 4 languages, its places on the streets;
// then four missions played with the remote's keys and dev teleports (the car moved, never the rules): m4 Wheelman (a cutscene
// skipped with OK, Yassine picked up and dropped against the clock, he runs back, home), m6 Follow the Money (a tail: not too
// close, not too far, to the stash), m10 Saha's Answer (a chase: rammed until it stops, the kidnappers, Ilyas home) and m12 Cash
// Exchange (a robbery: hold the bureau 25 s, the getaway car, the garage). Screenshots of the cutscenes. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/story.mjs <out folder>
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
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(12) + ' ' + info); if (!ok) fails++; }

// ---- the data: every key a mission uses, in every language
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/missions/act1.json')));
const TX = {}; for (const l of ['en', 'fr', 'es', 'ar']) TX[l] = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/missions/act1.' + l + '.json')));
const keys = new Set(), places = [];
for (const M of D.missions) {
    keys.add(M.id + '.title'); if (Array.isArray(M.start)) places.push([M.id + ' start', M.start[0], M.start[1]]);
    for (const S of M.steps) {
        for (const v of S.slice(1)) if (typeof v === 'string' && /^(m\d+|gen)\./.test(v)) keys.add(v);
        if (S[0] === 'chase') keys.add(S[1] + '.name');
        if (S[0] === 'say' && S[1] !== 'rayan') for (const l in TX) if (!TX[l].names[S[1]]) keys.add('names.' + S[1]);
        const at = { goto: 1, deliver: 2, drop: 2, hold: 1, tail: 2, chase: 2, npccar: 3, car: 3 }[S[0]];
        if (at && typeof S[at] === 'number') places.push([M.id + ' ' + S[0], S[at], S[at + 1]]);
    }
}
const missing = []; for (const l in TX) for (const k of keys) if (!(k.startsWith('names.') ? TX[l].names[k.slice(6)] : TX[l][k])) missing.push(l + ':' + k);
check('texts', !missing.length && D.missions.length === 16, D.missions.length + ' missions, ' + keys.size + ' texts in 4 languages' + (missing.length ? '  missing ' + missing.slice(0, 6).join(', ') : ''));

const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&inputlog&fresh&story=3&gfx=2&res=3&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(640, 360).catch(() => {});
const wait = (fn, arg, ms) => page.waitForFunction(fn, arg, { polling: 250, timeout: ms || 60000 }).then(() => true).catch(() => false);
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 }).catch(() => {});
const st = () => page.evaluate(() => { const K = window.SK, S = K.story, M = S.cur; return { id: M ? M.id : '', idx: S.idx, step: M ? M.steps[S.step] && M.steps[S.step][0] : '', obj: K.mission.obj, sub: K.mission.sub, cine: K.cine.on, money: K.game.money, timer: +K.mission.timer.toFixed(1), banner: K.mission.bannerKind + ':' + K.mission.bannerSub }; });

// ---- the places: each on (or by) a street
const far = await page.evaluate((P) => { const K = window.SK, o = new Float32Array(4), bad = [];
    for (const [n, x, z] of P) { const ok = K.nearestRoad(x, z, o), d = ok ? Math.hypot(o[0] - x, o[2] - z) : 1e9; if (d > 25) bad.push(n + ' ' + Math.round(d) + ' m'); }
    return bad; }, places);
check('places', !far.length, places.length + ' places within 25 m of a street' + (far.length ? '  far: ' + far.join(', ') : ''));

// helpers: him in a car at (x, z) (the mission car's own paint when given: the story knows it by its paint), stopped
const ready = async () => { await wait(() => window.SK.LOAD.on, null, 4000); return wait(() => !window.SK.LOAD.on, null, 120000); };   // (0.12.0: a teleport: the loading screen comes on the next frame, then lifts once the place is built)
const carAt = async (x, z, h, paint) => { await page.evaluate(([x, z, h, paint]) => { const K = window.SK; K.drv(x, z, h, paint === 'ride' ? K.story.cars._ride.c : paint ? K.story.cars[paint].c : null); }, [x, z, h, paint]); await page.waitForTimeout(100); await ready(); };
const safe = () => page.evaluate(() => { const P = window.SK.player; P.hp = window.SK.F.stats.hp; P.armour = 100; });   // (his full health: 0.13.1 doubled it)
const skip = async (name) => { const c = await wait(() => window.SK.cine.on, null, 60000); await page.waitForTimeout(1800); if (name) await shot(name); const s0 = await st(); await page.keyboard.press('Enter'); await wait(() => !window.SK.cine.on, null, 20000); return c ? s0 : null; };
const atStep = (k, ms) => wait((k) => { const S = window.SK.story; return S.cur && S.cur.steps[S.step] && S.cur.steps[S.step][0] === k; }, k, ms || 60000);
const actor = (tag) => page.evaluate((tag) => { const A = window.SK.agents.list.find(a => a.on && a.tag === tag); return A ? { x: A.x, z: A.z } : null; }, tag);

// ---- m4 Wheelman: the cutscene (skipped), Yassine to the Kasbah gate against the clock, back home
{
    const M = D.missions[3];
    await page.evaluate(([x, z]) => window.SK.walkTo(x + 1.5, z + 1, 0), M.start); await page.waitForTimeout(100); await ready();
    await page.waitForTimeout(2500);
    const prompt = await page.textContent('#hud .prompt').catch(() => '');
    await page.keyboard.press('Enter');
    const c = await skip('story-m4-cutscene'), bars = await page.evaluate(() => getComputedStyle(document.querySelector('.ply .lb.t')).transform);
    await wait(() => !!window.SK.mission.obj, null, 3000).catch(() => {});   // (the objective comes a few frames after the cutscene's end)
    const s1 = await st();
    check('m4 cutscene', /Wheelman/.test(prompt) && c && c.cine && c.sub && !s1.cine && /Yassine/.test(s1.obj), 'prompt "' + prompt + '", line "' + (c && c.sub) + '", then "' + s1.obj + '"');
    const y = await actor('yassine'); await carAt(y.x + 3, y.z, 0);
    const picked = await wait(() => !!window.SK.story.ride, null, 40000);
    await shot('story-m4-pickup');
    const s2 = await st();
    check('m4 pickup', picked && s2.timer > 100, 'Yassine in the car, the clock at ' + s2.timer + ' s');
    await carAt(-289, -803, 0, 'ride');   // (0.16.20: the Kasbah's edge, where a car can get)
    const dropped = await atStep('walk', 40000) || await atStep('wait', 1000) || await atStep('spawn', 1000) || await atStep('say', 1000);
    const back = await wait(() => !!window.SK.story.ride && window.SK.story.cur && window.SK.story.cur.steps[window.SK.story.step][0] === 'drop', null, 120000);
    await shot('story-m4-back');
    await carAt(340, -501, 0, 'ride');
    const end = await skip('story-m4-end');
    const done = await wait(() => window.SK.story.idx === 4 && !window.SK.story.cur, null, 30000);
    const s3 = await st();
    check('m4 passed', dropped && back && end && done && s3.money >= 1200, 'dropped at the gate, he ran back, home; mission passed, money ' + s3.money + ' (' + s3.banner + ')');
}
const ended = await wait(() => !window.SK.story.cur && window.SK.story.coolT <= 0, null, 30000);
check('m4 ended', ended, 'no mission running after m4 (an OK meant for its last scene starts nothing)');
// ---- m6 Follow the Money: the tail
{
    await page.evaluate(() => { const K = window.SK; K.story.idx = 5; K.walkTo(-662, -833, 0); }); await page.waitForTimeout(100); await ready();
    await page.waitForTimeout(2000);
    await page.keyboard.press('Enter'); await skip('story-m6-cutscene');
    await carAt(-856 + 50, -207, 0);
    await atStep('tail', 60000);
    let spotted = false, t0 = Date.now(), arrived = false, worst = 0;
    while (Date.now() - t0 < 420000) {                              // stay ~45 m behind it, as a careful driver would
        const r = await page.evaluate(() => { const K = window.SK, N = K.story.npc.collector, S = K.story; if (!S.cur) return { over: true }; if (!N) return { gone: true };
            const c = N.c, b = 45, x = c.x - Math.sin(c.h) * b, z = c.z - Math.cos(c.h) * b, o = new Float32Array(4);
            if (K.nearestRoad(x, z, o)) K.drv(o[0], o[2], c.h, null);
            return { step: S.cur.steps[S.step][0], close: S.closeT, far: S.farT, warn: S.warn }; });
        if (r.over || r.gone || r.step !== 'tail') { arrived = r.step !== 'tail' && !r.over; break; }
        worst = Math.max(worst, r.close, r.far);
        await page.waitForTimeout(1200);
    }
    const s = await st();
    check('m6 tail', arrived || s.id === 'm6' && s.step !== 'tail', 'followed the collector to the stash (closest call ' + worst.toFixed(1) + ' s), now: ' + s.step + ' ' + s.obj);
    await shot('story-m6-stash');
    await wait(() => !window.SK.story.cur, null, 60000);
}
// ---- m10 Saha's Answer: the chase
{
    await page.evaluate(() => { const K = window.SK; K.story.idx = 9; K.story.cur = null; });
    if (!(await wait(() => window.SK.story.cur && window.SK.story.npc.kidnap, null, 60000))) console.log('  m10 did not start:', JSON.stringify(await page.evaluate(() => { const K = window.SK, S = K.story; return { idx: S.idx, cur: S.cur && S.cur.id, step: S.cur && S.cur.steps[S.step], cool: S.coolT, near: S.near, load: K.LOAD.on, jobs: K.jobs.kind, gig: !!K.gig.cur, over: K.game.over, cam: K.cam(), held: K.isHeld(), menu: K.menuState.open }; })));
    await atStep('chase', 60000);
    const k = await page.evaluate(() => { const c = window.SK.story.npc.kidnap.c; return { x: c.x, z: c.z, h: c.h }; });
    await carAt(k.x - Math.sin(k.h) * 60, k.z - Math.cos(k.h) * 60, k.h);
    let rams = 0;
    for (let i = 0; i < 40; i++) {                                 // he catches up and rams it from behind
        const r = await page.evaluate(() => { const K = window.SK, N = K.story.npc.kidnap; if (!N || N.hp <= 0) return { hp: N ? N.hp : -1 };
            const c = N.c, x = c.x - Math.sin(c.h) * 6, z = c.z - Math.cos(c.h) * 6;
            K.drv(x, z, c.h, null); const v = K.drive.veh; v.vx = Math.sin(c.h) * (N.v + 9); v.vz = Math.cos(c.h) * (N.v + 9); return { hp: N.hp }; });
        if (r.hp <= 0) break; rams++;
        await page.waitForTimeout(1500);
    }
    await shot('story-m10-rammed');
    const stopped = await atStep('kill', 30000);
    await page.evaluate(() => { const K = window.SK; for (const A of K.agents.list) if (A.on && A.tag === 'kidnappers') K.hurt(A.P, 999, A.x + 1, A.z, true); });
    const cut = await skip('story-m10-ilyas');
    const il = await actor('ilyas');
    if (il) await carAt(il.x + 3, il.z, 0);
    for (let i = 0; i < 6; i++) { await page.evaluate(() => { const v = window.SK.drive.veh; if (v) { v.vx = v.vz = 0; } }); await page.waitForTimeout(300); }   // (held still: the pickup needs the car stopped)
    const ride = await wait(() => !!window.SK.story.ride, null, 70000);
    if (!ride) console.log('  no pickup:', JSON.stringify(await page.evaluate(() => { const K = window.SK, S = K.story, v = K.drive.veh; return { step: S.cur && S.cur.steps[S.step], t: +S.t.toFixed(1), sub: S.sub, il: K.agents.list.filter(a => a.on && a.tag).map(a => [a.tag, a.mode, Math.round(a.x), Math.round(a.z)]), car: K.drive.on ? [Math.round(v.px), Math.round(v.pz), +v.speed.toFixed(2)] : null }; })));
    if (ride) await carAt(-663, -834, 0, 'ride');
    const end = ride && await skip('story-m10-home');
    const done = await wait(() => window.SK.story.idx === 10 && !window.SK.story.cur, null, 30000);
    check('m10 chase', stopped && cut && ride && end && done, 'rammed ' + rams + ' times until it stopped, the kidnappers down, Ilyas picked up and home' + (stopped && cut && ride && end && done ? '' : ' ' + JSON.stringify({ stopped, cut, ride, end, done, now: await st() })));
}
// ---- m12 Cash Exchange: the robbery
{
    await page.evaluate(() => { const K = window.SK; K.story.idx = 11; K.walkTo(-58, 45, 0); }); await page.waitForTimeout(100); await ready();
    await page.waitForTimeout(2500);
    await page.keyboard.press('Enter');
    await atStep('goto', 30000);
    await page.evaluate(() => window.SK.walkTo(2, -3, 0)); await page.waitForTimeout(100); await ready();
    await atStep('hold', 30000);
    await page.waitForTimeout(3000);
    await shot('story-m12-hold');
    const h0 = await st();
    let held = false; const t0 = Date.now();
    while (Date.now() - t0 < 120000) { await safe(); await page.evaluate(() => { const P = window.SK.player; if (Math.hypot(P.x - 2, P.z + 3) > 5) window.SK.walkTo(2, -3, 0); }); const s = await st(); if (s.step !== 'hold') { held = s.id === 'm12'; break; } await page.waitForTimeout(1500); }   // (a few metres: no loading screen)
    const g = await page.evaluate(() => { const c = window.SK.story.cars.getaway; return c ? { x: c.x, z: c.z, h: c.h } : null; });
    if (g) await carAt(g.x, g.z, g.h, 'getaway');
    await atStep('lose', 30000);
    await page.evaluate(() => { const K = window.SK; K.heat.level = 0; });
    await atStep('deliver', 30000);
    await carAt(340, -501, 0, 'getaway');
    const end = await skip('story-m12-mourad');
    const done = await wait(() => window.SK.story.idx === 12 && !window.SK.story.cur, null, 30000);
    check('m12 robbery', h0.timer > 0 && held && end && done, 'held the bureau (the clock from ' + h0.timer + ' s), the getaway car, the garage');
}
check('page', !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'no page errors');
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
