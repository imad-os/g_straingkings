// (0.41.0, owner 2026-12-10: the police career's to-do list) the officer's work: dispatch calls (crimes from time to time, more on
// a shift), the incidents (robbery, street fight, stolen vehicle, suspicious person, armed criminal) with suspects who are
// cooperative, aggressive or criminal, his commands (the L wheel: stop, hands up, get down, cuff, search, arrest, accept the
// call, backup), colleagues who greet him, and who turn on him if he behaves like a criminal. src/sim/career.js keeps the career
// and his record; main.js gives the world through copInit's env. No allocation per frame (incidents are made once per call).
import { career, isPolice, addXp } from './career.js';
import { agents, spawnAgent, walkAgent, setHostile, freeAgent } from './agents.js';
import { unitFor } from './uniforms.js';
import { player } from './player.js';
import { drive } from './drive.js';

const R = Math.random;
// the incidents: pay (DH, on a shift), police XP, the radio line, how many suspects, their nature (0 cooperative, 1 aggressive,
// 2 criminal), their weapon (agents.js AWP: 0 fists, 2 pistol, 4 knife, 6 rifle)
export const KINDS = {
    rob: { pay: 320, xp: 140, radio: 'witness', n: 1, nat: [2], w: [2, 4] },
    fight: { pay: 220, xp: 100, radio: 'onfoot', n: 2, nat: [1, 1], w: [0, 0] },
    stolen: { pay: 280, xp: 130, radio: 'stolen', n: 1, nat: [2], w: [0, 4] },
    sus: { pay: 140, xp: 70, radio: 'witness', n: 1, nat: [0, 1], w: [0, 0] },
    armed: { pay: 520, xp: 220, radio: 'shots', n: 2, nat: [2, 2], w: [2, 6] },
};
const KLIST = ['rob', 'fight', 'stolen', 'sus', 'armed'];
// the wheel's commands, in order round the wheel from the top
export const CMDS = ['stop', 'hands', 'down', 'cuff', 'search', 'arrest', 'accept', 'backup'];
// misconduct: what each crime (src/sim/combat.js crime types 1-12) weighs; at ROGUE his colleagues turn on him
const WEIGHT = [0, 1, 1, 3, 3, 5, 1, 1, 1, 2, 2, 3, 1], ROGUE = 4;

export const cop = {
    call: null,          // the incident offered or under way: { kind, x, z, st 0 offered / 1 accepted / 2 on scene / 3 over, t, sus: [], street, dist }
    nextT: 35,           // seconds to the next crime
    backup: [], greetT: 8, mh: 0, rogueT: 0, rogueSeen: false, msgT: 0, ver: 0, lastRes: '', made: 0,
};
let E = null;
export function copInit(env) { E = env; }

