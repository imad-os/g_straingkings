// (0.43.0) the police career's cases: the commissioner's call once a game day on duty, the marker at the station, the briefing
// cutscene, Case 1 played (the stolen saloon driven by the game, filmed from the police drone, the garage crew arrested through
// the L wheel's orders), the day's gate, Case 5 played (the police helicopter on the white hatchback, the roadblock, landing,
// arrests), Cases 2-4 started. Pictures of each.
//   SDK=/path/to/mypc-sdk.js node tests/cases.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log("FAIL hard time limit"); process.exit(2); }, 900000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=2&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { window.SK.setClock(11 * 60); window.SK.cop.nextT = 9999; });
await settle();

const sleep = (ms) => page.waitForTimeout(ms);
const until = async (f, ms, a) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(f, a)) return true; await sleep(250); } return false; };
const stepName = () => ev(() => { const K = window.SK, M = K.story.cur; return M ? M.steps[K.story.step][0] : ''; });
// skip a cutscene and run steps until one of the given kinds (or none left)
const runTo = async (kinds, ms) => until((k) => { const K = window.SK, M = K.story.cur; if (!M) return true; if (K.cine.on) K.story.skip = true; return k.includes(M.steps[K.story.step][0]); }, ms, kinds);
// every suspect of tag: walked up to, ordered hands up, cuffed, arrested (a fighter is calmed first: the test is about the orders)
async function arrestAll(tag) {
    const log = [];
    for (let i = 0; i < 60; i++) {
        const r = await ev((tag) => {
            const K = window.SK, C = K.cop.call; if (!C) return 'nocall';
            const A = C.sus.find(A => A.ctag === tag && A.on && A.sus && A.P.hp > 0 && A.sus.st !== 'booked');
            if (!A) return 'none';
            const S = A.sus; S.nat = 0; if (S.st === 'hostile' || S.st === 'flee' || S.st === 'calm') { S.st = 'calm'; if (A.hostile) K.setHostile(A, false); A.mode = 4; A.speed = 0; }
            K.walkTo(A.x + Math.sin(A.h) * 1.6, A.z + Math.cos(A.h) * 1.6, A.h + Math.PI);
            for (const o of ['hands', 'cuff', 'arrest']) K.copOrder(o);
            return S.st;
        }, tag);
        log.push(r); if (r === 'none' || r === 'nocall') break;
        await sleep(400);
    }
    return log.join(',');
}
const facts = () => ev(() => { const K = window.SK; return { idx: K.story.idx, cur: K.story.cur ? K.story.cur.id : null, step: K.story.cur ? K.story.cur.steps[K.story.step][0] : '', obj: K.mission.obj, sub: K.mission.sub, foe: K.mission.foe, day: K.career.day, cd: K.career.caseDay }; });

