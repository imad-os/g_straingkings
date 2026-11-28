// The story (Phase 2: the first three missions of Act 1, DESIGN.md 13.1). Missions are data (assets/missions/act1.json:
// steps run in order; texts in act1.<lang>.json, only the player's language is loaded). A mission starts by itself or at
// its marker (a gold beam: walk or drive into it, A / OK). Steps: say (a subtitle line), obj (the objective line), goto (a
// place: the target beam, the GPS route), anycar / enter / deliver (get into a car, that car, bring it somewhere and stop),
// car (a car for the mission), spawn / kill (a crew, wait for them to fall), heat / lose (the police), give, pay, wait, end.
// Fails when he is down or arrested, or the mission's car is lost; he can start it again at its marker.
import { world, nearestRoad, streetHeading, onStreet, heightAt } from '../world/world.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { arms, WEAPONS } from './combat.js';
import { agents, spawnAgent, freeAgent, setHostile } from './agents.js';
import { heat } from './police.js';
import { game } from './state.js';
import { mission } from '../ui/play.js';
import { fx } from '../world/fx.js';
import { findRoute } from './route.js';

export const story = { data: null, text: null, idx: 0, cur: null, step: 0, t: 0, entered: false, cars: {}, near: -1, toast: null, done: null, routeT: 0, rx: 1e9, rz: 1e9, lastX: 0, lastZ: 0 };
const TMP = new Float32Array(4);

export async function loadStory(lang, V) {
    try {
        story.data = await (await fetch('assets/missions/act1.json' + V)).json();
        let r = await fetch('assets/missions/act1.' + lang + '.json' + V);
        if (!r.ok) r = await fetch('assets/missions/act1.en.json' + V);
        story.text = await r.json();
    } catch (e) { story.data = null; }
}
function tx(k) { return (story.text && story.text[k]) || ''; }
export function missionTitle(i) { const M = story.data && story.data.missions[i]; return M ? tx(M.id + '.title') : ''; }
function here() { return player.on ? player : drive.on ? { x: drive.veh.px, z: drive.veh.pz } : player; }

// ---------------------------------------------------------------- every step
export function missionStep(dt) {
    const D = story.data; if (!D) return;
    if (!story.cur) { markers(); route(dt); return; }
    const M = story.cur, S = M.steps[story.step]; if (!S) { pass(); return; }
    const first = !story.entered; story.entered = true; story.t += dt;
    const h = here();
    switch (S[0]) {
        case 'wait': if (story.t > S[1]) next(); break;
        case 'say': if (first) say(S[1], S[2], S[3]); if (story.t > S[3]) next(); break;
        case 'obj': mission.obj = tx(S[1]); next(); break;
        case 'anycar': goal(false); if (drive.on) next(); break;
        case 'goto': {
            goal(true, S[1], S[2]);
            const d = Math.hypot(h.x - S[1], h.z - S[2]);
            if (d < S[3] && (S[4] !== 'stop' || !drive.on || drive.veh.speed < 2.5)) next();
            break;
        }
        case 'car': {                                   // a parked car for the mission: at the kerb of the street nearest (x, z)
            let x = S[3], z = S[4]; if (nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
            const hd = streetHeading(x, z), sx = Math.cos(hd), sz = -Math.sin(hd);
            let o = 0; while (o < 12 && onStreet(x + sx * (o + 0.5), z + sz * (o + 0.5), 0)) o += 0.5;
            x += sx * Math.max(0, o - 1.1); z += sz * Math.max(0, o - 1.1);
            const si = world.cars.styles.indexOf(S[2]), c = { style: S[2], si, x, y: TMP[1] || 0, z, h: hd, c: S[5].slice(), lights: 0, mission: S[1] };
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
        case 'heat': if (heat.level < S[1]) { heat.level = S[1]; heat.cx = h.x; heat.cz = h.z; heat.unseen = 0; if (S[2]) toast(tx(S[2])); } next(); break;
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
            goal(true, S[2], S[3]);
            if (Math.hypot(h.x - S[2], h.z - S[3]) < S[4] && drive.veh.speed < 2.5) { story.cars[S[1]] = null; game.deliver = true; next(); }   // (main.js: he gets out, the car stays in the garage)
            break;
        }
        case 'give': {                                  // a weapon (and rounds: a full magazine first)
            const w = S[1]; arms.have[w] = true; arms.ammo[w] += S[2];
            const mg = WEAPONS[w].mag || 0, put = Math.min(mg - arms.mag[w], arms.ammo[w]); if (put > 0) { arms.mag[w] += put; arms.ammo[w] -= put; }
            if (w > arms.cur) arms.cur = w;
            if (S[3]) toast(tx(S[3])); next(); break;
        }
        case 'spawn': {                                 // a crew standing in a ring around (x, z), on guard (aggro: m)
            const W = S[3], n = W.length;
            for (let i = 0; i < n; i++) {
                const a = i / n * 6.2832, x = S[4] + Math.sin(a) * (2 + (i % 2) * 2.5), z = S[5] + Math.cos(a) * (2 + (i % 2) * 2.5);
                const A = spawnAgent(S[2], W[i], x, z, a + Math.PI); if (!A) continue;
                A.tag = S[1]; A.aggro = S[6];
            }
            next(); break;
        }
        case 'kill': {
            let alive = 0, cx = 0, cz = 0;
            for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === S[1] && A.P.hp > 0) { alive++; cx += A.x; cz += A.z; } }
            if (!alive) { next(); break; }
            if (first) for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === S[1] && A.P.hp > 0 && Math.hypot(A.x - h.x, A.z - h.z) < 30) setHostile(A, true); }
            goal(true, cx / alive, cz / alive);
            if (Math.hypot(cx / alive - h.x, cz / alive - h.z) > 300) fail('left');
            break;
        }
        case 'armour': player.armour = Math.min(100, (player.armour || 0) + S[1]); if (S[2]) toast(tx(S[2])); next(); break;
        case 'pay': game.money += S[1]; game.rep += S[2]; story.reward = S[1]; next(); break;
        case 'end': pass(); break;
        default: next();
    }
    route(dt);
}
// the mission's car: IN while he drives it, else its record (parked, or where he left it: the same paint array), null when gone
const IN = { x: 0, z: 0 };
function carRec(id) {
    const c = story.cars[id]; if (!c) return null;
    if (drive.on && drive.paint === c.c) return IN;
    const L = world.cars.left; for (let i = 0; i < L.length; i++) if (L[i].c === c.c) { story.cars[id] = L[i]; return L[i]; }
    return null;
}
function next() { story.step++; story.t = 0; story.entered = false; }
function say(who, key, sec) { const N = story.text && story.text.names; mission.sub = (N && N[who] ? N[who] + ':  ' : '') + tx(key); mission.subT = sec + 0.3; }
function toast(s) { story.toast = s; }
// the target: a beam over it, the route on the minimap (recomputed every 3 s, or when he has moved away)
function goal(on, x, z) {
    mission.target = on;
    if (!on) { mission.rn = 0; fx.goal.on = false; return; }
    mission.tx = x; mission.tz = z; fx.goal.on = true; fx.goal.x = x; fx.goal.z = z; fx.goal.y = heightAt(x, z);
    if (Math.abs(x - story.rx) + Math.abs(z - story.rz) > 3) { story.rx = x; story.rz = z; story.routeT = 0; }
}
function route(dt) {
    if (!mission.target) return;
    const h = here();
    story.routeT -= dt;
    if (story.routeT > 0 && Math.hypot(h.x - story.lastX, h.z - story.lastZ) < 25) return;
    story.routeT = 3; story.lastX = h.x; story.lastZ = h.z;
    mission.rn = Math.hypot(mission.tx - h.x, mission.tz - h.z) < 40 ? 0 : findRoute(h.x, h.z, mission.tx, mission.tz, mission.route, 512, drive.on);
}

