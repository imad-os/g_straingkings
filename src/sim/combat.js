// Combat (Phase 2, Phase 3 0.5.0; DESIGN.md 5): fists, a bat, a knife, a pistol, an SMG, a pump shotgun, an assault rifle and
// petrol bombs. ZL (held) locks onto the best target in front (angle, distance, a clear line of sight; the right stick's flick
// moves to the next one) and turns him to it; ZR fires, strikes or throws; Y strikes / throws; L / R (the remote's CH + / CH -)
// change weapon; reloading is automatic. Remote (Easy controls): OK attacks the nearest threat within 25 m with full aim.
// Hits are instant (a line from the gun through people, stopped by buildings; the shotgun fires 8 pellets that lose their
// bite with distance and throw people back), the head counts more; people hit fall back or die (blood on the ground when
// app_config.blood is on); everyone around runs (a knife is quiet: only those right there). A petrol bomb flies in an arc and
// bursts into a fire where it lands (src/sim/fire.js). Every shot and every hit in view of someone is a crime for the police
// (crimes, read by src/sim/police.js). No allocation per step.
import { shakeKick } from './shake.js';
import { carDamage, carOnLine, LINE } from './wreck.js';
import { hitStagger } from './ragdoll.js';
import { crowd, alarm, clipOf, flee } from '../world/people.js';
import { world, sightBlocked, HIT } from '../world/world.js';
import { player } from './player.js';
import { ctl } from '../controls.js';
import { spawnFx, fx } from '../world/fx.js';
import { gunshot, punch, ricochet, knifeSound } from '../audio/sound.js';
import { focusShot, isEnemyP, stats, focus } from './focus.js';
import { fistInput, fightBusy, fighter } from './fight/fight.js';
import { copCrime, copHit } from './cop.js';

// spd: how fast each clip plays (1 = as baked x 0.8); hitAt: when in the clip it lands (one per clip, or one for all);
// pellets / push: the shotgun's shot and how hard it throws a body; long: a long gun (the muzzle further out); thrown: a bottle
export const WEAPONS = [
    { id: 'fists', melee: true, reach: 1.35, dmg: 18, rate: 0.5, clips: ['jab', 'cross'], hitAt: 0.38 },
    { id: 'bat', melee: true, reach: 2.0, dmg: 48, rate: 0.8, clips: ['swing'], hitAt: 0.45 },
    { id: 'pistol', melee: false, range: 45, dmg: 34, rate: 0.26, mag: 12, reload: 1.5, auto: false, spread: 0.015 },
    { id: 'smg', melee: false, range: 35, dmg: 19, rate: 0.085, mag: 30, reload: 2.0, auto: true, spread: 0.045, loud: 0.7 },
    { id: 'knife', melee: true, reach: 1.5, dmg: 46, rate: 0.42, clips: ['cross', 'swing'], spd: [1.2, 1.8], hitAt: [0.38, 0.4], blade: true },
    { id: 'shotgun', melee: false, range: 26, dmg: 17, rate: 0.95, mag: 6, reload: 2.6, auto: false, spread: 0.075, pellets: 8, push: 5.5, long: true, loud: 1.35, pitch: 0.74 },
    { id: 'rifle', melee: false, range: 70, dmg: 31, rate: 0.105, mag: 30, reload: 2.3, auto: true, spread: 0.02, long: true, loud: 1.15, pitch: 0.86 },
    { id: 'molotov', thrown: true, range: 26, rate: 1.0, clips: ['swing'], spd: [1.35], hitAt: 0.27, max: 10 }
];
export const ORDER = [0, 4, 1, 2, 5, 3, 6, 7];             // the order L / R step through: the fist to the bottle
export const GUNS = [2, 3, 5, 6, 7];                        // what the police take away (an arrest)
export const arms = { tied: false, tiedW: 0, have: [true, false, false, false, false, false, false, false], ammo: [0, 0, 0, 0, 0, 0, 0, 0], mag: [0, 0, 0, 0, 0, 0, 0, 0], cur: 0, cool: 0, reloadT: 0, aim: false, target: null,
    act: 0, actT: 0, actDur: 0, actHit: false, combo: 0, blood: true, crimes: 0, cq: new Float32Array(48), cn: 0, kills: 0, shots: 0,
    ring: false, byMate: false };   // byMate (0.68.0): the friend's hit, applied here (not my kill)              // a fight in the ring (src/sim/jobs.js): fists only, nobody calls the police, nobody runs