function natPick(K, i) { const L = K.nat; return L.length > 1 && i === 0 ? L[(R() * L.length) | 0] : L[Math.min(i, L.length - 1)]; }
// a crime somewhere on a street: from d0 to d1 m from him (null: no street there)
function placeAt(d0, d1) {
    for (let k = 0; k < 8; k++) {
        const a = R() * 6.2832, d = d0 + R() * (d1 - d0), p = E.roadAt(player.x + Math.sin(a) * d, player.z + Math.cos(a) * d);
        if (p && Math.hypot(p[0] - player.x, p[1] - player.z) > d0 * 0.7) return p;
    }
    return null;
}
function newCall() {
    const onShift = career.shift, kind = KLIST[(R() * (onShift ? KLIST.length : 3)) | 0];
    const p = placeAt(onShift ? 180 : 70, onShift ? 480 : 150); if (!p) return false;
    cop.call = { kind, x: p[0], z: p[1], h: p[2], st: 0, t: onShift ? 30 : 45, sus: [], out: {}, all: 0, street: E.street(p[0], p[1]), dist: 0, met: false, car: null };
    cop.made++; cop.ver++;
    E.offered(cop.call);
    return true;
}
// (0.43.0) a case of the police story (src/sim/missions.js steps 'suspects' / 'arrest'): its suspects as one scene under way,
// so the wheel's commands, the chase on foot and the cuffs work on them as on a call's; it never pays nor ends by itself
export function caseScene(x, z) {
    if (cop.call && cop.call.kind === 'case') return;
    if (cop.call) endCall('gone');
    cop.call = { kind: 'case', x, z, h: 0, st: 2, t: 1e9, sus: [], out: {}, all: 0, street: E ? E.street(x, z) : '', dist: 0, met: true, car: null }; cop.ver++;
}
export function caseAdd(A, nat, tag) { if (!cop.call || cop.call.kind !== 'case') return; A.ctag = tag; A.booked = A.escaped = false; A.sus = { nat, st: 'calm', t: 0, hold: 0, found: '' }; A.P.noDie = false; cop.call.sus.push(A); cop.ver++; }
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
    for (const A of C.sus) if (A.on && A.sus) { A.sus = null; A.pose = ''; if (A.P.hp > 0) freeAgent(A); }
    cop.call = null; cop.ver++; cop.nextT = 60 + R() * 60;
}
// (0.46.4) suspect i out of play (k: 1 booked, 2 down, 3 escaped): counted on the call under his case's tag and taken off its list,
// so his body used again for someone else neither loses him from the count nor counts him twice
function outOf(C, i, k) { const A = C.sus[i], g = A.ctag || '', o = C.out[g] || (C.out[g] = [0, 0, 0, 0]); o[k]++; C.sus.splice(i, 1); cop.ver++; }
export function acceptCall() {
    const C = cop.call; if (!C || C.st !== 0) return false;
    C.st = 1; C.t = 300; cop.ver++; E.gps(C.x, C.z, E.callName(C)); E.radio(KINDS[C.kind].radio); career.st.calls++;
    return true;
}
export function declineCall() { const C = cop.call; if (!C || C.st !== 0) return false; endCall('declined'); return true; }
function endCall(res) {
    const C = cop.call; if (!C) return;
    for (const A of C.sus) if (A.on && A.sus) { A.sus = null; A.pose = ''; if (A.P.hp > 0) freeAgent(A); }
    if (C.car) { const L = E.leftCars(), i = L.indexOf(C.car); if (i >= 0 && !(drive.on && drive.veh === C.car)) L.splice(i, 1); }
    cop.call = null; cop.lastRes = res; cop.ver++;
    cop.nextT = career.shift ? 45 + R() * 65 : 150 + R() * 110;
    E.ended(C, res);
}
// the scene: its suspects (and for a stolen car, the car)
function makeScene(C) {
    const K = KINDS[C.kind], hx = Math.cos(C.h), hz = -Math.sin(C.h);
    for (let i = 0; i < K.n; i++) {
        const x = C.x + hx * (2.2 + i * 1.4), z = C.z + hz * (2.2 + i * 1.4), A = spawnAgent(1, K.w[Math.min(i, K.w.length - 1)], x, z, C.h + Math.PI / 2);
        if (!A) continue;
        A.sus = { nat: natPick(K, i), st: 'calm', t: 0, hold: 0, found: '' }; A.tag = 'sus'; A.mode = 4; A.P.noDie = false;
        if (C.kind === 'fight' && i === 1) A.h = A.P.h = A.P.rh = C.h - Math.PI / 2;
        C.sus.push(A);
    }
    C.all = C.sus.length;
    if (C.kind === 'stolen') C.car = E.parkCar(C.x - hx * 3, C.z - hz * 3, C.h);
}
// a suspect reacts (on seeing him close, or to a command)
function flee(A) {
    const dx = A.x - player.x, dz = A.z - player.z, d = Math.hypot(dx, dz) || 1, p = E.roadAt(A.x + dx / d * 160, A.z + dz / d * 160);
    walkAgent(A, p ? p[0] : A.x + dx / d * 160, p ? p[1] : A.z + dz / d * 160, 5.4); A.sus.st = 'flee'; A.sus.t = 0;
    if (career.shift) E.radio('pursuit');
}
function fight(A) { A.sus.st = 'hostile'; setHostile(A, true); }
function stopped(A, pose) { A.mode = 4; A.speed = 0; A.gx = A.x; A.gz = A.z; A.sus.st = pose || 'stopped'; A.pose = pose === 'hands' ? 'cower' : pose === 'down' ? 'getUp' : ''; A.poseF = pose === 'down' ? 0 : -1; if (A.hostile) setHostile(A, false); }
function react(A) {
    const S = A.sus; if (S.st !== 'calm') return;
    if (S.nat === 0) stopped(A, 'stopped');
    else if (S.nat === 1) { if (R() < 0.5) flee(A); else stopped(A, 'stopped'); }
    else if (A.w > 0) fight(A); else flee(A);
}
// the nearest suspect still in play within d m (or null)
function nearSus(d) {
    const C = cop.call; if (!C) return null; let B = null, bd = d * d;
    for (const A of C.sus) { if (!A.on || !A.sus || A.P.hp <= 0 || A.sus.st === 'booked') continue; const q = (A.x - player.x) ** 2 + (A.z - player.z) ** 2; if (q < bd) { bd = q; B = A; } }
    return B;
}

