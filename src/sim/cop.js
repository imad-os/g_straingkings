// (0.41.0, owner 2026-12-10: the police career's to-do list) the officer's work: dispatch calls (crimes from time to time, more on
// a shift), the incidents (robbery, street fight, stolen vehicle, suspicious person, armed criminal) with suspects who are
// cooperative, aggressive or criminal, his commands (the L wheel: stop, hands up, get down, cuff, search, arrest, accept the
// call, backup), colleagues who greet him, and who turn on him if he behaves like a criminal. src/sim/career.js keeps the career
// and his record; main.js gives the world through copInit's env. No allocation per frame (incidents are made once per call).
import { career, isPolice, addXp, rankOf } from './career.js';
import { agents, spawnAgent, walkAgent, setHostile, freeAgent, faintStart, faintUp, mateT } from './agents.js';   // (0.69.0 mateT: the teammate, src/main.js)
import { unitFor } from './uniforms.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { arrestStart, arrestStop, arrestBusy, arrestReset, custody, custodyStep, intoStation, CUST, ME as AME } from './arrest.js';   // (0.52.0 the handcuffs, the prisoner's car)
import { makeCrime, crimeStep, crimeReact, reactDist, boardCar, unscript, releaseVictim, freeCar, carFlee } from './crimes.js';   // (0.52.0 what each call's criminals do)

const R = Math.random;
// the incidents: pay (DH, on a shift), police XP, the radio line, how many suspects, their nature (0 cooperative, 1 aggressive,
// 2 criminal), their weapon (agents.js AWP: 0 fists, 2 pistol, 4 knife, 6 rifle)
export const KINDS = {
    rob: { pay: 320, xp: 140, radio: 'witness', n: 1, nat: [2], w: [2, 4] },
    fight: { pay: 220, xp: 100, radio: 'onfoot', n: 2, nat: [1, 1], w: [0, 0] },
    stolen: { pay: 280, xp: 130, radio: 'stolen', n: 1, nat: [2], w: [0, 4] },
    sus: { pay: 140, xp: 70, radio: 'witness', n: 1, nat: [0, 1], w: [0, 0] },
    armed: { pay: 520, xp: 220, radio: 'shots', n: 2, nat: [2, 2], w: [2, 6] },
    snatch: { pay: 240, xp: 115, radio: 'onfoot', n: 1, nat: [2], w: [0, 0] },     // (0.52.0: a bag snatched, a car smashed up)
    vandal: { pay: 200, xp: 95, radio: 'witness', n: 1, nat: [1], w: [1, 1] },
};
const KLIST = ['rob', 'fight', 'snatch', 'vandal', 'stolen', 'sus', 'armed'];   // (off duty: the first five)
let lastKind = '';
// the wheel's commands, in order round the wheel from the top
export const CMDS = ['stop', 'hands', 'down', 'cuff', 'search', 'arrest', 'accept', 'backup', 'letgo', 'send'];   // (0.47.0: Let go, the last: a clean or cooperative suspect released)
// misconduct: what each crime (src/sim/combat.js crime types 1-12) weighs; at ROGUE his colleagues turn on him
const WEIGHT = [0, 1, 1, 3, 3, 5, 1, 1, 1, 2, 2, 3, 1], ROGUE = 4;

export const cop = {
    call: null,          // the incident offered or under way: { kind, x, z, st 0 offered / 1 accepted / 2 on scene / 3 over, t, sus: [], street, dist }
    nextT: 35,           // seconds to the next crime
    backup: [], greetT: 8, mh: 0, rogueT: 0, rogueSeen: false, msgT: 0, ver: 0, lastRes: '', made: 0, resp: false,   // (0.47.0 resp: copRespawn asked, the call ends at the next step)
    qA: null,            // (0.63.0) the suspect A's quick order is for (quickOrder)
    team: false,         // (0.69.0 Play together) the teammate's device runs the calls: none of mine (the guest); cop.call is then his call's copy (call.mate)
};
let E = null;
export function copInit(env) { E = env; }
// (0.47.0) where he is: his car's place while he drives (player.x / z stay where he got in), else his own
const ME = [0, 0];
let ORD = null;                                                // (0.69.0) the teammate's order: where he stands, for the suspect's reaction
function me() { if (ORD) return ORD; if (!player.on && drive.on && drive.veh) { ME[0] = drive.veh.px; ME[1] = drive.veh.pz; } else { ME[0] = player.x; ME[1] = player.z; } return ME; }