export const hooks = { throwAt: null, fightBack: null, bark: null, shot: null, ghostHit: null };   // (0.68.0 Play together: shot, my shot for the friend; ghostHit, a hit on one drawn from his messages: src/main.js)   // fightBack: src/main.js (a civilian who hits back)                     // src/sim/fire.js: a bottle leaves his hand (x, y, z, aim x, y, z)
// free aim (0.8.2, owner: "the aim is not really aiming, make it right like real games"; a controller, a gun or a bottle): the
// camera's line through the middle of the screen, set each frame by src/main.js; the shot goes where it points. A light
// assist: a person within ~2.5 degrees of it is the target (the crosshair turns red, the aim slows over him: src/sim/player.js,
// the shot bends to him). The remote (Easy controls) and the fists / bat / knife keep the lock-on.
export const aimRay = { on: false, ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 1 };
// (0.8.2, owner: "aim assist with a setting 0 to 10, 0 off"): the cone grows with the level (5 = ~2.6 degrees); at 0 only someone
// right under the crosshair (it turns red) and the shot goes exactly along the line
function assistTarget(range, cone) {
    const R = aimRay; let best = null, bs = cone;
    for (let k = -crowd.extra.length; k < crowd.active; k++) {
        const P = personAt(k); if (!P || P.down > 0 || P.hp <= 0 || P.ghost === -1) continue;   // (0.68.0: never the aim pulled onto the friend)
        const vx = P.rx - R.ox, vy = P.y + 1.2 - R.oy, vz = P.rz - R.oz, t = vx * R.dx + vy * R.dy + vz * R.dz;
        if (!(t >= 1 && t <= range + 4)) continue;                       // (0.55.1: written so a NaN place is turned away: one gave the aim's pull a NaN, the 'white fog')
        const ex = vx - R.dx * t, ey = (vy - R.dy * t) * 0.6, ez = vz - R.dz * t, a = Math.sqrt(ex * ex + ey * ey + ez * ez) / t;
        if (!(a < bs)) continue;
        if (sightBlocked(R.ox, R.oy, R.oz, P.rx, P.y + 1.3, P.rz)) continue;
        bs = a; best = P;
    }
    return best;
}

// every person who can be hit: the extra people (police, gangs, mission people; not the player) and the crowd's pool:
// for (let k = -crowd.extra.length; k < crowd.active; k++) { const P = personAt(k); if (!P) continue; ... }
function personAt(k) { const P = k < 0 ? crowd.extra[k + crowd.extra.length] : crowd.list[k]; return P.on && P !== player.P && !P.rider ? P : null; }   // (riders in traffic: not targets yet)
// the best target in front of him: within 35 m (melee 4 m), within 40 degrees of where he faces, alive, in sight;
// threats first (people shooting at him), then the nearest to his aim
let bestP = null, bestS = 1e9, MT = null;
export function pickTarget(range, cone) {
    bestP = null; bestS = 1e9;
    const hx = Math.sin(player.h), hz = Math.cos(player.h), cc = Math.cos(cone);
    for (let k = -crowd.extra.length; k < crowd.active; k++) {
        const P = personAt(k); if (!P || P.down > 0 || P.hp <= 0 || hers(P) || P.ghost === -1) continue;   // (never his own Salma) (0.68.0: nor the friend)
        const dx = P.rx - player.x, dz = P.rz - player.z, d = Math.hypot(dx, dz); if (!(d <= range) || d < 0.3) continue;
        const c = (dx * hx + dz * hz) / d; if (c < cc) continue;
        const s = (1 - c) * 30 + d * 0.15 - (P.threat ? 12 : 0); if (s >= bestS) continue;
        if (d > 3 && sightBlocked(player.x, player.y + 1.5, player.z, P.rx, P.y + 1.3, P.rz)) continue;
        bestS = s; bestP = P;
    }
    return bestP;
}

