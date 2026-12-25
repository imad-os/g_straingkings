// The fight pose builder (COMBAT.md 4.3): for a person in a fight, each drawn frame, a pose built on the CPU into a live row of the
// animation texture (src/world/people.js uploadLive), as the guns and the ragdolls are. Steps:
//   1 the base: his current clip(s) as the GPU would draw them (so blending in and out never pops)
//   2 the hips moved and turned, then the chest (three spine bones), the clavicles, the head: rotations in the parent's frame,
//     carried down the hierarchy (a bone's turn always takes its children with it: the mesh never stretches)
//   3 the fists placed by two-bone IK (a target in a cylinder round his axis, pulled toward the real target by up to TUNE.fitMax),
//     the hands turned to make a fist's line with the forearm
//   4 the feet: each on its locked spot on the ground (world), turned on its ball, the heel lifted; the legs by two-bone IK
//   5 a reaction added (the one hit): the head and the chest snapped by the blow, the body pushed back
//   6 blended with the base by the layer's weight (quaternions: nothing shrinks), into the texture's integers
// Bones: 0 pelvis, 1-3 spine, 4 neck, 5 head, 6-9 left clavicle / upper arm / forearm / hand, 10-13 right, 14-17 left thigh / calf /
// foot / ball, 18-21 right. Model frame: +z forward, +y up, +x his left. No allocation per frame.
import { crowd } from '../../world/people.js';
import { boneNow, liveF } from '../../world/weapons.js';
import { PI_HIP, PI_CHEST, PI_HEAD, PI_L, PI_R, PI_FEET, NP, TUNE, LOWV } from './moves.js';

const NB = 22;
const END = new Int8Array([21, 13, 13, 13, 5, 5, 9, 9, 9, 9, 13, 13, 13, 13, 17, 17, 17, 17, 21, 21, 21, 21]);   // last bone of each subtree
const B = new Float32Array(NB * 12);      // the base pose
const M = new Float32Array(NB * 12);      // the pose being built
const R = new Float32Array(9), Rw = new Float32Array(9), FR = new Float32Array(9), TMP = new Float32Array(9);
const V = new Float32Array(64);           // scratch vectors
const Q1 = new Float32Array(4), Q2 = new Float32Array(4);
const PV = new Float32Array(NP);          // the pose vector this frame
export const poseDbg = { ms: 0, n: 0 };