// the police story is loaded: five cases, each the other side of a crime-story mission
const ld = await ev(() => { const K = window.SK, D = K.story.data; return { which: K.story.which, n: D.missions.length, mirror: D.missions.map(M => M.mirror), t0: K.story.text['c1.title'], boss: K.story.text.names.boss, idx: K.story.idx }; });
check(ld.which === 'badge' && ld.n === 9 && ld.mirror.slice(0, 5).join() === 'm2,m12,m6,m13,m14' && ld.t0 && ld.idx === 0, 'the police story: 9 cases, the first 5 mirroring crime missions (' + JSON.stringify(ld) + ')');
// off duty: no case, no call
await sleep(1500);
const off = await ev(() => ({ call: !!window.SK.wu.call, near: window.SK.story.near, start: window.SK.fx.start.on }));
check(!off.call && !off.start, 'off duty: no case offered (' + JSON.stringify(off) + ')');
// on duty: the commissioner rings, the marker at the station's door
await ev(() => window.SK.stationUse('shift'));
const rang = await until(() => window.SK.wu.call && window.SK.wu.call.who === 'boss', 8000);
const mk = await ev(() => { const K = window.SK, M = K.story.data.missions[0]; return { start: K.fx.start.on, x: Math.round(K.fx.start.x), z: Math.round(K.fx.start.z), d: Math.round(Math.hypot(K.fx.start.x - K.player.x, K.fx.start.z - K.player.z)), brief: (K.wu.th.boss || []).map(m => m.k) }; });
check(rang && mk.start && mk.d < 12 && mk.brief.includes('c1.brief'), 'on duty: the commissioner calls, the case marker at the station (' + JSON.stringify(mk) + ')');
await ev(() => window.SK.openPhone(true)); await sleep(1500);
await shot('case_call');
await ev(() => { window.SK.wu.call = null; window.SK.openPhone(false); }); await sleep(600);
// at the marker: the briefing
await ev(() => { const K = window.SK; K.walkTo(K.fx.start.x, K.fx.start.z, K.player.h); });
await sleep(800);
const nearT = await ev(() => window.SK.story.near);
check(nearT === 0, 'at the marker the case can start (' + nearT + ')');
await ev(() => window.SK.storyBegin(0));
await until(() => window.SK.cine.on && /Haddou/.test(window.SK.mission.sub), 8000);
await sleep(1200);
const cut = await facts();
check(/Commissioner Haddou/.test(cut.sub), 'Case 1 opens with the commissioner\'s briefing (' + cut.sub.slice(0, 60) + ')');
await shot('case1_briefing');
await until(() => /Benali/.test(window.SK.mission.sub), 20000); await sleep(800);
await shot('case1_briefing_benali');
await runTo(['goto'], 30000);
const g1 = await facts(); check(g1.step === 'goto' && /grey saloon/.test(g1.obj), 'Case 1: drive to where the saloon was taken (' + g1.obj + ')');
// his patrol car, near the scene; the drone from its trunk
await ev(() => { const K = window.SK; K.stationUse('pv0'); });
await ev(() => { const K = window.SK, N = K.story.npc.grey; K.walkTo(N.c.x + 60, N.c.z + 20, 0); });
await settle();
await ev(() => { const K = window.SK, c = K.world.cars.left.find(q => q.patrol); if (c) { c.x = K.player.x + 3; c.z = K.player.z; c.y = K.heightAt(c.x, c.z); } });
await runTo(['watch'], 15000);
const w0 = await facts(); check(w0.step === 'watch' && /drone/.test(w0.sub), 'Case 1: the saloon waits; launch the drone (' + w0.sub + ')');
const okRc = await ev(() => { const K = window.SK; K.rcStart(0); return K.rc.on; });
check(okRc, 'the police drone comes out of the patrol car\'s trunk');
// fly it over the saloon: held 22 m above it while it drives
const film = async (ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await ev(() => { const K = window.SK, N = K.story.npc.grey; if (!N || !K.rc.on) return 'x'; const o = K.rc.o; o.x = N.c.x - Math.sin(N.c.h) * 14; o.z = N.c.z - Math.cos(N.c.h) * 14; o.y = N.c.y + 22; o.vx = o.vy = o.vz = 0; return K.story.cur ? K.story.cur.steps[K.story.step][0] : ''; }); if (s !== 'watch') return s; await sleep(120); } return 'watch'; };
await film(6000);
const w1 = await facts(); const moved = await ev(() => { const N = window.SK.story.npc.grey; return N.bg; });
check(w1.foe > 0.05 && moved === 1, 'from the drone: the saloon filmed, it drives off by itself (' + w1.foe.toFixed(2) + ', bg ' + moved + ')');
await shot('case1_drone');
const after = await film(60000);
check(after !== 'watch', 'enough footage: the case goes on (' + after + ')');
await ev(() => { const K = window.SK; K.rcEnd(''); const N = K.story.npc.grey; N.vmax = 30; });
const arrived = await until(() => { const K = window.SK, M = K.story.cur; return !M || K.story.step > M.steps.findIndex(S => S[0] === 'arrive'); }, 180000);
check(arrived, 'the game drove the stolen saloon to Mourad\'s garage');
await ev(() => { const K = window.SK; K.walkTo(346, -488, Math.PI); });
await settle();
await runTo(['arrest'], 15000);
const sus = await ev(() => { const C = window.SK.cop.call; return C ? { kind: C.kind, n: C.sus.length } : null; });
check(sus && sus.kind === 'case' && sus.n === 3, 'the garage crew are the case\'s suspects (' + JSON.stringify(sus) + ')');
await sleep(1500);
await shot('case1_garage');
const al = await arrestAll('crew');
await shot('case1_arrests');
const passed = await until(() => window.SK.story.idx === 1 && !window.SK.story.cur, 40000);
const p1 = await facts(); const pay = await ev(() => ({ m: window.SK.game.money, xp: window.SK.career.xp, ban: window.SK.mission.banner }));
check(passed && p1.cd === p1.day, 'Case 1 closed: today\'s case done (' + al + ' / ' + JSON.stringify(p1) + ' ' + JSON.stringify(pay) + ')');
await sleep(1500);
await shot('case1_closed');
// the same day: no new case; the next day: the commissioner again
await ev(() => { const K = window.SK; K.walkTo(K.fx.start.x || K.player.x, K.fx.start.z || K.player.z, 0); });
await sleep(1500);
const same = await ev(() => ({ start: window.SK.fx.start.on, call: !!window.SK.wu.call }));
check(!same.start && !same.call, 'one case a game day (' + JSON.stringify(same) + ')');
await ev(() => { const K = window.SK; K.setClock(23 * 60 + 59); });
await until(() => window.SK.career.day >= 1, 30000);
const next = await until(() => window.SK.wu.call && window.SK.wu.call.who === 'boss', 10000);
const nd = await facts();
check(next && nd.day >= 1, 'the next game day: the commissioner calls with Case 2 (' + JSON.stringify(nd) + ')');
await ev(() => { window.SK.wu.call = null; });