// one step of the player's fighting. aimHeld (ZL), fire (ZR held), fireHit (ZR pressed), strike (Y pressed), easy (the remote's
// OK: attack with full aim)
export function combatStep(dt, aimHeld, fire, fireHit, strike, easy) {
    const A = arms, W = WEAPONS[A.cur];
    A.cool -= dt;
    if (A.reloadT > 0) { A.reloadT -= dt; if (A.reloadT <= 0) finishReload(); }
    // aiming: a target in front is locked and he turns to it
    A.aim = aimHeld || easy;
    const free = aimRay.on && !easy && !W.melee;
    if (A.aim && free) {
        const lv = ctl.assist, T = assistTarget(W.range, lv ? 0.009 * lv : 0.016);
        player.over = !!T; A.target = lv ? T : null; player.assist = !!A.target;
        // the pull: the aim drawn toward him a little (stronger with the level), so a moving target is easier to follow
        if (A.target) {
            const R = aimRay, vx = T.rx - R.ox, vy = T.y + 1.3 - R.oy, vz = T.rz - R.oz, d = Math.sqrt(vx * vx + vz * vz) || 1;
            let ey = Math.atan2(vx, vz) - Math.atan2(R.dx, R.dz); ey -= Math.round(ey / 6.283185) * 6.283185;
            const ep = Math.atan2(vy, d) - Math.asin(Math.max(-1, Math.min(1, R.dy))), k = dt / focus.scale * 0.05 * lv;   // (0.9.7: the pull in real time in Focus too)
            if (isFinite(ey + ep + k)) { player.camYaw += Math.max(-k, Math.min(k, ey)); player.camPitch -= Math.max(-k, Math.min(k, ep)) * 0.6; }   // (0.55.1: never a NaN into the camera)
        }
    }
    else if (A.aim) {
        if (!A.target || A.target.hp <= 0 || A.target.down > 0 || !A.target.on || Math.hypot(A.target.rx - player.x, A.target.rz - player.z) > (W.melee ? 5 : W.range + 5)) A.target = pickTarget(W.melee ? 4.5 : W.range, easy ? 3.2 : 0.7);
        if (A.target) player.wantH = player.h = Math.atan2(A.target.rx - player.x, A.target.rz - player.z);
    } else A.target = null;
    if (!free) { player.assist = false; player.over = false; }
    const T = A.target;
    fx.marker.on = !!T && !free;
    if (T) { fx.marker.x = T.rx; fx.marker.y = T.y + 2.05; fx.marker.z = T.rz; }
    // an attack under way: strike at its moment
    if (A.act && W.clips) {
        A.actT += dt;
        const ci = A.combo % W.clips.length, c = clipOf(W.clips[ci]);
        if (!A.actHit && A.actT >= A.actDur * (typeof W.hitAt === 'number' ? W.hitAt : W.hitAt[ci])) { A.actHit = true; if (A.act === 3) release(W, T); else melee(W); }
        if (A.actT >= A.actDur) { A.act = 0; player.act = null; if (W.thrown && A.ammo[A.cur] <= 0) { A.have[A.cur] = false; nextWeapon(-1); } }
        else if (c) { player.act = 'fight'; const P = player.P; P.clip = c; P.frame = Math.min(c.n - 1, A.actT / A.actDur * (c.n - 1)); P.w2 = 0; }
    }
    // (0.9.7) a melee strike under way plants him (src/sim/player.js): a short step only toward one just out of reach, else none
    player.strike = A.act === 1 || fightBusy(); if (!player.strike) MT = null;   // (COMBAT.md: his fists' moves plant him too)
    const ST = T || MT;
    if (player.strike && !fightBusy()) { const d = ST ? Math.hypot(ST.rx - player.x, ST.rz - player.z) : 0; player.strikeV = ST && d > W.reach * 0.8 && d < W.reach + 1.2 ? 1.2 : 0; }
    // (COMBAT.md Stage 1) the fists: one button, combo memory, chosen by distance (src/sim/fight/fight.js)
    if (A.cur === 0 && fighter.on) { fistInput(strike || fireHit || (easy && !!T && Math.hypot(T.rx - player.x, T.rz - player.z) < 1.6), T); return; }
    if (A.cool > 0) return;
    if (W.melee || W.thrown) {
        const go = W.melee ? strike || fireHit || (easy && T && Math.hypot(T.rx - player.x, T.rz - player.z) < W.reach + 0.6) : (strike || fireHit || (easy && T)) && A.ammo[A.cur] > 0;
        if (go && !A.act) {
            if (W.melee && !T) { MT = pickTarget(W.reach + 1.2, 0.95); if (MT) player.wantH = player.h = Math.atan2(MT.rx - player.x, MT.rz - player.z); }   // (0.9.7: a strike turns to the one just in front)
            A.act = W.thrown ? 3 : 1; A.actT = 0; A.actHit = false; A.combo++; const ci = A.combo % W.clips.length, c = clipOf(W.clips[ci]);
            A.actDur = (c ? c.n / 30 * 0.8 : 0.6) / (W.spd ? W.spd[ci] : 1); A.cool = W.rate;
        }
        return;
    }
    if (A.reloadT > 0) return;
    if ((W.auto ? fire : fireHit) || (easy && T)) {
        if (A.mag[A.cur] <= 0) { startReload(); return; }
        shoot(W); A.cool = easy && !W.auto ? W.rate * 1.6 : W.rate;
    }
}
function startReload() {
    const A = arms; if (A.ammo[A.cur] <= 0 || A.reloadT > 0) return;
    A.reloadT = WEAPONS[A.cur].reload; player.act = 'fight';
    const c = clipOf('reload'), P = player.P; if (c) { P.clip = c; P.frame = 0; P.w2 = 0; }
}
function finishReload() {
    const A = arms, W = WEAPONS[A.cur], need = W.mag - A.mag[A.cur], take = Math.min(need, A.ammo[A.cur]);
    A.mag[A.cur] += take; A.ammo[A.cur] -= take; player.act = null;
}
export function nextWeapon(d) {
    const A = arms; if (A.ring || A.tied) return;                    // fists only in the ring (0.86.0 tied: a meeting without weapons, src/sim/missions.js)
    const n = ORDER.length; let o = 0; while (o < n && ORDER[o] !== A.cur) o++;
    for (let k = 0; k < n; k++) { o = (o + d + n) % n; if (A.have[ORDER[o]]) break; }
    A.cur = ORDER[o]; A.reloadT = 0; A.act = 0; player.act = null; A.target = null;
}
// a petrol bomb leaves his hand at the top of the throw: toward the locked target, else 18 m ahead (src/sim/fire.js flies it)
function release(W, T) {
    const A = arms, p = player, hx = Math.sin(p.h), hz = Math.cos(p.h);
    A.ammo[A.cur]--;
    let tx, ty, tz;
    if (T) { tx = T.rx; ty = T.y + 0.9; tz = T.rz; }
    else if (aimRay.on) {                                            // where the aim meets the ground (at most its range)
        const R = aimRay, t = R.dy < -0.02 ? Math.min(W.range, (R.oy - p.y) / -R.dy) : W.range;
        tx = R.ox + R.dx * t; ty = p.y; tz = R.oz + R.dz * t;
    }
    else { tx = p.x + hx * 18; ty = p.y; tz = p.z + hz * 18; }
    if (hooks.throwAt) hooks.throwAt(p.x + hx * 0.2 - hz * 0.22, p.y + 1.85, p.z + hz * 0.2 + hx * 0.22, tx, ty, tz);
}
// a shot: from the gun, toward the target's chest (sometimes the head, closer = more often) or straight ahead; the first
// person on the line within 0.45 m is hit, unless a building is in the way first. A shotgun: 8 such lines in a cone, the
// damage of the pellets that hit one person added up (one hit, one spray of blood), less with distance, a hard push.
const HITP = [null, null, null, null], HITD = new Float32Array(4), HITZ = new Uint8Array(4);   // (0.52.0 HITZ: where each was hit, 0 body, 1 legs, 2 an arm)
const HZ = new Uint8Array(1);                                     // (0.52.0) the zone of the hit hurt() is given (set just before it; read once, then 0)
function shoot(W) {
    const A = arms, p = player, T = A.target;
    A.mag[A.cur]--; A.shots++;
    const hx = Math.sin(p.h), hz = Math.cos(p.h), out = W.long ? 0.8 : 0.55, gx = p.x + hx * out - hz * 0.18, gy = p.y + 1.38, gz = p.z + hz * out + hx * 0.18;
    let tx, ty, tz, head = false;
    const free = aimRay.on;
    if (free) {                                                      // along the camera's line: to the point it meets at range, or
        const R = aimRay;                                            // bent onto the assisted target at the height the line passes him
        if (T) { const t = (T.rx - R.ox) * R.dx + (T.y + 1.2 - R.oy) * R.dy + (T.rz - R.oz) * R.dz; tx = T.rx; tz = T.rz; ty = Math.max(T.y + 0.5, Math.min(T.y + 1.72, R.oy + R.dy * t)); }
        else { tx = R.ox + R.dx * (W.range + 6); ty = R.oy + R.dy * (W.range + 6); tz = R.oz + R.dz * (W.range + 6); }
    }
    else if (T) { const d = Math.hypot(T.rx - p.x, T.rz - p.z); head = !W.pellets && Math.random() < Math.max(0.08, 0.35 - d * 0.02); tx = T.rx; ty = T.y + (head ? 1.62 : 1.25); tz = T.rz; }
    else { tx = gx + hx * W.range; ty = gy - 0.15; tz = gz + hz * W.range; }
    // the muzzle flash (bigger for the long guns) and the sound; everyone near runs
    const fl = W.pellets ? 1.6 : W.long ? 1.3 : 1;
    spawnFx(0, gx + hx * 0.15, gy, gz + hz * 0.15, 0, 0, 0, 0.06, 0.22 * fl, 0.32 * fl, 2.4, 1.7, 0.7, 0);
    gunshot(W.id === 'shotgun' || W.id === 'rifle' ? 1 : W.loud || 1, W.id === 'smg' || W.id === 'rifle', W.pitch || 1, W.id);   // (0.10.11: the shotgun's and the rifle's own recordings)
    shakeKick(W.id === 'shotgun' ? 0.045 : W.id === 'rifle' ? 0.011 : W.id === 'smg' ? 0.005 : 0.008, W.id === 'shotgun' ? 0.42 : W.id === 'rifle' ? 0.1 : W.id === 'smg' ? 0.03 : 0.05);   // (the power felt: recoil + shake)
    alarm(p.x, p.z, W.pellets ? 60 : 45); crime(p.x, p.z, 2);
    if (hooks.shot) hooks.shot(gx, gy, gz, tx, ty, tz, A.cur);          // (0.68.0: seen and heard on the friend's device)
    const n = W.pellets || 1, sp = W.spread * (1 + p.speed * 0.25), d0 = Math.hypot(tx - gx, tz - gz) || 1;
    let nh = 0, sparks = 0, headE = false, hitE = false;           // (0.8.7 Focus: a headshot / any hit on an enemy)
    for (let k = 0; k < n; k++) {
        const ax = tx + (Math.random() - 0.5) * sp * d0 * 2, az = tz + (Math.random() - 0.5) * sp * d0 * 2, ay = ty + (Math.random() - 0.5) * sp * d0;
        // who is on the line (the nearest), and is a building before him?
        let hitP = null, hitT = 1;
        const lx = ax - gx, ly = ay - gy, lz = az - gz, l2 = lx * lx + ly * ly + lz * lz;
        for (let j = -crowd.extra.length; j < crowd.active; j++) {
            const P = personAt(j); if (!P || (P.down > 0 && P.hp <= 0) || (P.agent && P.agent.bro)) continue;   // (0.86.0: his shots pass those who fight at his side)
            const cy = P.y + (P.down > 0 ? 0.3 : 1.1), t = Math.max(0, Math.min(1, ((P.rx - gx) * lx + (cy - gy) * ly + (P.rz - gz) * lz) / l2));
            const ex = gx + lx * t - P.rx, ey = gy + ly * t - cy, ez = gz + lz * t - P.rz;
            if (ex * ex + ez * ez < 0.45 * 0.45 && Math.abs(ey) < 0.95 && t < hitT) { hitT = t; hitP = P; }
        }
        const car = carOnLine(gx, gy, gz, lx, ly, lz, hitT), st = car ? LINE[0] : hitT;   // (0.14.0) a vehicle before him: it takes the shot
        const ex = gx + lx * st, ey = gy + ly * st, ez = gz + lz * st;
        if (sightBlocked(gx, gy, gz, ex, ey, ez)) {                     // the wall first: sparks and dust where it struck
            if (sparks < 8) for (let q = 0; q < (n > 1 ? 2 : 5); q++, sparks++) spawnFx(0, HIT[0], HIT[1], HIT[2], (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.25, 0.05, 0.02, 1.8, 1.4, 0.8, 9);
            if (k === 0) ricochet(0.5);
            continue;
        }
        if (car) {                                                      // (sparks off the bodywork, its condition: src/sim/wreck.js)
            if (sparks < 8) for (let q = 0; q < (n > 1 ? 2 : 4); q++, sparks++) spawnFx(0, ex, ey, ez, (Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3, 0.2, 0.045, 0.02, 2.2, 1.7, 1.0, 9);
            carDamage(car, W.dmg * (W.pellets ? 0.45 : 0.4)); if (k === 0) ricochet(0.35);
            continue;
        }
        if (!hitP) continue;
        const hy = gy + ly * hitT - hitP.y, hd = free ? hy > 1.47 && hitP.down <= 0 : hitP === T && head;   // (free aim: the head where the line meets him)
        if (isEnemyP(hitP)) { hitE = true; if (hd && !W.pellets) headE = true; }
        const dd = Math.sqrt(l2) * hitT, dmg = W.dmg * (W.pellets ? Math.max(0.25, 1.3 - dd / W.range) : hd ? 2.6 : 1);
        const sx = gx + lx * hitT - hitP.rx, sz = gz + lz * hitT - hitP.rz, zn = hitP.down > 0 ? 0 : hy < 0.92 ? 1 : hy < 1.5 && sx * sx + sz * sz > 0.21 * 0.21 ? 2 : 0;   // (0.52.0: the legs, below the hips; an arm, wide of the chest)
        let q = 0; while (q < nh && HITP[q] !== hitP) q++;
        if (q < nh) { HITD[q] += dmg; if (zn === 1 || HITZ[q] === 0) HITZ[q] = zn; } else if (nh < 4) { HITP[nh] = hitP; HITD[nh] = dmg; HITZ[nh] = zn; nh++; }
    }
    for (let q = 0; q < nh; q++) { struck(HITP[q]); HZ[0] = HITZ[q]; hurt(HITP[q], HITD[q], gx, gz, true, W.push || 0); HITP[q] = null; }
    focusShot(headE, hitE);
}
// a punch or a swing: everyone within reach in front (60 degrees) is struck
function melee(W) {
    if (W.blade) knifeSound();                                         // (0.10.11: the slash, the owner's recording)
    const p = player, hx = Math.sin(p.h), hz = Math.cos(p.h);
    let any = false, vic = null;
    for (let k = -crowd.extra.length; k < crowd.active; k++) {
        const P = personAt(k); if (!P || P.down > 0 || hers(P)) continue;
        const dx = P.rx - p.x, dz = P.rz - p.z, d = Math.hypot(dx, dz); if (d > W.reach || d < 0.05) continue;
        if ((dx * hx + dz * hz) / d < 0.5) continue;
        struck(P); hurt(P, W.dmg * stats.melee, p.x, p.z, !!W.blade); any = true;   // (0.8.8: stronger with his level)
        if (!vic || !(P.agent && P.agent.sus)) vic = P;                // (0.47.0: the one struck for the police career, a bystander before a suspect)
    }
    if (any) { punch(W.id === 'bat'); if (!arms.ring) { alarm(p.x, p.z, W.blade ? 9 : 25); crime(p.x, p.z, 1, vic); } }   // (0.47.0: vic)
}
// (0.17.16, owner: "she should attack when I attack") the one he is attacking, for his partner (src/sim/agents.js): 15 s
export const mark = { P: null, t: 0 };
export function hers(P) { const A = P && P.agent; return !!(A && A.friend && (A.bro || A.tag.startsWith('gf'))); }   // (0.86.0: nor the story's people at his side)
export function struck(P) { if (!P || hers(P) || P.ghost || (P.agent && (P.agent.role === 0 || P.agent.tag === 'dummy'))) return; mark.P = P; mark.t = 15; }
// damage to a person: falls back (hit), runs; or dies (the body stays a while, blood when allowed)
export function hurt(P, dmg, fx0, fz0, shot, push, burn) {    // (burn: fire, src/sim/fire.js: no blood)
    if (P.ghost) { HZ[0] = 0; if (hooks.ghostHit) hooks.ghostHit(P, dmg, fx0, fz0, shot ? 1 : 0, burn); return; }   // (0.68.0: his enemy or himself, drawn from his messages: his device hurts them)
    if (P.hp === undefined) P.hp = 100;
    if (!shot && P.block > 0 && Math.random() < P.block) { dmg *= 0.2; }   // a boxer's guard (the fight club)
    const zone = HZ[0]; HZ[0] = 0;
    const sub = P.agent && P.agent.sus ? copHit(P, dmg, fx0, fz0, !!shot, zone) : 0;   // (0.52.0) a suspect in the police career: never killed; down and out cold instead (src/sim/cop.js: 1 taken there, 2 already out cold)
    if (!sub) P.hp -= dmg; P.hurtT = 0.4;
    if (P.noDie && P.hp < 1) P.hp = 1;                                 // (0.16.0: his partner is wounded, never killed: src/sim/romance.js takes her out)
    const dx = P.rx - fx0, dz = P.rz - fz0, d = Math.hypot(dx, dz) || 1;
    if (arms.blood && !burn && sub !== 2) for (let k = 0; k < (shot ? 6 : 3); k++) spawnFx(1, P.rx, P.y + 1.2 + Math.random() * 0.3, P.rz, dx / d * 1.5 + (Math.random() - 0.5) * 2, Math.random() * 1.5, dz / d * 1.5 + (Math.random() - 0.5) * 2, 0.5, 0.08, 0.16, 0.45, 0.05, 0.04, 8);
    if (sub) return;
    if (P.hp <= 0) {
        const k = push || (shot ? 1.5 : 3);
        P.down = P.extraLife || 40; P.free = 0; P.fear = 0; P.vx = dx / d * k; P.vz = dz / d * k;
        P.clip = clipOf('die'); P.frame = 0; P.rate = 1.2; P.w2 = 0; P.stand = true; P.speed = 0; P.h = P.rh = Math.atan2(-dx, -dz);
        if (arms.blood && !arms.ring && !burn) spawnFx(2, P.rx + dx / d * 0.9, P.y + 0.02, P.rz + dz / d * 0.9, 0, 0, 0, 40, 0.3, 1.1, 0.42, 0.04, 0.04, 0);
        if (!arms.ring) { if (!arms.byMate) arms.kills++; if (!(P.agent && P.agent.role === 0)) crime(P.rx, P.rz, 3, P); }   // (a knockout in the ring: no pool of blood, no crime; an officer: src/sim/agents.js reports it) (0.47.0: P, the victim)
        if (P.onDeath) P.onDeath(P);
        return;
    }
    if (P.onHurt) { P.onHurt(P, fx0, fz0); return; }                    // the police and the gangs fight back (src/sim/police.js)
    if (shot && !burn && !arms.ring) crime(P.rx, P.rz, 10, P);          // a passer-by shot (0.47.0: P, the victim)
    // a civilian (0.8.2, owner: "make them smarter; they can fight sometimes"): struck with bare fists / a bat by a man on foot, the
    // bold ones (about one in five) hit back (src/main.js makes them a fighter); others back off walking; the rest run, as when shot
    // 0.9.4 (owner: "they do nothing when I hit them and keep walking till they die"): every blow shows (a recoil, the hit clip),
    // the bold still healthy fight back (about 4 in 10), the others cover up a moment or run for it; shot, badly hurt or timid: run
    if (!shot && !burn && !arms.ring && P.brave > 0.62 && P.hp > 35 && hooks.fightBack && hooks.fightBack(P)) { if (hooks.bark) hooks.bark(P, 'angry'); return; }
    if (!P.agent && !burn && !arms.ring && hooks.bark) hooks.bark(P, shot || P.brave < 0.4 ? 'scared' : 'hurt');   // (0.17.16: heard)
    if (!P.agent && !P.seatArr && P.stand !== undefined) { hitStagger(P, dx / d * 2.4, dz / d * 2.4, shot || burn || P.hp < 50 || P.brave < 0.35 ? 1 : (P.brave < 0.5 ? 2 : 1)); return; }
    flee(P, Math.atan2(dx, dz), 2);
}
// a crime (0.8.4: every one queued, src/sim/police.js decides who saw it and what it is worth, CRIMES there): 1 a fight (a
// punch, a swing), 2 a gunshot heard, 3 someone killed, 4 an attack on an officer, 5 an officer killed, 6 a car taken from its
// driver, 7 someone knocked down by his car, 8 a car rammed on purpose, 9 a police car taken, 10 someone shot (wounded),
// 11 someone killed by his car, 12 a parked car stolen
export function crime(x, z, type, victim) {                         // (0.47.0 victim: the person or agent it was done to, when known: an officer's force is excused only on a suspect)
    if (copCrime(type, x, z, victim)) return;                               // (0.40.0) an officer: no wanted level, no witnesses; his record counts it (0.41.0 src/sim/cop.js: force on a suspect is his job; too much and his colleagues hunt him)
    arms.crimes++;
    if (arms.cn >= 16) return;
    const o = arms.cn++ * 3; arms.cq[o] = type; arms.cq[o + 1] = x; arms.cq[o + 2] = z;
}