// a crime somewhere on a street: from d0 to d1 m from him (null: no street there)
function placeAt(d0, d1, car) {                               // (0.52.0 car: on a street cars use, not a lane or a path in a park)
    for (let k = 0; k < (car ? 24 : 8); k++) {
        const a = R() * 6.2832, d = d0 + R() * (d1 - d0), Q = me(), p = E.roadAt(Q[0] + Math.sin(a) * d, Q[1] + Math.cos(a) * d);   // (0.47.0: me(): his car's place while driving)
        if (p && Math.hypot(p[0] - Q[0], p[1] - Q[1]) > d0 * 0.7 && (!car || E.carStreet(p[0], p[1]))) return p;
    }
    return null;
}
function newCall() {
    const onShift = career.shift, n = onShift ? KLIST.length : 5; let kind = KLIST[(R() * n) | 0]; if (kind === lastKind) kind = KLIST[(KLIST.indexOf(kind) + 1 + ((R() * (n - 1)) | 0)) % n];   // (0.52.0: never the same twice running)
    if (cop.want) kind = cop.want;                              // (tests)
    const p = placeAt(onShift ? 180 : 70, onShift ? 480 : 150, kind === 'stolen' || kind === 'sus' || kind === 'vandal'); if (!p) return false;
    lastKind = kind;
    cop.call = { kind, x: p[0], z: p[1], h: p[2], st: 0, t: onShift ? 30 : 45, sus: [], out: {}, all: 0, street: E.street(p[0], p[1]), dist: 0, met: false, car: null, farT: 0, phase: '', vic: null, vt: 0, vs: 0, N: null, tr: false };   // (0.52.0 tr: arrested suspects with him, on the way to a station)   // (0.47.0 farT: away from the scene)
    cop.made++; cop.ver++;
    E.offered(cop.call);
    return true;
}
// (0.43.0) a case of the police story (src/sim/missions.js steps 'suspects' / 'arrest'): its suspects as one scene under way,
// so the wheel's commands, the chase on foot and the cuffs work on them as on a call's; it never pays nor ends by itself
export function caseScene(x, z) {
    if (cop.call && cop.call.kind === 'case') return;
    if (cop.call) endCall('gone');
    cop.call = { kind: 'case', x, z, h: 0, st: 2, t: 1e9, sus: [], out: {}, all: 0, street: E ? E.street(x, z) : '', dist: 0, met: true, car: null, farT: 0, tr: false }; cop.ver++;   // (0.47.0 farT: as a call's) (0.52.0 tr: one shape with a call's)
}
export function caseAdd(A, nat, tag) { if (!cop.call || cop.call.kind !== 'case') return; A.ctag = tag; A.booked = A.escaped = false; A.sus = { nat, st: 'calm', t: 0, hold: 0, found: '' }; A.P.noDie = true; cop.call.sus.push(A); cop.ver++; }   // (0.52.0 noDie: a suspect is never killed in the police career, copHit)
// how the case's suspects (tag) stand: out = [still in play, booked, down, escaped]
export function caseCount(tag, out) {
    out[0] = out[1] = out[2] = out[3] = 0; const C = cop.call; if (!C || C.kind !== 'case') return out;
    const o = C.out[tag]; if (o) { out[1] = o[1]; out[2] = o[2]; out[3] = o[3]; }   // (0.46.4: those already out of play, counted when they left it)
    for (const A of C.sus) {
        if (A.ctag !== tag) continue;
        const S = A.sus;
        if (!S) continue;
        if (S.st === 'booked') out[1]++; else if (S.st === 'dead' || !A.on || A.P.hp <= 0) out[2]++; else if (S.st === 'escaped') out[3]++; else out[0]++;
    }
    return out;
}
export function caseEnd() {
    const C = cop.call; if (!C || C.kind !== 'case') return;
    for (const A of C.sus) if (A.on && A.sus) { if (A.P.hp > 0 && A.sus.st === 'booked') { A.booked = true; custody(A, E.roadAt, A.sus.fast); continue; } A.sus = null; A.pose = ''; if (A.P.hp > 0) freeAgent(A); }
    cop.call = null; cop.ver++; cop.nextT = 60 + R() * 60;
}
// (0.46.4) suspect i out of play (k: 1 booked, 2 down, 3 escaped): counted on the call under his case's tag and taken off its list,
// so his body used again for someone else neither loses him from the count nor counts him twice
function outOf(C, i, k) { const A = C.sus[i], g = A.ctag || '', o = C.out[g] || (C.out[g] = [0, 0, 0, 0, 0]); o[k]++; C.sus.splice(i, 1); cop.ver++; }   // (0.47.0: k 4 let go)
export function acceptCall() {
    const C = cop.call; if (!C || C.st !== 0) return false;
    C.st = 1; C.t = 300; cop.ver++; E.gps(C.x, C.z, E.callName(C)); E.radio(KINDS[C.kind].radio); career.st.calls++;
    return true;
}
export function declineCall() { const C = cop.call; if (!C || C.st !== 0 || C.mate) return false; endCall('declined'); return true; }
function endCall(res) {
    const C = cop.call; if (!C) return;
    for (const A of C.sus) if (A.on && A.sus) { if (A.P.hp > 0 && A.sus.st === 'booked') { A.booked = true; custody(A, E.roadAt, A.sus.fast); continue; } A.sus = null; A.pose = ''; if (A.P.hp > 0) freeAgent(A); }
    if (AR_A(C)) arrestStop(false);
    releaseVictim(C); freeCar(C);                               // (0.52.0: the victim walks on, the car stays where it is)
    cop.call = null; cop.lastRes = res; cop.ver++;
    cop.nextT = career.shift ? 45 + R() * 65 : 150 + R() * 110;
    E.ended(C, res);
}
function AR_A(C) { return arrestBusy() && C.sus.some(A => A.sus && A.sus.st === 'cuffing'); }
// a suspect reacts (on seeing him close, or to a command)
function flee(A) {
    unscript(A); A.cuff = 0; A.cl = A.cr = 0;
    const Q = me(), dx = A.x - Q[0], dz = A.z - Q[1], d = Math.hypot(dx, dz) || 1, p = E.roadAt(A.x + dx / d * 160, A.z + dz / d * 160);   // (0.47.0: away from his car too)
    const S = A.sus, tx = p ? p[0] : A.x + dx / d * 160, tz = p ? p[1] : A.z + dz / d * 160;
    // (0.52.0) along the streets and lanes, not straight into the houses
    if (!S.path) S.path = new Float32Array(256); S.pn = E.path ? E.path(A.x, A.z, tx, tz, S.path, 128) : 0; S.pi = 1; S.lx = A.x; S.lz = A.z; S.stuck = 0;
    if (S.pn > 1 && Math.hypot(S.path[2] - A.x, S.path[3] - A.z) < 2.5) S.pi = 2;
    if (S.pn > S.pi) walkAgent(A, S.path[S.pi * 2], S.path[S.pi * 2 + 1], RUN); else { S.pn = 0; walkAgent(A, tx, tz, RUN); }
    S.st = 'flee'; S.t = 0;
    if (career.shift && !S.ran) E.radio('pursuit'); S.ran = true;
}
const RUN = 5.4;
// (0.52.0) the next corner of his way; held up against something: another way
function runStep(A, S) {
    if (S.pn > S.pi) {
        while (S.pi < S.pn - 1 && Math.hypot(S.path[S.pi * 2] - A.x, S.path[S.pi * 2 + 1] - A.z) < 2.6) S.pi++;
        A.mode = 5; A.gx = S.path[S.pi * 2]; A.gz = S.path[S.pi * 2 + 1]; if (S.pi >= S.pn - 1 && Math.hypot(A.gx - A.x, A.gz - A.z) < 2) { flee(A); return; }
    }
    if ((S.stuck += 0.1) > 1.2) { if (Math.hypot(A.x - S.lx, A.z - S.lz) < 1.2) flee(A); S.lx = A.x; S.lz = A.z; S.stuck = 0; }
}
function fight(A) { unscript(A); A.sus.st = 'hostile'; setHostile(A, true); }
function stopped(A, pose) { unscript(A); if (pose === 'hands' || pose === 'down') A.w = 0;   /* (0.52.0: his weapon dropped) */ A.mode = 4; A.speed = 0; A.gx = A.x; A.gz = A.z; A.sus.st = pose || 'stopped'; A.pose = pose === 'hands' ? 'cower' : pose === 'down' ? 'getUp' : ''; A.poseF = pose === 'down' ? 0 : -1; if (A.hostile) setHostile(A, false); }
function react(A) {
    const S = A.sus; if (S.st !== 'calm') return;
    if (S.act) { take(A, crimeReact(cop.call, A)); return; }    // (0.52.0: by his crime)
    if (S.nat === 0) stopped(A, 'stopped');
    else if (S.nat === 1) { if (R() < 0.5) flee(A); else stopped(A, 'stopped'); }
    else if (A.w > 0) fight(A); else flee(A);
}
function take(A, what) {
    if (what === 'board') { boardCar(cop.call, A); return 'cs_drives'; }
    if (what === 'fight') { fight(A); return 'c_resist'; }
    if (what === 'flee') { flee(A); return 'c_runs'; }
    stopped(A, what === 'hands' ? 'hands' : 'stopped'); return 'c_stopped';
}
// the nearest suspect still in play within d m (or null)
function nearSus(d) {
    const C = cop.call; if (!C) return null; let B = null, bd = d * d; const Q = me();   // (0.47.0: me())
    for (const A of C.sus) { if (!A.on || !A.sus || A.P.hp <= 0 || A.sus.st === 'booked' || A.sus.st === 'free' || A.sus.st === 'drive' || A.sus.st === 'cuffing' || A.sus.st === 'custody' || A.sus.st === 'held') continue; const q = (A.x - Q[0]) ** 2 + (A.z - Q[1]) ** 2; if (q < bd) { bd = q; B = A; } }   // (0.47.0: one let go is out of it)
    return B;
}
// (0.63.0, owner: "arresting a criminal when I'm near him must appear as the fast action on A; no miss when a car and a criminal
// are near me together, make it convenient") the order A gives on foot (src/main.js padInteract, the prompt), before any car,
// door or person beside him: Arrest to a suspect within reach who is under control (hands up, on the ground, out cold, cuffed),
// Hands up to one still standing there; the nearest, the one he faces first. '' none. cop.qA: that suspect, so the order goes to
// him and not to another one standing nearer.
const Q_ARR = { hands: 1, down: 1, faint: 1, wake: 1, cuffed: 1 }, Q_ARR_D = 3.4, Q_HANDS_D = 6;
export function quickOrder() {
    cop.qA = null; const C = cop.call;
    if (!C || C.st === 0 || !isPolice() || arrestBusy() || !player.on) return '';
    let best = '', bs = 1e9; const hx = Math.sin(player.h), hz = Math.cos(player.h);
    for (const A of C.sus) {
        const S = A.sus; if (!A.on || !S || A.inCar || A.P.hp <= 0) continue;
        const dx = A.x - player.x, dz = A.z - player.z, d = Math.sqrt(dx * dx + dz * dz); if (d >= Q_HANDS_D) continue;
        let id = '';
        if (d < Q_ARR_D && (Q_ARR[S.st] || (S.st === 'stopped' && S.nat === 0))) id = 'arrest';
        else if ((S.st === 'calm' || S.st === 'stopped') && !(A.faint >= 0)) id = 'hands';
        if (!id) continue;
        const s = d - (d > 0.3 ? (dx * hx + dz * hz) / d : 1) * 0.8 - (id === 'arrest' ? 3 : 0);   // (in front of him first; one ready to arrest before one to stop)
        if (s < bs) { bs = s; best = id; cop.qA = A; }
    }
    return best;
}