// a side job's target (src/sim/jobs.js): the route follows mission.tx / tz
export function routeTick(dt) {
    if (Math.abs(mission.tx - story.rx) + Math.abs(mission.tz - story.rz) > 3) { story.rx = mission.tx; story.rz = mission.tz; story.routeT = 0; }
    route(dt);
}

// ---------------------------------------------------------------- start, pass, fail
// the next mission's marker (when it has one): a beam; near it (on foot within 3 m, in a car within 7 m and slow) A / OK starts
function markers() {
    const D = story.data, M = D.missions[story.idx];
    fx.start.on = false; story.near = -1;
    if (!M || game.over) return;
    if (M.start === 'auto') { if (!heat.level) begin(story.idx); return; }
    fx.start.on = true; fx.start.x = M.start[0]; fx.start.z = M.start[1]; fx.start.y = heightAt(M.start[0], M.start[1]);
    mission.on = true; mission.target = true; mission.tx = M.start[0]; mission.tz = M.start[1]; mission.rn = 0; mission.obj = '';
    const h = here(), d = Math.hypot(h.x - M.start[0], h.z - M.start[1]);
    if ((player.on && d < 3.5) || (drive.on && d < 8 && drive.veh.speed < 3)) story.near = story.idx;
}
export function nearStart() { return story.near >= 0 && !story.cur ? missionTitle(story.near) : ''; }
export function startNear() { if (story.near >= 0 && !story.cur) { begin(story.near); return true; } return false; }
function begin(i) {
    const M = story.data.missions[i];
    story.cur = M; story.step = 0; story.t = 0; story.entered = false; story.cars = {}; story.reward = 0; story.rx = 1e9;
    mission.on = true; mission.obj = ''; mission.sub = ''; mission.target = false; mission.rn = 0; mission.title = tx(M.id + '.title');
    fx.start.on = false; fx.goal.on = false;
    mission.banner = mission.title; mission.bannerSub = ''; mission.bannerT = 3.5; mission.bannerKind = 'start';
}
function pass() {
    const M = story.cur; story.cur = null; story.idx++;
    clear();
    mission.banner = 'pass'; mission.bannerSub = story.reward ? '+' + story.reward + ' DH' : ''; mission.bannerT = 5; mission.bannerKind = 'pass';
    story.done = M.id;                                       // main.js: the score, the save, the voice
}
export function fail(why) {
    if (!story.cur) return;
    story.cur = null; clear();
    mission.banner = 'fail'; mission.bannerSub = why; mission.bannerT = 5; mission.bannerKind = 'fail';
}
function clear() {
    mission.obj = ''; mission.target = false; mission.rn = 0; fx.goal.on = false;
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag && A.tag !== 'keep') { A.tag = ''; A.aggro = 0; if (!A.hostile) freeAgent(A); } }
}
// from a save: the next mission's index
export function setStory(i) { story.idx = Math.max(0, Math.min(i | 0, story.data ? story.data.missions.length : 99)); story.cur = null; }
