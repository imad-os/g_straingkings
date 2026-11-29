// Weapons in hands (Phase 2, Phase 3 0.5.0; DESIGN.md 16b: nothing cheap): a bat, a pistol, an SMG, a knife, a pump shotgun,
// an assault rifle and a petrol bomb, modelled here in the cars' vertex format (smooth lofted and swept shapes, the helpers of
// src/world/bike.js) and drawn with the cars' shader (one instanced mesh each; parts: 2 polished steel, 3 wood / polymer /
// rubber by vertex colour, 9 tinted glass, 10 blued gun metal). Original shapes, no real makes. Each is placed at the right
// hand of whoever holds one: the hand bone's pose comes from the same baked animation the GPU skins with (crowd.animI: the
// two clips blended as in PEOPLE_VS), turned and scaled like the person. The weapon's frame in the hand is set from the 'aim'
// pose: there the gun points straight ahead. No allocation per frame.
import { Builder } from '../engine/gl.js';
import { crowd, clipOf } from './people.js';
import { loft, tube, grid } from './bike.js';

export const WEAPON_MESH = ['bat', 'pistol', 'smg', 'knife', 'shotgun', 'rifle', 'molotov'];   // mesh index by weapon id - 1 (fists: none)
const GUN = [40, 42, 46], STEEL = [150, 152, 158], GRIP = [26, 24, 22], WOOD = [138, 88, 50], DWOOD = [96, 58, 32], TAPE = [30, 30, 32],
    POLY = [34, 34, 33], RUBBER = [22, 22, 22], GLASS = [70, 92, 46], RAG = [196, 184, 156], SOOT = [70, 62, 52];
