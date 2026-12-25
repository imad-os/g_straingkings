// The story (Phase 2: the first three missions of Act 1; Phase 3 0.6.0: all sixteen, DESIGN.md 13.1). Missions are data
// (assets/missions/act1.json: steps run in order; texts in act1.<lang>.json, only the player's language is loaded). A mission
// starts by itself or at its marker (a gold beam: walk or drive into it, A / OK). Steps:
//  - say (a subtitle line; the speaker talks), obj (the objective line), card (a title over the picture: "That night"; can set
//    the time of day), wait, pay (money and reputation; less money for a cut), give / armour, end
//  - goto (a place: the target beam, the GPS route; "stop" in a car, "foot" on foot), anycar / enter / deliver (get into a car,
//    that car, bring it somewhere and stop), car (a parked car for the mission), cargo (that car's load breaks when it is hit)
//  - actor (one of the story's people on the pavement, dressed as himself), walk (he walks somewhere), pickup / drop (he gets
//    into his car, out of it at a place)
//  - shot / cutend: a cutscene in the engine: camera shots on the people talking (a two-shot, over a shoulder, a close-up, a
//    high wide view), black bars, no control; OK / Back skips to its end
//  - spawn / kill (a crew, wait for them to fall), heat / lose (the police)
//  - (0.86.0, Act 3) ally [tag, x | "me" | car, z, weapon, hp, "by" | "hold", vital, look]: one of the story's people fights at his side
//    (someone already out by that tag, or a new one); waves [tag, x, z, r, role, look, bar, [{at, w, obj, say}, ...]]: a place held against
//    crews that come one after the other from out of his sight, bar: an ally's tag (his health) or a text (the place itself: enemies
//    within r wear it down); block [tag, x, z, cars, weapon, men, r, unit]: a roadblock (sneak past it: a car is always seen); calm: the
//    alarm is over; hush [0|1]: the police stay away; arms [0|1]: his weapons put away, back; drone [car | ""]: a drone in that car's boot
//  - (0.87.0) ally with weapon -1: he does not fight, he only keeps by him (someone brought out); crew [obj]: those who keep by him get into his car
//    (they walk to its doors when it stands near them); burn [[cars], obj]: the mission's parked cars set on fire (shot at, a bottle);
//    rounds [r, stars, [[x, z, who, [[speaker, line, s], ...]], ...]]: people in several places, in any order, each gets what he brings; the
//    police know where he goes next (stars); watched by them nobody takes anything; afoot: he stops and gets out of his car by himself (before a scene)
//  - npccar (a car driven by someone), tail (follow it to where it goes: not too close, not too far), chase (it flees: ram it
//    until it stops), timer (a clock: fail at zero), hold (stay in a place while the clock runs: a robbery)
// Fails when he is down or arrested, the mission's car is lost, one of his people falls, the clock runs out, the car he
// tails sees him or gets away, the load breaks; he can start it again at its marker.
import { why } from './bank.js';
import { world, standing, nearestRoad, streetHeading, onStreet, heightAt, footAt, sightBlocked, HIT, BLOCKS, nearReady } from '../world/world.js';
import { POLICE } from '../world/car.js';
import { player } from './player.js';
import { drive, setCondition } from './drive.js';
import { arms, WEAPONS } from './combat.js';
import { agents, spawnAgent, freeAgent, setHostile, dressAgent, plainAgent, walkAgent, makeBro, broRide } from './agents.js';
import { spawnFx } from '../world/fx.js';
import { impact } from '../audio/sound.js';
import { heat, setWanted, loseHeat } from './police.js';
import { game } from './state.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { findRoute, carRoute, walkRoute, snapTo, routeLen } from './route.js';
import { focusMissionPass, focusMissionFail } from './focus.js';
import { memPass, memFail } from './memory.js';
import { boats, makeBoat, removeBoats, chaseBoat, moor, water, stepBoat } from './boat.js';
import { chop } from './chopper.js';
import { BASES, baseOf } from '../world/bases.js';
import { plane } from './flight.js';
import { cop, caseScene, caseAdd, caseCount, caseEnd } from './cop.js';
import { rc } from './rc.js';
import { weather } from '../world/rain.js';
import { steps3Setup, step3, trailTick, clear3 } from './steps3.js';

// (0.69.0 Play together) lock: the teammate's story runs (the guest starts none of his own); repG: the reputation a mission gave so far, for the guest's share
export const story = { lock: false, repG: 0, data: null, text: null, idx: 0, cur: null, step: 0, t: 0, entered: false, cars: {}, near: -1, toast: null, done: null, started: null, routeT: 0, rx: 1e9, rz: 1e9, lastX: 0, lastZ: 0,
    sub: 0, gx: 0, gz: 0, gs: -1, wn: 0, wi: 0, walkT: 20, timerLen: 0, skip: false, track: true, tod: -1, coolT: 0, clock: -1, hold: 0, warn: 0, closeT: 0, farT: 0, hitT: 0, cargo: -1, cargoCar: '', lastHit: 0, ride: null, npc: {},
    ph: null, phOk: false, sx: 0, sz: 0, sk: {}, safeCode: null, cgT: 0, seen: 0, alarm: false, disg: false, safeOn: false, safeT: 0, safeAway: true,
    rd: 0, rk: -1, rl: -1, wv: 0, wvN: 0, wvT: 0, wvW: 0, stake: 1, ways: null };      // (0.86.0 the waves: which, how many of it are out, seconds to the next, how long one has waited to be out of sight; the place's own health)
// the cutscene's camera (src/main.js follows it): from (e0, l0) to (e1, l1) over dur seconds
export const cine = { on: false, t: 0, dur: 1, e0: new Float32Array(3), e1: new Float32Array(3), l0: new Float32Array(3), l1: new Float32Array(3), sail: 0 };
const TMP = new Float32Array(4);

// the acts one after the other (0.17.0: Act 2): their missions in one list, their looks and texts merged
const ACTS = ['act1', 'act2', 'act3'], CASES = ['police'];
const STORIES = { underworld: null, badge: null };
export async function loadStory(lang, V) {
    await loadActs(lang, V, ACTS, 'underworld'); await loadActs(lang, V, CASES, 'badge');
    useStory('underworld');
}
// (0.43.0) the story of the career in play: the crime story's 33 missions, or the police career's cases (the same engine, the same
// steps; its progress saved in the career's own slot)
export function useStory(id) {
    const S = STORIES[id] || STORIES.underworld; if (story.cur) fail('left');
    story.data = S ? S.data : null; story.text = S ? S.text : null; story.which = id; story.idx = 0; story.cur = null;
}
async function loadActs(lang, V, ACTS, id) {
    try {
        let D = null, T = {};
        for (const a of ACTS) {
            const r0 = await fetch('assets/missions/' + a + '.json' + V); if (!r0.ok) break;
            const d = await r0.json();
            if (!D) D = d; else { D.missions = D.missions.concat(d.missions); Object.assign(D.looks, d.looks || {}); }
            let r = await fetch('assets/missions/' + a + '.' + lang + '.json' + V);
            if (!r.ok) r = await fetch('assets/missions/' + a + '.en.json' + V);
            const tt = await r.json(); const nm = Object.assign({}, T.names || {}, tt.names || {}); Object.assign(T, tt); T.names = nm;
        }
        STORIES[id] = D ? { data: D, text: T } : null;
    } catch (e) { STORIES[id] = null; }
}
export const ACT2_FIRST = 16;                                   // the first mission of Act 2 (m17)
// what the steps of Act 2 ask of the rest of the game (main.js fills them): the club given, the uniform on / off, the safe's
// screen, a fire, the police
export const storyHooks = { lend: null, gate: null, chopper: null, xp: null, own: null, disguise: null, safeOpen: null, safeClose: null, safeState: null, blaze: null, wanted: null, t: null };
function tx(k) { return (story.text && story.text[k]) || ''; }
export function missionTitle(i) { const M = story.data && story.data.missions[i]; return M ? tx(M.id + '.title') : ''; }
export function missionBrief(i) { const M = story.data && story.data.missions[i]; return M ? tx(M.id + '.brief') : ''; }
// the objectives of mission i for the Missions screen (0.6.4): all of them once it is done; while it runs, the ones met so far
// (done) and the one now; none before it starts (no spoilers)
export function missionObjs(i) {
    const M = story.data && story.data.missions[i], out = []; if (!M) return out;
    const act = story.cur === M, done = !act && i < story.idx;
    if (!act && !done) return out;
    let cur = -1; if (act) for (let k = 0; k <= story.step && k < M.steps.length; k++) if (M.steps[k][0] === 'obj') cur = k;
    for (let k = 0; k < M.steps.length; k++) {
        const S = M.steps[k]; if (S[0] !== 'obj') continue;
        if (act && k > cur) break;
        out.push({ t: tx(S[1]), done: done || k < cur, now: act && k === cur });
    }
    return out;
}
// the next mission's marker on the GPS or not (the Missions screen; a running mission is always on it)
export function trackStory(on) { story.track = !!on; if (!story.cur && !on) { mission.target = false; mission.rn = 0; } }
function here() { return player.on ? player : drive.on ? { x: drive.veh.px, z: drive.veh.pz } : player; }

