// Weapons in hands (Phase 2, DESIGN.md 16b: nothing cheap): a pistol, an SMG and a bat, modelled here in the cars' vertex
// format and drawn with the cars' shader (one instanced mesh each). Each is placed at the right hand of whoever holds one:
// the hand bone's pose comes from the same baked animation the GPU skins with (crowd.animI: the two clips blended as in
// PEOPLE_VS), turned and scaled like the person. The weapon's frame in the hand is set from the 'aim' pose: there the gun
// points straight ahead. No allocation per frame.
import { Builder } from '../engine/gl.js';
import { crowd, clipOf } from './people.js';

export const WEAPON_MESH = ['bat', 'pistol', 'smg'];        // mesh index by weapon id - 1 (fists: none)
const DARK = [34, 35, 38], STEEL = [70, 72, 76], GRIP = [24, 22, 20], WOOD = [150, 104, 62], TAPE = [30, 30, 32];
function box(b, x0, x1, y0, y1, z0, z1, col, part) {         // an axis-aligned box in the weapon's frame (x right, y up, z ahead)
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [nx, ny, nz] of F) {
        const P = [];
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            let x, y, z;
            if (nx) { x = nx > 0 ? x1 : x0; y = y0 + (y1 - y0) * u; z = z0 + (z1 - z0) * v; if (nx < 0) z = z1 - (z1 - z0) * v; }
            else if (ny) { y = ny > 0 ? y1 : y0; z = z0 + (z1 - z0) * u; x = x0 + (x1 - x0) * v; if (ny < 0) x = x1 - (x1 - x0) * v; }
            else { z = nz > 0 ? z1 : z0; x = x0 + (x1 - x0) * u; y = y0 + (y1 - y0) * v; if (nz < 0) y = y1 - (y1 - y0) * v; }
            P.push(b.v(x, y, z, nx, ny, nz, 0, 0, col[0], col[1], col[2], 235, 0, part, 0, 0));
        }
        b.quad(P[0], P[1], P[2], P[3]);
    }
}
// the meshes, grip at the origin (the palm), the barrel along +z
export function buildWeapon(kind) {
    const b = new Builder(512);
    if (kind === 'pistol') {
        box(b, -0.014, 0.014, 0.012, 0.046, -0.04, 0.15, DARK, 3);      // the slide
        box(b, -0.012, 0.012, -0.005, 0.014, -0.03, 0.12, STEEL, 2);   // the frame
        box(b, -0.013, 0.013, -0.1, 0.0, -0.045, -0.005, GRIP, 3);     // the grip
        box(b, -0.004, 0.004, -0.03, -0.005, 0.0, 0.03, DARK, 3);       // the trigger guard
    } else if (kind === 'smg') {
        box(b, -0.02, 0.02, 0.0, 0.065, -0.09, 0.2, DARK, 3);           // the body
        box(b, -0.008, 0.008, 0.022, 0.04, 0.2, 0.3, STEEL, 2);         // the barrel
        box(b, -0.014, 0.014, -0.17, 0.0, 0.03, 0.065, GRIP, 3);        // the magazine
        box(b, -0.013, 0.013, -0.09, 0.0, -0.04, 0.0, GRIP, 3);         // the grip
        box(b, -0.01, 0.01, 0.01, 0.04, -0.3, -0.09, DARK, 3);          // the stock
    } else {                                                          // the bat: on from the fist the way a gun points (hanging down at
        box(b, -0.017, 0.017, -0.017, 0.017, -0.06, 0.2, TAPE, 3);      // rest), a taped handle, the barrel thicker
        box(b, -0.026, 0.026, -0.026, 0.026, 0.2, 0.52, WOOD, 3);
        box(b, -0.034, 0.034, -0.034, 0.034, 0.52, 0.8, WOOD, 3);
    }
    return b;
}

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