// ---------------------------------------------------------------- the wheel's commands: a message key back
export function command(id) {
    if (!isPolice()) return '';
    if (id === 'accept') return acceptCall() ? 'c_accepted' : cop.call && cop.call.st > 0 ? 'c_already' : 'c_noCall';
    if (id === 'backup') return callBackup();
    const A = nearSus(id === 'stop' ? 22 : id === 'hands' || id === 'down' ? 14 : 2.6);
    E.shout(id);
    if (!A) {
        if (id === 'stop' || id === 'hands' || id === 'down') return E.obeyNear() ? 'c_civStop' : 'c_noOne';
        return 'c_noSuspect';
    }
    const S = A.sus; cop.ver++;                                 // (0.46.4: the call card shows the change)
    if (id === 'stop') {
        if (S.st === 'calm') { if (S.nat === 2 && A.w > 0) { fight(A); return 'c_resist'; } if (S.nat === 2 || (S.nat === 1 && R() < 0.4)) { flee(A); return 'c_runs'; } stopped(A, 'stopped'); return 'c_stopped'; }
        if (S.st === 'flee') { if (S.nat === 1 && R() < 0.55) { stopped(A, 'hands'); return 'c_gives'; } return 'c_runs'; }
        return S.st === 'hostile' ? 'c_resist' : 'c_stopped';
    }
    if (id === 'hands' || id === 'down') {
        if (S.st === 'hostile') { if (A.P.hp < 70 || R() < 0.25) { stopped(A, id); return 'c_gives'; } return 'c_resist'; }
        if (S.st === 'flee') return 'c_runs';
        if (S.st === 'cuffed') return 'c_cuffed';
        stopped(A, id); return id === 'hands' ? 'c_hands' : 'c_down';
    }
    if (id === 'cuff') {
        if (S.st === 'cuffed') return 'c_cuffed';
        if (S.st === 'hostile' || S.st === 'flee') return 'c_notYet';
        if (S.st === 'calm' || (S.st === 'stopped' && S.nat > 0)) return 'c_handsFirst';
        S.st = 'cuffed'; A.pose = 'idle'; A.poseF = -1; A.mode = 4; E.sfx('cuff'); return 'c_cuffDone';
    }
    if (id === 'search') {
        if (S.st === 'hostile' || S.st === 'flee' || S.st === 'calm') return 'c_notYet';
        if (S.found) return 'c_searched';
        const p = S.nat === 2 ? 0.8 : S.nat === 1 ? 0.35 : 0.1; S.found = R() < p ? 'f' + ((R() * 4) | 0) : 'none';
        if (S.found !== 'none') addXp(25);
        return S.found === 'none' ? 'c_clean' : 'c_found';
    }
    if (id === 'arrest') {
        if (S.st === 'hostile' || S.st === 'flee') return 'c_notYet';
        if (S.st === 'calm' || (S.st === 'stopped' && S.nat > 0)) return 'c_handsFirst';
        if (S.st !== 'cuffed') E.sfx('cuff');                  // (0.46.4: hands up or down, Arrest cuffs him too: one order on the remote, not two)
        S.st = 'booked'; S.t = 0; career.st.arr++; career.ver++; E.radio('caught'); return 'c_booked';
    }
    return '';
}
// the last suspect's search result, for the message
export function lastFound() { const A = nearSus(3); return A && A.sus ? A.sus.found : ''; }
function callBackup() {
    if (cop.backup.length) return 'c_backupOn';
    const a = R() * 6.2832, p = E.roadAt(player.x + Math.sin(a) * 30, player.z + Math.cos(a) * 30); if (!p) return 'c_noOne';
    const C = cop.call; agents.uni = unitFor(0, C ? C.kind : '', false); if (agents.uni <= 1 && C && C.kind !== 'sus') agents.uni = 5;   // (0.42.0: the judicial police to a crime, the anti-gang to armed men)
    for (let i = 0; i < 2; i++) {
        const A = spawnAgent(0, 2, p[0] + i * 1.2, p[1], 0); if (!A) break;
        A.tag = 'backup'; A.friend = true; walkAgent(A, player.x + 2 + i * 1.5, player.z + 1.5, 3.6); A.bt = 90; cop.backup.push(A);
    }
    agents.uni = -1;
    E.radio('backup'); return cop.backup.length ? 'c_backup' : 'c_noOne';
}

