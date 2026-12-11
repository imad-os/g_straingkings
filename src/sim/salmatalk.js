// (0.22.0, owner 2026-12-04: "she can say phrases reacting to what I do, but only sometimes; when doing a mission she can remind
// me what we need to do, on arriving at point A remind me what we have to do, and when finishing, failed or success, react")
// What Salma says while she is with him. Her reactions are chances, never closer together than half a minute; a mission's start,
// the arrival at its mark and its end are always said. Story objectives have their own recordings (tools/voice-lines.mjs).
import { player } from './player.js';
import { drive } from './drive.js';
import { heat } from './police.js';
import { game } from './state.js';
import { jobs } from './jobs.js';
import { gig } from './gigs.js';
import { story } from './missions.js';
import { mission } from '../ui/play.js';
import { mark } from './combat.js';
import { weather } from '../world/rain.js';
import { stats } from './focus.js';

let S = null;                          // env: say(k, extra) her line by name; air() flying or on the water; busy() not now; done() a mission is over
export function banterInit(env) { S = env; }
const T = { cool: 6, idle: 0, chat: 90, fast: 0, run: 0, rem: 90, objT: 0, first: false, since: 99, lastObj: '', obj: '', arr: '', qk: '', qt: 0, endT: 0, win: false,
    on: false, drv: false, air: false, hp: 0, dhp: 0, heat: 0, kills: 0, rain: false, mark: null, story: null, idx: 0, gig: null, job: '', m: false, objRaw: null, objNum: '' };   // (0.47.0 objRaw / objNum: the objective without its numbers, kept)
