// The fight lab (COMBAT.md Stage 1, developer tools): Developer tools > Fight lab, or ?dev&fightlab.
//  - a training dummy 1.6 m ahead (stands, turns to him, takes every blow, never dies, never calls the police; a heavy blow
//    knocks it down and it gets up: Stage 2)
//  - slow motion 1 / 0.5 / 0.25 / 0.1 (the world's fixed step, as Focus does), pause, one 60 Hz step at a time
//  - the overlay: his fists, the point the move aims at, the reach on the ground, the dummy's head and chest, the last hit
//  - the numbers: FPS, update ms, the move, its phase and time, the chain, the last hit (zone, damage), hits / misses
// Controller (while the lab is on): D-pad ▲ slow motion, ▼ pause, ▶ one step (paused), ◀ the overlay. Keyboard: 1-4 slow motion,
// P pause, N step, H overlay, R a new dummy, C the lab's camera (side / front views). Nothing here runs when the lab is off. Strings: technical, as the debug overlay.
import { fighter, MOVE_LIST, reacts } from '../sim/fight/fight.js';
import { TUNE } from '../sim/fight/moves.js';
import { player } from '../sim/player.js';
import { spawnAgent, freeAgent } from '../sim/agents.js';
import { crowd } from '../world/people.js';
import { IBQ, insideBuildingQ } from '../world/world.js';

const SCALES = [1, 0.5, 0.25, 0.1];
export const lab = { on: false, si: 0, paused: false, stepReq: 0, overlay: true, cam: 0, zoom: 1, dummy: null, el: null, cv: null, cx: null, t: 0, keys: false };

export function labScale() { return !lab.on ? 1 : lab.paused ? 0 : SCALES[lab.si]; }
export function labStep() { const n = lab.stepReq; lab.stepReq = 0; return n; }   // 60 Hz steps asked for while paused