// ---------------------------------------------------------------- small helpers (all on M unless said)
function jp(A, b, body, o) {             // the joint of bone b (model space) into V[o..o+2]
    const r = crowd.J.rest[body][b], k = b * 12;
    V[o] = A[k] * r[0] + A[k + 1] * r[1] + A[k + 2] * r[2] + A[k + 3];
    V[o + 1] = A[k + 4] * r[0] + A[k + 5] * r[1] + A[k + 6] * r[2] + A[k + 7];
    V[o + 2] = A[k + 8] * r[0] + A[k + 9] * r[1] + A[k + 10] * r[2] + A[k + 11];
}
function rotSub(b0, b1, Rm, px, py, pz) { // turn bones b0..b1 by Rm about the point p
    for (let b = b0; b <= b1; b++) {
        const k = b * 12;
        for (let c = 0; c < 3; c++) {
            const a = M[k + c], e = M[k + 4 + c], d = M[k + 8 + c];
            M[k + c] = Rm[0] * a + Rm[1] * e + Rm[2] * d; M[k + 4 + c] = Rm[3] * a + Rm[4] * e + Rm[5] * d; M[k + 8 + c] = Rm[6] * a + Rm[7] * e + Rm[8] * d;
        }
        const tx = M[k + 3] - px, ty = M[k + 7] - py, tz = M[k + 11] - pz;
        M[k + 3] = Rm[0] * tx + Rm[1] * ty + Rm[2] * tz + px; M[k + 7] = Rm[3] * tx + Rm[4] * ty + Rm[5] * tz + py; M[k + 11] = Rm[6] * tx + Rm[7] * ty + Rm[8] * tz + pz;
    }
}
function moveSub(b0, b1, x, y, z) { for (let b = b0; b <= b1; b++) { const k = b * 12; M[k + 3] += x; M[k + 7] += y; M[k + 11] += z; } }
function euler(out, yaw, pitch, roll) {   // out = Ry(yaw) Rx(pitch) Rz(roll), row-major
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    // Rx Rz
    const a00 = cr, a01 = -sr, a02 = 0, a10 = cp * sr, a11 = cp * cr, a12 = -sp, a20 = sp * sr, a21 = sp * cr, a22 = cp;
    out[0] = cy * a00 + sy * a20; out[1] = cy * a01 + sy * a21; out[2] = cy * a02 + sy * a22;
    out[3] = a10; out[4] = a11; out[5] = a12;
    out[6] = -sy * a00 + cy * a20; out[7] = -sy * a01 + cy * a21; out[8] = -sy * a02 + cy * a22;
}
function frameOf(b, out) {                // the bone's axes (its rotation, unscaled), row-major
    const k = b * 12;
    for (let c = 0; c < 3; c++) {
        const x = M[k + c], y = M[k + 4 + c], z = M[k + 8 + c], l = Math.sqrt(x * x + y * y + z * z) || 1;
        out[c] = x / l; out[3 + c] = y / l; out[6 + c] = z / l;
    }
}
function conj(F, Rl, out) {               // out = F Rl F^T
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) TMP[i * 3 + j] = F[i * 3] * Rl[j] + F[i * 3 + 1] * Rl[3 + j] + F[i * 3 + 2] * Rl[6 + j];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = TMP[i * 3] * F[j * 3] + TMP[i * 3 + 1] * F[j * 3 + 1] + TMP[i * 3 + 2] * F[j * 3 + 2];
}
// turn bone b's subtree by (yaw, pitch, roll) in its parent's frame, about its joint
function turnLocal(b, parent, body, yaw, pitch, roll) {
    if (yaw === 0 && pitch === 0 && roll === 0) return;
    euler(R, yaw, pitch, roll);
    if (parent >= 0) { frameOf(parent, FR); conj(FR, R, Rw); } else for (let i = 0; i < 9; i++) Rw[i] = R[i];
    jp(M, b, body, 0); rotSub(b, END[b], Rw, V[0], V[1], V[2]);
}
// Rw = the rotation taking V[ia] to V[ib] (shortest)
function rotBetween(ia, ib) {
    let ax = V[ia], ay = V[ia + 1], az = V[ia + 2], bx = V[ib], by = V[ib + 1], bz = V[ib + 2];
    let l = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= l; ay /= l; az /= l;
    l = Math.sqrt(bx * bx + by * by + bz * bz) || 1; bx /= l; by /= l; bz /= l;
    let kx = ay * bz - az * by, ky = az * bx - ax * bz, kz = ax * by - ay * bx; const sn = Math.sqrt(kx * kx + ky * ky + kz * kz), cs = ax * bx + ay * by + az * bz;
    if (sn < 1e-6) { Rw[0] = Rw[4] = Rw[8] = 1; Rw[1] = Rw[2] = Rw[3] = Rw[5] = Rw[6] = Rw[7] = 0; return; }
    kx /= sn; ky /= sn; kz /= sn; const t = 1 - cs;
    Rw[0] = cs + kx * kx * t; Rw[1] = kx * ky * t - kz * sn; Rw[2] = kx * kz * t + ky * sn;
    Rw[3] = ky * kx * t + kz * sn; Rw[4] = cs + ky * ky * t; Rw[5] = ky * kz * t - kx * sn;
    Rw[6] = kz * kx * t - ky * sn; Rw[7] = kz * ky * t + kx * sn; Rw[8] = cs + kz * kz * t;
}
// two-bone IK: bones u (upper), l (lower), h (end joint), subtree to e; target V[40..42], pole V[43..45]; the elbow / knee out at V[46..48]
function limbIK(body, u, l, h, e) {
    jp(M, u, body, 0); jp(M, l, body, 3); jp(M, h, body, 6);
    const Sx = V[0], Sy = V[1], Sz = V[2];
    const a = Math.sqrt((V[3] - Sx) * (V[3] - Sx) + (V[4] - Sy) * (V[4] - Sy) + (V[5] - Sz) * (V[5] - Sz));
    const b = Math.sqrt((V[6] - V[3]) * (V[6] - V[3]) + (V[7] - V[4]) * (V[7] - V[4]) + (V[8] - V[5]) * (V[8] - V[5]));
    let dx = V[40] - Sx, dy = V[41] - Sy, dz = V[42] - Sz; const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const d = Math.max(Math.abs(a - b) + 0.01, Math.min((a + b) * 0.995, dl));
    let px = V[43], py = V[44], pz = V[45]; const pd = px * dx + py * dy + pz * dz; px -= dx * pd; py -= dy * pd; pz -= dz * pd;
    const pl = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
    const ca = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), sa = Math.sqrt(1 - ca * ca);
    const Ex = Sx + dx * a * ca + px * a * sa, Ey = Sy + dy * a * ca + py * a * sa, Ez = Sz + dz * a * ca + pz * a * sa;
    V[9] = V[3] - Sx; V[10] = V[4] - Sy; V[11] = V[5] - Sz; V[12] = Ex - Sx; V[13] = Ey - Sy; V[14] = Ez - Sz;
    rotBetween(9, 12); rotSub(u, e, Rw, Sx, Sy, Sz);
    jp(M, h, body, 6);
    V[9] = V[6] - Ex; V[10] = V[7] - Ey; V[11] = V[8] - Ez; V[12] = Sx + dx * d - Ex; V[13] = Sy + dy * d - Ey; V[14] = Sz + dz * d - Ez;
    rotBetween(9, 12); rotSub(l, e, Rw, Ex, Ey, Ez);
    V[46] = Ex; V[47] = Ey; V[48] = Ez;
}
// set bone b's rotation to the frame taking the rest directions (ra = along, rb = back) to (V[ia], V[ib]); its joint stays
function orient(b, body, ia, ib, rax, ray, raz, rbx, rby, rbz) {
    const k = b * 12;
    const sc = Math.sqrt(M[k] * M[k] + M[k + 4] * M[k + 4] + M[k + 8] * M[k + 8]) || 1;
    jp(M, b, body, 30);
    let ax = V[ia], ay = V[ia + 1], az = V[ia + 2]; let l = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= l; ay /= l; az /= l;
    let bx = V[ib], by = V[ib + 1], bz = V[ib + 2]; const e = bx * ax + by * ay + bz * az; bx -= ax * e; by -= ay * e; bz -= az * e;
    l = Math.sqrt(bx * bx + by * by + bz * bz); if (l < 1e-4) { bx = 0; by = 1; bz = 0; l = 1; } bx /= l; by /= l; bz /= l;
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    const qx = ray * rbz - raz * rby, qy = raz * rbx - rax * rbz, qz = rax * rby - ray * rbx;
    // R = [a b c] [ra rb q]^T
    M[k] = (ax * rax + bx * rbx + cx * qx) * sc; M[k + 1] = (ax * ray + bx * rby + cx * qy) * sc; M[k + 2] = (ax * raz + bx * rbz + cx * qz) * sc;
    M[k + 4] = (ay * rax + by * rbx + cy * qx) * sc; M[k + 5] = (ay * ray + by * rby + cy * qy) * sc; M[k + 6] = (ay * raz + by * rbz + cy * qz) * sc;
    M[k + 8] = (az * rax + bz * rbx + cz * qx) * sc; M[k + 9] = (az * ray + bz * rby + cz * qy) * sc; M[k + 10] = (az * raz + bz * rbz + cz * qz) * sc;
    const r = crowd.J.rest[body][b];
    M[k + 3] = V[30] - (M[k] * r[0] + M[k + 1] * r[1] + M[k + 2] * r[2]);
    M[k + 7] = V[31] - (M[k + 4] * r[0] + M[k + 5] * r[1] + M[k + 6] * r[2]);
    M[k + 11] = V[32] - (M[k + 8] * r[0] + M[k + 9] * r[1] + M[k + 10] * r[2]);
}
// a bone's rotation set outright (Rm, row-major, unscaled) with its joint at (jx, jy, jz)
function setBone(b, body, Rm, jx, jy, jz) {
    const k = b * 12, sc = Math.sqrt(M[k] * M[k] + M[k + 4] * M[k + 4] + M[k + 8] * M[k + 8]) || 1, r = crowd.J.rest[body][b];
    for (let i = 0; i < 3; i++) { M[k + i * 4] = Rm[i * 3] * sc; M[k + i * 4 + 1] = Rm[i * 3 + 1] * sc; M[k + i * 4 + 2] = Rm[i * 3 + 2] * sc; }
    M[k + 3] = jx - (M[k] * r[0] + M[k + 1] * r[1] + M[k + 2] * r[2]);
    M[k + 7] = jy - (M[k + 4] * r[0] + M[k + 5] * r[1] + M[k + 6] * r[2]);
    M[k + 11] = jz - (M[k + 8] * r[0] + M[k + 9] * r[1] + M[k + 10] * r[2]);
}
function quatOf(A, k, q) {                 // the unit quaternion of A's rotation at k (scale removed)
    const s = Math.sqrt(A[k] * A[k] + A[k + 4] * A[k + 4] + A[k + 8] * A[k + 8]) || 1;
    const m00 = A[k] / s, m01 = A[k + 1] / s, m02 = A[k + 2] / s, m10 = A[k + 4] / s, m11 = A[k + 5] / s, m12 = A[k + 6] / s, m20 = A[k + 8] / s, m21 = A[k + 9] / s, m22 = A[k + 10] / s;
    const tr = m00 + m11 + m22;
    if (tr > 0) { const S = Math.sqrt(tr + 1) * 2; q[3] = 0.25 * S; q[0] = (m21 - m12) / S; q[1] = (m02 - m20) / S; q[2] = (m10 - m01) / S; }
    else if (m00 > m11 && m00 > m22) { const S = Math.sqrt(1 + m00 - m11 - m22) * 2; q[3] = (m21 - m12) / S; q[0] = 0.25 * S; q[1] = (m01 + m10) / S; q[2] = (m02 + m20) / S; }
    else if (m11 > m22) { const S = Math.sqrt(1 + m11 - m00 - m22) * 2; q[3] = (m02 - m20) / S; q[0] = (m01 + m10) / S; q[1] = 0.25 * S; q[2] = (m12 + m21) / S; }
    else { const S = Math.sqrt(1 + m22 - m00 - m11) * 2; q[3] = (m10 - m01) / S; q[0] = (m02 + m20) / S; q[1] = (m12 + m21) / S; q[2] = 0.25 * S; }
    return s;
}
// M's bone b blended toward the base B by (1 - w): quaternions for the turn, the joint and the scale in a line
function blendBone(b, body, w) {
    if (w >= 0.999) return;
    const k = b * 12;
    jp(B, b, body, 50); jp(M, b, body, 53);
    const s1 = quatOf(B, k, Q1), s2 = quatOf(M, k, Q2);
    let d = Q1[0] * Q2[0] + Q1[1] * Q2[1] + Q1[2] * Q2[2] + Q1[3] * Q2[3]; const sg = d < 0 ? -1 : 1;
    let x = Q1[0] + (Q2[0] * sg - Q1[0]) * w, y = Q1[1] + (Q2[1] * sg - Q1[1]) * w, z = Q1[2] + (Q2[2] * sg - Q1[2]) * w, q = Q1[3] + (Q2[3] * sg - Q1[3]) * w;
    const l = Math.sqrt(x * x + y * y + z * z + q * q) || 1; x /= l; y /= l; z /= l; q /= l;
    const s = s1 + (s2 - s1) * w;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * q); R[2] = 2 * (x * z + y * q);
    R[3] = 2 * (x * y + z * q); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * q);
    R[6] = 2 * (x * z - y * q); R[7] = 2 * (y * z + x * q); R[8] = 1 - 2 * (x * x + y * y);
    for (let i = 0; i < 3; i++) { M[k + i * 4] = R[i * 3] * s; M[k + i * 4 + 1] = R[i * 3 + 1] * s; M[k + i * 4 + 2] = R[i * 3 + 2] * s; }
    const jx = V[50] + (V[53] - V[50]) * w, jy = V[51] + (V[54] - V[51]) * w, jz = V[52] + (V[55] - V[52]) * w, r = crowd.J.rest[body][b];
    M[k + 3] = jx - (M[k] * r[0] + M[k + 1] * r[1] + M[k + 2] * r[2]);
    M[k + 7] = jy - (M[k + 4] * r[0] + M[k + 5] * r[1] + M[k + 6] * r[2]);
    M[k + 11] = jz - (M[k + 8] * r[0] + M[k + 9] * r[1] + M[k + 10] * r[2]);
}
function sampleBase(P) {
    for (let b = 0; b < NB; b++) boneNow(P, b, B, b * 12);            // (0.74.0: with the pose he comes from while it fades, src/world/ease.js)
    for (let i = 0; i < NB * 12; i++) M[i] = B[i];
}