// Cases 2-4: started, their first steps
for (const [i, kw] of [[1, /exchange office/], [2, /Iberia/], [3, /anti-gang/]]) {
    await ev((i) => { const K = window.SK; K.career.caseDay = -1; K.storyBegin(i); }, i);
    await runTo(['goto'], 30000);
    const f = await facts();
    check(f.cur === 'c' + (i + 1) && kw.test(f.obj), 'Case ' + (i + 1) + ' starts: ' + f.obj);
    if (i === 3) {                                      // the deal: the anti-gang brigade at his side, the buyers armed
        await ev(() => { const K = window.SK; K.walkTo(2560, 860, 0.8); });
        await settle();
        await runTo(['arrest'], 15000);
        const d = await ev(() => ({ team: window.SK.cop.backup.length, uni: window.SK.cop.backup.map(A => A.uniK), sus: window.SK.cop.call ? window.SK.cop.call.sus.length : 0 }));
        check(d.team === 3 && d.uni.every(u => u === 6) && d.sus === 4, 'Case 4: three anti-gang officers with him, four buyers (' + JSON.stringify(d) + ')');
        await sleep(2500);
        await shot('case4_deal');
    }
    await ev(() => window.SK.missionFail('left')); await sleep(800);
}

// Case 5: the helicopter
await ev(() => { const K = window.SK; K.career.caseDay = -1; const d = K.fx.start; K.walkTo(-680, -590, 0); });
await settle();
await ev(() => window.SK.storyBegin(4));
await runTo(['board'], 30000);
const hc = await ev(() => ({ on: window.SK.chop.on, d: Math.round(Math.hypot(window.SK.chop.x - window.SK.player.x, window.SK.chop.z - window.SK.player.z)) }));
check(hc.on && hc.d < 60, 'Case 5: a police helicopter waits by the station (' + JSON.stringify(hc) + ')');
await sleep(1000);
await shot('case5_helicopter');
await ev(() => { const K = window.SK, C = K.chop; K.walkTo(C.x + 4, C.z, -Math.PI / 2); }); await sleep(600); await ev(() => window.SK.flyChopper());
await runTo(['watch'], 15000);
const fly = async (ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await ev(() => { const K = window.SK, N = K.story.npc.hamza, C = K.chop; if (!N) return 'x'; C.x = N.c.x - Math.sin(N.c.h) * 40; C.z = N.c.z - Math.cos(N.c.h) * 40; C.y = N.c.y + 45; C.vx = C.vy = C.vz = 0; C.h = N.c.h; C.ground = false; return K.story.cur ? K.story.cur.steps[K.story.step][0] : ''; }); if (s !== 'watch') return s; await sleep(120); } return 'watch'; };
await fly(5000);
const h1 = await facts(); const hb = await ev(() => window.SK.story.npc.hamza.bg);
check(h1.foe > 0.03 && hb === 1, 'from the air: Hamza\'s hatchback tracked, driving off (' + h1.foe.toFixed(2) + ')');
await shot('case5_air');
const fe = await fly(60000);
check(fe !== 'watch', 'tracked long enough: the roadblock (' + fe + ')');
await ev(() => { const K = window.SK, N = K.story.npc.hamza, C = K.chop; const p = K.roadAt(N.c.x + 30, N.c.z + 12) || [N.c.x + 25, N.c.z + 10]; C.x = p[0]; C.z = p[1]; C.y = K.groundAt ? K.groundAt(C.x, C.z) : K.heightAt(C.x, C.z); C.vx = C.vz = C.vy = 0; C.ground = true; C.roof = false; });      // (at once, as Benali asks: the car must pull up near him, 0.53.1)
const near5 = await runTo(['out'], 12000), c5d = () => ev(() => { const K = window.SK, N = K.story.npc.hamza, C = K.chop; return { step: K.story.cur && K.story.cur.steps[K.story.step][0], d: Math.round(Math.hypot(C.x - N.c.x, C.z - N.c.z)), v: +N.v.toFixed(1), sub: K.mission.sub }; });
const l5 = await c5d(); check(l5.step === 'out' && l5.v < 0.6 && l5.d < 70, 'landed at once: the car stopped near him, the case goes on (' + JSON.stringify(l5) + ')');
// the same landing again, but 150 m off: told so; then out and on foot to the car
await ev(() => { const K = window.SK, N = K.story.npc.hamza, C = K.chop; K.story.step = K.story.cur.steps.findIndex(S => S[0] === 'landnear'); let p = null; for (let a = 0; a < 6.28 && !p; a += 0.3) { const q = K.roadAt(N.c.x + Math.sin(a) * 150, N.c.z + Math.cos(a) * 150); if (q && Math.hypot(q[0] - N.c.x, q[1] - N.c.z) > 100) p = q; } C.x = p[0]; C.z = p[1]; C.y = K.heightAt(p[0], p[1]); C.vx = C.vy = C.vz = 0; C.ground = true; C.roof = false; });
await settle(); const far5 = await c5d(); await shot('case5_toofar');
check(far5.step === 'landnear' && far5.d > 70 && /Too far/.test(far5.sub), 'landed too far off: he is told (' + JSON.stringify(far5) + ')');
const left5 = await ev(() => window.SK.leaveChopper());
await ev(() => { const K = window.SK, N = K.story.npc.hamza; K.walkTo(N.c.x + 14, N.c.z + 3, 0); });
const foot5 = await until(() => { const K = window.SK; return K.story.cur && ['out', 'arrest'].includes(K.story.cur.steps[K.story.step][0]); }, 8000);
check(left5 && foot5, 'out, and on foot to the car: the case goes on too');
await settle();
await runTo(['arrest'], 15000);
await sleep(1200);
await shot('case5_scene');
const al5 = await arrestAll('hz');
const p5 = await until(() => window.SK.story.idx === 5 && !window.SK.story.cur, 40000);
check(p5, 'Case 5 closed (' + al5 + ' ' + JSON.stringify(await facts()) + ')');
await sleep(1500);
await shot('case5_closed');

check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard);
await browser.close(); server.close();
process.exit(fails.length ? 1 : 0);