// when she joins him: everything as it is now is no news
export function banterReset() {
    T.cool = 6; T.idle = 0; T.chat = 70 + Math.random() * 60; T.fast = 0; T.run = 0; T.qk = ''; T.endT = 0; T.obj = ''; T.arr = '';
    T.drv = drive.on; T.air = S.air(); T.hp = player.hp; T.dhp = drive.hp; T.heat = heat.level; T.kills = game.kills; T.rain = weather.rain > 0.4; T.mark = null;
    T.story = story.cur; T.idx = story.idx; T.gig = gig.cur; T.job = jobs.kind; T.m = false;
}
function react(k, p, gap) { if (T.cool > 0 || Math.random() > p) return false; if (!S.say(k)) return false; T.cool = gap || 32; return true; }
function must(k, extra) { if (!S.say(k, extra)) return false; T.cool = Math.max(T.cool, 14); return true; }
// the story's objective in words -> its recording's name (the map made once for the language's texts)
let KEYS = null, KT = null;
function objKey(text) {
    if (!story.text) return '';
    if (KT !== story.text) { KT = story.text; KEYS = new Map(); for (const k in story.text) if (/\.o\d+$/.test(k)) KEYS.set(story.text[k], 'obj_' + k.replace('.', '_')); }
    return KEYS.get(text) || '';
}
// "remember: ..." (a story objective in her voice; a side job's: one of her reminders, the words of it on screen)
export function remind() {
    const o = mission.obj; if (!o) return false;
    if (T.since < 12 && o === T.lastObj) return false;               // (not the same words twice running)
    T.since = 0; T.lastObj = o;
    const k = objKey(o);
    return must('rem', k ? { text: o, key: k } : { text: o });
}
// she can be told apart: the missions of the story, a gig, a side job (not her own date)
function working() { return !!(story.cur || gig.cur || (jobs.kind && jobs.kind !== 'date')); }
export function banterStep(dt, long) {
    if (T.cool > 0) T.cool -= dt;
    T.since += dt;
    if (S.busy()) return;
    // what was left to say a moment later
    if (T.qk && (T.qt -= dt) <= 0) { const k = T.qk; T.qk = ''; if (k === 'rem') remind(); else must(k); }
    // ------------------------------------------------------------ missions: the start, the objective, the arrival, the end
    const w = working();
    if (w && !T.m) { must('m_go'); T.rem = 80 + Math.random() * 40; T.obj = ''; T.arr = ''; }
    if (!w && T.m) {
        let win;
        if (T.story) win = story.idx > T.idx; else if (T.gig) win = jobs.msgPay > 0; else win = jobs.msgPay > 0;
        const quit = !T.story && jobs.msg === 'cancelled';
        T.qk = ''; T.endT = quit ? 0 : 2.5; T.win = win;
    }
    T.m = w; T.story = story.cur; T.gig = gig.cur; T.job = jobs.kind; if (story.cur) T.idx = story.idx;
    if (T.endT > 0 && (T.endT -= dt) <= 0) { must(T.win ? 'm_win' : 'm_fail'); if (long) S.done(); }
    if (w && mission.obj) {
        if (mission.obj !== T.objRaw) { T.objRaw = mission.obj; T.objNum = mission.obj.replace(/\d+/g, ''); }   // (0.47.0: the numbers taken out only when the words change, not every step)
        const o = T.objNum;
        if (o !== T.obj) { const first = !T.obj; T.obj = o; T.objT = first ? 4 : Math.random() < 0.6 ? 4 : 0; T.first = first; }
        if (T.objT > 0 && (T.objT -= dt) <= 0 && (T.first || T.cool <= 8)) remind();      // (the first objective: always)
        if ((T.rem -= dt) <= 0) { T.rem = 80 + Math.random() * 40; if (T.cool <= 0) remind(); }
        if (mission.target) {
            const x = drive.on ? drive.veh.px : player.x, z = drive.on ? drive.veh.pz : player.z;
            const id = Math.round(mission.tx / 20) * 100000 + Math.round(mission.tz / 20);   // (0.47.0: a number, not a new string each step)
            if (id !== T.arr && Math.hypot(x - mission.tx, z - mission.tz) < (drive.on ? 18 : 10)) { T.arr = id; if (must('arrive')) { T.qk = 'rem'; T.qt = 3; } }
        }
    }
    // ------------------------------------------------------------ what he does (only sometimes)
    const air = S.air();
    if (air && !T.air) must('air');
    T.air = air;
    if (drive.on && !T.drv) { react(drive.veh.bike ? 'r_bike' : 'r_car', 0.35); T.dhp = drive.hp; }
    T.drv = drive.on;
    if (drive.on) {
        if (T.dhp - drive.hp > 6) react('r_crash', 0.7, 25);
        T.dhp = drive.hp;
        if (drive.veh.speed > 22) { if ((T.fast += dt) > 3) { T.fast = -20; react('r_fast', 0.6); } } else if (T.fast > 0) T.fast = 0;
    }
    if (heat.level > T.heat) react('r_heat', 0.8, 25);
    T.heat = heat.level;
    if (game.kills > T.kills) react('r_kill', 0.5);
    T.kills = game.kills;
    if (mark.t > 0 && mark.P !== T.mark) { T.mark = mark.P; react('r_attack', 0.4); } else if (!(mark.t > 0)) T.mark = null;
    if (player.hp < stats.hp * 0.45 && T.hp >= stats.hp * 0.45) react('r_hurt', 0.85, 25);
    T.hp = player.hp;
    const rain = weather.rain > 0.4; if (rain && !T.rain) react('r_rain', 0.5); T.rain = rain;
    if (player.on) {
        if (player.speed > 5) { if ((T.run += dt) > 9) { T.run = -40; react('r_run', 0.4); } } else if (T.run > 0) T.run = 0;
        if (player.speed < 0.3) { if ((T.idle += dt) > 30) { T.idle = -45; react('r_idle', 0.6); } } else if (T.idle > 0) T.idle = 0;
    }
    if ((T.chat -= dt) <= 0) { T.chat = 100 + Math.random() * 90; if (!w) react('r_chat', 0.6); }
}