// ---------------------------------------------------------------- the fighter's layer
// world point -> his model space (into V[o..]): P at (rx, y, rz), turned by rh, scaled by sc
function toModel(P, sc, wx, wy, wz, o) {
    const c = Math.cos(P.rh), s = Math.sin(P.rh), x = wx - P.rx, z = wz - P.rz;
    V[o] = (c * x - s * z) / sc; V[o + 1] = (wy - P.y) / sc; V[o + 2] = (s * x + c * z) / sc;
}
function toWorld(P, sc, o, out, oo) {
    const c = Math.cos(P.rh), s = Math.sin(P.rh);
    out[oo] = P.rx + (c * V[o] + s * V[o + 2]) * sc; out[oo + 1] = P.y + V[o + 1] * sc; out[oo + 2] = P.rz + (-s * V[o] + c * V[o + 2]) * sc;
}
export function personScale(P) { return 0.9 + P.col[3] / 255 * 0.2; }

// the curled fist's centre in the rest pose (people.json grip): it sits ~22 degrees below the forearm's line, so the hand is turned to
// put that centre on the line (a straight wrist), not the hand bone. FRS[(body * 2 + side) * 7]: along (3), back (3), length
const FRS = new Float32Array(28); let frOk = false;
function fistRest() {
    const G = crowd.J.grip; if (!G) return false;
    for (let b = 0; b < 2; b++) for (let s = 0; s < 2; s++) {
        const g = G[b][s ? 1 : 0], r = crowd.J.rest[b][s ? 9 : 13], o = (b * 2 + s) * 7;   // s 0: right hand (-x) = grip[0], 1: left
        let ax = g[0] - r[0], ay = g[1] - r[1], az = g[2] - r[2]; const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= l; ay /= l; az /= l;
        let bx = -ay * ax, by = 1 - ay * ay, bz = -ay * az; const bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
        FRS[o] = ax; FRS[o + 1] = ay; FRS[o + 2] = az; FRS[o + 3] = bx / bl; FRS[o + 4] = by / bl; FRS[o + 5] = bz / bl; FRS[o + 6] = l;
    }
    return true;
}
// the fist's target (model) from the pose vector: cylinder (angle, radius, height) at PV[o]
function fistTarget(o, low, oo) {
    const a = PV[o], r = PV[o + 1], h = PV[o + 2] + low * LOWV.fistY;
    V[oo] = r * Math.sin(a); V[oo + 1] = h; V[oo + 2] = r * Math.cos(a);
}
// a vector (out, up, fwd) at the fist's angle into model space; side: +1 left hand, -1 right
function sideVec(a, side, out, up, fwd, oo) {
    const sa = Math.sin(a), ca = Math.cos(a);
    V[oo] = ca * out * side + sa * fwd; V[oo + 1] = up; V[oo + 2] = -sa * out * side + ca * fwd;
}
// build the fighter F's pose for P (fight.js evaluates F's pose vector into PV through evalPose)
export function buildFighter(P, F, evalPose, react) {
    const body = P.body, sc = personScale(P);
    sampleBase(P);
    evalPose(F, PV);
    const wl = F.legW, low = F.lowW;
    // 2 hips (scaled by the legs' weight: walking in guard, the legs and the pelvis stay the walk's)
    jp(M, 0, body, 0);
    const hx = PV[PI_HIP], hy = PV[PI_HIP + 1] + low * LOWV.hipY, hz = PV[PI_HIP + 2] + low * LOWV.hipZ;
    turnLocal(0, -1, body, PV[PI_HIP + 3] * wl, (PV[PI_HIP + 4] + low * LOWV.hipP) * wl, PV[PI_HIP + 5] * wl);
    moveSub(0, 21, hx * wl, hy * wl, hz * wl);
    // chest (the spine), the walk's own sway kept underneath
    const cy = PV[PI_CHEST], cp = PV[PI_CHEST + 1] + low * LOWV.chestP, cr = PV[PI_CHEST + 2];
    turnLocal(1, 0, body, cy * 0.3, cp * 0.3, cr * 0.3);
    turnLocal(2, 1, body, cy * 0.35, cp * 0.35, cr * 0.35);
    turnLocal(3, 2, body, cy * 0.35, cp * 0.35, cr * 0.35);
    // clavicles: forward (protraction) and up
    turnLocal(6, 3, body, -PV[PI_L + 9], 0, PV[PI_L + 10]);
    turnLocal(10, 3, body, PV[PI_R + 9], 0, -PV[PI_R + 10]);
    // head: neck 40 %, head 60 %
    turnLocal(4, 3, body, PV[PI_HEAD] * 0.4, PV[PI_HEAD + 1] * 0.4, PV[PI_HEAD + 2] * 0.4);
    turnLocal(5, 4, body, PV[PI_HEAD] * 0.6, PV[PI_HEAD + 1] * 0.6, PV[PI_HEAD + 2] * 0.6);
    // 3 the fists
    for (let s = 0; s < 2; s++) {
        const o = s ? PI_R : PI_L, side = s ? -1 : 1, u = s ? 11 : 7;
        fistTarget(o, F.side === s ? low : 0, 20);
        // pulled toward the real target (the one this move is aimed at), by up to fitMax, only for the striking hand
        if (F.side === s && F.fitW > 0 && F.aimOn) {
            toModel(P, sc, F.aim[0], F.aim[1], F.aim[2], 23);
            let ex = V[23] - V[20], ey = V[24] - V[21], ez = V[25] - V[22]; const el = Math.sqrt(ex * ex + ey * ey + ez * ez), mx = TUNE.fitMax / sc;
            if (el > mx) { ex *= mx / el; ey *= mx / el; ez *= mx / el; }
            V[20] += ex * F.fitW; V[21] += ey * F.fitW; V[22] += ez * F.fitW;
        }
        jp(M, u, body, 26);                                       // the shoulder
        let dx = V[20] - V[26], dy = V[21] - V[27], dz = V[22] - V[28]; const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        if (!frOk) frOk = fistRest();
        const fo = ((body & 1) * 2 + (s ? 0 : 1)) * 7, fl = frOk ? FRS[fo + 6] : 0.085;
        V[40] = V[20] - dx / dl * fl; V[41] = V[21] - dy / dl * fl; V[42] = V[22] - dz / dl * fl;   // the wrist: the fist's length behind the fist
        sideVec(PV[o], side, PV[o + 3], PV[o + 4], PV[o + 5], 43);
        limbIK(body, u, u + 1, u + 2, u + 2);
        // the hand in line with the forearm, the back of the hand where the pose says
        jp(M, u + 2, body, 56); V[34] = V[56] - V[46]; V[35] = V[57] - V[47]; V[36] = V[58] - V[48];
        sideVec(PV[o], side, PV[o + 6], PV[o + 7], PV[o + 8], 37);
        if (frOk) orient(u + 2, body, 34, 37, FRS[fo], FRS[fo + 1], FRS[fo + 2], FRS[fo + 3], FRS[fo + 4], FRS[fo + 5]);   // (the fist's centre on the forearm's line)
        else orient(u + 2, body, 34, 37, side, 0, 0, 0, 1, 0);
        // the fist's centre for the hit test and the overlay (world)
        let ax = V[34], ay = V[35], az = V[36]; const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
        V[60] = V[56] + ax / al * fl; V[61] = V[57] + ay / al * fl; V[62] = V[58] + az / al * fl;
        toWorld(P, sc, 60, F.fist, s * 3);
    }
    // 4 the feet on their locked spots (lead = left)
    for (let s = 0; s < 2; s++) {
        const th = s ? 18 : 14, yawK = PV[PI_FEET + s * 2] + (F.lockH - P.rh), lift = PV[PI_FEET + s * 2 + 1];
        const r = crowd.J.rest[body], ra = r[th + 2], rb = r[th + 3];
        toModel(P, sc, F.ball[s * 2], P.y, F.ball[s * 2 + 1], 20);
        V[21] = rb[1];                                            // on the ground (model: the ball's rest height)
        // the foot's turn: yaw on the ball, the heel lifted
        euler(FR, yawK, lift, 0);
        const ox = ra[0] - rb[0], oy = ra[1] - rb[1], oz = ra[2] - rb[2];
        V[40] = V[20] + FR[0] * ox + FR[1] * oy + FR[2] * oz; V[41] = V[21] + FR[3] * ox + FR[4] * oy + FR[5] * oz; V[42] = V[22] + FR[6] * ox + FR[7] * oy + FR[8] * oz;
        const sy = Math.sin(yawK), cy2 = Math.cos(yawK), out = s ? -0.18 : 0.18;
        V[43] = sy + cy2 * out; V[44] = 0.1; V[45] = cy2 - sy * out;   // the knee: ahead along the foot, a little out
        limbIK(body, th, th + 1, th + 2, th + 3);
        setBone(th + 2, body, FR, V[40], V[41], V[42]);
        euler(R, yawK, 0, 0); setBone(th + 3, body, R, V[20], V[21], V[22]);
    }
    if (react) addReact(P, react, body, sc);
    // 6 blend: legs and pelvis by w x legs, the rest by w
    const w = F.w;
    for (let b = 0; b < NB; b++) blendBone(b, body, b === 0 || b >= 14 ? w * wl : w);
    // the fist's world points blended too (overlay only): left as built
}
// 5 a reaction (the one hit): R = { def, k, lx, lz, env } (env 0..1 already computed)
function addReact(P, X, body, sc) {
    const D = X.def, e = X.env * X.k; if (e < 0.001) return;
    const back = -X.lz, side = X.lx, d2r = Math.PI / 180;
    const hp = (-D.head[0] * back) * d2r * e, hr = (-D.head[1] * side) * d2r * e, hy = (D.head[2] * side) * d2r * e;
    const cp = (-D.chest[0] * back + D.fold) * d2r * e, cr = (-D.chest[1] * side) * d2r * e, cy = (D.chest[2] * side) * d2r * e;
    turnLocal(2, 1, body, cy * 0.5, cp * 0.5, cr * 0.5);
    turnLocal(3, 2, body, cy * 0.5, cp * 0.5, cr * 0.5);
    turnLocal(4, 3, body, hy * 0.4, hp * 0.4, hr * 0.4);
    turnLocal(5, 4, body, hy * 0.6, hp * 0.6, hr * 0.6);
    const bk = D.back / 100 * e / sc; moveSub(0, 21, X.lx * bk, 0, X.lz * bk);
}
// (0.74.0) his clips alone, for a pose still fading in from a snapshot (src/world/ease.js)
export function buildNow(P) { sampleBase(P); }
// a victim's reaction alone (no fight layer): his own clip + the reaction
export function buildReact(P, X) {
    sampleBase(P);
    addReact(P, X, P.body, personScale(P));
}
// (0.25.0, owner 2026-12-07: "swimming feature please") in the water: k 0 treading water upright, 1 a crawl lying flat; ph the
// stroke (0..1). His idle pose with the arms and legs turned about their joints, then the whole body tipped forward at the hips.
export function buildSwim(P, ph, k) {
    const body = P.body, t = ph * 6.283185, c = 1 - k;
    sampleBase(P);
    for (let s = 0; s < 2; s++) {
        const up = s ? 11 : 7, low = up + 1, sg = s ? -1 : 1, a = t + s * 3.14159;
        // the crawl: each arm round at the shoulder, forward over the water and back under it; treading: out to the sides, sculling
        const wheel = (a % 6.283185) * k;                               // (0.39.0, owner: the stroke went backwards: forward over the water now)
        turnLocal(up, up - 1, body, sg * c * 0.5 * Math.sin(t * 2), wheel - c * 0.5, sg * (c * (1.05 + 0.15 * Math.sin(t * 2)) + k * 0.12));
        turnLocal(low, up, body, 0, -0.35 - c * 0.45, 0);
        const th = s ? 18 : 14;
        turnLocal(th, 0, body, 0, Math.sin(a * (1 + k * 2)) * (0.18 + 0.22 * k) - c * 0.35, sg * c * 0.2);
        turnLocal(th + 1, th, body, 0, c * (0.75 + 0.35 * Math.sin(a)) + k * 0.2, 0);
    }
    turnLocal(4, 3, body, 0, -0.55 * k, 0); turnLocal(5, 4, body, Math.sin(t) * 0.18 * k, -0.45 * k, 0);   // his face out of the water
    jp(M, 0, body, 0); euler(Rw, 0, 0.12 + 1.15 * k, Math.sin(t) * 0.16 * k); rotSub(0, 21, Rw, V[0], V[1], V[2]);
}
// (0.87.0) on a rope ladder: hand over hand, the opposite foot up with each hand; ph 0..1 = two rungs
export function buildClimb(P, ph) {
    const body = P.body, t = ph * 6.283185;
    sampleBase(P);
    for (let s = 0; s < 2; s++) {
        const up = s ? 11 : 7, low = up + 1, th = s ? 18 : 14, sg = s ? -1 : 1, k = 0.5 + 0.5 * Math.sin(t + s * 3.14159), q = 1 - k;      // k: this hand up, q: this foot up
        turnLocal(up, up - 1, body, 0, -1.75 - 0.85 * k, sg * 0.1); turnLocal(low, up, body, 0, -1.15 + 0.75 * k, 0);
        turnLocal(th, 0, body, 0, -0.35 - 0.85 * q, sg * 0.08); turnLocal(th + 1, th, body, 0, 0.45 + 1.05 * q, 0);
    }
    turnLocal(4, 3, body, 0, -0.22, 0); turnLocal(5, 4, body, 0, -0.2, 0);                     // looking up to the rail
    jp(M, 0, body, 0); euler(Rw, 0, 0.1, Math.sin(t) * 0.05); rotSub(0, 21, Rw, V[0], V[1], V[2]);
}
// (0.52.0) in handcuffs: his arms behind his back (src/sim/arrest.js), kl / kr how far each (left, right) has gone there (0..1), over
// whatever clip he plays: standing, walking. The wrists meet over the small of his back, the elbows out and back, the hands' backs
// to each other; where the wrists are goes into WRISTS (world: left x y z, right x y z), for the officer's hands
export const WRISTS = new Float32Array(6);
const HU = new Float32Array(6);
export function buildCuffed(P, kl, kr) {
    const body = P.body, sc = personScale(P), km = Math.max(kl, kr);
    sampleBase(P); if (!frOk) frOk = fistRest();
    turnLocal(2, 1, body, 0, 0.05 * km, 0); turnLocal(4, 3, body, 0, 0.12 * km, 0); turnLocal(5, 4, body, 0, 0.16 * km, 0);   // (his head down a little)
    turnLocal(6, 3, body, 0.22 * kl, 0, 0); turnLocal(10, 3, body, -0.22 * kr, 0, 0);                                        // (the shoulders drawn back)
    jp(M, 0, body, 29); const bx = V[29], by = V[30], bz = V[31];
    for (let s = 0; s < 2; s++) {
        const k = s ? kr : kl, sd = s ? -1 : 1, u = s ? 11 : 7, o = s * 3;
        jp(M, u + 2, body, 20);
        if (k > 0.001) {
            jp(M, u, body, 23); jp(M, u + 1, body, 26);
            // the elbow's side now, and where it ends up: out and back
            const mx = V[26] - (V[23] + V[20]) * 0.5, my = V[27] - (V[24] + V[21]) * 0.5, mz = V[28] - (V[25] + V[22]) * 0.5, ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
            V[43] = mx / ml * (1 - k) + sd * 0.8 * k; V[44] = my / ml * (1 - k) + 0.1 * k; V[45] = mz / ml * (1 - k) - 0.75 * k;
            const arc = Math.sin(k * 3.14159) * 0.16;                   // (round his side, not through him)
            V[40] = V[20] + (bx + sd * 0.062 - V[20]) * k + sd * arc; V[41] = V[21] + (by + 0.045 - V[21]) * k; V[42] = V[22] + (bz - 0.185 - V[22]) * k;
            // the hand as it is, for the turn
            const fo = ((body & 1) * 2 + (s ? 0 : 1)) * 7;
            limbIK(body, u, u + 1, u + 2, u + 2);
            if (frOk) {
                frameOf(u + 2, FR);
                for (let i = 0; i < 3; i++) { HU[i] = FR[i * 3] * FRS[fo] + FR[i * 3 + 1] * FRS[fo + 1] + FR[i * 3 + 2] * FRS[fo + 2]; HU[3 + i] = FR[i * 3] * FRS[fo + 3] + FR[i * 3 + 1] * FRS[fo + 4] + FR[i * 3 + 2] * FRS[fo + 5]; }
                V[34] = HU[0] * (1 - k) - sd * 0.42 * k; V[35] = HU[1] * (1 - k) - 0.9 * k; V[36] = HU[2] * (1 - k) - 0.12 * k;
                V[37] = HU[3] * (1 - k) - sd * 0.35 * k; V[38] = HU[4] * (1 - k) + 0.1 * k; V[39] = HU[5] * (1 - k) - 0.9 * k;
                orient(u + 2, body, 34, 37, FRS[fo], FRS[fo + 1], FRS[fo + 2], FRS[fo + 3], FRS[fo + 4], FRS[fo + 5]);
            }
            jp(M, u + 2, body, 20);
        }
        toWorld(P, sc, 20, WRISTS, o);
    }
}
// (0.52.0) the officer's hands on the one before him: each wrist eased to a hand's length short of its world point (T: left x y z,
// right x y z), his chest and head bent to it
export function buildReach(P, kl, kr, T) {
    const body = P.body, sc = personScale(P), km = Math.max(kl, kr);
    sampleBase(P); if (!frOk) frOk = fistRest();
    turnLocal(1, 0, body, 0, 0.1 * km, 0); turnLocal(2, 1, body, 0, 0.1 * km, 0); turnLocal(4, 3, body, 0, 0.14 * km, 0); turnLocal(5, 4, body, 0, 0.16 * km, 0);
    for (let s = 0; s < 2; s++) {
        const k = s ? kr : kl; if (k < 0.001) continue; const sd = s ? -1 : 1, u = s ? 11 : 7, o = s * 3, fo = ((body & 1) * 2 + (s ? 0 : 1)) * 7;
        toModel(P, sc, T[o], T[o + 1], T[o + 2], 20); jp(M, u, body, 23); jp(M, u + 2, body, 26); jp(M, u + 1, body, 50);
        let dx = V[20] - V[23], dy = V[21] - V[24], dz = V[22] - V[25]; const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, fl = 0.085; dx /= dl; dy /= dl; dz /= dl;
        V[40] = V[26] + (V[20] + sd * 0.015 - dx * fl - V[26]) * k; V[41] = V[27] + (V[21] - dy * fl + 0.015 - V[27]) * k; V[42] = V[28] + (V[22] - dz * fl - V[28]) * k;
        const mx = V[50] - (V[23] + V[26]) * 0.5, my = V[51] - (V[24] + V[27]) * 0.5, mz = V[52] - (V[25] + V[28]) * 0.5, ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
        V[43] = mx / ml * (1 - k) + sd * 0.55 * k; V[44] = my / ml * (1 - k) - 0.8 * k; V[45] = mz / ml * (1 - k) - 0.2 * k;
        limbIK(body, u, u + 1, u + 2, u + 2);
        if (frOk) {
            frameOf(u + 2, FR);
            for (let i = 0; i < 3; i++) { HU[i] = FR[i * 3] * FRS[fo] + FR[i * 3 + 1] * FRS[fo + 1] + FR[i * 3 + 2] * FRS[fo + 2]; HU[3 + i] = FR[i * 3] * FRS[fo + 3] + FR[i * 3 + 1] * FRS[fo + 4] + FR[i * 3 + 2] * FRS[fo + 5]; }
            V[34] = HU[0] * (1 - k) + dx * k; V[35] = HU[1] * (1 - k) + dy * k; V[36] = HU[2] * (1 - k) + dz * k;
            V[37] = HU[3] * (1 - k) + sd * 0.75 * k; V[38] = HU[4] * (1 - k) + 0.65 * k; V[39] = HU[5] * (1 - k);   // (palms in, thumbs up)
            orient(u + 2, body, 34, 37, FRS[fo], FRS[fo + 1], FRS[fo + 2], FRS[fo + 3], FRS[fo + 4], FRS[fo + 5]);
        }
    }
}
// the pose into live row `slot` (floats for the hands' things: src/world/weapons.js; integers for the GPU)
export function writeRow(P, slot) {
    const L = liveF, o = slot * NB * 12;
    for (let i = 0; i < NB * 12; i++) L[o + i] = M[i];
    const A = crowd.J.anim, D = crowd.live, W = A.width;
    for (let bn = 0; bn < NB; bn++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const v = M[bn * 12 + r * 4 + c] * (c === 3 ? 32767 / 4 : 32767);
        D[(slot * W + bn * 3 + r) * 4 + c] = v > 32767 ? 32767 : v < -32767 ? -32767 : Math.round(v);
    }
    P.live = slot;
}