// ---------------------------------------------------------------- every step
export function missionStep(dt) {
    const D = story.data; if (!D) return;
    if (!story.cur) { if (story.coolT > 0) story.coolT -= dt; markers(); route(dt); return; }
    const M = story.cur;
    if (story.skip) {                                           // OK / Back in a cutscene: on to its end (other steps still run)
        const at = story.step; while (M.steps[story.step] && SKIP[M.steps[story.step][0]]) story.step++;
        const E = M.steps[story.step]; if (!E || E[0] === 'cutend') story.skip = false;
        if (story.step !== at) { story.t = 0; story.entered = false; mission.sub = ''; mission.subT = 0; }   // (0.88.0: only when something was skipped: a card or a wait inside a scene began again every step and never ended)
    }
    const S = M.steps[story.step]; if (!S) { pass(); return; }
    const first = !story.entered; story.entered = true; story.t += dt;
    const h = here(); trailTick();
    if (story.clock >= 0) { story.clock -= dt; mission.timer = Math.max(0, story.clock); if (story.clock <= 0) { story.clock = -1; mission.timer = -1; fail('time'); return; } }
    if (story.cargo >= 0 && carRec(story.cargoCar) === IN) {     // the load: every hard knock breaks some of it
        if (drive.hit > story.lastHit + 0.12) story.cargo -= (drive.hit - story.lastHit) * 70;
        story.lastHit = drive.hit; mission.foe = Math.max(0, story.cargo) / 100;
        if (story.cargo <= 0) { fail('cargo'); return; }
    }
    if (story.hitT > 0) story.hitT -= dt;
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.friend && A.tag !== 'backup' && A.P.hp <= 0 && OWN.indexOf(A.tag) >= 0) { fail('friendDown'); return; } }   // (0.46.4: an officer of the team or of the backup down is no failed case) (0.47.0: only the mission's own people: Salma, a gig's client, a courier down fail nothing)
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.bro && A.fell) { A.fell = false; toast(tx('gen.fell').replace('%s', nameOf(A.tag))); } }   // (0.86.0: one of his is on the ground)
    for (let i = 0; i < BG.length; i++) { const N = BG[i]; if (N.bg === 1 && !N.arrived && npcDrive(N, dt, N.vmax)) N.arrived = true; }   // (0.43.0: the other side's cars, driving on their own)
    for (let i = 0; i < SKB.length; i++) skiffStep(SKB[i], dt);   // (0.56.0: and their boats)
    switch (S[0]) {
        case 'wait': if (story.t > S[1]) next(); break;
        case 'say': if (first) say(S[1], S[2], S[3]); if (story.t > S[3]) next(); break;
        case 'card': {                                  // a title over the picture ("That night, the port"); the time of day with it
            if (first) { mission.banner = tx(S[1]); mission.bannerSub = S[4] ? tx(S[4]) : ''; mission.bannerT = S[2]; mission.bannerKind = 'card'; if (S[3] !== undefined) story.tod = S[3]; }
            if (story.t > S[2]) next(); break;
        }
        case 'shot': shot(S[1], S[2], S[3], S[4]); next(); break;
        case 'cutend': cine.on = false; mission.cine = false; mission.sub = ''; next(); break;
        case 'actor': {                                 // one of the story's people: on the pavement by (x, z), turned to the street (or by a car: its id)
            if (first) { const O = actor(S[1]); if (O && O.deck) freeAgent(O); }   // (0.88.0: he was still on the boat too: the camera of the next scene followed that one)
            const NC = typeof S[2] === 'string' ? story.npc[S[2]] : null;
            if (NC) { const f = S[3] || 0; TMP[0] = NC.c.x - Math.cos(NC.c.h) * 2.2 + Math.sin(NC.c.h) * f; TMP[2] = NC.c.z + Math.sin(NC.c.h) * 2.2 + Math.cos(NC.c.h) * f; TMP[3] = NC.c.h - 1.57; }   // (S[3]: so many metres along it)
            else if (S[6] === 'here') { TMP[0] = S[2]; TMP[2] = S[3]; TMP[3] = Math.atan2(h.x - S[2], h.z - S[3]); }   // (0.88.0: exactly there, turned to him: a quay)
            else if (!curb(S[2], S[3], TMP)) { TMP[0] = S[2]; TMP[2] = S[3]; TMP[3] = 0; }
            const A = spawnAgent(S[4] || 1, 0, TMP[0], TMP[2], TMP[3]); if (!A) break;   // (the pool is busy: again next step)
            A.tag = S[1]; A.mode = 4; A.friend = S[5] !== 'enemy'; A.P.threat = false; if (!A.friend) storyFoe(A); else if (OWN.indexOf(S[1]) < 0) OWN.push(S[1]);   // (0.47.0: the mission's own friends, for friendDown)
            const L = story.data.looks && story.data.looks[S[1]]; if (L) dressAgent(A, L);
            next(); break;
        }
        case 'walk': {
            const A = actor(S[1]); if (!A) { next(); break; }
            if (first) followStart(A, S[2], S[3], S[4]);
            if (follow(A, S[2], S[3]) || story.t > story.walkT) next(); break;   // (0.16.20: along the streets and lanes, not through walls)
        }
        case 'pickup': {                                // he stops by him in a car: he walks to the passenger's door and gets in
            const A = actor(S[1]); if (!A) { fail('friendDown'); break; }
            goal(true, A.x, A.z);
            if (!drive.on) break;
            const v = drive.veh, yw = v.yaw(), dx = v.px - Math.cos(yw) * 1.4, dz = v.pz + Math.sin(yw) * 1.4;   // (the right side)
            if (A.bro && !A.hold && !A.inCar) { const small = v.bike || broRide.seats < 1; mission.sub = small ? tx('gen.room') : ''; mission.subT = small ? 0.5 : 0; break; }   // (0.87.0: one who keeps by him gets in by himself, agents.js broCar)
            if (!A.inCar && !story.sub) { if (Math.hypot(v.px - A.x, v.pz - A.z) < (S[2] || 10) && v.speed < 1.2) { story.sub = 1; story.t = 0; followStart(A, dx, dz, S[3] || 1.7); } }   // (he comes from up to S[2] m, at S[3] m/s: running back, along the lanes)
            else if (!A.inCar && !follow(A, dx, dz) && story.t < 12 + story.walkT) { /* on his way (the car moved a little: to its door) */ }
            else {
                story.ride = { tag: S[1], role: A.role, col: A.P.col.slice(), body: A.P.body }; story.cars._ride = { c: drive.paint, x: v.px, z: v.pz };
                A.tag = ''; freeAgent(A); next();
            }
            break;
        }
        case 'drop': {                                  // to (x, z) with him on board; stopped there, he gets out
            const c = carRec('_ride');
            if (c !== IN) { if (!c) { fail('lost'); break; } goal(true, c.x, c.z); break; }
            if (story.gs !== story.step) carPlace(S[2], S[3]);
            goal(true, story.gx, story.gz);
            if (Math.hypot(h.x - story.gx, h.z - story.gz) < S[4] && drive.veh.speed < 1.5) {
                const R = story.ride, v = drive.veh, yw = v.yaw(), A = spawnAgent(R.role, 0, v.px - Math.cos(yw) * 1.6, v.pz + Math.sin(yw) * 1.6, yw - 1.57);
                if (!A) break;
                A.tag = R.tag; A.mode = 4; A.friend = true; A.P.col.set(R.col); A.P.body = R.body; story.ride = null; if (OWN.indexOf(R.tag) < 0) OWN.push(R.tag); next();   // (0.47.0: OWN, for friendDown)
            }
            break;
        }
        case 'timer': story.timerLen = 0; story.clock = S[1] > 0 ? timerFor(M, S[1], h) : -1; mission.timer = story.clock; next(); break;
        case 'hold': {                                  // stay within r of (x, z) for the time (a robbery: the clock shows it)
            if (first) { story.hold = S[4]; if (S[5]) mission.obj = tx(S[5]); }
            goal(true, S[1], S[2]);
            const d = Math.hypot(h.x - S[1], h.z - S[2]);
            if (d < S[3]) story.hold -= dt; else if (d > S[3] * 4) { fail('left'); break; }
            mission.timer = Math.max(0, story.hold);
            if (story.hold <= 0) { mission.timer = -1; next(); }
            break;
        }
        case 'npccar': npcCar(S[1], S[2], S[3], S[4], S[5]); next(); break;
        case 'tail': {                                  // it drives to (x, z): he follows, not closer than near, not further than far
            const N = story.npc[S[1]]; if (!N) { next(); break; }
            if (first) { npcRoute(N, S[2], S[3]); story.closeT = story.farT = 0; story.warn = -1; }
            const arrived = npcDrive(N, dt, S[6] || 11);
            const d = Math.hypot(h.x - N.c.x, h.z - N.c.z);
            story.closeT = d < S[4] ? story.closeT + dt : Math.max(0, story.closeT - dt * 0.5);
            story.farT = d > S[5] ? story.farT + dt : 0;
            const w = story.closeT > 0.4 ? 1 : story.farT > 0.4 ? 2 : 0;
            if (w !== story.warn) { story.warn = w; mission.sub = w ? tx(w === 1 ? 'gen.close' : 'gen.far') : ''; mission.subT = w ? 99 : 0; }
            if (story.closeT > 3) { mission.sub = ''; fail('spotted'); break; }
            if (story.farT > 7) { mission.sub = ''; fail('lostTail'); break; }
            goal(true, N.c.x, N.c.z);
            if (arrived) { mission.sub = ''; mission.subT = 0; next(); }
            break;
        }
        case 'chase': {                                 // it flees to (x, z): he rams it until it stops
            const N = story.npc[S[1]]; if (!N) { next(); break; }
            if (first) { npcRoute(N, S[2], S[3]); story.farT = 0; mission.foeName = tx(S[1] + '.name'); N.go = !S[5]; N.bg = 0; }   // (0.56.0 bg: a car that drove on its own before ('flee') was driven twice a step, by the chase and by the loop above)
            if (!N.go) {                                // it waits (parked, or at the lights) until he is within S[5] m: then it runs
                goal(true, N.c.x, N.c.z); mission.foe = -1;
                if (Math.hypot(h.x - N.c.x, h.z - N.c.z) < S[5]) N.go = true;
                break;
            }
            if (N.hp > 0) {
                const arrived = npcDrive(N, dt, S[4] || 17);
                if (S[6]) { N.hp = Math.max(N.hp, S[6]); if (arrived || Math.hypot(S[2] - N.c.x, S[3] - N.c.z) < 45) { next(); break; } }   // (0.87.0: this far he always gets, however hard he is hit: the chase goes on from there)
                if (arrived) { fail('escaped'); break; }
                ram(N);
            } else { N.v = Math.max(0, N.v - dt * 9); npcMove(N, dt); if (Math.random() < dt * 8) spawnFx(1, N.c.x, N.c.y + 1.3, N.c.z, (Math.random() - 0.5) * 0.6, 1.2, (Math.random() - 0.5) * 0.6, 2.2, 0.5, 1.8, 0.45, 0.44, 0.44, -0.1); }
            mission.foe = Math.max(0, N.hp) / 100;
            const d = Math.hypot(h.x - N.c.x, h.z - N.c.z);
            story.farT = d > 240 ? story.farT + dt : 0; if (story.farT > 5) { fail('escaped'); break; }
            goal(true, N.c.x, N.c.z);
            if (N.hp <= 0 && N.v < 0.3) { mission.foe = -1; if (drive.on && drive.hp < 35) setCondition(35); next(); }   // (a burning car went up in the middle of the scene after the chase)
            break;
        }
        case 'cargo': if (S[1]) { story.cargo = 100; story.cargoCar = S[1]; story.lastHit = drive.hit; mission.foe = 1; mission.foeName = tx('gen.cargo'); } else { story.cargo = -1; mission.foe = -1; } next(); break;
        case 'obj': mission.obj = tx(S[1]); next(); break;
        case 'anycar': goal(false); if (drive.on) next(); break;
        case 'goto': {                                  // (a place off the street: on it, or on its pavement on foot)
            if (first) { story.gx = S[1]; story.gz = S[2]; if (S[4] === 'ashore') { /* (0.27.0) the very spot: a beach, inside a base */ } else if (S[4] === 'foot' ? curb(S[1], S[2], TMP) && Math.hypot(TMP[0] - S[1], TMP[2] - S[2]) > 3 : nearestRoad(S[1], S[2], TMP) && Math.hypot(TMP[0] - S[1], TMP[2] - S[2]) > 8) { story.gx = TMP[0]; story.gz = TMP[2]; }
                if (S[4] === 'stop') carPlace(story.gx, story.gz); }   // (0.16.20: a stop in a car where a car can get)
            goal(true, story.gx, story.gz);
            const d = Math.hypot(h.x - story.gx, h.z - story.gz);
            if (d < S[3] && (S[4] !== 'stop' || !drive.on || drive.veh.speed < 2.5) && (S[4] !== 'foot' || player.on) && (S[4] !== 'ashore' || (player.on && !player.swim))) next();
            break;
        }
        case 'car': {                                   // a parked car for the mission: at the kerb of the street nearest (x, z)
            const yard = S[6] !== undefined;                // (0.87.0: with a heading: exactly there, in a yard off the street)
            let x = S[3], z = S[4]; if (yard) TMP[1] = footAt(x, z); else if (nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
            const hd = yard ? S[6] : streetHeading(x, z), sx = Math.cos(hd), sz = -Math.sin(hd);
            let o = yard ? 1.1 : 0; while (!yard && o < 12 && onStreet(x + sx * (o + 0.5), z + sz * (o + 0.5), 0)) o += 0.5;
            x += sx * Math.max(0, o - 1.1); z += sz * Math.max(0, o - 1.1);
            const si = world.cars.styles.indexOf(S[2]), c = standing({ style: S[2], si, kvx: 0, kvz: 0, kw: 0, x, y: TMP[1] || 0, z, h: hd, c: S[5].slice(), lights: 0, mission: S[1], lay: yard ? 1 : 0 });
            world.cars.left.push(c); story.cars[S[1]] = c;
            next(); break;
        }
        case 'enter': {
            const c = carRec(S[1]);
            if (c === IN) { next(); break; }
            if (!c) { fail('lost'); break; }
            goal(true, c.x, c.z);
            break;
        }
        case 'heat': if (heat.level < S[1]) { setWanted(S[1], h.x, h.z); if (S[2]) toast(tx(S[2])); } next(); break;   // (0.47.0: through setWanted: the points with the stars, the scanner, the radio; never as an officer)
        case 'lose':
            if (heat.level === 0) { if (!first) mission.obj = ''; next(); break; }
            if (first) mission.obj = tx(S[1]);
            goal(false);
            break;
        case 'deliver': {
            const c = carRec(S[1]);
            if (c !== IN) {                                // out of the car: back to it (lost when it is gone)
                if (!c) { fail('lost'); break; }
                goal(true, c.x, c.z); story.away = true;
                break;
            }
            if (story.gs !== story.step) carPlace(S[2], S[3]);
            goal(true, story.gx, story.gz);
            if (Math.hypot(h.x - story.gx, h.z - story.gz) < S[4] && drive.veh.speed < 2.5) { story.cars[S[1]] = null; game.deliver = true; next(); }   // (main.js: he gets out, the car stays in the garage)
            break;
        }
        case 'give': {                                  // a weapon (and rounds: a full magazine first)
            const w = S[1]; arms.have[w] = true; arms.ammo[w] += S[2];
            const mg = WEAPONS[w].mag || 0, put = Math.min(mg - arms.mag[w], arms.ammo[w]); if (put > 0) { arms.mag[w] += put; arms.ammo[w] -= put; }
            if (w > arms.cur) arms.cur = w;
            if (S[3]) toast(tx(S[3])); next(); break;
        }
        case 'spawn': {                                 // a crew standing in a ring around (x, z) (or by a car: its id), on guard (aggro: m)
            const W = S[3], n = W.length, N = typeof S[4] === 'string' ? story.npc[S[4]] : null, cx = N ? N.c.x : S[4], cz = N ? N.c.z : S[5];
            for (let i = 0; i < n; i++) {
                const a = i / n * 6.2832, x = cx + Math.sin(a) * (2 + (i % 2) * 2.5), z = cz + Math.cos(a) * (2 + (i % 2) * 2.5);
                const A = spawnAgent(S[2], W[i], x, z, a + Math.PI); if (!A) continue;
                A.tag = S[1]; A.aggro = S[6]; storyFoe(A);
            }
            next(); break;
        }
        case 'kill': {
            let alive = 0, cx = 0, cz = 0;
            for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === S[1] && A.P.hp > 0) { alive++; cx += A.x; cz += A.z; } }
            if (!alive) { if (S[2]) mission.foe = -1; next(); break; }
            if (first) for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === S[1] && A.P.hp > 0 && Math.hypot(A.x - h.x, A.z - h.z) < 30) setHostile(A, true); }
            goal(true, cx / alive, cz / alive);
            if (S[2]) { const B = actor(S[2]); if (B) { mission.foeName = nameOf(S[2]); mission.foe = Math.max(0, B.P.hp / (B.hp0 || 100)); } }   // (0.86.0: whose life it is about)
            if (Math.hypot(cx / alive - h.x, cz / alive - h.z) > 300) fail('left');
            break;
        }
        case 'armour': player.armour = Math.min(100, (player.armour || 0) + S[1]); if (S[2]) toast(tx(S[2])); next(); break;
        case 'pay': if (story.again) { next(); break; } why('mission', story.cur ? story.cur.id : ''); game.money = Math.max(0, game.money + S[1]); game.rep += S[2]; story.reward += S[1]; story.repG += S[2] || 0; next(); break;   // (a cut: less)
        // ---- Act 2 (0.17.0)
        case 'own': if (storyHooks.own) storyHooks.own(S[1]); next(); break;          // a business is his (the club)
        case 'photo': {                                 // a photo of (x, z) from within r, the phone's camera on it (main.js camCapture -> storyPhoto)
            if (first) { story.ph = S; story.phOk = false; }
            goal(true, S[1], S[2]);
            if (story.phOk) { story.ph = null; next(); }
            break;
        }
        case 'guards': {                                // guards walking their rounds around (x, z): not hostile until they see him (sneak)
            const n = S[5], r = S[6]; let gx = S[3], gz = S[4]; if (S[8] !== 'here' && curb(gx, gz, TMP)) {   // (0.87.0 'here': exactly there, off the streets: a yard, a deck)
                gx = TMP[0]; gz = TMP[2]; }
            for (let i = 0; i < n; i++) {
                const a = i / n * 6.2832 + 0.4, W = S[9], q = W && W[Math.min(W.length - 1, Math.round(i * W.length / n))], x = q ? q[0] : gx + Math.sin(a) * r * 0.5, z = q ? q[1] : gz + Math.cos(a) * r * 0.5;   // (0.88.0 S[9]: the points they walk between, in a line of sight one from the next)
                const A = spawnAgent(1, S[2], x, z, a); if (!A) continue;
                A.tag = S[1]; A.aggro = 0; A.pat = 1; A.pcx = gx; A.pcz = gz; A.pr = r; A.patT = 0; A.beat = W || null; A.leg = q ? W.indexOf(q) : 0; storyFoe(A);
                const L = S[7] && story.data.looks && story.data.looks[S[7]]; if (L) dressAgent(A, L);
                patrol(A);
            }
            next(); break;
        }
        case 'sneak': {                                 // to (x, z) on foot within r without the guards (tag) seeing him: seen -> fail or the alarm
            if (first) { story.sx = S[2]; story.sz = S[3]; if (S[7] !== 'here' && curb(S[2], S[3], TMP)) { story.sx = TMP[0]; story.sz = TMP[2]; } }   // (on the pavement: where he can walk)
            if (first && !story.alarm) { story.seen = 0; mission.foe = 0; mission.foeName = tx('gen.seen'); }
            goal(true, story.sx, story.sz);
            guardsStep(S[1], dt);
            if (!story.alarm && story.seen >= 1) {
                if (S[5] === 'fail') { fail('seen'); return; }
                alarm(S[1], S[6] || 2);
            }
            if (player.on && Math.hypot(h.x - story.sx, h.z - story.sz) < S[4]) { if (!story.alarm) mission.foe = -1; next(); }
            break;
        }
        case 'alarm': alarm(S[1], S[2] || 2, S[3]); next(); break;   // the alarm goes off (the guards of tag hostile, the police called; [4th]: they only turn on him, nothing rings)
        case 'safe': {                                  // the safe at (x, z): its dial (src/ui/safe.js); three wrong numbers = the alarm
            if (first) { story.sx = S[1]; story.sz = S[2]; if (S[6] !== 'here' && curb(S[1], S[2], TMP)) { story.sx = TMP[0]; story.sz = TMP[2]; } }
            const d = Math.hypot(h.x - story.sx, h.z - story.sz);
            if (first) { story.safeOn = false; story.safeAway = true; story.safeCode = []; for (let i = 0; i < (S[3] || 3); i++) story.safeCode.push(5 + Math.floor(Math.random() * 90)); mission.obj = (storyHooks.t && storyHooks.t().hs_safe) || mission.obj; }
            if (!story.safeOn) {
                goal(d > 1.8, story.sx, story.sz);
                if (d > 3) story.safeAway = true;
                if (player.on && d < 1.8 && story.safeAway && storyHooks.safeOpen) { storyHooks.safeOpen(story.safeCode); story.safeOn = true; story.safeAway = false; }
                break;
            }
            const st = storyHooks.safeState ? storyHooks.safeState() : 1;
            if (st === 1) { story.safeOn = false; next(); break; }
            if (st === -1) { if (!story.alarm) alarm(S[4] || '', S[5] || 2); storyHooks.safeOpen(story.safeCode.slice(storyHooks.safeK ? storyHooks.safeK() : 0)); }   // the alarm, then on with the same numbers
            else if (st === -2) story.safeOn = false;   // he stepped away: back to it later
            break;
        }
        case 'disguise': story.disg = !!S[1]; if (storyHooks.disguise) storyHooks.disguise(S[1]);   // (1 a guard's, 2 a soldier's)
            if (story.disg) toast((storyHooks.t && storyHooks.t().hs_disguise) || ''); next(); break;
        case 'split': {                                 // the take: the crew's shares (name, percent) shown, his share paid
            let pct = 100; const T = storyHooks.t ? storyHooks.t() : {}, N = (story.text && story.text.names) || {}, parts = [];
            for (const c of S[2]) { pct -= c[1]; parts.push((N[c[0]] || c[0]) + ' ' + c[1] + ' %'); }
            const mine = Math.round(S[1] * pct / 100);
            if (story.again) { next(); break; } why('mission', story.cur ? story.cur.id : ''); game.money += mine; game.rep += S[3] || 0; story.reward += mine; story.repG += S[3] || 0;
            mission.banner = (T.hs_take || 'Take') + '  ' + S[1].toLocaleString() + ' DH'; mission.bannerSub = parts.join('  ·  ') + '  ·  ' + (T.hs_yours || 'Yours') + ' ' + mine.toLocaleString() + ' DH';
            mission.bannerT = 6; mission.bannerKind = 'start';
            next(); break;
        }
        case 'fire': if (storyHooks.blaze) storyHooks.blaze(S[1], S[2], S[3] || 6, S[4] || 60); next(); break;
        case 'wanted': if (storyHooks.wanted) storyHooks.wanted(S[1]); next(); break;
        case 'boat': { const M2 = moor(S[2], S[3]), q = makeBoat(M2[0], M2[1], M2[2], S[5], 'm:' + S[1]); q.qx = M2[3]; q.qz = M2[4]; next(); break; }   // a boat for the mission, at (x, z), heading h
        case 'sail': {                                  // at the wheel of the mission's boat (or any) to (x, z): within r, slow
            const b = boats.drive;
            if (!b) { let B = null; for (const q of boats.list) if (q.tag === 'm:' + S[1]) B = q; if (S[1] && !B) { fail('lost'); return; } if (B) { const q = B.qx !== undefined && !player.swim && Math.hypot(B.x - B.qx, B.z - B.qz) < 20; goal(true, q ? B.qx : B.x, q ? B.qz : B.z); } break; }
            goal(true, S[2], S[3]);
            if (Math.hypot(b.x - S[2], b.z - S[3]) < S[4] && Math.abs(b.v) < (S[5] || 4)) next();
            break;
        }
        case 'coastguard': {                            // the coast guard's boats come out after him (n), until he is far from them all
            if (first) { const b = boats.drive || { x: h.x, z: h.z, h: 0 }; for (let i = 0; i < S[1]; i++) { const a = b.h + Math.PI + (i - (S[1] - 1) / 2) * 0.6; let x = b.x + Math.sin(a) * 160, z = b.z + Math.cos(a) * 160; for (let k = 1; k < 16 && !water(x, z); k++) { const a2 = a + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * 0.4, r = 160 + ((k % 3) - 1) * 50; x = b.x + Math.sin(a2) * r; z = b.z + Math.cos(a2) * r; } if (!water(x, z)) continue; const q = makeBoat(x, z, b.h, [0.1, 0.16, 0.32], 'cg'); q.npc = true; } }   // (0.47.0: each boat on open water, turned round him; none found there: that boat is left out)
            let near = 1e9; const b = boats.drive, tx0 = b ? b.x : player.x, tz0 = b ? b.z : player.z;
            for (const q of boats.list) if (q.tag === 'cg') { const d = chaseBoat(q, dt, tx0, tz0, b ? Math.sin(b.h) * b.v : 0, b ? Math.cos(b.h) * b.v : 0); near = Math.min(near, d); if (d < 9) { story.cgT = (story.cgT || 0) + dt; } }
            mission.foe = near < 1e9 ? Math.max(0, Math.min(1, 1 - (near - 20) / 200)) : -1; mission.foeName = tx('gen.cg');
            if ((story.cgT || 0) > 4) { story.cgT = 0; fail('caught'); return; }
            if (near > 260 || story.t > (S[2] || 90)) { removeBoats('cg'); mission.foe = -1; story.cgT = 0; next(); }
            break;
        }
        // ---- 0.27.0: swimming, the helicopter
        case 'swim':                                    // in the water, within r of (x, z)
            goal(true, S[1], S[2]);
            if (player.swim && Math.hypot(player.x - S[1], player.z - S[2]) < S[3]) next();
            break;
        case 'near': {                                  // find the story's car (parked): within r of it
            const N = story.npc[S[1]]; if (!N) { next(); break; }
            goal(true, N.c.x, N.c.z);
            if (Math.hypot(h.x - N.c.x, h.z - N.c.z) < S[2]) next();
            break;
        }
        case 'board': {                                 // at the stick of a helicopter (the one waiting at base S[1])
            if (chop.flying) { next(); break; }
            if (chop.on && chop.hp <= 0) { fail('lost'); return; }
            const B = BASES.find(q => q.id === S[1]) || BASES[0];
            goal(true, chop.on ? chop.x : B.x + B.pad[0], chop.on ? chop.z : B.z + B.pad[1]);
            break;
        }
        case 'fly':                                     // flying, within r of (x, z)
            if (chop.on && chop.hp <= 0) { fail('lost'); return; }
            if (!chop.flying) { goal(true, chop.x, chop.z); break; }
            goal(true, S[1], S[2]);
            if (Math.hypot(chop.x - S[1], chop.z - S[2]) < S[3]) next();
            break;
        case 'land':                                    // set down within r of (x, z)
            if (chop.on && chop.hp <= 0) { fail('lost'); return; }
            goal(true, S[1], S[2]);
            if (chop.on && chop.ground && !chop.roof && Math.hypot(chop.x - S[1], chop.z - S[2]) < S[3] && Math.hypot(chop.vx, chop.vz) < 1.5) next();
            break;
        case 'out':                                     // out of the boat or the helicopter, on dry land
            goal(false);
            if (player.on && !player.swim && !chop.flying && !plane.flying && !boats.drive) next();
            break;
        // (0.28.0) the airplane: at its controls; flying within r of (x, z); put down on the water (or landed) near (x, z)
        case 'plane': {
            if (plane.flying) { next(); break; }
            if (plane.on && (plane.wreck || plane.wet) && Math.hypot(h.x - plane.x, h.z - plane.z) < 60) { fail('lost'); return; }
            const B = baseOf('airport'), here2 = plane.on && !plane.wreck && !plane.wet;
            goal(true, here2 ? plane.x : B.x + B.park[0], here2 ? plane.z : B.z + B.park[1]);
            break;
        }
        case 'pfly':
            if (plane.wreck || plane.wet || !plane.on) { fail('lost'); return; }
            if (!plane.flying) { goal(true, plane.x, plane.z); break; }
            goal(true, S[1], S[2]);
            if (Math.hypot(plane.x - S[1], plane.z - S[2]) < S[3]) next();
            break;
        case 'ditch': {
            if (plane.wet) { if (!plane.flying) next(); else goal(false); break; }          // (wherever he put it in the sea: he swims from there)
            if (plane.wreck) { fail('lost'); return; }
            if (!plane.flying && Math.hypot(h.x - S[1], h.z - S[2]) < S[3]) { next(); break; }   // (landed on the shore instead: good enough)
            goal(true, plane.flying || !plane.on ? S[1] : plane.x, plane.flying || !plane.on ? S[2] : plane.z);
            break;
        }
        // ---- 0.43.0 the police cases: the other side played by the game (its cars drive on by themselves), the suspects, the drone, the helicopter
        case 'flee': {                                  // its car is to drive to (x, z) at up to v m/s, by itself (from now, or once a 'watch' starts it: S[5] 'wait')
            const N = story.npc[S[1]]; if (!N) { next(); break; }
            npcRoute(N, S[2], S[3]); if (S[5] === 'in') { const n = walkRoute(N.c.x, N.c.z, S[2], S[3], N.R, 512, false); if (n > 1) N.n = n; }   // (0.86.0 'in': by the small streets too, whichever way they are one-way)
            N.vmax = S[4] || 11; N.arrived = false; N.bg = S[5] === 'wait' ? 2 : 1; if (BG.indexOf(N) < 0) BG.push(N);
            next(); break;
        }
        case 'watch': {                                 // keep its car (or a person, or their boat) in sight from the drone / the helicopter / the plane (S[4]) within r for s seconds
            const N = story.npc[S[1]], K = N ? null : story.sk[S[1]], A = N || K ? null : actor(S[1]); if (!N && !K && !A) { next(); break; }   // (0.56.0 K: a boat of theirs)
            const tx0 = N ? N.c.x : K ? K.b.x : A.x, ty0 = (N ? N.c.y : K ? K.b.y : A.y) + 1, tz0 = N ? N.c.z : K ? K.b.z : A.z, heli = S[4] === 'heli', pl = S[4] === 'plane';
            if (pl && (plane.wreck || plane.wet)) { fail('lost'); return; }
            if (first) { story.wt = 0; story.lostT = 0; story.seenOnce = false; mission.foeName = tx(heli || pl ? 'gen.track' : 'gen.film'); mission.foe = 0; }
            const up = heli ? chop.flying : pl ? plane.flying && !plane.ground : rc.on && rc.kind === 0, src = heli ? chop : pl ? plane : rc.o;
            const go = (up && Math.hypot(src.x - tx0, src.z - tz0) < S[3] * 2.2) || story.t > 90;
            if (N && N.bg === 2 && go) N.bg = 1;        // (it sets off once he is up and near, or after a while anyway)
            if (K && K.mode === 2 && go) K.mode = 1;
            goal(true, tx0, tz0);
            let ok = false;
            if (up) { const d = Math.hypot(src.x - tx0, src.z - tz0); ok = d < S[3] && !sightBlocked(src.x, src.y - 0.3, src.z, tx0, ty0, tz0); }
            if (ok) { story.wt += dt; story.lostT = 0; story.seenOnce = true; } else if (story.seenOnce) story.lostT += dt;
            mission.foe = Math.min(1, story.wt / S[2]);
            if (S[6]) {                                 // (0.86.0) himself too near on the ground: they look round, then they are gone
                story.closeT = first ? 0 : Math.hypot(h.x - tx0, h.z - tz0) < S[6] ? story.closeT + dt : Math.max(0, story.closeT - dt);
                if (story.closeT > 4) { mission.sub = ''; mission.foe = -1; fail('spotted'); break; }
            }
            const w = S[6] && story.closeT > 0.4 ? 1 : !up ? 3 : ok ? 0 : 4;
            if (w !== story.warn) { story.warn = w; mission.sub = w ? tx(w === 1 ? 'gen.close' : w === 3 ? (heli ? 'gen.needHeli' : pl ? 'gen.needPlane' : 'gen.needDrone') : 'gen.lost') : ''; mission.subT = w ? 99 : 0; }
            if (story.lostT > (S[5] || 25)) { mission.sub = ''; mission.foe = -1; fail('lostTail'); break; }
            if (story.wt >= S[2] || (((N && N.arrived) || (K && K.arrived)) && story.wt >= S[2] * 0.5)) { mission.sub = ''; mission.subT = 0; mission.foe = -1; story.warn = -1; next(); }
            break;
        }
        case 'arrive': {                                // its car reaches where it was driving (he follows it on the GPS)
            const N = story.npc[S[1]], K = N ? null : story.sk[S[1]]; if (!N && !K) { next(); break; }   // (0.56.0 K: their boat)
            if (K) { if (K.mode === 2) K.mode = 1; goal(true, K.b.x, K.b.z); if (K.arrived) next(); break; }
            if (N.bg !== 1) N.bg = 1;
            goal(true, N.c.x, N.c.z);
            if (N.arrived) next();
            break;
        }
        case 'halt': { const N = story.npc[S[1]], K = story.sk[S[1]]; if (N) { N.n = Math.min(N.n, N.i + 2); N.vmax = 0; } if (K) K.mode = 0; next(); break; }   // (a roadblock: it pulls up) (0.56.0: their boat: it stops, the navy alongside)
        // ---- 0.56.0 the cases at sea and in the plane: their boat (driven by the game, never his to take), stopped from his own boat, brought in
        case 'skiff': { const b = makeBoat(S[2], S[3], S[4], S[5], 'm:' + S[1]); b.npc = true; const K = { b, P: [[S[2], S[3]]], i: 0, thr: 0.6, mode: 0, arrived: false, stuck: 0 }; story.sk[S[1]] = K; SKB.push(K); next(); break; }   // their boat at (x, z), heading h
        case 'bflee': { const K = story.sk[S[1]]; if (K) { K.P = S[2]; K.i = 0; K.thr = S[3] || 0.6; K.arrived = false; K.stuck = 0; K.mode = S[4] === 'wait' ? 2 : 1; } next(); break; }   // it runs along the points [[x, z], ...] (at once, or once he comes: 'wait')
        case 'intercept': {                             // at a boat's wheel, alongside theirs (within r) for s seconds: they give up and stop; it reaches its last point: gone
            const K = story.sk[S[1]]; if (!K) { next(); break; }
            if (first) { story.wt = 0; story.farT = 0; story.warn = -1; mission.foeName = tx('gen.stopBoat'); mission.foe = 0; }
            const b = boats.drive, d = Math.hypot((b ? b.x : h.x) - K.b.x, (b ? b.z : h.z) - K.b.z);
            if (K.mode === 2 && b && d < 450) K.mode = 1;           // (they see him come out: they run)
            if (K.arrived) { mission.sub = ''; mission.foe = -1; fail('escaped'); return; }
            story.farT = d > 1300 ? story.farT + dt : 0; if (story.farT > 20) { mission.sub = ''; mission.foe = -1; fail('escaped'); return; }
            const w = b ? 0 : 7;
            if (w !== story.warn) { story.warn = w; mission.sub = w ? tx('gen.needBoat') : ''; mission.subT = w ? 99 : 0; }
            if (!b) { const B = myBoat(h); if (B) goal(true, B.qx !== undefined && Math.hypot(B.x - B.qx, B.z - B.qz) < 20 && !player.swim ? B.qx : B.x, B.qx !== undefined && Math.hypot(B.x - B.qx, B.z - B.qz) < 20 && !player.swim ? B.qz : B.z); else goal(false); break; }
            story.myBoat = b; goal(true, K.b.x, K.b.z);
            story.wt = d < S[2] ? story.wt + dt : Math.max(0, story.wt - dt * 0.5);
            mission.foe = Math.min(1, story.wt / S[3]);
            if (story.wt >= S[3]) { K.mode = 0; mission.sub = ''; mission.subT = 0; mission.foe = -1; story.warn = -1; next(); }
            break;
        }
        case 'escort': {                                // theirs follows his boat in; he brings his to (x, z): within r, slow
            const K = story.sk[S[1]]; if (!K) { next(); break; }
            K.mode = boats.drive ? 3 : 0;
            const b = boats.drive;
            if (!b) { const B = story.myBoat && boats.list.indexOf(story.myBoat) >= 0 ? story.myBoat : myBoat(h); if (B) goal(true, B.x, B.z); break; }
            story.myBoat = b; goal(true, S[2], S[3]);
            if (Math.hypot(b.x - S[2], b.z - S[3]) < S[4] && Math.abs(b.v) < 4) { K.mode = 0; next(); }
            break;
        }
        case 'pland': {                                 // the plane put down in one piece, stopped, and he out of it
            if (plane.wreck || plane.wet) { fail('lost'); return; }
            if (!plane.flying && player.on && !player.swim) { next(); break; }
            const B = baseOf('airport'); goal(true, B.x + B.park[0], B.z + B.park[1]);
            break;
        }
        case 'free': { const A = actor(S[1]); if (A) freeAgent(A); next(); break; }
        case 'team': {                                  // colleagues at (x, z) (or by a car): n officers of a unit, on his side
            const N = typeof S[2] === 'string' && S[2] !== 'me' ? story.npc[S[2]] : null, cx = S[2] === 'me' ? h.x : N ? N.c.x : S[2], cz = S[2] === 'me' ? h.z : N ? N.c.z : S[3];
            agents.uni = S[5] === undefined ? 6 : S[5];
            for (let i = 0; i < S[4]; i++) { const a = i / S[4] * 6.2832, A = spawnAgent(0, 2, cx + Math.sin(a) * 3, cz + Math.cos(a) * 3, a); if (!A) continue; A.tag = 'backup'; A.friend = true; A.bt = 240; walkAgent(A, h.x + Math.sin(a) * 2, h.z + Math.cos(a) * 2, 3.6); cop.backup.push(A); }
            agents.uni = -1; next(); break;
        }
        case 'suspects': {                              // those of tag (spawned or actors) become the case's suspects: 0 cooperative, 1 aggressive, 2 criminal
            caseScene(h.x, h.z);
            for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === S[1] && A.P.hp > 0 && !A.sus) { A.friend = false; A.aggro = 0; if (A.hostile) setHostile(A, false); caseAdd(A, S[2], S[1]); } }
            next(); break;
        }
        case 'arrest': {                                // every suspect of tag cuffed and booked (or down); all of them got away: failed
            caseCount(S[1], CC);
            if (CC[0] + CC[1] + CC[2] + CC[3] === 0) { remake(S[1], h); break; }   // (0.47.0: no suspect could be made (the pool was full): made now, again each step until one is; never passed with nobody)
            if (CC[0] === 0) { if (CC[1] + CC[2] === 0 && CC[3] > 0) { fail('escaped'); break; } story.booked = (story.booked || 0) + CC[1]; mission.foe = -1; next(); break; }
            let cx = 0, cz = 0, n = 0; for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.ctag === S[1] && A.sus && A.P.hp > 0) { cx += A.x; cz += A.z; n++; } }
            if (n) goal(true, cx / n, cz / n);
            mission.foeName = tx('gen.suspects'); mission.foe = (CC[1] + CC[2] + CC[3]) / Math.max(1, CC[0] + CC[1] + CC[2] + CC[3]);
            break;
        }
        case 'chopper': if (storyHooks.chopper) storyHooks.chopper(S[1], S[2]); next(); break;   // a helicopter for him at (x, z)
        case 'landnear': {                              // set down within r of its car
            const N = story.npc[S[1]]; if (!N) { next(); break; }
            if (chop.on && chop.hp <= 0) { fail('lost'); return; }
            goal(true, N.c.x, N.c.z);
            if (N.v > 0.5) break;                       // (0.53.1: still pulling up: where it will stand is not known yet)
            const set = chop.on && chop.ground && Math.hypot(chop.vx, chop.vz) < 1.5;
            if ((set && !chop.roof && Math.hypot(chop.x - N.c.x, chop.z - N.c.z) < S[2]) || (player.on && Math.hypot(player.x - N.c.x, player.z - N.c.z) < 40)) { mission.sub = ''; mission.subT = 0; story.warn = -1; next(); break; }   // (0.53.1: or set down farther off and walked there)
            const w = set ? 5 : 0;                      // down, but too far or on a roof: said so (it used to wait in silence)
            if (w !== story.warn && (w || story.warn === 5)) { story.warn = w; mission.sub = w ? tx('gen.landClose') : ''; mission.subT = w ? 99 : 0; }
            break;
        }
        case 'xp': if (storyHooks.xp) storyHooks.xp(S[1]); next(); break;
        // ---- Act 3 (0.86.0)
        case 'ally': {                                  // one of his people fights at his side: S = tag, x | "me" | its car, z, weapon, hp, "by" him | "hold" the place, vital, look
            let A = actor(S[1]); const N = typeof S[2] === 'string' ? story.npc[S[2]] : null, num = typeof S[2] === 'number';
            if (!A) {
                const x = num ? S[2] : N ? N.c.x - Math.cos(N.c.h) * 2.2 : h.x - Math.sin(player.h) * 2.5, z = num ? S[3] : N ? N.c.z + Math.sin(N.c.h) * 2.2 : h.z - Math.cos(player.h) * 2.5;
                A = spawnAgent(1, S[4], x, z, Math.atan2(h.x - x, h.z - z)); if (!A) break;   // (the pool is busy: again next step)
                A.tag = S[1]; const L = story.data.looks && story.data.looks[S[8] || S[1]]; if (L) dressAgent(A, L);
            }
            makeBro(A, S[4], S[5], S[6] === 'hold' ? (num ? [S[2], S[3]] : [A.x, A.z]) : null, !!S[7]);
            const k = OWN.indexOf(S[1]); if (S[7]) { if (k < 0) OWN.push(S[1]); } else if (k >= 0) OWN.splice(k, 1);
            next(); break;
        }
        case 'afoot': if (drive.on && story.t < 8) { goal(false); if (first && storyHooks.getOut) storyHooks.getOut(); } else if (player.on || story.t > 1) next(); break;   // (0.87.0) the car stops and he gets out by himself (a scene follows: who talks to him must see him)
        case 'waves': waves(S, dt, first, h); break;
        case 'crew': {                                  // (0.87.0) everybody at his side into his car
            if (first && S[1]) mission.obj = tx(S[1]);
            let n = 0, W = null, on = 0; for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (!A.on || !A.bro || A.hold) continue; n++; if (A.inCar) on++; else if (!W || A.faint < 0) W = A; }
            if (!W) { next(); break; }
            const small = drive.on && (drive.veh.bike || broRide.seats < n); if (small !== !!story.sub) { story.sub = small ? 1 : 0; mission.sub = small ? tx('gen.room') : ''; mission.subT = small ? 99 : 0; }
            if (drive.on) goal(true, W.x, W.z); else goal(false);
            break;
        }
        case 'burn': {                                  // (0.87.0) the mission's parked cars of S[1] set on fire
            if (first && S[2]) mission.obj = tx(S[2]);
            let c = null, bd = 1e9; for (let i = 0; i < S[1].length; i++) { const q = carRec(S[1][i]); if (!q || (q !== IN && q.hp !== undefined && q.hp <= 0)) continue; if (q === IN) { c = c || q; continue; } const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < bd) { bd = d; c = q; } }
            if (!c) { next(); break; }
            if (c === IN) goal(false); else goal(true, c.x, c.z);
            break;
        }
        case 'rounds': rounds(S, dt, first, h); break;
        case 'block': block(S); next(); break;
        case 'calm': story.alarm = false; story.seen = 0; mission.foe = -1; next(); break;
        case 'hush': heat.hush = !!S[1]; if (S[2]) loseHeat(); next(); break;   // (0.87.0 S[2]: those after him are called off too)
        case 'arms': tie(!S[1]); next(); break;
        case 'drone': story.cars.drone = S[1] ? story.cars[S[1]] || null : null; if (storyHooks.lend) storyHooks.lend(!!story.cars.drone); next(); break;
        case 'end': pass(); break;
        default: if (!step3(S, dt, first, h)) next();              // (0.88.0: Act 3's last part: src/sim/steps3.js)
    }
    route(dt);
}
// ---------------------------------------------------------------- Act 3 (0.86.0): the waves, the roadblock, the weapons put away
const PAUSE = 7, STAKE = 160;                                   // seconds between two waves; what the place stands: man-seconds of theirs at its door
function waves(S, dt, first, h) {
    const L = S[8], B = actor(S[7]);
    if (first) { story.wv = 0; story.wvN = 0; story.wvT = 1.2; story.wvW = 0; story.stake = 1; story.farT = 0; story.ways = null; mission.foeName = B ? nameOf(S[7]) : tx(S[7]); }
    let alive = 0, at = 0;
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (!A.on || A.tag !== S[1] || A.P.hp <= 0) continue; alive++; if ((A.x - S[2]) * (A.x - S[2]) + (A.z - S[3]) * (A.z - S[3]) < S[4] * S[4]) at++; }
    const W = L[story.wv];
    if (!W) { mission.foe = -1; next(); return; }
    if (story.wvN < W.w.length) {
        if ((story.wvT -= dt) <= 0) {
            if (story.wvN === 0 && !story.ways) {
                story.ways = [];                                // (one way along the streets for each place they come from)
                for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === S[1] && A.P.hp <= 0) A.tag = ''; }   // (the last wave's dead: their places in the pool free again)
                if (W.obj) mission.obj = tx(W.obj);
                if (W.say) say(W.say[0], W.say[1], W.say[2]);
            }
            if (waveMan(S, W, story.wvN, h, story.wvW > 5)) { story.wvN++; story.wvT = 0.45; story.wvW = 0; } else { story.wvT = 0.3; story.wvW += 0.3; }
        }
    } else if (!alive) { story.wv++; story.wvN = 0; story.wvT = PAUSE; story.ways = null; story.stake = Math.min(1, story.stake + 0.3); }
    if (!B) { story.stake -= at * dt / STAKE; if (story.stake <= 0) { mission.foe = -1; fail(S[9] || 'stake'); return; } }
    mission.foe = B ? Math.max(0, B.P.hp / (B.hp0 || 100)) : story.stake;
    const d = Math.hypot(h.x - S[2], h.z - S[3]);
    goal(d > 25, S[2], S[3]);
    story.farT = d > 150 ? story.farT + dt : 0; if (story.farT > 8) { mission.foe = -1; fail('left'); }
}
// man i of wave W: from the next of its places that he cannot see (or, after a while, any); true once he is out
function waveMan(S, W, i, h, any) {
    const n = W.at.length;
    for (let k = 0; k < n; k++) {
        const q = (i + k) % n, F = W.at[q], N = typeof F === 'string' ? story.npc[F] : null, a = i * 2.4, J = F[2] ? 0.5 : 1.6;
        const sd = i % 2 ? 1 : -1, x = N ? N.c.x - Math.cos(N.c.h) * 1.9 * sd : F[0] + Math.sin(a) * J, z = N ? N.c.z + Math.sin(N.c.h) * 1.9 * sd : F[1] + Math.cos(a) * J;
        if (!N && !any) { const d = Math.hypot(x - h.x, z - h.z); if (d < 24 || (d < 75 && !sightBlocked(h.x, (h.y || heightAt(h.x, h.z)) + 1.6, h.z, x, heightAt(x, z) + 1.4, z))) continue; }
        const A = spawnAgent(S[5], W.w[i], x, z, Math.atan2(S[2] - x, S[3] - z)); if (!A) return false;
        A.tag = S[1]; A.P.extraLife = 14; storyFoe(A);
        const L = S[6] && story.data.looks && story.data.looks[S[6]]; if (L) { plainAgent(A); dressAgent(A, L); }
        setHostile(A, true); A.lx = A.pcx = S[2]; A.lz = A.pcz = S[3]; A.adv = 5 + (i * 3.7) % 9;
        if (F[2] && !story.ways[q]) story.ways[q] = { x: 1e9, z: 1e9, way: F[2], wn: F[2].length / 2 };   // (0.88.0: a way of its own, off the streets: on the ship)
        if (!story.ways[q]) { const w = new Float32Array(192), wn = walkRoute(x, z, S[2], S[3], w, 96, false); story.ways[q] = { x: 1e9, z: 1e9, way: w, wn: wn > 2 ? wn : 0 }; }
        A.car = story.ways[q]; A.wi = 1;                        // (along the streets to the door, as an officer who got out far off: agents.js onWay)
        return true;
    }
    return false;
}
// a roadblock at (x, z): the cars turned across the whole street, their blue lights on, officers on their rounds; the traffic waits
function block(S) {
    const x = S[2], z = S[3]; if (!nearestRoad(x, z, TMP)) return;
    const hd = streetHeading(TMP[0], TMP[2]), sx = Math.cos(hd), sz = -Math.sin(hd), n = S[4], si = world.cars.styles.indexOf('police');
    for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 5.4, cx = x + sx * o, cz = z + sz * o;
        const c = standing({ style: 'police', si, kvx: 0, kvz: 0, kw: 0, x: cx, y: heightAt(cx, cz), z: cz, h: hd + (i % 2 ? -1.2 : 1.2), c: POLICE, lights: 2, mission: S[1], fixed: true, npc: true });
        world.cars.left.push(c); story.npc['_' + S[1] + i] = { c, R: new Float32Array(4), n: 0, i: 0, s: 0, v: 0, hp: 100, go: false };
    }
    if (BLOCKS.n < 4) { BLOCKS.p[BLOCKS.n * 2] = x; BLOCKS.p[BLOCKS.n * 2 + 1] = z; BLOCKS.n++; }
    agents.uni = S[8] || 0;
    for (let i = 0; i < S[6]; i++) {
        const a = i / S[6] * 6.2832 + 0.7, A = spawnAgent(0, S[5], x + Math.sin(a) * 6, z + Math.cos(a) * 6, a); if (!A) continue;
        A.tag = S[1]; A.pat = 1; A.pcx = x; A.pcz = z; A.pr = S[7]; storyFoe(A); patrol(A);
    }
    agents.uni = -1; STOPS.push({ tag: S[1], x, z });
}
const STOPS = [];                                               // the mission's roadblocks: a car that comes near one is stopped (guardsStep)
// a meeting without weapons: what he holds is put away, and stays so until the mission gives it back (or ends)
function tie(on) {
    if (on && !arms.tied) { arms.tiedW = arms.cur; arms.cur = 0; arms.tied = true; arms.act = 0; arms.reloadT = 0; player.act = null; }
    else if (!on && arms.tied) { arms.tied = false; if (arms.cur === 0 && arms.have[arms.tiedW]) arms.cur = arms.tiedW; }
}
function nameOf(tag) { const N = story.text && story.text.names; return (N && N[tag]) || tag; }
// ---------------------------------------------------------------- Act 2: guards on their rounds, being seen, the alarm
function patrol(A) {                                            // the next point of the round: somewhere within r of the post, on foot
    if (A.beat) { const W = A.beat; if (A.leg >= W.length - 1) A.side = -1; else if (A.leg <= 0) A.side = 1; A.leg += A.side < 0 ? -1 : 1; const q = W[Math.max(0, Math.min(W.length - 1, A.leg))]; walkAgent(A, q[0], q[1], 1.15); A.patT = 1.5 + Math.random() * 3.5; return; }   // (0.88.0: along its points and back)
    const a = Math.random() * 6.2832, r = A.pr * (0.3 + Math.random() * 0.7);
    walkAgent(A, A.pcx + Math.sin(a) * r, A.pcz + Math.cos(a) * r, 1.15); A.patT = 2 + Math.random() * 4;
}
function guardsStep(tag, dt) {
    let rate = 0; const far = 16 - 5 * weather.fog;             // (0.88.0: in the sea fog they see less far, as the police do)
    for (let i = 0; i < agents.list.length; i++) {
        const A = agents.list[i]; if (!A.on || A.tag !== tag || A.P.hp <= 0) continue;
        if (A.hostile) continue;
        if (A.mode === 4 && A.pat && (A.patT -= dt) <= 0) patrol(A);   // at the point: a look round, then on
        if (!player.on || player.dead) continue;
        const dx = player.x - A.x, dz = player.z - A.z, d = Math.sqrt(dx * dx + dz * dz); if (d > far) continue;
        const ahead = (dx * Math.sin(A.h) + dz * Math.cos(A.h)) / (d || 1);
        const close = story.disg ? 3.2 : 2.4;                   // (in uniform only a close look gives him away)
        if (d > close && (ahead < 0.45 || story.disg)) continue;
        if (sightBlocked(A.x, A.y + 1.6, A.z, player.x, player.y + 1.2, player.z)) continue;
        rate = Math.max(rate, d < close ? 2.5 : (1.6 - d * 16 / far / 12) * (player.speed > 4 ? 1.5 : 1));
    }
    if (drive.on) for (let i = 0; i < STOPS.length; i++) if (STOPS[i].tag === tag && Math.hypot(drive.veh.px - STOPS[i].x, drive.veh.pz - STOPS[i].z) < 26) rate = 3;   // (0.86.0: every car is stopped)
    if (story.alarm) return;
    story.seen = Math.max(0, Math.min(1, story.seen + (rate > 0 ? rate * dt : -0.25 * dt)));
    mission.foe = story.seen;
}
function alarm(tag, stars, mute) {
    story.alarm = true; story.seen = 1; mission.foe = -1; if (!mute) toast((storyHooks.t && storyHooks.t().hs_alarm) || '');
    if (tag) for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === tag && A.P.hp > 0) { A.pat = 0; setHostile(A, true); } }
    if (storyHooks.wanted && !heat.hush) storyHooks.wanted(stars);   // (0.87.0: not on a night they were told to stay away)
}
// a photo taken (main.js camCapture): on the photo step's place, from within its distance, the lens toward it
export function storyPhoto(ex, ey, ez, dx, dy, dz) {
    const P = story.ph; if (!P || !story.cur) return false;
    const vx = P[1] - ex, vz = P[2] - ez, vy = (P[4] ? footAt(P[1], P[2]) + P[4] : heightAt(P[1], P[2]) + 2.5) - ey, d = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (d > P[3] || d < 1) return false;
    if ((vx * dx + vy * dy + vz * dz) / d < 0.85) return false;
    story.phOk = true; return true;
}
// the mission's car: IN while he drives it, else its record (parked, or where he left it: the same paint array), null when gone
const IN = { x: 0, z: 0 };
function carRec(id) {
    const c = story.cars[id]; if (!c) return null;
    if (drive.on && drive.paint === c.c) return IN;
    const L = world.cars.left; for (let i = 0; i < L.length; i++) if (L[i].c === c.c && !L[i].wreck) { story.cars[id] = L[i]; return L[i]; }   // (burnt out: gone, src/sim/wreck.js)
    return null;
}
const BG = [], CC = new Int32Array(4), SKB = [];                // (0.56.0 SKB: their boats, story.sk)
const OWN = [];                                                // (0.47.0) the tags of the friends this mission made (actor, drop): only they fail it when down
// (0.47.0) the case's suspects of tag (the arrest step found none): those of the tag already out made suspects, else one made by the
// case's scene (with the nature its 'suspects' step gave); the pool still full: nothing, again next step
function remake(tag, h) {
    const M = story.cur; let nat = 1; for (let i = story.step - 1; i >= 0; i--) { const Q = M.steps[i]; if (Q[0] === 'suspects' && Q[1] === tag) { nat = Q[2]; break; } }
    caseScene(h.x, h.z);
    let n = 0; for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === tag && A.P.hp > 0 && !A.sus) { A.friend = false; A.aggro = 0; if (A.hostile) setHostile(A, false); caseAdd(A, nat, tag); n++; } }
    if (n) return;
    let G = null; for (let i = story.step - 1; i >= 0; i--) { const Q = M.steps[i]; if (Q[0] === 'spawn' && Q[1] === tag) { G = Q; break; } }   // (where its 'spawn' step put the crew, with its first weapon)
    const N = G && typeof G[4] === 'string' ? story.npc[G[4]] : null, C = cop.call, cx = N ? N.c.x : G && typeof G[4] === 'number' ? G[4] : C ? C.x : h.x, cz = N ? N.c.z : G && typeof G[4] === 'number' ? G[5] : C ? C.z : h.z, a = Math.random() * 6.2832;
    if (!curb(cx + Math.sin(a) * 3, cz + Math.cos(a) * 3, TMP)) { TMP[0] = cx + Math.sin(a) * 3; TMP[2] = cz + Math.cos(a) * 3; TMP[3] = a; }
    const A = spawnAgent(G ? G[2] : 1, G ? G[3][0] : 0, TMP[0], TMP[2], TMP[3]); if (!A) return;
    A.tag = tag; A.mode = 4; A.aggro = 0; caseAdd(A, nat, tag);
}
function next() { story.step++; story.t = 0; story.entered = false; story.sub = 0; story.gs = -1; }
// (0.16.20) where a car really gets nearest to (x, z): into story.gx / gz (for this step)
const SN = [0, 0];
function carPlace(x, z) { story.gx = x; story.gz = z; story.gs = story.step; if (snapTo(x, z, true, SN) < 1e9 && Math.hypot(SN[0] - x, SN[1] - z) > 4) { story.gx = SN[0]; story.gz = SN[1]; } }
// (0.16.20, owner: "two minutes, and the place very far: the mission must know the real way") a clock from the real route: from
// here to the next place to reach, by the car's streets, at ~31 km/h with 25 s to spare; never less than the mission's own
const RT = new Float32Array(4096);      // (2048 points: with 512 the way across the whole city stopped 1.3 km short, on the map and in the clock)
function timerFor(M, sec, h) {
    for (let k = story.step + 1; k < M.steps.length; k++) {
        const E = M.steps[k], x = E[0] === 'goto' ? E[1] : E[0] === 'drop' || E[0] === 'deliver' ? E[2] : null; if (x === null) continue;
        const z = E[0] === 'goto' ? E[2] : E[3], n = carRoute(h.x, h.z, x, z, RT, 2048); if (n < 2) return sec;
        story.timerLen = routeLen(RT, n); return Math.max(sec, Math.ceil(story.timerLen / 8.5 + 25));
    }
    return sec;
}
// (0.16.20) one of the story's people walking to (x, z) along the streets and lanes (not through the walls): followStart, then
// follow every step (true when there)
const WP = new Float32Array(512);
function followStart(A, x, z, v) {
    story.wn = walkRoute(A.x, A.z, x, z, WP, 256, false); story.wi = 1;
    if (story.wn < 3 || Math.hypot(WP[story.wn * 2 - 2] - x, WP[story.wn * 2 - 1] - z) > 6) story.wn = 0;   // (no way along the streets: straight there)
    story.walkT = 20 + (story.wn ? routeLen(WP, story.wn) : Math.hypot(x - A.x, z - A.z)) / (v || 1.4) * 1.3;
    walkAgent(A, story.wn ? WP[2] : x, story.wn ? WP[3] : z, v);
}
function follow(A, x, z) {
    if (story.wn) {
        while (story.wi < story.wn - 1 && Math.hypot(A.x - WP[story.wi * 2], A.z - WP[story.wi * 2 + 1]) < 1.6) story.wi++;
        if (story.wi < story.wn - 1) { A.mode = 5; A.gx = WP[story.wi * 2]; A.gz = WP[story.wi * 2 + 1]; return false; }
    }
    if (A.mode === 5) { A.gx = x; A.gz = z; return false; }
    return A.mode === 4 || Math.hypot(A.x - x, A.z - z) < 0.9;
}
const SKIP = { say: 1, wait: 1, shot: 1, look: 1 };                 // what OK skips in a cutscene
function say(who, key, sec) {
    const N = story.text && story.text.names; mission.sub = (N && N[who] ? N[who] + ':  ' : '') + tx(key); mission.subT = sec + 0.3;
    const A = actor(who); if (A) { A.talk = sec; if (player.on && cine.on) player.wantH = Math.atan2(A.x - player.x, A.z - player.z); }   // the speaker talks; he turns to him
}
// (0.13.1, owner: "the missions' NPCs not top accuracy: by the mission, the first easy, the last hard") a story enemy's aim and
// the harm his shots and blows do: half the aim and two thirds of the harm in mission 3, the full values by the last mission
export function storyFoe(A) { const t = Math.max(0, Math.min(1, (story.idx - 2) / 13)); A.accK = 0.5 + 0.5 * t; A.dmgK = 0.65 + 0.35 * t; }
// (0.87.0) one of the story's people on the pavement by (x, z), dressed as himself (null: the pool is full, again next step)
function person(tag, x, z) {
    if (!curb(x, z, TMP)) { TMP[0] = x; TMP[2] = z; TMP[3] = 0; }
    const A = spawnAgent(1, 0, TMP[0], TMP[2], TMP[3]); if (!A) return null;
    A.tag = tag; A.mode = 4; A.friend = true; A.P.threat = false; const L = story.data.looks && story.data.looks[tag]; if (L) dressAgent(A, L);
    return A;
}
// several people in any order (step 'rounds'): story.rd = who has had it (bits), rk = the one the GPS leads to, rl = the line being said, hold = its time
function rounds(S, dt, first, h) {
    const L = S[3]; if (first) { story.rd = 0; story.rk = -1; story.rl = -1; story.warn = 0; story.rObj = mission.obj; mission.obj = story.rObj + '  (0 / ' + L.length + ')'; }
    if (story.rl < 0) {
        let b = -1, bd = 1e9; for (let k = 0; k < L.length; k++) { if (story.rd >> k & 1) continue; const d = Math.hypot(L[k][0] - h.x, L[k][1] - h.z) * (k === story.rk ? 0.8 : 1); if (d < bd) { bd = d; b = k; } }
        if (b < 0) { mission.moreN = 0; next(); return; }
        story.rk = b;
    }
    let n = 0; for (let k = 0; k < L.length && n < 4; k++) if (k !== story.rk && !(story.rd >> k & 1)) { mission.more[n * 2] = L[k][0]; mission.more[n * 2 + 1] = L[k][1]; n++; } mission.moreN = n;
    const Q = L[story.rk], d0 = Math.hypot(Q[0] - h.x, Q[1] - h.z); let A = actor(Q[2]);
    if (!A && d0 < 130 && nearReady(Q[0], Q[1], 40)) A = person(Q[2], Q[0], Q[1]);
    if (A && A.P.hp <= 0) { mission.moreN = 0; fail('friendDown'); return; }
    const x = A ? A.x : Q[0], z = A ? A.z : Q[1], d = Math.hypot(x - h.x, z - h.z); goal(story.rl < 0, x, z);
    if (story.rl < 0) {
        if (!A || d > S[1] || (drive.on && drive.veh.speed > 1.2)) { if (story.warn) { story.warn = 0; mission.sub = ''; mission.subT = 0; } return; }
        let eyes = false; if (heat.level > 0) for (let i = 0; i < agents.list.length && !eyes; i++) { const B = agents.list[i]; eyes = B.on && B.role === 0 && B.hostile && !B.inCar && B.P.hp > 0 && B.sees && Math.hypot(B.x - x, B.z - z) < 26; }
        if (eyes) { if (!story.warn) { story.warn = 1; mission.sub = tx('gen.eyes'); mission.subT = 99; } return; }   // (with them looking on nobody takes it)
        story.warn = 0; story.rl = 0; story.hold = Q[3][0][2]; say(Q[3][0][0], Q[3][0][1], Q[3][0][2]); A.talk = story.hold;
    } else if (d > S[1] + 8) { story.rl = -1; mission.sub = ''; mission.subT = 0; }   // (off before it was his: again)
    else if ((story.hold -= dt) <= 0) {
        if (++story.rl < Q[3].length) { const T = Q[3][story.rl]; story.hold = T[2]; say(T[0], T[1], T[2]); }
        else {
            story.rd |= 1 << story.rk; story.rl = -1; if (A) { A.tag = ''; A.friend = false; A.civ = true; A.mode = 3; }
            let left = 0; for (let k = 0; k < L.length; k++) if (!(story.rd >> k & 1)) left++;
            mission.obj = story.rObj + '  (' + (L.length - left) + ' / ' + L.length + ')';
            if (left && S[2] && heat.level < S[2]) setWanted(S[2], h.x, h.z);
        }
    }
}
function actor(tag) { for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === tag) return A; } return null; }
// a place on the pavement by (x, z): out = x, y, z, the heading that faces the street; false when no street is near
function curb(x, z, out) {
    if (!nearestRoad(x, z, out)) return false;
    const rx = out[0], rz = out[2], hd = streetHeading(rx, rz); let sx = Math.cos(hd), sz = -Math.sin(hd);
    if ((x - rx) * sx + (z - rz) * sz < 0) { sx = -sx; sz = -sz; }          // the side (x, z) is on
    let o = 0; while (o < 14 && onStreet(rx + sx * o, rz + sz * o, 0)) o += 0.5;
    out[0] = rx + sx * (o + 1.1); out[2] = rz + sz * (o + 1.1); out[3] = Math.atan2(-sx, -sz);
    return true;
}
// ---------------------------------------------------------------- cutscenes: shots worked out from where the people stand
// a: who the shot is on, b: who he talks to ('me': Rayan, on foot or in his car); kind 0 a two-shot from the street's side,
// 1 over a's shoulder onto b, 2 a close-up of a, 3 a high wide view; the camera drifts a little; never inside a wall
const PA = new Float32Array(3), PB = new Float32Array(3);
function who(tag, out) {
    if (typeof tag !== 'string') { out[0] = tag[0]; out[1] = tag[1]; out[2] = tag[2]; return true; }   // (0.88.0: a place)
    if (tag === 'me') { if (drive.on) { out[0] = drive.veh.px; out[1] = drive.veh.py - 0.6; out[2] = drive.veh.pz; } else { out[0] = player.x; out[1] = player.y; out[2] = player.z; } return true; }
    const A = actor(tag); if (!A) return false; out[0] = A.x; out[1] = A.y; out[2] = A.z; return true;
}
function shot(a, b, dur, kind) { cine.sail = 0;
    if (player.on && (a === 'me' || b === 'me')) {               // a talk on foot: he comes within two steps (hidden by the cut), they face
        const A = actor(a === 'me' ? b : a);
        if (A) {
            let dx = A.x - player.x, dz = A.z - player.z; const d = Math.hypot(dx, dz) || 1;
            if (d > 3) { A.x = player.x + dx / d * 2.1; A.z = player.z + dz / d * 2.1; A.speed = 0; dx = A.x - player.x; dz = A.z - player.z; }
            player.h = player.wantH = Math.atan2(dx, dz); A.h = Math.atan2(-dx, -dz);
        }
    }
    if (!who(a, PA)) return; if (!b || !who(b, PB)) { PB[0] = PA[0] + 1; PB[1] = PA[1]; PB[2] = PA[2]; }
    if (boats.drive) { if (a === 'me') PA[1] -= 0.3; if (b === 'me') PB[1] -= 0.3; }   // (0.88.0: he sits at the wheel)
    const mx = (PA[0] + PB[0]) / 2, my = (PA[1] + PB[1]) / 2, mz = (PA[2] + PB[2]) / 2;
    let ax = PB[0] - PA[0], az = PB[2] - PA[2]; const ad = Math.hypot(ax, az) || 1; ax /= ad; az /= ad;
    let px = -az, pz = ax;                                    // across the line between them, toward the open street
    if (nearestRoad(mx, mz, TMP) && (TMP[0] - mx) * px + (TMP[2] - mz) * pz < 0) { px = -px; pz = -pz; }
    const E0 = cine.e0, E1 = cine.e1, L0 = cine.l0, L1 = cine.l1;
    if (kind === 1) { E0[0] = PA[0] - ax * 1.1 + px * 0.6; E0[1] = PA[1] + 1.72; E0[2] = PA[2] - az * 1.1 + pz * 0.6; L0[0] = PB[0]; L0[1] = PB[1] + 1.5; L0[2] = PB[2]; }
    else if (kind === 2) { E0[0] = PA[0] + ax * 1.5 + px * 0.55; E0[1] = PA[1] + 1.6; E0[2] = PA[2] + az * 1.5 + pz * 0.55; L0[0] = PA[0]; L0[1] = PA[1] + 1.55; L0[2] = PA[2]; }
    else if (kind === 3) { E0[0] = mx + px * 13 - ax * 4; E0[1] = my + 7; E0[2] = mz + pz * 13 - az * 4; L0[0] = mx; L0[1] = my + 1; L0[2] = mz; }
    else { const k = 2.4 + ad * 0.8; E0[0] = mx + px * k; E0[1] = my + 1.65; E0[2] = mz + pz * k; L0[0] = mx; L0[1] = my + 1.4; L0[2] = mz; }
    const dr = kind === 3 ? 4 : kind === 0 ? 0.9 : 0.35;     // the drift: along them (a push-in for a close-up)
    for (let i = 0; i < 3; i++) { E1[i] = E0[i]; L1[i] = L0[i]; }
    if (kind === 2) { E1[0] += (L0[0] - E0[0]) * 0.2; E1[2] += (L0[2] - E0[2]) * 0.2; } else { E1[0] += ax * dr; E1[2] += az * dr; L1[0] += ax * dr * 0.5; L1[2] += az * dr * 0.5; if (kind === 3) E1[1] += 2; }
    for (let k = 0; k < 2; k++) {                             // a wall between: the camera comes in front of it
        const E = k ? E1 : E0, L = k ? L1 : L0;
        if (sightBlocked(L[0], L[1], L[2], E[0], E[1], E[2])) { const dx = L[0] - HIT[0], dz = L[2] - HIT[2], dd = Math.hypot(dx, dz) || 1; E[0] = HIT[0] + dx / dd * 0.4; E[2] = HIT[2] + dz / dd * 0.4; }
        E[1] = Math.max(E[1], footAt(E[0], E[2]) + 0.6);
    }
    cine.on = true; mission.cine = true; cine.t = 0; cine.dur = dur;
}
// ---------------------------------------------------------------- cars driven by the story's people
// on the street by (x, z), in its right-hand lane; drawn with the cars left in the street (world.cars.left), not enterable
function npcCar(id, style, x, z, paint) {
    if (nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
    const hd = streetHeading(x, z), c = standing({ style, si: world.cars.styles.indexOf(style), kvx: 0, kvz: 0, kw: 0, x: x - Math.cos(hd) * 1.7, y: heightAt(x, z), z: z + Math.sin(hd) * 1.7, h: hd, c: paint.slice(), lights: 1, lean: 0, mission: id, fixed: true, npc: true });
    world.cars.left.push(c);
    story.npc[id] = { c, R: new Float32Array(1024), n: 0, i: 0, s: 0, v: 0, hp: 100, go: true };
}
function npcRoute(N, x, z) {
    N.n = findRoute(N.c.x, N.c.z, x, z, N.R, 512, true); N.i = 0; N.s = 0;
    if (N.n < 2) { N.R[0] = N.c.x; N.R[1] = N.c.z; N.R[2] = x; N.R[3] = z; N.n = 2; }
}
// along its route: slower before corners and behind traffic; true once there and stopped
function npcDrive(N, dt, vmax) {
    const R = N.R, c = N.c;
    if (N.i >= N.n - 1) { N.v = Math.max(0, N.v - dt * 7); npcMove(N, dt); return N.v < 0.3; }
    const i = N.i, ax = R[i * 2], az = R[i * 2 + 1], bx = R[i * 2 + 2], bz = R[i * 2 + 3], L = Math.hypot(bx - ax, bz - az) || 1, left = L - N.s;
    let vt = vmax;
    if (i + 2 < N.n) {                                         // the next corner: how sharp, how far
        const cx = R[i * 2 + 4], cz = R[i * 2 + 5], t = Math.abs(ang(Math.atan2(cx - bx, cz - bz) - Math.atan2(bx - ax, bz - az)));
        if (t > 0.3) vt = Math.min(vt, 5 + (vmax - 5) * Math.max(0, 1 - t / 1.4) + left * 0.45);
    } else vt = Math.min(vt, 2 + left * 0.5);                  // the end: slowing to a stop
    const fx = Math.sin(c.h), fz = Math.cos(c.h), M = world.cars.moving;
    if (N.ghost > 0) N.ghost -= dt;                            // (0.16.20, the inDrive taxi held up too long: past the traffic for a moment)
    else for (let k = 0; k < M.length; k++) {                   // traffic ahead in its lane
        const m = M[k], dx = m.x - c.x, dz = m.z - c.z, ah = dx * fx + dz * fz; if (ah < 0 || ah > 16) continue;
        if (Math.abs(dx * fz - dz * fx) < 2.2 && Math.cos(m.h - c.h) > 0.3) vt = Math.min(vt, Math.max(0, m.v * 0.9 + (ah - 7) * 0.6));
    }
    N.v += Math.max(-dt * 7, Math.min(dt * 3.5, vt - N.v));
    npcMove(N, dt);
    return false;
}
function npcMove(N, dt) {
    const R = N.R, c = N.c; c.v = N.v;                         // (0.87.0: its speed for the knocks (drive.js against): without it, touching it from behind counted as a wall hit at his whole speed, in every chase since Act 1)
    if (N.n < 2) return;                                        // (0.53.3: no route: it stands; reading R[-2] gave a NaN position, and that reached him)
    N.s += N.v * dt;
    while (N.i < N.n - 1) { const i = N.i, L = Math.hypot(R[i * 2 + 2] - R[i * 2], R[i * 2 + 3] - R[i * 2 + 1]); if (N.s < L) break; N.s -= L; N.i++; }
    const i = Math.min(N.i, N.n - 2), ax = R[i * 2], az = R[i * 2 + 1], bx = R[i * 2 + 2], bz = R[i * 2 + 3], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.min(1, N.s / L);
    const hd = Math.atan2(bx - ax, bz - az);
    if (N.v > 0.2) c.h += ang(hd - c.h) * Math.min(1, dt * 5);
    const x = ax + (bx - ax) * t - Math.cos(c.h) * 1.7, z = az + (bz - az) * t + Math.sin(c.h) * 1.7;   // (the right-hand lane)
    c.x += (x - c.x) * Math.min(1, dt * 8); c.z += (z - c.z) * Math.min(1, dt * 8); c.y = heightAt(c.x, c.z);
}
// (0.56.0) their boat: waiting (2), running along its points (1), stopped (0), following his in (3); off the shore, as the coast guard's
function skiffStep(K, dt) {
    const b = K.b;
    if (K.mode === 3) { const d = boats.drive; if (d) { const tx = d.x - Math.sin(d.h) * 16, tz = d.z - Math.cos(d.h) * 16, dd = Math.hypot(tx - b.x, tz - b.z); steerBoat(b, dt, tx, tz, dd < 8 ? 0 : Math.min(0.95, 0.15 + dd / 50), dd < 8 ? 0.6 : 0); } else stepBoat(b, dt, 0, 0, Math.abs(b.v) > 0.3 ? 0.6 : 0); return; }
    if (K.mode !== 1 || K.arrived) { stepBoat(b, dt, 0, 0, Math.abs(b.v) > 0.3 ? 0.8 : 0); return; }
    const P = K.P, last = K.i >= P.length - 1, tx = P[K.i][0], tz = P[K.i][1], d = Math.hypot(tx - b.x, tz - b.z);
    const land = steerBoat(b, dt, tx, tz, K.thr, 0);
    K.stuck = land || Math.abs(b.v) < 1 ? K.stuck + dt : 0;
    if (d < (last ? 30 : 45) || K.stuck > 8 || (last && land && d < 160)) { if (last) K.arrived = true; else { K.i++; K.stuck = 0; } }   // (held up by the shore: on to the next point; at the last: there)
}
function steerBoat(b, dt, tx, tz, thr, brk) {
    let a = Math.atan2(tx - b.x, tz - b.z) - b.h; a -= Math.round(a / 6.283185) * 6.283185;
    const land = !water(b.x + Math.sin(b.h) * 25, b.z + Math.cos(b.h) * 25);
    stepBoat(b, dt, Math.max(-1, Math.min(1, -a * 2)), land ? Math.min(thr, 0.2) : thr, land ? Math.max(brk, 0.5) : brk);
    return land;
}
// the boat he is to take: the case's police launch, else the nearest one he can take
function myBoat(h) {
    let B = null, bd = 1e18;
    for (const q of boats.list) { if (q.npc) continue; const d = q.tag === 'm:launch' ? -1 : (q.x - h.x) * (q.x - h.x) + (q.z - h.z) * (q.z - h.z); if (d < bd) { bd = d; B = q; } }
    return B;
}
// (0.14.0) the same driven car outside the story (src/sim/ryde.js: the inDrive taxi): made, routed, driven, removed
export function npcMake(style, x, z, paint) {
    if (nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
    const hd = streetHeading(x, z), c = standing({ style, si: world.cars.styles.indexOf(style), kvx: 0, kvz: 0, kw: 0, x: x - Math.cos(hd) * 1.7, y: heightAt(x, z), z: z + Math.sin(hd) * 1.7, h: hd, c: paint.slice(), lights: 1, lean: 0, mission: 'taxi', fixed: true, npc: true });
    world.cars.left.push(c);
    return { c, R: new Float32Array(1024), n: 0, i: 0, s: 0, v: 0, hp: 100, go: true };
}
export function npcFree(N) { const L = world.cars.left, i = L.indexOf(N.c); if (i >= 0) L.splice(i, 1); }
export { npcRoute, npcDrive };
// his car into it: the closing speed hurts it (a cooldown between knocks), it slows
function ram(N) {
    if (!drive.on || story.hitT > 0) return;
    const v = drive.veh, c = N.c, dx = c.x - v.px, dz = c.z - v.pz, d = Math.hypot(dx, dz); if (d > 6 || d < 0.01) return;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), al = dx * fx + dz * fz, sd = dx * fz - dz * fx;   // in its frame: bumper to bumper, door to door
    if (Math.abs(al) > 4.9 || Math.abs(sd) > 2.3) return;
    const close = (v.vx - fx * N.v) * dx / d + (v.vz - fz * N.v) * dz / d;
    if (close < 1.2) return;
    N.hp -= close * 9; N.v *= 0.55; story.hitT = 0.6; impact(Math.min(1, close / 10));
    for (let k = 0; k < 6; k++) spawnFx(0, v.px + dx * 0.5, v.py + 0.3, v.pz + dz * 0.5, (Math.random() - 0.5) * 4, Math.random() * 2.5, (Math.random() - 0.5) * 4, 0.3, 0.05, 0.02, 1.8, 1.4, 0.8, 9);
}
function ang(a) { return a - Math.round(a / 6.283185) * 6.283185; }
function toast(s) { story.toast = s; }
// the target: a beam over it, the route on the minimap (recomputed every 3 s, or when he has moved away)
function goal(on, x, z) {
    mission.target = on;
    if (!on) { mission.rn = 0; fx.goal.on = false; return; }
    mission.tx = x; mission.tz = z; fx.goal.on = true; fx.goal.x = x; fx.goal.z = z; fx.goal.y = heightAt(x, z);
    const mv = Math.abs(x - story.rx) + Math.abs(z - story.rz);       // (a moving target, a car he tails or chases: once a second)
    if (mv > 3) { story.rx = x; story.rz = z; story.routeT = mv > 30 ? 0 : Math.min(story.routeT, 1); }
}
function route(dt) {
    if (!mission.target) return;
    const h = here();
    story.routeT -= dt;
    if (story.routeT > 0 && Math.hypot(h.x - story.lastX, h.z - story.lastZ) < 25) return;
    story.routeT = 3; story.lastX = h.x; story.lastZ = h.z;
    // (0.16.20, owner: "the GPS stops on the way, the place far from where it ends") the same ways as the phone's Maps: driving, the
    // car's streets (one-way kept) to the nearest point a car reaches; on foot, every street, lane and flight of steps
    const R = mission.route, far = Math.hypot(mission.tx - h.x, mission.tz - h.z) >= 40, off = chop.flying || plane.flying || boats.drive || player.swim;
    let n = !far ? 0 : off ? 0 : drive.on ? carRoute(h.x, h.z, mission.tx, mission.tz, R, 2048) : walkRoute(h.x, h.z, mission.tx, mission.tz, R, 2048, false);
    if (far && drive.on && drive.veh.bike && (n < 2 || Math.hypot(R[n * 2 - 2] - mission.tx, R[n * 2 - 1] - mission.tz) > 40)) n = walkRoute(h.x, h.z, mission.tx, mission.tz, R, 2048, false);   // (0.87.0: on two wheels through the old town's lanes too, where no car gets)
    // (0.27.0) in the air, on the water, or to a place no street goes near (a beach, inside a base): a straight line to it
    if (far && (off || (!drive.on && (n < 2 || Math.hypot(R[n * 2 - 2] - mission.tx, R[n * 2 - 1] - mission.tz) > 40)))) { R[0] = h.x; R[1] = h.z; R[2] = mission.tx; R[3] = mission.tz; n = 2; }
    mission.rn = n;
}

// a side job's target (src/sim/jobs.js): the route follows mission.tx / tz
export function routeTick(dt) {
    if (Math.abs(mission.tx - story.rx) + Math.abs(mission.tz - story.rz) > 3) { story.rx = mission.tx; story.rz = mission.tz; story.routeT = 0; }
    route(dt);
}

// ---------------------------------------------------------------- start, pass, fail
// the next mission's marker (when it has one): a beam; near it (on foot within 3 m, in a car within 7 m and slow) A / OK starts
function markers() {
    const D = story.data, over = story.idx >= D.missions.length && !!game.ending && story.which === 'underworld', at = over ? D.missions.length - 1 : story.idx, M = D.missions[at];   // (0.88.0 over: the story is told; its last mission can be played again, the other way)
    fx.start.on = false; story.near = -1;
    if (!M || game.over) return;
    if (storyHooks.gate && !storyHooks.gate(M)) return;      // (0.43.0: the police career's case of the day, on duty)
    if (M.start === 'auto') { if (!heat.level) begin(story.idx); return; }
    fx.start.on = true; fx.start.x = M.start[0]; fx.start.z = M.start[1]; fx.start.y = heightAt(M.start[0], M.start[1]);
    mission.on = true; mission.obj = '';
    // the GPS to the marker (0.6.4: the route was cleared here every frame, so it showed one frame in three seconds); found again
    // when the target changes, else every 3 s or 25 m (route())
    if (over) { if (mission.target) { mission.target = false; mission.rn = 0; } }
    else if (story.track) { if (!mission.target || mission.tx !== M.start[0] || mission.tz !== M.start[1]) { mission.target = true; mission.tx = M.start[0]; mission.tz = M.start[1]; mission.rn = 0; story.routeT = 0; } }
    else if (mission.target) { mission.target = false; mission.rn = 0; }
    const h = here(), d = Math.hypot(h.x - M.start[0], h.z - M.start[1]);
    if ((player.on && d < 3.5) || (drive.on && d < 8 && drive.veh.speed < 3)) story.near = at;
}
export function nearStart() { return story.near >= 0 && !story.cur && !story.lock && story.coolT <= 0 ? missionTitle(story.near) : ''; }   // (not just after a mission: an OK meant for its last scene)
export function startNear() { if (story.near >= 0 && !story.cur && !story.lock && story.coolT <= 0) { begin(story.near); return true; } return false; }
export function begin(i) {                                          // (exported for the checks: tests/foes.mjs)
    const M = story.data.missions[i]; if (M.base) M.steps = M.base;  // (0.88.0: the last mission from its first step again, whichever way he went)
    story.again = i < story.idx;                                   // (and played again after the end: no money for it twice)
    if (storyHooks.station) for (const S of M.steps) if (S[0] === 'actor' && S[2] === 'station') storyHooks.station(S);   // (0.43.0: the police station's door)
    story.cur = M; story.step = 0; story.t = 0; story.entered = false; story.gs = -1; story.cars = {}; story.reward = 0; story.repG = 0; story.rx = 1e9;
    story.sub = 0; story.skip = false; story.clock = -1; story.cargo = -1; story.ride = null; story.npc = {}; BG.length = 0; OWN.length = 0; story.sk = {}; SKB.length = 0; story.myBoat = null; story.booked = 0; story.warn = -1; mission.timer = -1; mission.foe = -1;   // (0.47.0: OWN)
    mission.on = true; mission.obj = ''; mission.sub = ''; mission.target = false; mission.rn = 0; mission.title = tx(M.id + '.title');
    fx.start.on = false; fx.goal.on = false;
    mission.banner = mission.title; mission.bannerSub = ''; mission.bannerT = 3.5; mission.bannerKind = 'start'; story.started = M;   // (main.js: the giver's line from memory)
}
function pass() {
    const M = story.cur; story.cur = null; if (!story.again) story.idx++; story.coolT = 2.5;
    focusMissionPass(M.id);                                  // (0.8.7 Focus: once per mission)
    memPass(M);                                              // (0.16.13 the story's people remember)
    clear();
    mission.banner = 'pass'; mission.bannerSub = story.reward ? (story.reward > 0 ? '+' : '−') + Math.abs(story.reward) + ' DH' : '';   // (a cut taken: minus)
    mission.bannerT = 5; mission.bannerKind = 'pass';
    story.done = M.id;                                       // main.js: the score, the save, the voice
}
export function fail(why) {
    if (!story.cur) return;
    focusMissionFail(story.cur.id, why); memFail(story.cur, why);
    story.cur = null; clear();
    mission.banner = 'fail'; mission.bannerSub = why; mission.bannerT = 5; mission.bannerKind = 'fail';
}
function clear() {
    clear3();
    heat.hush = false; tie(false); if (storyHooks.lend) storyHooks.lend(false); BLOCKS.n = 0; STOPS.length = 0; story.ways = null;   // (0.86.0)
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.bro) { if (A.inCar) { freeAgent(A); continue; } A.bro = A.ally = A.friend = A.hold = false; A.tgt = null; A.P.noDie = false; A.faint = -0.5; A.tag = ''; A.civ = true; A.mode = 3; } else if (A.on && A.P.hp <= 0) A.tag = ''; }   // (those at his side walk off; the dead lie there their time)
    if (story.disg && storyHooks.disguise) storyHooks.disguise(false);
    if (story.safeOn && storyHooks.safeClose) storyHooks.safeClose();
    removeBoats('cg'); for (const q of boats.list.slice()) if (q.tag && q.tag.startsWith('m:') && q !== boats.drive) removeBoats(q.tag);
    story.ph = null; story.phOk = false; story.seen = 0; story.alarm = false; story.disg = false; story.safeOn = false;
    mission.obj = ''; mission.target = false; mission.moreN = 0; mission.rn = 0; fx.goal.on = false;
    cine.on = false; mission.cine = false; story.skip = false; story.clock = -1; story.cargo = -1; mission.timer = -1; mission.foe = -1; story.ride = null;
    for (const id in story.npc) { const c = story.npc[id].c, L = world.cars.left, k = L.indexOf(c); if (k >= 0) L.splice(k, 1); }   // (the story's cars go)
    story.npc = {}; BG.length = 0; OWN.length = 0; story.sk = {}; SKB.length = 0; story.myBoat = null; caseEnd();   // (0.47.0: OWN) (0.56.0: their boats, gone with the 'm:' tags above)
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag && A.tag !== 'keep' && A.tag !== 'custody' && A.tag !== 'mil' && A.tag !== 'gfPt' && A.tag !== 'gf' && A.tag !== 'gfGo' && A.tag !== 'gfDown') { A.tag = ''; A.aggro = 0; A.friend = false; if (!A.hostile) freeAgent(A); } }
}
// from a save: the next mission's index
// (0.88.0) what steps3.js uses of this file; hooks: what it asks of main.js (storyHooks.s3)
export function setup3(hooks) {
    steps3Setup({ look: (e0, l0, e1, l1, dur, sail) => { cine.sail = sail || 0; for (let i = 0; i < 3; i++) { cine.e0[i] = e0[i]; cine.l0[i] = l0[i]; cine.e1[i] = e1[i]; cine.l1[i] = l1[i]; } cine.on = true; mission.cine = true; cine.t = 0; cine.dur = dur; }, story, mission, goal, next, fail, tx, actor, npcCar, alarm, hooks, own: (tag) => { if (OWN.indexOf(tag) < 0) OWN.push(tag); },
        ramAll: (L) => { for (const H of L) if (!H.gone && H.N.hp > 0) ram(H.N); },
        dress: (A, id) => { const L = id && story.data.looks && story.data.looks[id]; if (L) { plainAgent(A); dressAgent(A, L); } },
        rounds: (tag, dt) => { for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === tag && !A.hostile && A.P.hp > 0 && A.mode === 4 && A.pat && (A.patT -= dt) <= 0) patrol(A); } },
        goalCar: () => { const c = carRec('drone') || story.cars.drone; if (c) goal(true, c === IN ? drive.veh.px : c.x, c === IN ? drive.veh.pz : c.z); },
        goalBoat: (h) => { let B = null; for (const q of boats.list) if (q.tag && q.tag.startsWith('m:') && !q.npc) B = q; if (B) goal(true, B.x, B.z); else goal(false); } });
}
export function setStory(i) { story.idx = Math.max(0, Math.min(i | 0, story.data ? story.data.missions.length : 99)); story.cur = null; }