// ---------------------------------------------------------------- the wheel's commands: a message key back
export function command(id, T) {   // (0.63.0 T: the suspect it is for, from quickOrder)
    if (!isPolice()) return '';
    if (id === 'accept') return acceptCall() ? 'c_accepted' : cop.call && cop.call.st > 0 ? 'c_already' : 'c_noCall';
    if (id === 'backup') return callBackup();
    if (arrestBusy() && !MATE) return '';                       // (0.52.0: his hands are full) (0.69.0: not the teammate's)
    if (id === 'send') return sendOff();                        // (0.57.0)
    const A = T && T.on && T.sus && cop.call && cop.call.sus.indexOf(T) >= 0 && T.sus.st !== 'cuffing' ? T : nearSus(id === 'stop' ? 22 : id === 'hands' || id === 'down' ? 14 : id === 'letgo' ? 6 : 2.6);   // (0.47.0: Let go, from a few steps) (0.63.0: A's quick order, to the one shown)
    if (!MATE) E.shout(id);                                     // (0.69.0: the teammate shouts on his device)
    if (!A) {
        if (cop.call && cop.call.N) { const N = cop.call.N, Q = me(); if (!N.flee && (id === 'stop' || id === 'hands' || id === 'down') && Math.hypot(N.c.x - Q[0], N.c.z - Q[1]) < 45) carFlee(cop.call, E); return 'cs_drives'; }   // (0.52.0: the thief is in the car) (0.54.0: told to stop, he races off)
        if (id === 'stop' || id === 'hands' || id === 'down') return E.obeyNear() ? 'c_civStop' : 'c_noOne';
        return 'c_noSuspect';
    }
    const S = A.sus; cop.ver++;                                 // (0.46.4: the call card shows the change)
    if (A.faint >= 0 && (id === 'stop' || id === 'hands' || id === 'down' || id === 'letgo')) return 'sb_out';   // (0.52.0: out cold on the ground: cuff him)
    if (id === 'stop') {
        if (S.st === 'calm' && S.act) return take(A, crimeReact(cop.call, A));
        if (S.st === 'board') return 'cs_drives';
        if (S.st === 'calm') { if (S.nat === 2 && A.w > 0) { fight(A); return 'c_resist'; } if (S.nat === 2 || (S.nat === 1 && R() < 0.4)) { flee(A); return 'c_runs'; } stopped(A, 'stopped'); return 'c_stopped'; }
        if (S.st === 'flee') { if (S.nat === 1 && !S.act && R() < 0.55) { stopped(A, 'hands'); return 'c_gives'; } return 'c_runs'; }   // (0.54.0: a call's criminal runs on until caught)
        return S.st === 'hostile' ? 'c_resist' : 'c_stopped';
    }
    if (id === 'hands' || id === 'down') {
        if (S.st === 'board') return 'cs_drives';
        if (S.st === 'calm' && S.act) return take(A, crimeReact(cop.call, A));   // (0.52.0: caught in the act, not all of them give up at a word) (0.54.0: none of them: they run or fight)
        if (S.st === 'hostile') { if (A.P.hp < 70 || (!S.act && R() < 0.25)) { stopped(A, id); return 'c_gives'; } return 'c_resist'; }   // (0.54.0: a call's criminal fights on until hurt)
        if (S.st === 'flee') return 'c_runs';
        if (S.st === 'cuffed') return 'c_cuffed';
        stopped(A, id); return id === 'hands' ? 'c_hands' : 'c_down';
    }
    if (id === 'cuff') {
        if (S.st === 'cuffed') return 'c_cuffed';
        if (S.st === 'hostile' || S.st === 'flee') return 'c_notYet';
        if (S.st === 'calm' || (S.st === 'stopped' && S.nat > 0)) return 'c_handsFirst';
        return cuffing(A, false);
    }
    if (id === 'search') {
        if (S.st === 'hostile' || S.st === 'flee' || S.st === 'calm') return 'c_notYet';
        if (S.found) return 'c_searched';
        if (S.st !== 'down' && player.on) { const st = S.st; S.st = 'cuffing'; if (arrestStart(A, 'search', () => { if (A.sus === S) { S.st = st; if (st !== 'cuffed') { A.mode = 4; A.pose = st === 'hands' ? 'cower' : ''; A.poseF = -1; } } })) cop.ver++; else S.st = st; }   // (0.52.0: he is patted down)
        const p = S.nat === 2 ? 0.8 : S.nat === 1 ? 0.35 : 0.1; S.found = R() < p ? 'f' + ((R() * 4) | 0) : 'none';
        if (S.found !== 'none') addXp(25);
        return S.found === 'none' ? 'c_clean' : 'c_found';
    }
    if (id === 'arrest') {
        if (S.st === 'hostile' || S.st === 'flee') return 'c_notYet';
        if (S.st === 'calm' || (S.st === 'stopped' && S.nat > 0)) return 'c_handsFirst';
        if (S.st !== 'cuffed') return cuffing(A, true);         // (0.46.4: hands up or down, Arrest cuffs him too: one order on the remote, not two)
        return taken(A);
    }
    if (id === 'letgo') {                                       // (0.47.0) a stopped suspect found clean, or a cooperative one: free to go (dealt with; no misconduct)
        if (S.st === 'hostile' || S.st === 'flee' || S.st === 'calm') return 'c_notYet';
        if (cop.call.kind === 'case') return 'fx_c_wanted';
        if (S.found && S.found !== 'none') return 'fx_c_mustArrest';
        if (S.found !== 'none' && S.nat > 0) return 'fx_c_searchFirst';
        const Q = me(), dx = A.x - Q[0], dz = A.z - Q[1], d = Math.hypot(dx, dz) || 1;
        S.st = 'free'; S.t = 0; A.pose = ''; A.poseF = -1; if (A.hostile) setHostile(A, false); walkAgent(A, A.x + dx / d * 30, A.z + dz / d * 30, 1.4);
        return 'fx_c_letGo';
    }
    return '';
}
// (0.52.0) the handcuffs put on, played (src/sim/arrest.js); then: Arrest goes on to the booking
function cuffing(A, then) {
    if (!player.on) return 'cs_onFoot';
    const S = A.sus; S.st = 'cuffing'; cop.ver++;
    if (!arrestStart(A, 'cuff', (ok) => {
        if (A.sus !== S) return; cop.ver++;
        if (!ok) { if (S.st === 'cuffing') { if (A.P.hp > 0 && S.nat > 0 && R() < 0.4) flee(A); else stopped(A, 'hands'); } return; }
        S.st = 'cuffed'; S.hold = 1.5; if (then) E.say(taken(A), 0); else E.say('c_cuffDone', 0);
    })) { S.st = 'hands'; return 'c_notYet'; }
    return 'cs_cuffing';
}
// arrested: in a story case booked on the spot (a police car fetches him), on a call in his custody, to a station with him (0.52.0)
function taken(A) {
    if (cop.call && cop.call.kind === 'case') { book(A); return 'c_booked'; }
    A.sus.st = 'custody'; A.sus.hold = 1; cop.ver++; if (!cop.call.tr) { cop.call.tr = true; E.toStation(); } E.radio('caught'); return 'sb_custody';
}
function book(A, m) { const S = A.sus; S.st = 'booked'; S.t = 0; if (!m) career.st.arr++; career.ver++; cop.ver++; E.radio('caught'); }   // (0.69.0 m: the teammate's arrest, counted on his device)
// (0.57.0, owner: "a new police action 'send to station': when I have caught a criminal in handcuffs I don't have to ride him to the
// station; a police car shows up to deliver him instead of me, fast") the nearest one in cuffs (or in his custody, on foot by him) is
// booked here: a car comes at once, an officer walks him in (src/sim/arrest.js custody, fast). An arrest like any other (the call
// paid, the case's count), only the drive is not his.
function sendOff() {
    const C = cop.call; if (!C) return 'c_noSuspect';
    let B = null, bd = 64, inCar = null, loose = false; const Q = me();
    for (const A of C.sus) {
        const S = A.sus; if (!A.on || !S || A.P.hp <= 0) continue;
        if (S.st === 'held') { inCar = A; continue; }
        const q = (A.x - Q[0]) ** 2 + (A.z - Q[1]) ** 2; if (q >= bd) continue;
        if (S.st === 'cuffed' || S.st === 'custody') { bd = q; B = A; } else if (S.st !== 'booked' && S.st !== 'free' && S.st !== 'drive' && S.st !== 'escaped') loose = true;
    }
    E.shout('send');
    if (!B && inCar) {                                          // in his car: out beside it, for the car that comes for him
        if (drive.on && Math.abs(drive.veh.speed) > 3) return 'sd_stopFirst';
        const h = drive.on ? drive.veh.yaw : player.h; B = inCar; B.inCar = false; B.P.on = true; B.x = B.P.x = B.P.rx = Q[0] + Math.cos(h) * 1.8; B.z = B.P.z = B.P.rz = Q[1] - Math.sin(h) * 1.8; B.speed = 0; B.mode = 4; B.h = B.P.rh = h;
    }
    if (!B) return loose ? 'sd_cuffFirst' : 'c_noSuspect';
    book(B); B.sus.fast = true; B.sus.t = 1.2;                  // (a moment, then the car is on its way)
    if (C.tr && !C.sus.some(A => A.sus && (A.sus.st === 'custody' || A.sus.st === 'held'))) { C.tr = false; E.gps(C.x, C.z, E.callName(C)); }   // (nobody left to drive in: the way back to the call)
    return 'sd_sent';
}
// (0.69.0, docs/MULTIPLAYER_PLAN.md phase 5: careers together) an order of the teammate's on a suspect of my call or case (his device
// draws them, src/net/career.js), from where he stands. My device plays no scene of his hands, so his cuffs close at once (never on
// one my cuffs are on: the first one has him); his Arrest and his Send to station book the suspect and a police car takes him in (he
// has no custody of mine to walk with); his search's XP is his. MR: [message key, XP for him, 1 he arrested someone, what he found]
let MATE = false;
const MR = ['', 0, 0, 0], MO = [0, 0];
export function mateOrder(id, A, mx, mz) {
    MR[0] = ''; MR[1] = MR[2] = MR[3] = 0;
    const C = cop.call; if (!isPolice() || !C || C.mate || C.st === 0) { MR[0] = 'c_noCall'; return MR; }
    if (id === 'send') {
        let B = null, bd = 64;
        for (const Q of C.sus) { const S = Q.sus; if (!Q.on || !S || Q.inCar || Q.P.hp <= 0 || (S.st !== 'cuffed' && S.st !== 'custody')) continue; const q = (Q.x - mx) ** 2 + (Q.z - mz) ** 2; if (q < bd) { bd = q; B = Q; } }
        if (!B) { MR[0] = 'c_noSuspect'; return MR; }
        book(B, true); B.sus.fast = true; B.sus.t = 1.2; MR[0] = 'sd_sent'; MR[2] = 1; return MR;
    }
    if (!A || !A.on || !A.sus || C.sus.indexOf(A) < 0 || A.inCar || A.P.hp <= 0) { MR[0] = 'c_noSuspect'; return MR; }
    const S = A.sus;
    if (S.st === 'cuffing') { MR[0] = 'co_taken'; return MR; }
    if (S.st === 'booked' || S.st === 'free' || S.st === 'held' || S.st === 'escaped') { MR[0] = 'c_noSuspect'; return MR; }
    if (Math.hypot(A.x - mx, A.z - mz) > (id === 'stop' ? 24 : id === 'hands' || id === 'down' ? 16 : id === 'letgo' ? 7 : 4.5)) { MR[0] = 'c_noSuspect'; return MR; }
    MO[0] = mx; MO[1] = mz; ORD = MO; MATE = true;
    try {
        if (id === 'cuff' || id === 'arrest') {
            if (S.st === 'hostile' || S.st === 'flee') MR[0] = 'c_notYet';
            else if (S.st === 'calm' || (S.st === 'stopped' && S.nat > 0)) MR[0] = 'c_handsFirst';
            else if (id === 'cuff' && (S.st === 'cuffed' || S.st === 'custody')) MR[0] = 'c_cuffed';
            else {
                if (S.st !== 'cuffed' && S.st !== 'custody') {
                    unscript(A); if (A.hostile) setHostile(A, false); A.w = 0; A.cuff = 2; A.cl = A.cr = 1;
                    if (!(A.faint >= 0)) { A.mode = 6; A.speed = 0; A.fh = A.h; A.pose = 'idle'; A.poseF = -1; }   // (out cold: up on his feet a moment later, copStep)
                    S.st = 'cuffed'; S.hold = 1.5; S.t = 0; cop.ver++;
                }
                if (id === 'cuff') MR[0] = 'c_cuffDone';
                else { book(A, true); S.fast = true; S.t = 1.2; MR[0] = C.kind === 'case' ? 'c_booked' : 'sd_sent'; MR[2] = 1; }
            }
        } else if (id === 'search') {
            if (S.st === 'hostile' || S.st === 'flee' || S.st === 'calm') MR[0] = 'c_notYet';
            else if (S.found) MR[0] = 'c_searched';
            else {
                const p = S.nat === 2 ? 0.8 : S.nat === 1 ? 0.35 : 0.1, k = (R() * 4) | 0; S.found = R() < p ? 'f' + k : 'none'; cop.ver++;
                if (S.found !== 'none') { MR[1] = 25; MR[3] = k; MR[0] = 'c_found'; } else MR[0] = 'c_clean';
            }
        } else if (id === 'stop' || id === 'hands' || id === 'down' || id === 'letgo') MR[0] = command(id, A) || '';
    } finally { ORD = null; MATE = false; }
    return MR;
}
// (0.69.0) the guest's own call, if any, given up as the host's calls become the team's
export function dropCall() { if (cop.call && !cop.call.mate) endCall('gone'); }
// (0.52.0, owner: "in the police career the police can spare the criminal's life by shooting his legs or arms, then I go and arrest him;
// when there are many I can beat them all, then arrest them all ... like fainting; make them faint always and never kill") a suspect
// hurt by anyone (his shots, his fists, a colleague's) is never killed: shot in the legs he goes down at once, shot in an arm he
// drops his weapon (and, fighting, gives up), and worn down to FAINT_HP he falls out cold; down there he stays alive, stirring
// (src/sim/agents.js faintPose), until cuffed (up a moment later) or, left alone a minute and a half, he comes round.
// From src/sim/combat.js hurt(): 0 not a suspect (hurt as anyone), 1 taken here, 2 out cold already (nothing more).
const FAINT_HP = 30;
export function copHit(P, dmg, fx, fz, shot, zone) {
    if (!isPolice()) return 0;
    const A = P.agent, S = A ? A.sus : null; if (!S || !A.on || S.st === 'booked' || S.st === 'free' || S.st === 'held') return 0;
    if (A.faint >= 0 || S.st === 'cuffing') return 2;
    P.hp = Math.max(1, P.hp - dmg); cop.ver++;
    if (zone === 2 && A.w > 0) { A.w = 0; E.say('sb_disarm', 0); }   // (an arm: the weapon falls from his hand)
    if (zone === 1 || P.hp <= FAINT_HP) { faint(A, fx, fz); return 1; }
    A.hitT = 0.34;                                               // (the flinch)
    if (S.st === 'hostile' && zone === 2) stopped(A, 'hands');   // (disarmed: he gives up)
    else if (S.st === 'calm' || S.st === 'stopped') { if (S.nat === 2 && A.w > 0) fight(A); else if (S.nat > 0 || S.act) flee(A); else stopped(A, 'hands'); }   // (0.54.0: S.act: a call's criminal)
    return 1;
}
function faint(A, fx, fz) {
    unscript(A); const S = A.sus; if (A.hostile) setHostile(A, false); A.arrest = false; A.w = 0;   // (his weapon falls)
    faintStart(A, fx, fz); S.st = 'faint'; S.t = 0; S.hold = 0; cop.ver++;
    E.say('sb_faint', 0);
}
// the last suspect's search result, for the message
export function lastFound() { const A = nearSus(3); return A && A.sus ? A.sus.found : ''; }
function callBackup() {
    if (cop.backup.length) return 'c_backupOn';
    const a = R() * 6.2832, Q = me(), p = E.roadAt(Q[0] + Math.sin(a) * 30, Q[1] + Math.cos(a) * 30); if (!p) return 'c_noOne';   // (0.47.0: me())
    const C = cop.call; agents.uni = unitFor(0, C ? C.kind : '', false); if (agents.uni <= 1 && C && C.kind !== 'sus') agents.uni = 5;   // (0.42.0: the judicial police to a crime, the anti-gang to armed men)
    for (let i = 0; i < 2; i++) {
        const A = spawnAgent(0, 2, p[0] + i * 1.2, p[1], 0); if (!A) break;
        A.tag = 'backup'; A.friend = true; walkAgent(A, Q[0] + 2 + i * 1.5, Q[1] + 1.5, 3.6); A.bt = 90; cop.backup.push(A);   // (0.47.0: me())
    }
    agents.uni = -1;
    E.radio('backup'); return cop.backup.length ? 'c_backup' : 'c_noOne';
}