// a body swept along a path with rounded sections: half sizes a (along u: the first axis, from the hint u0 kept square to the
// path) and c (across), per point or one number; p the roundness (2 round, 1 a diamond, 4+ boxy)
function sweep(b, pts, a, c, p, n, col, pt, ao, caps, u0) {
    const P = []; let ux = u0[0], uy = u0[1], uz = u0[2]; const e = 2 / p;
    for (let i = 0; i < pts.length; i++) {
        const q0 = pts[Math.max(0, i - 1)], q1 = pts[Math.min(pts.length - 1, i + 1)];
        let tx = q1[0] - q0[0], ty = q1[1] - q0[1], tz = q1[2] - q0[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        const d = ux * tx + uy * ty + uz * tz; ux -= tx * d; uy -= ty * d; uz -= tz * d; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, ra = Array.isArray(a) ? a[i] : a, rc = Array.isArray(c) ? c[i] : c, ring = [];
        for (let k = 0; k < n; k++) {
            const an = k / n * 6.2832, co = Math.cos(an), si = Math.sin(an), A = Math.sign(co) * Math.pow(Math.abs(co), e) * ra, C = Math.sign(si) * Math.pow(Math.abs(si), e) * rc;
            ring.push([pts[i][0] + ux * A + vx * C, pts[i][1] + uy * A + vy * C, pts[i][2] + uz * A + vz * C]);
        }
        P.push(ring);
    }
    grid(b, P, n, col, pt, ao, true, caps);
}
const Z = [0, 0, 1];
// the meshes: the grip at the origin (the top of a pistol grip, the wrist of a stock, the middle of a handle), the barrel / blade
// along +z, up +y. Loft sections: [z, centre y, half height, half width, roundness]
export function buildWeapon(kind) {
    const b = new Builder(2048);
    if (kind === 'pistol') {                                        // a 9 mm: a squared slide over a polymer frame
        loft(b, [[-0.045, 0.03, 0.017, 0.0135, 5], [0.148, 0.03, 0.017, 0.0135, 5], [0.152, 0.03, 0.015, 0.012, 4]], 12, GUN, 10, 235, true);
        loft(b, [[-0.035, 0.006, 0.009, 0.012, 4], [0.12, 0.006, 0.009, 0.012, 4]], 10, POLY, 3, 225, true);
        sweep(b, [[0, 0.004, -0.018], [0, -0.05, -0.03], [0, -0.1, -0.044]], [0.026, 0.027, 0.025], 0.0135, 4, 12, POLY, 3, 220, true, Z);
        tube(b, [[0, 0.0, 0.02], [0, -0.018, 0.026], [0, -0.022, 0.05], [0, -0.004, 0.075]], 0.0035, 5, POLY, 3, 220, false);
        loft(b, [[0.142, 0.042, 0.004, 0.0025, 3], [0.15, 0.042, 0.004, 0.0025, 3]], 6, GUN, 10, 230, true);         // the front sight
    } else if (kind === 'smg') {                                    // a compact SMG: a long receiver, a short barrel, a straight magazine, a folded wire stock
        loft(b, [[-0.1, 0.035, 0.03, 0.019, 5], [0.19, 0.035, 0.03, 0.019, 5], [0.2, 0.035, 0.026, 0.017, 4]], 12, GUN, 10, 235, true);
        tube(b, [[0, 0.04, 0.2], [0, 0.04, 0.3]], 0.0095, 10, GUN, 10, 235, true);
        sweep(b, [[0, 0.005, 0.07], [0, -0.17, 0.075]], 0.017, 0.0125, 5, 10, POLY, 3, 215, true, Z);   // the magazine (in the grip's front)
        sweep(b, [[0, 0.005, 0.0], [0, -0.05, -0.012], [0, -0.095, -0.026]], 0.022, 0.013, 4, 12, POLY, 3, 220, true, Z);
        tube(b, [[0.016, 0.03, -0.1], [0.016, 0.02, -0.3], [-0.016, 0.02, -0.3], [-0.016, 0.03, -0.1]], 0.0045, 5, GUN, 10, 225, false);
    } else if (kind === 'knife') {                                  // a fixed blade: a black grooved handle, a steel guard, a clip-point blade
        loft(b, [[-0.068, 0, 0.011, 0.0095, 3], [-0.058, 0, 0.0145, 0.011, 3], [-0.025, 0, 0.0125, 0.0105, 3], [0.005, 0, 0.0145, 0.011, 3], [0.042, 0, 0.0125, 0.01, 3]], 12, GRIP, 3, 225, true);
        loft(b, [[0.042, 0.001, 0.023, 0.011, 4], [0.05, 0.001, 0.023, 0.011, 4]], 10, STEEL, 2, 235, true);
        loft(b, [[0.05, 0.003, 0.015, 0.0028, 1.3], [0.13, 0.003, 0.0155, 0.0025, 1.3], [0.185, 0.006, 0.0125, 0.0021, 1.3], [0.217, 0.009, 0.0075, 0.0016, 1.3], [0.236, 0.012, 0.0012, 0.0008, 1.3]], 8, STEEL, 2, 240, true);
    } else if (kind === 'shotgun') {                                // a pump shotgun: a wooden stock and pump, a long barrel over its tube magazine
        loft(b, [[-0.4, -0.034, 0.057, 0.021, 3], [-0.3, -0.022, 0.05, 0.02, 2.6], [-0.16, -0.006, 0.036, 0.018, 2.6], [-0.05, 0.003, 0.022, 0.016, 2.6], [0.002, 0.008, 0.02, 0.016, 2.6]], 14, WOOD, 3, 225, true);
        loft(b, [[-0.424, -0.035, 0.059, 0.022, 3], [-0.4, -0.034, 0.058, 0.0215, 3]], 14, RUBBER, 3, 210, true);   // the recoil pad
        loft(b, [[-0.006, 0.046, 0.031, 0.0175, 5], [0.19, 0.046, 0.031, 0.0175, 5]], 12, GUN, 10, 235, true);      // the receiver
        tube(b, [[0, 0.016, -0.004], [0, -0.01, 0.006], [0, -0.016, 0.036], [0, 0.016, 0.056]], 0.0035, 5, GUN, 10, 225, false);   // the trigger guard
        tube(b, [[0, 0.065, 0.19], [0, 0.065, 0.74]], 0.0115, 12, GUN, 10, 235, true);
        tube(b, [[0, 0.034, 0.19], [0, 0.034, 0.665]], 0.0105, 10, GUN, 10, 230, true);
        loft(b, [[0.3, 0.039, 0.019, 0.02, 2.4], [0.308, 0.039, 0.0225, 0.0235, 2.4], [0.472, 0.039, 0.0225, 0.0235, 2.4], [0.48, 0.039, 0.019, 0.02, 2.4]], 14, DWOOD, 3, 225, true);   // the pump
        loft(b, [[0.726, 0.079, 0.0035, 0.003, 2], [0.734, 0.079, 0.0035, 0.003, 2]], 6, STEEL, 2, 240, true);      // the bead
    } else if (kind === 'rifle') {                                  // an assault rifle: polymer furniture, a ribbed handguard, a curved magazine
        sweep(b, [[0, 0.012, 0.012], [0, -0.04, -0.002], [0, -0.1, -0.022]], [0.017, 0.018, 0.016], [0.012, 0.012, 0.0115], 3, 12, POLY, 3, 220, true, Z);   // the pistol grip
        loft(b, [[-0.1, 0.049, 0.036, 0.018, 5], [0.205, 0.049, 0.036, 0.018, 5]], 12, GUN, 10, 235, true);         // the receiver
        loft(b, [[-0.08, 0.089, 0.0055, 0.011, 6], [0.43, 0.089, 0.0055, 0.011, 6]], 8, GUN, 10, 230, true);       // the top rail
        const hg = []; for (let k = 0; k <= 8; k++) { const z = 0.205 + k * 0.03; hg.push([z, 0.053, k % 2 ? 0.031 : 0.0285, k % 2 ? 0.0235 : 0.0215, 3.2]); }
        loft(b, hg, 14, POLY, 3, 220, true);                                                                        // the handguard, ribbed
        tube(b, [[0, 0.058, 0.445], [0, 0.058, 0.665]], 0.0085, 10, GUN, 10, 235, true);
        tube(b, [[0, 0.058, 0.665], [0, 0.058, 0.725]], 0.0128, 10, GUN, 10, 235, true);                           // the muzzle brake
        loft(b, [[0.43, 0.095, 0.022, 0.006, 4], [0.445, 0.095, 0.022, 0.006, 4]], 6, GUN, 10, 230, true);         // the front sight
        sweep(b, [[0, 0.02, 0.105], [0, -0.06, 0.118], [0, -0.13, 0.142], [0, -0.19, 0.178]], 0.034, 0.0125, 4, 12, POLY, 3, 215, true, Z);   // the magazine
        tube(b, [[0, 0.014, 0.0], [0, -0.012, 0.012], [0, -0.016, 0.048], [0, 0.014, 0.07]], 0.0035, 5, GUN, 10, 225, false);
        loft(b, [[-0.425, 0.026, 0.06, 0.0205, 3.5], [-0.41, 0.027, 0.059, 0.02, 3.5], [-0.3, 0.038, 0.046, 0.019, 3], [-0.18, 0.046, 0.036, 0.018, 3], [-0.1, 0.049, 0.033, 0.0175, 3]], 14, POLY, 3, 220, true);   // the stock
    } else if (kind === 'molotov') {                                // a petrol bomb: a brown-green bottle held round its body, a rag stuffed in its neck
        loft(b, [[-0.088, 0, 0.03, 0.03, 2], [-0.082, 0, 0.0345, 0.0345, 2], [0.058, 0, 0.0345, 0.0345, 2], [0.084, 0, 0.027, 0.027, 2], [0.104, 0, 0.0135, 0.0135, 2], [0.15, 0, 0.0108, 0.0108, 2], [0.153, 0, 0.0125, 0.0125, 2], [0.16, 0, 0.012, 0.012, 2]], 14, GLASS, 9, 235, true);
        tube(b, [[0, 0, 0.15], [0.002, 0.003, 0.172], [-0.004, 0.002, 0.19], [0.006, -0.004, 0.205], [0.012, -0.012, 0.215]], [0.0095, 0.0145, 0.013, 0.01, 0.005], 8, RAG, 3, 220, true);
        tube(b, [[0, 0.004, 0.185], [0.012, 0.016, 0.198], [0.02, 0.02, 0.218]], [0.008, 0.006, 0.003], 6, SOOT, 3, 210, true);   // a scorched flap
    } else {                                                          // the bat: round, a knob, a taped handle, the barrel swelling out
        loft(b, [[-0.078, 0, 0.02, 0.02, 2], [-0.066, 0, 0.022, 0.022, 2], [-0.058, 0, 0.0145, 0.0145, 2], [0.2, 0, 0.0165, 0.0165, 2]], 12, TAPE, 3, 220, true);
        loft(b, [[0.2, 0, 0.0165, 0.0165, 2], [0.38, 0, 0.025, 0.025, 2], [0.6, 0, 0.0325, 0.0325, 2], [0.78, 0, 0.034, 0.034, 2], [0.796, 0, 0.03, 0.03, 2], [0.8, 0, 0.02, 0.02, 2]], 14, WOOD, 3, 230, true);
    }
    return b;
}
// where the business end is, along +z from the grip (the muzzle; the molotov's rag): for flashes and the flame
export const WEAPON_TIP = [0.8, 0.152, 0.3, 0.236, 0.74, 0.725, 0.215];

// ---------------------------------------------------------------- the right hand's pose
const HAND = 13;                                             // hand_r in layout.bones
const MA = new Float32Array(12), MB = new Float32Array(12), REST = new Float32Array(6), PALM = new Float32Array(3);
let ready = false;
function boneRow(clip, frame, body, out) {                    // the bone's 3x4 matrix at this frame (as PEOPLE_VS reads it)
    const A = crowd.J.anim, W = A.width, I = crowd.animI, n = clip.n;
    const f0 = Math.floor(frame), f = frame - f0; let f1 = f0 + 1; if (f1 >= n) f1 = clip.loop ? 0 : n - 1;
    const b0 = clip.row + body * A.rows, r0 = b0 + Math.min(n - 1, f0), r1 = b0 + f1;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const o0 = (r0 * W + HAND * 3 + r) * 4 + c, o1 = (r1 * W + HAND * 3 + r) * 4 + c, k = c === 3 ? 4 / 32767 : 1 / 32767;
        out[r * 4 + c] = (I[o0] + (I[o1] - I[o0]) * f) * k;
    }
}
function pose(P, out) {                                       // the person's current hand matrix (two clips blended)
    boneRow(P.clip, P.frame, P.body, out);
    if (P.clip2 && P.w2 > 0.001) { boneRow(P.clip2, P.frame2, P.body, MB); for (let i = 0; i < 12; i++) out[i] += (MB[i] - out[i]) * P.w2; }
}
// the weapon's frame in the rest pose (from the aim pose, where it points ahead): rest barrel / up, per body
const RB = new Float32Array(6), RU = new Float32Array(6);
function setup() {
    const aim = clipOf('aim'); if (!aim || !crowd.animI || !crowd.J.rest) return false;
    for (let body = 0; body < 2; body++) {
        boneRow(aim, 8, body, MA);
        // M^T (0, 0, 1) and M^T (0, 1, 0) (M a rotation: its transpose undoes it) = M's third and second rows
        RB[body * 3] = MA[8]; RB[body * 3 + 1] = MA[9]; RB[body * 3 + 2] = MA[10];
        RU[body * 3] = MA[4]; RU[body * 3 + 1] = MA[5]; RU[body * 3 + 2] = MA[6];
        const r = crowd.J.rest[body][HAND]; REST[body * 3] = r[0]; REST[body * 3 + 1] = r[1]; REST[body * 3 + 2] = r[2];
    }
    return true;
}
// where a weapon held by P goes: position (x, y, z) and rotation (quaternion) into out[0..6]
export function weaponPose(P, out) {
    if (!ready) { ready = setup(); if (!ready) return false; }
    const M = MA, b = P.body * 3; pose(P, M);
    const rx = REST[b], ry = REST[b + 1], rz = REST[b + 2];
    // the hand (model space), then the barrel and up of the weapon: D times the rest vectors
    const hx = M[0] * rx + M[1] * ry + M[2] * rz + M[3], hy = M[4] * rx + M[5] * ry + M[6] * rz + M[7], hz = M[8] * rx + M[9] * ry + M[10] * rz + M[11];
    let zx = M[0] * RB[b] + M[1] * RB[b + 1] + M[2] * RB[b + 2], zy = M[4] * RB[b] + M[5] * RB[b + 1] + M[6] * RB[b + 2], zz = M[8] * RB[b] + M[9] * RB[b + 1] + M[10] * RB[b + 2];
    let yx = M[0] * RU[b] + M[1] * RU[b + 1] + M[2] * RU[b + 2], yy = M[4] * RU[b] + M[5] * RU[b + 1] + M[6] * RU[b + 2], yz = M[8] * RU[b] + M[9] * RU[b + 1] + M[10] * RU[b + 2];
    // into the world: turned by the heading, scaled like the person
    const sc = 0.9 + P.col[3] / 255 * 0.2, c = Math.cos(P.rh), s = Math.sin(P.rh);
    const t1 = c * zx + s * zz, t2 = -s * zx + c * zz; zx = t1; zz = t2;
    const u1 = c * yx + s * yz, u2 = -s * yx + c * yz; yx = u1; yz = u2;
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    const dd = yx * zx + yy * zy + yz * zz; yx -= zx * dd; yy -= zy * dd; yz -= zz * dd;
    const yl = Math.hypot(yx, yy, yz) || 1; yx /= yl; yy /= yl; yz /= yl;
    const xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx;   // x = y × z
    // the palm sits a little ahead of the wrist joint, along the barrel, and below it
    const px = (c * hx + s * hz) * sc, py = hy * sc, pz = (-s * hx + c * hz) * sc;
    out[0] = P.rx + px + zx * 0.07 - yx * 0.035; out[1] = P.y + py + zy * 0.07 - yy * 0.035; out[2] = P.rz + pz + zz * 0.07 - yz * 0.035;
    // the rotation matrix [x y z] as a quaternion
    const tr = xx + yy + zz;
    if (tr > 0) { const S = Math.sqrt(tr + 1) * 2; out[6] = 0.25 * S; out[3] = (yz - zy) / S; out[4] = (zx - xz) / S; out[5] = (xy - yx) / S; }
    else if (xx > yy && xx > zz) { const S = Math.sqrt(1 + xx - yy - zz) * 2; out[6] = (yz - zy) / S; out[3] = 0.25 * S; out[4] = (yx + xy) / S; out[5] = (zx + xz) / S; }
    else if (yy > zz) { const S = Math.sqrt(1 + yy - xx - zz) * 2; out[6] = (zx - xz) / S; out[3] = (yx + xy) / S; out[4] = 0.25 * S; out[5] = (zy + yz) / S; }
    else { const S = Math.sqrt(1 + zz - xx - yy) * 2; out[6] = (xy - yx) / S; out[3] = (zx + xz) / S; out[4] = (zy + yz) / S; out[5] = 0.25 * S; }
    return true;
}