// ---------------------------------------------------------------- each step
let tick = 0;
export function copStep(dt) {
    if (!isPolice()) { if (cop.call) endCall('gone'); return; }
    if (cop.msgT > 0) cop.msgT -= dt;
    if (cop.mh > 0) cop.mh = Math.max(0, cop.mh - dt / 60);     // (misconduct fades: one point a minute)
    if (career.rogue) {                                          // hunted: over once they lost him (XP lost), or when nobody called it in
        cop.rogueT += dt; if (E.heat() > 0) cop.rogueSeen = true;
        if (cop.rogueSeen && E.heat() === 0) { career.rogue = false; cop.mh = 0; const lost = Math.min(career.xp, 300); career.xp -= lost; career.rank = rankFix(career.xp); career.ver++; E.say('cr_rogueEnd', lost); }
        else if (!cop.rogueSeen && cop.rogueT > 40) { career.rogue = false; cop.mh = 0; career.ver++; }
    }
    stepBackup(dt);
    greet(dt);
    const C = cop.call;
    if (!C) {
        if (player.on || drive.on) { cop.nextT -= dt; if (cop.nextT <= 0 && !E.busy()) { if (!newCall()) cop.nextT = 10; } }
        return;
    }
    const px = player.on ? player.x : drive.on ? drive.veh.px : player.x, pz = player.on ? player.z : drive.on ? drive.veh.pz : player.z;
    C.dist = Math.hypot(C.x - px, C.z - pz);
    if (C.st === 0 && E.onCase && E.onCase()) { endCall('gone'); return; }   // (0.46.4: a case of the story begun: the call offered goes to someone else)
    if (C.st === 0) { if ((C.t -= dt) <= 0) endCall(career.shift ? 'missed' : 'gone'); else if (!career.shift && C.dist < 120) acceptCall(); return; }   // (off duty: a crime near him is his)
    if (C.st === 1) {
        if ((C.t -= dt) <= 0) { career.st.fail++; endCall('late'); return; }
        if (C.dist < 110) { C.st = 2; makeScene(C); cop.ver++; if (!C.sus.length) endCall('gone'); }
        return;
    }
    if (C.st !== 2) return;
    if ((tick += dt) < 0.1) return; tick = 0;
    let live = 0, booked = 0, gone = 0;
    for (let i = C.sus.length - 1; i >= 0; i--) {
        const A = C.sus[i], S = A.sus; if (!S) continue;
        if (!A.on || A.P.hp <= 0) { S.st = 'dead'; A.sus = null; outOf(C, i, 2); gone++; continue; }
        const d = Math.hypot(A.x - player.x, A.z - player.z);
        S.t += 0.1;
        if (S.st === 'calm') { if (d < (S.nat === 2 ? 26 : 12)) react(A); live++; continue; }
        if (S.st === 'flee') {
            if (d < 2.2 && player.on) { if ((S.hold += 0.1) > 0.8) stopped(A, 'down'); } else S.hold = 0;   // (caught up with: tackled down)
            if (A.P.hp < 60 || A.P.knock > 0) stopped(A, 'down');
            if (d > 140) { S.st = 'escaped'; A.escaped = true; freeAgent(A); A.sus = null; outOf(C, i, 3); gone++; continue; }
            if (A.mode === 4 && S.st === 'flee') flee(A);           // (reached where he ran to: on again)
            live++; continue;
        }
        if (S.st === 'hostile') { if (A.P.hp < 45) stopped(A, 'hands'); live++; continue; }
        if (S.st === 'cuffed') { if (d > 2.4 && player.on && (S.hold -= 0.1) <= 0) { S.hold = 0.5; walkAgent(A, player.x - Math.sin(player.h) * 1.3, player.z - Math.cos(player.h) * 1.3, Math.min(4.5, 1.4 + d * 0.5)); A.pose = ''; } else if (A.mode === 4) A.pose = 'idle'; live++; continue; }
        if (S.st === 'booked') { if (S.t > 1.5) { A.booked = true; freeAgent(A); A.sus = null; outOf(C, i, 1); } else booked++; continue; }
        if (d > 60 && (S.st === 'stopped' || S.st === 'hands' || S.st === 'down')) { if (S.nat > 0) flee(A); }   // (left alone, a suspect slips away)
        live++;
    }
    if (C.kind === 'case') return;                              // (0.43.0: the case's own steps decide)
    if (!live) {
        const K = KINDS[C.kind], o = C.out[''], all = Math.max(1, C.all); booked += o ? o[1] : 0; const ok = booked > 0;   // (0.46.4: the first one booked still counts once the last one is dealt with)
        if (ok) {
            const pay = career.shift ? Math.round(K.pay * (booked / all)) : 0, xp = Math.round(K.xp * (0.5 + 0.5 * booked / all));
            const up = addXp(xp); E.paid(pay, xp, up, C);
        } else career.st.fail++;
        endCall(ok ? 'done' : 'failed');
    }
}
function rankFix(xp) { let r = 0; const T = [0, 600, 1600, 3200, 5600]; for (let i = 0; i < T.length; i++) if (xp >= T[i]) r = i; return r; }
function stepBackup(dt) {
    const B = cop.backup; if (!B.length) return;
    for (let i = B.length - 1; i >= 0; i--) {
        const A = B[i];
        if (!A.on || A.tag !== 'backup' || career.rogue) { if (A.on && A.tag === 'backup' && career.rogue) { A.friend = false; setHostile(A, true); } B.splice(i, 1); continue; }
        if ((A.bt -= dt) <= 0 && Math.hypot(A.x - player.x, A.z - player.z) > 40) { freeAgent(A); B.splice(i, 1); continue; }
        if (A.mode === 4 && Math.hypot(A.x - player.x, A.z - player.z) > 7) walkAgent(A, player.x + 2, player.z + 1.5, 3.6);
        if (!A.met && Math.hypot(A.x - player.x, A.z - player.z) < 6) { A.met = true; E.colleague('cg_backup'); }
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
function armedScene(x, z) {
    if (E.onCase && E.onCase()) return true;
    const C = cop.call; if (!C || C.st !== 2) return false;
    for (const A of C.sus) if (A.on && A.sus && A.P.hp > 0 && A.sus.st !== 'cuffed' && A.sus.st !== 'booked' && Math.hypot(A.x - x, A.z - z) < 80) return true;
    return false;
}
// a crime by the officer (src/sim/combat.js): true = taken here (no wanted level); false = his colleagues treat it as a crime
export function copCrime(type, x, z) {
    if (!isPolice()) return false;
    if (career.rogue) return false;
    const C = cop.call;
    if (C) for (const A of C.sus) if (A.on && A.sus && A.sus.st !== 'cuffed' && A.sus.st !== 'booked' && Math.hypot(A.x - x, A.z - z) < 7) return true;   // (force on a suspect: his job)
    if ((type === 2 || type === 8) && armedScene(x, z)) return true;   // (0.46.4: a shot fired or a car rammed is reported where HE is: in a case of the story or near a suspect still free, his job too)
    career.misconduct++; career.ver++; cop.mh += WEIGHT[type] || 1;
    if (cop.mh >= ROGUE) { career.rogue = true; cop.rogueT = 0; cop.rogueSeen = false; career.ver++; E.say('cr_rogue', 0); if (E.rogue) E.rogue(x, z); return false; }   // (0.42.0: colleagues in sight turn on him at once)
    if (cop.msgT <= 0) { cop.msgT = 6; E.say('msg_misconduct', 0); }
    return true;
}
export function copReset() { if (cop.call) endCall('gone'); for (const A of cop.backup) if (A.on) freeAgent(A); cop.backup.length = 0; cop.mh = 0; cop.nextT = 35; career.rogue = false; }