// ---------------------------------------------------------------- each step
let tick = 0;
export function copStep(dt) {
    { const Q = me(); AME[0] = Q[0]; AME[1] = Q[1]; }
    if (arrestBusy() && !player.on) arrestStop(false);
    if (CUST.length) custodyStep(dt);                           // (0.52.0: the prisoners' cars)
    if (!isPolice()) { if (cop.call) endCall('gone'); return; }
    if (cop.msgT > 0) cop.msgT -= dt;
    if (cop.mh > 0) cop.mh = Math.max(0, cop.mh - dt / 60);     // (misconduct fades: one point a minute)
    if (cop.resp) { cop.resp = false; if (cop.call && cop.call.kind !== 'case') endCall('gone'); }   // (0.47.0: after a death or a bust, his call ends here, with him placed again)
    if (career.rogue) {                                          // hunted: over once they lost him (XP lost), or when nobody called it in
        cop.rogueT += dt; if (E.heat() > 0) cop.rogueSeen = true;
        if (cop.rogueSeen && E.heat() === 0) { career.rogue = false; cop.mh = 0; const lost = Math.min(career.xp, 300); career.xp -= lost; career.rank = rankOf(career.xp); career.ver++; E.say('cr_rogueEnd', lost); }
        else if (!cop.rogueSeen && cop.rogueT > 40) { career.rogue = false; cop.mh = 0; career.ver++; }
    }
    stepBackup(dt);
    greet(dt);
    const C = cop.call;
    if (C && C.mate) { C.dist = Math.hypot(C.x - ME[0], C.z - ME[1]); return; }   // (0.69.0: the teammate's call: his device runs it)
    if (!C) {
        if (cop.team) return;                                    // (0.69.0: his calls are ours)
        if (player.on || drive.on) { cop.nextT -= dt; if (cop.nextT <= 0 && !E.busy()) { if (!newCall()) cop.nextT = 10; } }
        return;
    }
    const px = player.on ? player.x : drive.on ? drive.veh.px : player.x, pz = player.on ? player.z : drive.on ? drive.veh.pz : player.z;
    if (!C.tr) C.dist = Math.hypot(C.x - px, C.z - pz);         // (0.52.0: taking them in: the station's distance, below)
    if (C.st === 0 && E.onCase && E.onCase()) { endCall('gone'); return; }   // (0.46.4: a case of the story begun: the call offered goes to someone else)
    if (C.st === 0) { if ((C.t -= dt) <= 0) endCall(career.shift ? 'missed' : 'gone'); else if (!career.shift && C.dist < 120) acceptCall(); return; }   // (off duty: a crime near him is his)
    if (C.st === 1) {
        if ((C.t -= dt) <= 0) { career.st.fail++; endCall('late'); return; }
        if (C.dist < 110) { C.st = 2; makeCrime(C, KINDS[C.kind], E); cop.ver++; if (!C.sus.length) endCall('gone'); }
        return;
    }
    if (C.st !== 2) return;
    if (C.kind !== 'case') crimeStep(C, dt, E, px, pz);         // (0.52.0: what they are doing)
    if ((tick += dt) < 0.1) return; tick = 0;
    let live = 0, booked = 0, gone = 0, near = C.dist, held = 0;   // (0.47.0 near: to the scene or the nearest suspect, a chase that left it included) (0.52.0 held: in his custody)
    for (let i = C.sus.length - 1; i >= 0; i--) {
        const A = C.sus[i], S = A.sus; if (!S) continue;
        if (!A.on || A.P.hp <= 0) { S.st = 'dead'; A.sus = null; outOf(C, i, 2); gone++; continue; }
        const d = Math.min(Math.hypot(A.x - px, A.z - pz), mateT.on ? Math.hypot(A.x - mateT.x, A.z - mateT.z) : 1e9);   // (0.47.0: px / pz, his car's place while he drives) (0.69.0: or the teammate, on foot)
        if (d < near) near = d;
        S.t += 0.1;
        if (S.st === 'faint') { live++; if (S.t > 90 && d > 8) { S.st = 'wake'; faintUp(A); } continue; }   // (0.52.0) out cold; left alone a minute and a half he comes round
        if (S.st === 'wake') { live++; if (A.faint < 0) { A.pose = ''; if (S.nat > 0 || S.act) flee(A); else stopped(A, 'stopped'); } continue; }   // (0.54.0: a call's criminal comes round and runs)
        if ((S.st === 'cuffed' || S.st === 'custody') && A.faint >= 0) { if (S.t > 2.5) faintUp(A); if (S.st === 'custody') held++; live++; continue; }   // (cuffed lying there: up on his feet a moment later)
        if (S.st === 'held') {                                   // (0.52.0) in his car: out with him when he gets out
            if (!drive.on && player.on) { A.inCar = false; A.P.on = true; A.x = A.P.x = A.P.rx = player.x - Math.sin(player.h) * 1.4 + Math.cos(player.h) * (0.6 + held * 0.7); A.z = A.P.z = A.P.rz = player.z - Math.cos(player.h) * 1.4 - Math.sin(player.h) * (0.6 + held * 0.7); A.y = player.y; A.mode = 4; A.speed = 0; A.pose = 'idle'; A.poseF = -1; S.st = 'custody'; S.hold = 0; cop.ver++; }
            held++; live++; continue;
        }
        if (S.st === 'custody' && d > 150) { S.st = 'booked'; S.t = 0; career.st.arr++; career.ver++; cop.ver++; E.radio('caught'); live++; continue; }   // (0.55.2: left behind in cuffs, he drove off: a colleague's car takes him in, the call no longer waits on him forever)
        if (S.st === 'custody' && drive.on && drive.veh && Math.hypot(A.x - drive.veh.px, A.z - drive.veh.pz) < 14) { A.inCar = true; A.P.on = false; A.mode = 4; A.speed = 0; S.st = 'held'; cop.ver++; held++; live++; continue; }   // (into his car)
        if (S.st === 'calm') { if (S.act && A.hostile) take(A, A.w > 0 || R() < 0.4 ? 'fight' : 'flee'); else if (!cop.blind && d < (S.act ? reactDist(C) : S.nat === 2 ? 26 : 12)) react(A); live++; continue; }
        if (S.st === 'drive' && C.N && !C.N.flee && !cop.blind && (d < (drive.on ? 45 : 28) || (drive.on && drive.siren && d < 110))) carFlee(C, E);   // (0.54.0: the stolen car sees him close behind, or hears his siren: the chase is on)
        if (S.st === 'drive' || S.st === 'board' || S.st === 'cuffing') { live++; continue; }   // (0.52.0)
        if (S.st === 'out') { if (S.t > 0.5) { const w = take(A, S.next); if (w === 'c_resist' && A.w === 0 && R() < 0.5) A.w = 4; cop.ver++; } live++; continue; }
        if (S.st === 'escaped') { A.escaped = true; freeAgent(A); A.sus = null; outOf(C, i, 3); gone++; continue; }
        if (S.st === 'flee') {
            if (d < 2.2 && (player.on || mateT.on)) { if ((S.hold += 0.1) > 0.8) stopped(A, 'down'); } else S.hold = 0;   // (caught up with: tackled down)
            if (A.P.hp < 60 || A.P.knock > 0) stopped(A, 'down');
            if (d > 140) { S.st = 'escaped'; A.escaped = true; freeAgent(A); A.sus = null; outOf(C, i, 3); gone++; continue; }
            if (S.st === 'flee') { if (A.mode === 4) flee(A); else if (S.path) runStep(A, S); }           // (reached where he ran to: on again)
            live++; continue;
        }
        if (S.st === 'hostile') { if (A.P.hp < 45) stopped(A, 'hands'); live++; continue; }
        if (S.st === 'custody') held++;
        if (S.st === 'cuffed' || S.st === 'custody') { if (d > 2.4 && player.on && (S.hold -= 0.1) <= 0) { S.hold = 0.5; walkAgent(A, player.x - Math.sin(player.h) * 1.3, player.z - Math.cos(player.h) * 1.3, Math.min(4.5, 1.4 + d * 0.5)); A.pose = ''; } else if (A.mode === 4) { A.pose = 'idle'; A.mode = 6; A.fh = A.h; } live++; continue; }
        if (S.st === 'booked' && S.in) { A.booked = true; intoStation(A, S.in.px || S.in.x, S.in.pz || S.in.z); outOf(C, i, 1); continue; }   // (0.53.0: at the station: in at its door)
        if (S.st === 'booked') { if (S.t > 1.5) { A.booked = true; custody(A, E.roadAt, A.sus.fast); outOf(C, i, 1); } else live++; continue; }   // (0.52.0: the call stays until he is handed over: it used to end, and he to vanish, at once)
        if (S.st === 'free') { if (S.t > 6 || d > 30) { freeAgent(A); A.sus = null; outOf(C, i, 4); } else live++; continue; }   // (0.47.0: let go: walks off, then out of play)
        if (d > 60 && (S.st === 'stopped' || S.st === 'hands' || S.st === 'down')) { if (S.nat > 0) flee(A); }   // (left alone, a suspect slips away)
        live++;
    }
    { const p = phaseOf(C); if (p !== C.phase) { C.phase = p; cop.ver++; } }   // (0.52.0: the card says what to do now)
    if (C.kind === 'case') return;                              // (0.43.0: the case's own steps decide)
    if (C.tr) {                                                 // (0.52.0) on the way to a station with those he arrested: booked at its door (on foot, or stopped by it)
        if (!held) C.tr = false;
        else {
            const B = E.station(px, pz), sd = B ? Math.min(Math.hypot((B.px || B.x) - px, (B.pz || B.z) - pz), Math.hypot(B.x - px, B.z - pz)) : 1e9; C.dist = sd;   // (0.55.2: from its door on the street too: its spot lies 23-26 m back from the street at two stations, so at the door nothing happened)
            if (sd < 40 && (!drive.on || Math.abs(drive.veh.speed) < 3)) {
                let n = 0; for (const A of C.sus) { const S = A.sus; if (!S || (S.st !== 'custody' && S.st !== 'held')) continue; if (S.st === 'held') { const s = drive.on ? 1 : 0, h = s ? drive.veh.yaw : player.h; A.inCar = false; A.P.on = true; A.x = A.P.x = A.P.rx = px + Math.cos(h) * (1.5 + n * 0.7) * s; A.z = A.P.z = A.P.rz = pz - Math.sin(h) * (1.5 + n * 0.7) * s; A.speed = 0; A.h = A.P.rh = h; }   // (0.53.0: out of the car, they walk in)
                    S.st = 'booked'; S.t = 0; S.in = B; career.st.arr++; n++; }
                career.ver++; cop.ver++; C.tr = false; E.radio('caught'); E.say('sb_booked', n);
            }
        }
    }
    if (near > 400 && !C.tr) C.farT += 0.1; else C.farT = 0;   // (0.52.0: not while he takes them in)
    if (C.farT > 60) { endCall('gone'); return; }               // (0.47.0: he left the scene for a minute: the call goes to someone else)
    if (!live) {
        const K = KINDS[C.kind], o = C.out[''], all = Math.max(1, C.all); booked += o ? o[1] : 0; const freed = o ? o[4] | 0 : 0, ok = booked > 0 || freed > 0;   // (0.46.4: the first one booked still counts once the last one is dealt with) (0.47.0: those let go are dealt with too)
        if (ok) {
            const pay = career.shift ? Math.round(K.pay * (booked / all)) : 0, xp = Math.round(K.xp * (0.5 + 0.5 * (booked + freed) / all) * (booked ? 1 : 0.5));   // (0.47.0: no pay for the innocent let go; half the XP when nobody was booked)
            const up = addXp(xp); E.paid(pay, xp, up, C, Math.round(K.pay * (booked / all)));   // (0.69.0: the pay on a shift, for the teammate's device)
        } else career.st.fail++;
        endCall(ok ? 'done' : 'failed');
    }
}
// (0.52.0) what the scene asks of him now: a car to chase, a runner, a fight, hands up to cuff, one in cuffs to arrest; '' = the crime itself
function phaseOf(C) {
    let r = 0; for (const A of C.sus) { const st = !A.sus ? '' : A.sus.st === 'cuffing' && A.cuff ? 'cuffed' : A.sus.st; const k = (st === 'drive' && C.N && C.N.flee) || st === 'board' ? 5 : st === 'hostile' ? 4 : st === 'flee' ? 3 : st === 'hands' || st === 'down' || st === 'cuffing' ? 2 : st === 'stopped' ? 1 : st === 'cuffed' ? 1.5 : st === 'faint' ? 1.8 : 0; if (k > r) r = k; }
    return r === 5 ? 'drive' : r === 4 ? 'shoot' : r === 3 ? 'run' : r === 2 ? 'cuff' : r === 1.8 ? 'faint' : r === 1.5 ? 'book' : r === 1 ? 'stop' : '';
}
function stepBackup(dt) {
    const B = cop.backup; if (!B.length) return; const Q = me();   // (0.47.0: they come to his car too)
    for (let i = B.length - 1; i >= 0; i--) {
        const A = B[i];
        if (!A.on || A.tag !== 'backup' || career.rogue) { if (A.on && A.tag === 'backup' && career.rogue) { A.friend = false; setHostile(A, true); } B.splice(i, 1); continue; }
        if ((A.bt -= dt) <= 0 && Math.hypot(A.x - Q[0], A.z - Q[1]) > 40) { freeAgent(A); B.splice(i, 1); continue; }
        if (A.mode === 4 && Math.hypot(A.x - Q[0], A.z - Q[1]) > 7) walkAgent(A, Q[0] + 2, Q[1] + 1.5, 3.6);
        if (!A.met && Math.hypot(A.x - Q[0], A.z - Q[1]) < 6) { A.met = true; E.colleague('cg_backup'); }
    }
}
// colleagues: an officer or a stopped police car near him greets him (once in a while)
function greet(dt) {
    if ((cop.greetT -= dt) > 0 || !player.on || career.rogue) return;
    cop.greetT = 1;
    const L = E.policeCars();
    for (let i = 0; i < L.length; i++) { const c = L[i]; if (c.v < 1 && Math.hypot(c.x - player.x, c.z - player.z) < 8) { E.colleague('cg_hi'); cop.greetT = 50; return; } }
    for (const A of agents.list) if (A.on && A.role === 0 && !A.hostile && A.P.hp > 0 && A.tag !== 'backup' && Math.hypot(A.x - player.x, A.z - player.z) < 6) { E.colleague('cg_hi'); cop.greetT = 50; return; }
}
// (0.46.4) a case of the police story under way, or a call's scene with a suspect still free within 80 m of (x, z)
// (0.52.0) a suspect force may still be used on: not in cuffs or custody, not dealt with; out cold only for the blow that did it
function loose(A) { const S = A.sus; return !!S && S.st !== 'cuffed' && S.st !== 'booked' && S.st !== 'free' && S.st !== 'custody' && S.st !== 'held' && S.st !== 'cuffing' && (S.st !== 'faint' || S.t < 1.5); }
function armedScene(x, z) {
    if (E.onCase && E.onCase()) return true;
    const C = cop.call; if (!C || C.st !== 2) return false;
    for (const A of C.sus) if (A.on && A.sus && A.P.hp > 0 && loose(A) && Math.hypot(A.x - x, A.z - z) < 80) return true;   // (0.52.0 loose)
    return false;
}
// a crime by the officer (src/sim/combat.js): true = taken here (no wanted level); false = his colleagues treat it as a crime
// (0.47.0) victim: the one it was done to (a person, or an agent), when known
export function copCrime(type, x, z, victim) {
    if (!isPolice()) return false;
    if (career.rogue) return false;
    const C = cop.call;
    const V = victim ? victim.agent || victim : null;
    if (C && V) { for (const A of C.sus) if (A === V && A.on && loose(A)) return true; }   // (force on a suspect: his job) (0.47.0: only on the suspect himself, never on a bystander or an officer near him)
    else if (C && (type === 1 || type === 2 || type === 8 || type === 10)) for (const A of C.sus) if (A.on && loose(A) && Math.hypot(A.x - x, A.z - z) < 7) return true;   // (0.47.0: no victim known: only a blow, a shot or a ram by a suspect still free)
    if ((type === 2 || type === 8) && !V && armedScene(x, z)) return true;   // (0.46.4: a shot fired or a car rammed is reported where HE is: in a case of the story or near a suspect still free, his job too)
    career.misconduct++; career.ver++; cop.mh += WEIGHT[type] || 1;
    if (cop.mh >= ROGUE) { career.rogue = true; cop.rogueT = 0; cop.rogueSeen = false; career.ver++; E.say('cr_rogue', 0); if (E.rogue) E.rogue(x, z); return false; }   // (0.42.0: colleagues in sight turn on him at once)
    if (cop.msgT <= 0) { cop.msgT = 6; E.say('msg_misconduct', 0); }
    return true;
}
export function copReset() { arrestReset(); if (cop.call) endCall('gone'); for (const A of cop.backup) if (A.on) freeAgent(A); cop.backup.length = 0; cop.mh = 0; cop.nextT = 35; career.rogue = false; cop.resp = false; }   // (0.47.0: resp)
// (0.47.0) after a death or a bust (src/main.js respawn): a hunt by his colleagues over quietly (no "you lost them", no XP taken: the
// hospital or the bail is the price), those of them still after him gone; a call under way ends at the next step (not the case of the
// story: its mission decides). Safe to call any time
export function copRespawn() {
    if (career.rogue) { career.rogue = false; cop.rogueSeen = false; cop.rogueT = 0; career.ver++; }
    cop.mh = 0;
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.tag === 'backup' && !A.friend) freeAgent(A); }
    if (cop.call && cop.call.kind !== 'case') cop.resp = true;
}