function dummyHurt(P) { P.hp = 100; const A = P.agent; if (A) { A.hitT = 0.3; A.act = 0; } }
export function labDummy(d) {
    if (lab.dummy && lab.dummy.on) freeAgent(lab.dummy);
    d = d > 0 ? d : 1.6;
    const p = player, x = p.x + Math.sin(p.h) * d, z = p.z + Math.cos(p.h) * d;
    const A = spawnAgent(1, 0, x, z, p.h + Math.PI); if (!A) return null;
    A.mode = 4; A.tag = 'dummy'; A.P.noDie = true; A.P.hp = 100; A.P.onHurt = dummyHurt; A.P.extraLife = 0;
    lab.dummy = A; return A;
}
export function labToggle(on, hud) {
    lab.on = on;
    if (on) {
        if (!lab.el && hud) {
            lab.el = document.createElement('div'); lab.el.className = 'dbg';
            lab.el.style.cssText = 'display:block;left:1.2%;right:auto;top:7%;bottom:auto;white-space:pre;font:600 13px/1.3 monospace;background:rgba(0,0,0,.55);padding:8px 12px;border-radius:6px;color:#e8e8e8;position:absolute;z-index:30;pointer-events:none';
            hud.appendChild(lab.el);
            lab.cv = document.createElement('canvas'); lab.cv.width = 1280; lab.cv.height = 720;
            lab.cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:20';
            document.body.appendChild(lab.cv); lab.cx = lab.cv.getContext('2d');
        }
        if (!lab.keys) { lab.keys = true; window.addEventListener('keydown', labKey); }
        if (player.on) labDummy();
    } else {
        lab.paused = false; lab.si = 0;
        if (lab.dummy && lab.dummy.on && lab.dummy.tag === 'dummy') freeAgent(lab.dummy);
        lab.dummy = null;
    }
    if (lab.el) lab.el.style.display = on ? 'block' : 'none';
    if (lab.cv) { lab.cv.style.display = on ? 'block' : 'none'; lab.cx.clearRect(0, 0, 1280, 720); }
}
function labKey(e) {
    if (!lab.on) return;
    const k = e.key;
    if (k >= '1' && k <= '4') lab.si = +k - 1;
    else if (k === 'p' || k === 'P') lab.paused = !lab.paused;
    else if (k === 'n' || k === 'N') { if (lab.paused) lab.stepReq++; }
    else if (k === 'h' || k === 'H') lab.overlay = !lab.overlay;
    else if (k === 'r' || k === 'R') labDummy();
    else if (k === 'c' || k === 'C') lab.cam = (lab.cam + 1) % 5;
}
// the controller's D-pad while the lab is on (true: taken)
export function labButton(i) {
    if (!lab.on) return false;
    if (i === 12) lab.si = (lab.si + 1) % SCALES.length;
    else if (i === 13) lab.paused = !lab.paused;
    else if (i === 15) { if (lab.paused) lab.stepReq++; }
    else if (i === 14) lab.overlay = !lab.overlay;
    else return false;
    return true;
}
// the lab's cameras (C): 0 the game's, 1 his left side, 2 his right side, 3 in front of him at three quarters, 4 above and behind; framed on him
// and the dummy, at chest height, held still (no collision: a lab view)
const CAMS = [0, 1.5708, -1.5708, 1.05, 3.1416];
export function labCamera(eye, look) {
    if (!lab.on || !lab.cam || !player.on) return false;
    const p = player, A = lab.dummy, a = p.h + CAMS[lab.cam];
    let mx = p.x, mz = p.z;
    if (A && A.on) { const dx = A.P.rx - p.x, dz = A.P.rz - p.z; if (dx * dx + dz * dz < 9) { mx = (p.x + A.P.rx) * 0.5; mz = (p.z + A.P.rz) * 0.5; } }
    let d = (lab.cam === 3 ? 3.2 : 3.0) * lab.zoom;
    for (let s = 0.6; s <= d; s += 0.2) {                               // pulled in before a wall (a lab view in a narrow street)
        IBQ[0] = mx + Math.sin(a) * s; IBQ[1] = p.y + 1.25; IBQ[2] = mz + Math.cos(a) * s;
        if (insideBuildingQ()) { d = Math.max(0.6, s - 0.3); break; }
    }
    eye[0] = mx + Math.sin(a) * d; eye[1] = p.y + (lab.cam === 4 ? 3.4 * lab.zoom : lab.cam === 3 ? 1.55 : 1.25); eye[2] = mz + Math.cos(a) * d;
    look[0] = mx; look[1] = p.y + 1.05; look[2] = mz;
    if (p.P) p.P.hideCam = false;
    return true;
}
// each step: the dummy kept standing in front of him
export function labTick() {
    if (!lab.on) return;
    if ((!lab.dummy || !lab.dummy.on || lab.dummy.tag !== 'dummy') && player.on) labDummy();   // (a new one when he is back on foot)
    const A = lab.dummy;
    if (A && A.on) { A.P.hp = 100; A.hostile = false; A.mode = 4; }
}
// the numbers (4 times a second)
export function labText(now, fps, upd) {
    if (!lab.on || !lab.el || now - lab.t < 0.25) return;
    lab.t = now;
    const F = fighter, M = F.m, L = F.last;
    let ph = '-';
    if (M) { let p = 0; while (p < M.ends.length - 1 && F.t > M.ends[p]) p++; ph = ['anticipation', 'strike', 'contact', 'recovery'][p] + '  ' + Math.round(F.t) + ' / ' + M.total + ' ms'; }
    let rn = 0; for (let i = 0; i < reacts.length; i++) if (reacts[i].P) rn++;
    lab.el.textContent = 'FIGHT LAB' + (lab.paused ? '   [PAUSED]' : '') + '\n'
        + Math.round(fps) + ' FPS   update ' + upd.toFixed(2) + ' ms\n'
        + 'speed x' + (lab.paused ? 0 : SCALES[lab.si]) + '   overlay ' + (lab.overlay ? 'on' : 'off') + '   cam ' + ['game', 'left', 'right', 'front', 'above'][lab.cam] + '\n'
        + 'move ' + (M ? M.id : '-') + '   chain ' + F.chain + '\n'
        + ph + (F.stop > 0 ? '   HITSTOP' : '') + '\n'
        + (TUNE.clips ? 'clips (no built pose)' : 'layer ' + F.w.toFixed(2)) + '  legs ' + F.legW.toFixed(2) + '   reacting ' + rn + '\n'   // (0.47.0: with clips the layer is always 0)
        + 'last ' + (L.id || '-') + '  ' + (L.zone < 0 ? '-' : L.zone ? 'BODY' : 'HEAD') + '  ' + L.dmg + ' dmg\n'
        + 'hits ' + L.hits + '  misses ' + L.misses + '\n'
        + '▲ speed  ▼ pause  ▶ step  ◀ overlay  (keys: C camera, R dummy)';
}
// ---------------------------------------------------------------- the overlay (a 2D canvas over the picture)
const PT = new Float32Array(3);
function proj(VP, x, y, z) {
    const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (w < 0.05) return false;
    PT[0] = ((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * 0.5 + 0.5) * 1280; PT[1] = (0.5 - (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * 0.5) * 720; PT[2] = w;
    return true;
}
function dot(c, VP, x, y, z, r, col) { if (!proj(VP, x, y, z)) return; c.fillStyle = col; c.beginPath(); c.arc(PT[0], PT[1], r, 0, 6.2832); c.fill(); }
function ball(c, VP, x, y, z, rad, col) {   // a sphere's outline (its radius projected)
    if (!proj(VP, x, y, z)) return; const sx = PT[0], sy = PT[1];
    if (!proj(VP, x, y + rad, z)) return; const r = Math.abs(PT[1] - sy);
    c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, r, 0, 6.2832); c.stroke();
}
function ring(c, VP, x, y, z, rad, col) {
    c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); let first = true;
    for (let k = 0; k <= 32; k++) { const a = k / 32 * 6.2832; if (!proj(VP, x + Math.sin(a) * rad, y + 0.02, z + Math.cos(a) * rad)) { first = true; continue; } if (first) { c.moveTo(PT[0], PT[1]); first = false; } else c.lineTo(PT[0], PT[1]); }
    c.stroke();
}
export function labDraw(VP) {
    if (!lab.on || !lab.cx) return;
    const c = lab.cx; c.clearRect(0, 0, 1280, 720);
    if (!lab.overlay || !player.on) return;
    const F = fighter, p = player, M = F.m || MOVE_LIST[0];
    ring(c, VP, p.x, p.y, p.z, M.reach[1], 'rgba(80,200,255,0.8)');                       // the move's reach (centre to centre)
    ring(c, VP, p.x, p.y, p.z, M.reach[1] + M.step, 'rgba(80,200,255,0.35)');            // with its step in
    if (F.w > 0.01) { dot(c, VP, F.fist[0], F.fist[1], F.fist[2], 6, '#4cf'); dot(c, VP, F.fist[3], F.fist[4], F.fist[5], 6, '#fc4'); }   // left / right fist
    for (let k = 0; k < 4; k++) dot(c, VP, F.ball[k & 2 ? 2 : 0], p.y + 0.02, F.ball[k & 2 ? 3 : 1], 4, '#9f9');                     // the feet's spots
    if (F.m && F.V) dot(c, VP, F.aim[0], F.aim[1], F.aim[2], F.t >= F.c0 && F.t <= F.c1 ? 9 : 5, F.aimOn ? '#f4f' : 'rgba(255,80,255,0.45)');   // (0.47.0: the aimed point, faint out of reach, large in the contact window: with clips the fists above never show)
    const A = lab.dummy;
    if (A && A.on && crowd.J) {
        const Q = A.P, r = crowd.J.rest[Q.body], sc = 0.9 + Q.col[3] / 255 * 0.2;
        ball(c, VP, Q.rx, Q.y + (r[5][1] + 0.08) * sc, Q.rz, 0.10, 'rgba(255,90,90,0.9)');
        ball(c, VP, Q.rx, Q.y + (r[3][1] + 0.06) * sc, Q.rz, 0.17, 'rgba(255,160,60,0.9)');
    }
    const L = F.last; if (L.t < 0.5 && L.zone >= 0) dot(c, VP, L.x, L.y, L.z, 12 * (1 - L.t), 'rgba(255,40,40,0.9)');
}
