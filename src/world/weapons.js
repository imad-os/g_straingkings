// Weapons in hands (Phase 2, Phase 3 0.5.0; DESIGN.md 16b: nothing cheap): a bat, a pistol, an SMG, a knife, a pump shotgun,
// an assault rifle and a petrol bomb, modelled here in the cars' vertex format (smooth lofted and swept shapes, the helpers of
// src/world/bike.js) and drawn with the cars' shader (one instanced mesh each; parts: 2 polished steel, 3 wood / polymer /
// rubber by vertex colour, 9 tinted glass, 10 blued gun metal). Original shapes, no real makes. Each is placed at the right
// hand of whoever holds one: the hand bone's pose comes from the same baked animation the GPU skins with (crowd.animI: the
// two clips blended as in PEOPLE_VS), turned and scaled like the person. The weapon's frame in the hand is set from the 'aim'
// pose: there the gun points straight ahead. No allocation per frame.
import { Builder } from '../engine/gl.js';
import { crowd, clipOf, LIVE } from './people.js';
import { loft, tube, grid, disc } from './bike.js';

export const WEAPON_MESH = ['bat', 'pistol', 'smg', 'knife', 'shotgun', 'rifle', 'molotov'];   // mesh index by weapon id - 1 (fists: none)
const GUN = [40, 42, 46], STEEL = [150, 152, 158], GRIP = [26, 24, 22], WOOD = [138, 88, 50], DWOOD = [96, 58, 32], TAPE = [30, 30, 32],
    POLY = [34, 34, 33], PHONE = [58, 60, 66], SCREEN = [70, 130, 230], RUBBER = [22, 22, 22], GLASS = [70, 92, 46], RAG = [196, 184, 156], SOOT = [70, 62, 52];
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
        loft(b, [[-0.34, -0.034, 0.057, 0.021, 3], [-0.256, -0.022, 0.05, 0.02, 2.6], [-0.143, -0.006, 0.036, 0.018, 2.6], [-0.05, 0.003, 0.022, 0.016, 2.6], [0.002, 0.008, 0.02, 0.016, 2.6]], 14, WOOD, 3, 225, true);   // (0.16.19: 6 cm shorter, a real length of pull)
        loft(b, [[-0.364, -0.035, 0.059, 0.022, 3], [-0.34, -0.034, 0.058, 0.0215, 3]], 14, RUBBER, 3, 210, true);   // the recoil pad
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
        loft(b, [[-0.365, 0.026, 0.06, 0.0205, 3.5], [-0.35, 0.027, 0.059, 0.02, 3.5], [-0.26, 0.038, 0.046, 0.019, 3], [-0.165, 0.046, 0.036, 0.018, 3], [-0.1, 0.049, 0.033, 0.0175, 3]], 14, POLY, 3, 220, true);   // the stock (0.16.19: 6 cm shorter)
    } else if (kind === 'molotov') {                                // a petrol bomb: a brown-green bottle held round its body, a rag stuffed in its neck
        loft(b, [[-0.088, 0, 0.03, 0.03, 2], [-0.082, 0, 0.0345, 0.0345, 2], [0.058, 0, 0.0345, 0.0345, 2], [0.084, 0, 0.027, 0.027, 2], [0.104, 0, 0.0135, 0.0135, 2], [0.15, 0, 0.0108, 0.0108, 2], [0.153, 0, 0.0125, 0.0125, 2], [0.16, 0, 0.012, 0.012, 2]], 14, GLASS, 9, 235, true);
        tube(b, [[0, 0, 0.15], [0.002, 0.003, 0.172], [-0.004, 0.002, 0.19], [0.006, -0.004, 0.205], [0.012, -0.012, 0.215]], [0.0095, 0.0145, 0.013, 0.01, 0.005], 8, RAG, 3, 220, true);
        tube(b, [[0, 0.004, 0.185], [0.012, 0.016, 0.198], [0.02, 0.02, 0.218]], [0.008, 0.006, 0.003], 6, SOOT, 3, 210, true);   // a scorched flap
    } else if (kind === 'phone') {                                  // (0.10.4) his phone, held: lying along the fingers (+z), its screen on +x (away from the palm, toward his eyes)
        loft(b, [[-0.042, 0, 0.0486, 0.006, 6], [-0.04, 0, 0.0498, 0.0062, 6], [0.158, 0, 0.0498, 0.0062, 6], [0.161, 0, 0.0486, 0.006, 6]], 16, PHONE, 0, 235, true);   // the frame in its case (0.16.27: the case's colour, src/sim/clothes.js; polished; larger than life: it reads at TV distance; 0.12.0 x1.2)
        loft(b, [[-0.038, 0, 0.0458, 0.0011, 8, 0.0062], [0.156, 0, 0.0458, 0.0011, 8, 0.0062]], 16, SCREEN, 11, 255, true);   // the screen, lit (part 11)
        loft(b, [[0.114, 0.022, 0.012, 0.0024, 2.2, -0.007], [0.142, 0.022, 0.012, 0.0024, 2.2, -0.007]], 10, POLY, 3, 210, true);   // the camera bump, at the back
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
function boneRow(clip, frame, body, out) { boneAt(clip, frame, body, HAND, out, 0); }
export { boneAt as boneMatrix };
function boneAt(clip, frame, body, bone, out, oo) {             // a bone's 3x4 matrix at this frame (as PEOPLE_VS reads it), into out at oo
    const A = crowd.J.anim, W = A.width, I = crowd.animI, n = clip.n;
    const f0 = Math.floor(frame), f = frame - f0; let f1 = f0 + 1; if (f1 >= n) f1 = clip.loop ? 0 : n - 1;
    const b0 = clip.row + body * A.rows, r0 = b0 + Math.min(n - 1, f0), r1 = b0 + f1;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const o0 = (r0 * W + bone * 3 + r) * 4 + c, o1 = (r1 * W + bone * 3 + r) * 4 + c, k = c === 3 ? 4 / 32767 : 1 / 32767;
        out[oo + r * 4 + c] = (I[o0] + (I[o1] - I[o0]) * f) * k;
    }
}
// (0.74.0) a person's bone as he is drawn now, live poses aside: the clip or the mix of two, and the pose he comes from while it fades
// (src/world/ease.js: P.e 1 -> 0; from a snapshot of his whole pose, or on the chip from one clip, as src/world/people.js fillCrowd)
export const SNAPS = []; for (let i = 0; i < 5; i++) SNAPS.push(new Float32Array(22 * 12));
const NW = new Float32Array(12);
export function boneNow(P, bone, out, oo) {
    const two = P.clip2 && P.w2 > 0.001, h = P.e > 0 ? P.e * P.e * (3 - 2 * P.e) : 0;
    if (h > 0 && P.ec) {
        const m = two && P.w2 > 0.5; boneAt(m ? P.clip2 : P.clip, m ? P.frame2 : P.frame, P.body, bone, out, oo);
        boneAt(P.ec, P.ef, P.body, bone, NW, 0); for (let i = 0; i < 12; i++) out[oo + i] += (NW[i] - out[oo + i]) * h; return;
    }
    boneAt(P.clip, P.frame, P.body, bone, out, oo);
    if (two) { boneAt(P.clip2, P.frame2, P.body, bone, NW, 0); for (let i = 0; i < 12; i++) out[oo + i] += (NW[i] - out[oo + i]) * P.w2; }
    if (h > 0 && P.es >= 0) { const S = SNAPS[P.es], k = bone * 12; for (let i = 0; i < 12; i++) out[oo + i] += (S[k + i] - out[oo + i]) * h; }
}
function pose(P, out) {                                       // the person's current hand matrix (two clips blended, or his live pose)
    if (P.live >= 0) { const o = (P.live * NB + HAND) * 12, L = LF; for (let i = 0; i < 12; i++) out[i] = L[o + i]; return; }
    boneNow(P, HAND, out, 0);
}
// the weapon's frame in the rest pose (from the aim pose, where it points ahead): rest barrel / up, per body
const RB = new Float32Array(6), RU = new Float32Array(6), LRB = new Float32Array(6), LRU = new Float32Array(6);
function setup() {
    const aim = clipOf('aim'); if (!aim || !crowd.animI || !crowd.J.rest) return false;
    for (let body = 0; body < 2; body++) {
        boneRow(aim, 8, body, MA);
        // M^T (0, 0, 1) and M^T (0, 1, 0) (M a rotation: its transpose undoes it) = M's third and second rows
        RB[body * 3] = MA[8]; RB[body * 3 + 1] = MA[9]; RB[body * 3 + 2] = MA[10];
        RU[body * 3] = MA[4]; RU[body * 3 + 1] = MA[5]; RU[body * 3 + 2] = MA[6];
        const r = crowd.J.rest[body][HAND]; REST[body * 3] = r[0]; REST[body * 3 + 1] = r[1]; REST[body * 3 + 2] = r[2];
        // the left hand in the same pose (the clip holds the pistol in both hands): its rest directions along the gun (0.7.3)
        boneAt(aim, 8, body, 9, MB, 0);
        LRB[body * 3] = MB[8]; LRB[body * 3 + 1] = MB[9]; LRB[body * 3 + 2] = MB[10];
        LRU[body * 3] = MB[4]; LRU[body * 3 + 1] = MB[5]; LRU[body * 3 + 2] = MB[6];
    }
    return true;
}
// ---------------------------------------------------------------- the grip (0.16.19, owner: "the weapon is clearing off its place
// in the hand"): the hands are curled into a grip (tools/people.mjs curlHands; people.json `grip` = the point the handle runs
// through, per body and side, rest space) and every weapon is fixed to that point in the hand's own frame. The rest pose's hand
// frame: F the fingers (right hand -x, left +x), K the knuckles' line toward the index (+z), the palm down (-y). Guns: the grip's
// axis along K (the index on top), the barrel along F raked by RAKE; fists (knife, bat, bottle): the handle along K, out of the
// thumb's side, tilted toward the fingers by RAKE, the knife's edge toward the knuckles. GPT: the weapon's point that sits in the
// curl (its frame: grip at the origin, barrel +z, up +y). The support hand of a long gun: palm up under the fore end, the
// knuckles along the barrel; of a raised pistol: round the grip below the right hand.
//            fists  bat   pistol smg   knife  shotgun rifle  bottle phone
const RAKE = [0, 0.3, 0.27, 0.26, 0.3, 0.6, 0.3, -0.15, 0];
const GPT = [[0, 0, 0], [0, 0, 0.035], [0, -0.04, -0.022], [0, -0.038, -0.01], [0, 0, -0.012], [0, 0.002, -0.07], [0, -0.038, -0.006], [0, 0, -0.012], [0.012, 0, 0.012]];
const SUP = { 2: [0.006, -0.082, -0.03], 3: [0, 0.03, 0.15], 5: [0, 0.039, 0.39], 6: [0, 0.053, 0.31] };   // the support hand's point (as GPT)
const GR = new Float32Array(12);                                     // the grip points [body * 6 + side * 3]
const RV = new Float32Array(6);                                      // rest vectors: the one along the barrel, the one along up
function restVecs(w, s, out) {                                       // the rest directions that go along a weapon's +z and +y, held in hand s
    const f = s ? 1 : -1, r = RAKE[w], c = Math.cos(r), sn = Math.sin(r);
    if (s && w !== 2) { out[0] = 0; out[1] = 0; out[2] = 1; out[3] = 0; out[4] = -1; out[5] = 0; return; }   // (a fore end: knuckles along, palm up)
    if (w === 8) { out[0] = 0; out[1] = 0; out[2] = 1; out[3] = -f; out[4] = 0; out[5] = 0; return; }        // (his phone: up out of the index's side, its back in the palm, the screen out)
    if (w === 1 || w === 4 || w === 7) { out[0] = f * sn; out[1] = 0; out[2] = c; out[3] = -f * c; out[4] = 0; out[5] = sn; return; }
    out[0] = f * c; out[1] = 0; out[2] = sn; out[3] = -f * sn; out[4] = 0; out[5] = c;
}
function gripSetup() {
    const G = crowd.J.grip; if (!G) return false;
    for (let b = 0; b < 2; b++) for (let s = 0; s < 2; s++) for (let a = 0; a < 3; a++) GR[b * 6 + s * 3 + a] = G[b][s][a];
    return true;
}
export const gripDbg = { sup: 0, hand: 0, reach: 0, arm: 0 };                          // (dev, tests/gripclose.mjs: the support hand's miss, m)
// where a weapon held by P goes: position (x, y, z) and rotation (quaternion) into out[0..6]. w: the weapon (WEAPONS index), or
// 0 for his phone
export function weaponPose(P, out, w) {
    if (!ready) { ready = setup() && gripSetup(); if (!ready) return false; }
    return gripPose(P, out, w || 8);
}

// a weapon in P's right hand: the hand's matrix (the clip, or his live pose) carries the rest grip point and the rest vectors
function gripPose(P, out, w) {
    const M = MA, b = P.body; pose(P, M); restVecs(w, 0, RV);
    const g = b * 6, gx = GR[g], gy = GR[g + 1], gz = GR[g + 2];
    const hx = M[0] * gx + M[1] * gy + M[2] * gz + M[3], hy = M[4] * gx + M[5] * gy + M[6] * gz + M[7], hz = M[8] * gx + M[9] * gy + M[10] * gz + M[11];
    let zx = M[0] * RV[0] + M[1] * RV[1] + M[2] * RV[2], zy = M[4] * RV[0] + M[5] * RV[1] + M[6] * RV[2], zz = M[8] * RV[0] + M[9] * RV[1] + M[10] * RV[2];
    let yx = M[0] * RV[3] + M[1] * RV[4] + M[2] * RV[5], yy = M[4] * RV[3] + M[5] * RV[4] + M[6] * RV[5], yz = M[8] * RV[3] + M[9] * RV[4] + M[10] * RV[5];
    const sc = 0.9 + P.col[3] / 255 * 0.2, c = Math.cos(P.rh), s = Math.sin(P.rh);
    const t1 = c * zx + s * zz, t2 = -s * zx + c * zz; zx = t1; zz = t2;
    const u1 = c * yx + s * yz, u2 = -s * yx + c * yz; yx = u1; yz = u2;
    const zl = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    const dd = yx * zx + yy * zy + yz * zz; yx -= zx * dd; yy -= zy * dd; yz -= zz * dd;
    const yl = Math.sqrt(yx * yx + yy * yy + yz * yz) || 1; yx /= yl; yy /= yl; yz /= yl;
    const xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx;
    const q = GPT[w], qx = q[0], qy = q[1], qz = q[2];               // the weapon's point in the curl goes onto the hand's grip point
    out[0] = P.rx + (c * hx + s * hz) * sc - (xx * qx + yx * qy + zx * qz);
    out[1] = P.y + hy * sc - (xy * qx + yy * qy + zy * qz);
    out[2] = P.rz + (-s * hx + c * hz) * sc - (xz * qx + yz * qy + zz * qz);
    toQuat(out, xx, xy, xz, yx, yy, yz, zx, zy, zz);
    return true;
}
function toQuat(out, xx, xy, xz, yx, yy, yz, zx, zy, zz) {             // the rotation matrix [x y z] as a quaternion into out[3..6]
    const tr = xx + yy + zz;
    if (tr > 0) { const S = Math.sqrt(tr + 1) * 2; out[6] = 0.25 * S; out[3] = (yz - zy) / S; out[4] = (zx - xz) / S; out[5] = (xy - yx) / S; }
    else if (xx > yy && xx > zz) { const S = Math.sqrt(1 + xx - yy - zz) * 2; out[6] = (yz - zy) / S; out[3] = 0.25 * S; out[4] = (yx + xy) / S; out[5] = (zx + xz) / S; }
    else if (yy > zz) { const S = Math.sqrt(1 + yy - xx - zz) * 2; out[6] = (zx - xz) / S; out[3] = (yx + xy) / S; out[4] = 0.25 * S; out[5] = (zy + yz) / S; }
    else { const S = Math.sqrt(1 + zz - xx - yy) * 2; out[6] = (xy - yx) / S; out[3] = (zx + xz) / S; out[4] = (zy + yz) / S; out[5] = 0.25 * S; }
}

// ---------------------------------------------------------------- holding a gun with both hands (0.7.3, owner 2026-11-29: "they
// can't hold the weapons correctly; a knife is not held like a gun, the bigger guns with two hands")
// The animation library has pistol clips only, so for the SMG, the shotgun and the rifle (and a pistol raised to aim) the pose
// is built here each frame: the clip as usual, then both arms put on the gun by two-bone IK (shoulder - elbow - wrist, the elbow
// toward a pole) and the hands turned to grip it. Aiming: the stock in the right shoulder's pocket, the barrel ahead; carried:
// across the body, the muzzle low and to the left. The left hand on the pump / the handguard / under the receiver; with a
// pistol raised, cupped under the right hand. Written as a one-frame clip into the live rows of the animation texture
// (src/world/people.js uploadLive). Up to LIVE people a frame; nothing is allocated.
const NB = 22, UA = [11, 7], LA = [12, 8], HA = [13, 9];           // upper arm, forearm, hand (right, left)
const LF = new Float32Array(LIVE * NB * 12);                         // the live poses' matrices (floats)
export { LF as liveF };                                              // (COMBAT.md: the fight poses write their rows here too)
// per gun: the butt's point and the support hand's point in the gun's frame (grip at the origin, barrel +z, up +y)
const BUTT = { 2: [0, 0, 0], 3: [0, 0.02, -0.3], 5: [0, -0.035, -0.364], 6: [0, 0.026, -0.365] }, FORE = { 2: [0.035, -0.02, 0.0], 3: [0, 0.0, 0.17], 5: [0, 0.017, 0.39], 6: [0, 0.023, 0.32] };
const V = new Float32Array(48);                                       // scratch vectors
const R3 = new Float32Array(9);
let AIM = null, SHOOT = null, RELOAD = null;
function jointPos(o, bone, body, out, oo) {                           // the joint of a bone in the live pose (model space)
    const r = crowd.J.rest[body][bone], M = LF, k = o + bone * 12;
    out[oo] = M[k] * r[0] + M[k + 1] * r[1] + M[k + 2] * r[2] + M[k + 3];
    out[oo + 1] = M[k + 4] * r[0] + M[k + 5] * r[1] + M[k + 6] * r[2] + M[k + 7];
    out[oo + 2] = M[k + 8] * r[0] + M[k + 9] * r[1] + M[k + 10] * r[2] + M[k + 11];
}
// R3 = the rotation taking direction a to direction b (both from V at ia, ib)
function rotBetween(ia, ib) {
    let ax = V[ia], ay = V[ia + 1], az = V[ia + 2], bx = V[ib], by = V[ib + 1], bz = V[ib + 2];
    let l = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= l; ay /= l; az /= l;
    l = Math.sqrt(bx * bx + by * by + bz * bz) || 1; bx /= l; by /= l; bz /= l;
    let kx = ay * bz - az * by, ky = az * bx - ax * bz, kz = ax * by - ay * bx; const sn = Math.sqrt(kx * kx + ky * ky + kz * kz), cs = ax * bx + ay * by + az * bz;
    if (sn < 1e-6) { R3[0] = R3[4] = R3[8] = 1; R3[1] = R3[2] = R3[3] = R3[5] = R3[6] = R3[7] = 0; return; }
    kx /= sn; ky /= sn; kz /= sn; const t = 1 - cs;
    R3[0] = cs + kx * kx * t; R3[1] = kx * ky * t - kz * sn; R3[2] = kx * kz * t + ky * sn;
    R3[3] = ky * kx * t + kz * sn; R3[4] = cs + ky * ky * t; R3[5] = ky * kz * t - kx * sn;
    R3[6] = kz * kx * t - ky * sn; R3[7] = kz * ky * t + kx * sn; R3[8] = cs + kz * kz * t;
}
function applyR(o, bone, qx, qy, qz) {                               // turn a bone's matrix by R3 about the point q
    const M = LF, k = o + bone * 12;
    for (let c = 0; c < 3; c++) {
        const a = M[k + c], b = M[k + 4 + c], d = M[k + 8 + c];
        M[k + c] = R3[0] * a + R3[1] * b + R3[2] * d; M[k + 4 + c] = R3[3] * a + R3[4] * b + R3[5] * d; M[k + 8 + c] = R3[6] * a + R3[7] * b + R3[8] * d;
    }
    const tx = M[k + 3] - qx, ty = M[k + 7] - qy, tz = M[k + 11] - qz;
    M[k + 3] = R3[0] * tx + R3[1] * ty + R3[2] * tz + qx; M[k + 7] = R3[3] * tx + R3[4] * ty + R3[5] * tz + qy; M[k + 11] = R3[6] * tx + R3[7] * ty + R3[8] * tz + qz;
}
// two-bone IK of arm s (0 right, 1 left) to the wrist target V[24..26], the elbow toward the pole V[27..29]
function armIK(o, body, s) {
    const u = UA[s], l = LA[s], h = HA[s];
    jointPos(o, u, body, V, 0); jointPos(o, l, body, V, 3); jointPos(o, h, body, V, 6);
    const Sx = V[0], Sy = V[1], Sz = V[2];
    const a = Math.sqrt((V[3] - Sx) * (V[3] - Sx) + (V[4] - Sy) * (V[4] - Sy) + (V[5] - Sz) * (V[5] - Sz)), b = Math.sqrt((V[6] - V[3]) * (V[6] - V[3]) + (V[7] - V[4]) * (V[7] - V[4]) + (V[8] - V[5]) * (V[8] - V[5]));
    let dx = V[24] - Sx, dy = V[25] - Sy, dz = V[26] - Sz; const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const d = Math.max(Math.abs(a - b) + 0.01, Math.min((a + b) * 0.995, dl));
    gripDbg.reach = dl; gripDbg.arm = a + b;
    let px = V[27], py = V[28], pz = V[29]; const pd = px * dx + py * dy + pz * dz; px -= dx * pd; py -= dy * pd; pz -= dz * pd;
    const pl = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
    const ca = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), sa = Math.sqrt(1 - ca * ca);
    const Ex = Sx + dx * a * ca + px * a * sa, Ey = Sy + dy * a * ca + py * a * sa, Ez = Sz + dz * a * ca + pz * a * sa;
    V[9] = V[3] - Sx; V[10] = V[4] - Sy; V[11] = V[5] - Sz; V[12] = Ex - Sx; V[13] = Ey - Sy; V[14] = Ez - Sz;
    rotBetween(9, 12); applyR(o, u, Sx, Sy, Sz); applyR(o, l, Sx, Sy, Sz); applyR(o, h, Sx, Sy, Sz);
    jointPos(o, h, body, V, 6);
    V[9] = V[6] - Ex; V[10] = V[7] - Ey; V[11] = V[8] - Ez; V[12] = Sx + dx * d - Ex; V[13] = Sy + dy * d - Ey; V[14] = Sz + dz * d - Ez;
    rotBetween(9, 12); applyR(o, l, Ex, Ey, Ez); applyR(o, h, Ex, Ey, Ez);
    V[30] = Ex; V[31] = Ey; V[32] = Ez;                              // (the elbow, for the hand's turn)
}
// set hand s's turn so that its rest directions rb, ru (the right hand's from the aim pose; the left's mirrored) point along
// V[ib], V[iu]; it stays on its wrist
function handTo(o, body, s, ib, iu, rv) {                           // (rv: the rest vectors instead of the aim pose's, 0.16.19)
    const h = HA[s], k = o + h * 12, M = LF, b3 = body * 3;
    jointPos(o, h, body, V, 6);
    const sc = Math.sqrt(M[k] * M[k] + (M[k + 4]) * (M[k + 4]) + (M[k + 8]) * (M[k + 8])) || 1;            // (the bones may be scaled: the people's proportions)
    // orthonormal target frame z (ib), y (iu), x = y × z; rest frame: RB, RU (mirrored in x for the left hand)
    let zx = V[ib], zy = V[ib + 1], zz = V[ib + 2]; let l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= l; zy /= l; zz /= l;
    let yx = V[iu], yy = V[iu + 1], yz = V[iu + 2]; const dd = yx * zx + yy * zy + yz * zz; yx -= zx * dd; yy -= zy * dd; yz -= zz * dd;
    l = Math.sqrt(yx * yx + yy * yy + yz * yz) || 1; yx /= l; yy /= l; yz /= l;
    const xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx;
    const RBs = s ? LRB : RB, RUs = s ? LRU : RU;                      // (the left hand: its grip under the pistol in the aim clip)
    let bx = RBs[b3], by = RBs[b3 + 1], bz = RBs[b3 + 2], ux = RUs[b3], uy = RUs[b3 + 1], uz = RUs[b3 + 2];
    if (rv) { bx = rv[0]; by = rv[1]; bz = rv[2]; ux = rv[3]; uy = rv[4]; uz = rv[5]; }
    l = Math.sqrt(bx * bx + by * by + bz * bz) || 1; bx /= l; by /= l; bz /= l;
    const e = ux * bx + uy * by + uz * bz; ux -= bx * e; uy -= by * e; uz -= bz * e; l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l;
    const rx = uy * bz - uz * by, ry = uz * bx - ux * bz, rz = ux * by - uy * bx;
    // M3 = [x y z] [r u b]^T * sc
    M[k] = (xx * rx + yx * ux + zx * bx) * sc; M[k + 1] = (xx * ry + yx * uy + zx * by) * sc; M[k + 2] = (xx * rz + yx * uz + zx * bz) * sc;
    M[k + 4] = (xy * rx + yy * ux + zy * bx) * sc; M[k + 5] = (xy * ry + yy * uy + zy * by) * sc; M[k + 6] = (xy * rz + yy * uz + zy * bz) * sc;
    M[k + 8] = (xz * rx + yz * ux + zz * bx) * sc; M[k + 9] = (xz * ry + yz * uy + zz * by) * sc; M[k + 10] = (xz * rz + yz * uz + zz * bz) * sc;
    const r = crowd.J.rest[body][h];
    M[k + 3] = V[6] - (M[k] * r[0] + M[k + 1] * r[1] + M[k + 2] * r[2]); M[k + 7] = V[7] - (M[k + 4] * r[0] + M[k + 5] * r[1] + M[k + 6] * r[2]);
    M[k + 11] = V[8] - (M[k + 8] * r[0] + M[k + 9] * r[1] + M[k + 10] * r[2]);
}
// (0.16.19) the chest turned by a (rad) to his right (the left shoulder forward, as one shoulders a long gun), the head turned back
// to look ahead: spine_02 half, spine_03 and all above it the rest
function twist(o, body, a) {
    const c = Math.cos(a * 0.5), s = Math.sin(a * 0.5);
    R3[0] = c; R3[1] = 0; R3[2] = -s; R3[3] = 0; R3[4] = 1; R3[5] = 0; R3[6] = s; R3[7] = 0; R3[8] = c;   // about +y by -a / 2 (+x toward +z)
    jointPos(o, 2, body, V, 36); for (let bn = 2; bn < 14; bn++) applyR(o, bn, V[36], V[37], V[38]);
    jointPos(o, 3, body, V, 36); for (let bn = 3; bn < 14; bn++) applyR(o, bn, V[36], V[37], V[38]);
    const c2 = Math.cos(a * 0.8), s2 = Math.sin(a * 0.8);                // the head: most of it back
    R3[0] = c2; R3[2] = s2; R3[6] = -s2; R3[8] = c2;
    jointPos(o, 4, body, V, 36); applyR(o, 5, V[36], V[37], V[38]);
}
// (0.16.19) the support hand's wrist target V[24..26] moved back along the barrel Z (up to `max` m) until the left arm reaches it
const SLIDE = { 3: 0.05, 5: 0.07, 6: 0.12 };
function slideIn(o, body, Zx, Zy, Zz, max) {
    jointPos(o, UA[1], body, V, 36); jointPos(o, LA[1], body, V, 39); jointPos(o, HA[1], body, V, 42);
    const a = Math.sqrt((V[39] - V[36]) ** 2 + (V[40] - V[37]) ** 2 + (V[41] - V[38]) ** 2), b = Math.sqrt((V[42] - V[39]) ** 2 + (V[43] - V[40]) ** 2 + (V[44] - V[41]) ** 2);
    const r = (a + b) * 0.97, Dx = V[24] - V[36], Dy = V[25] - V[37], Dz = V[26] - V[38];
    const dz = Dx * Zx + Dy * Zy + Dz * Zz, dd = Dx * Dx + Dy * Dy + Dz * Dz; if (dd <= r * r) return;
    const disc = dz * dz - dd + r * r, t = Math.max(0, Math.min(max, disc >= 0 ? dz - Math.sqrt(disc) : dz));
    V[24] -= Zx * t; V[25] -= Zy * t; V[26] -= Zz * t;
}
// (0.16.19) the wrist target V[24..26] for hand s holding weapon w so that its grip point lands on T, the hand turned as handTo
// will turn it (the gun's Z = V[15..17], Y = V[18..20], X given); leaves the rest vectors in RV for handTo
function gripWrist(o, body, s, w, Tx, Ty, Tz, Xx, Xy, Xz) {
    restVecs(w, s, RV);
    const bx = RV[0], by = RV[1], bz = RV[2], ux = RV[3], uy = RV[4], uz = RV[5];
    const rx = uy * bz - uz * by, ry = uz * bx - ux * bz, rz = ux * by - uy * bx;   // the rest vector that goes along X
    const J = crowd.J.rest[body][HA[s]], g = body * 6 + s * 3, dx = GR[g] - J[0], dy = GR[g + 1] - J[1], dz = GR[g + 2] - J[2];
    const k = o + HA[s] * 12, sc = Math.sqrt(LF[k] * LF[k] + LF[k + 4] * LF[k + 4] + LF[k + 8] * LF[k + 8]) || 1;
    const dB = (dx * bx + dy * by + dz * bz) * sc, dU = (dx * ux + dy * uy + dz * uz) * sc, dX = (dx * rx + dy * ry + dz * rz) * sc;
    V[24] = Tx - (V[15] * dB + V[18] * dU + Xx * dX); V[25] = Ty - (V[16] * dB + V[19] * dU + Xy * dX); V[26] = Tz - (V[17] * dB + V[20] * dU + Xz * dX);
}
function gripAt(o, body, s, out, oo) {                                // hand s's grip point in the live pose (model space)
    const k = o + HA[s] * 12, g = body * 6 + s * 3, M = LF, x = GR[g], y = GR[g + 1], z = GR[g + 2];
    out[oo] = M[k] * x + M[k + 1] * y + M[k + 2] * z + M[k + 3]; out[oo + 1] = M[k + 4] * x + M[k + 5] * y + M[k + 6] * z + M[k + 7]; out[oo + 2] = M[k + 8] * x + M[k + 9] * y + M[k + 10] * z + M[k + 11];
}
// is P's pose one to build? w: the weapon; aim: the gun raised
export function twoHanded(P, w) {
    if (!AIM) { AIM = clipOf('aim'); SHOOT = clipOf('shoot'); RELOAD = clipOf('reload'); }
    if (P.down > 0 || P.clip === RELOAD || P.rider) return false;
    if (w === 3 || w === 5 || w === 6) return true;
    // the pistol: aimed (0.8.2, owner: "real aiming like real games"), both arms out along the aim, the left hand cupping the
    // right; held down, the clip's own pose
    return w === 2 && (gunUp(P) || P.aimK > 0);
}
export function gunUp(P) { return P.clip === AIM || P.clip === SHOOT || (P.clip2 === AIM && P.w2 > 0.3); }
export function shooting(P) { return P.clip === SHOOT; }
// build P's pose into live row `slot` (twoHanded first); pitch: the aim's up / down (rad)
// (0.74.0) the gun is raised and lowered, no longer there from one frame to the next: P.aimK (0 carried .. 1 up) and P.holdK (the hero:
// 0 his arms as the clip has them .. 1 on the gun he just took), stepped by src/world/ease.js. HELD: the hero's pose with a gun as
// last drawn, for the fade when he puts it away (src/main.js livePoses)
export const HELD = new Float32Array(22 * 12);
const BASE = new Float32Array(22 * 12);
export function holdPose(P, w, slot, pitch) {
    if (!ready) { ready = setup() && gripSetup(); if (!ready) return false; }
    const o = slot * NB * 12, body = P.body, b3 = body * 3;
    for (let bn = 0; bn < NB; bn++) boneNow(P, bn, LF, o + bn * 12);
    const ak = P.aimK * P.aimK * (3 - 2 * P.aimK), hk = w === 2 ? ak : P.hero ? P.holdK * P.holdK * (3 - 2 * P.holdK) : 1;
    if (hk < 1) for (let i = 24; i < 168; i++) BASE[i] = LF[o + i];   // (spine_02 .. hand_r)
    if (w !== 2) twist(o, body, 0.35 + 0.15 * ak);                    // (0.16.19) a long gun: the chest turned, the left shoulder forward
    {
        // the gun's frame in model space (he faces +z, his right is -x): Z the barrel, Y up, X = Y × Z
        jointPos(o, UA[0], body, V, 33);                             // the right shoulder
        let Zx, Zy, Zz, Bx, By, Bz;
        if (w === 2) { const cp = Math.cos(pitch), sp = Math.sin(pitch); Zx = -0.03; Zy = sp; Zz = cp; Bx = V[33] + 0.03; By = V[34] - 0.06 + sp * 0.56; Bz = V[35] + cp * 0.56; }   // (arms out, nearly straight: the grip ~56 cm ahead of the right shoulder (0.16.19: was 72, out of reach for the curled hand), seen past him over the shoulder)
        else {                                                       // carried -> in the shoulder, aimed
            const cp = Math.cos(pitch), sp = Math.sin(pitch), j = 1 - ak;
            Zx = 0.42 * j; Zy = -0.24 * j + sp * ak; Zz = 0.86 * j + cp * ak; Bx = V[33] + 0.02 * j + 0.06 * ak; By = V[34] - 0.24 * j - 0.035 * ak; Bz = V[35] + 0.1 * j + 0.06 * ak;
        }
        let l = Math.sqrt(Zx * Zx + Zy * Zy + Zz * Zz); Zx /= l; Zy /= l; Zz /= l;
        let Yx = -Zx * Zy, Yy = 1 - Zy * Zy, Yz = -Zz * Zy; l = Math.sqrt(Yx * Yx + Yy * Yy + Yz * Yz) || 1; Yx /= l; Yy /= l; Yz /= l;
        if (w !== 2 && ak < 1) { const ca = 0.607 * (1 - ak), c = Math.cos(ca), s2 = Math.sin(ca); const Xx = Yy * Zz - Yz * Zy, Xy = Yz * Zx - Yx * Zz, Xz = Yx * Zy - Yy * Zx; Yx = Yx * c - Xx * s2; Yy = Yy * c - Xy * s2; Yz = Yz * c - Xz * s2; }   // (carried: canted, the top toward him)
        const Xx = Yy * Zz - Yz * Zy, Xy = Yz * Zx - Yx * Zz, Xz = Yx * Zy - Yy * Zx;
        const bt = BUTT[w], fo = FORE[w];
        const O0x = Bx - (Xx * bt[0] + Yx * bt[1] + Zx * bt[2]), O0y = By - (Xy * bt[0] + Yy * bt[1] + Zy * bt[2]), O0z = Bz - (Xz * bt[0] + Yz * bt[1] + Zz * bt[2]);
        V[15] = Zx; V[16] = Zy; V[17] = Zz; V[18] = Yx; V[19] = Yy; V[20] = Yz;
        // (0.16.19) each hand's grip point onto its place on the gun: the wrist where the turned hand carries it there
        const q = GPT[w];
        gripWrist(o, body, 0, w, O0x + Xx * q[0] + Yx * q[1] + Zx * q[2], O0y + Xy * q[0] + Yy * q[1] + Zy * q[2], O0z + Xz * q[0] + Yz * q[1] + Zz * q[2], Xx, Xy, Xz);
        V[27] = -0.6; V[28] = -1; V[29] = -0.25;
        armIK(o, body, 0); handTo(o, body, 0, 15, 18, RV);
        // (the gun where his right hand really has it: out of reach, short of the target)
        gripAt(o, body, 0, V, 45);
        const Ox = V[45] - (Xx * q[0] + Yx * q[1] + Zx * q[2]), Oy = V[46] - (Xy * q[0] + Yy * q[1] + Zy * q[2]), Oz = V[47] - (Xz * q[0] + Yz * q[1] + Zz * q[2]);
        // the left hand: palm up under the fore end, the fingers round it (a raised pistol: round the grip under the right hand)
        const sp = SUP[w] || fo, Fx = Ox + Xx * sp[0] + Yx * sp[1] + Zx * sp[2], Fy = Oy + Xy * sp[0] + Yy * sp[1] + Zy * sp[2], Fz = Oz + Xz * sp[0] + Yz * sp[1] + Zz * sp[2];
        gripWrist(o, body, 1, w, Fx, Fy, Fz, Xx, Xy, Xz);
        if (w !== 2) slideIn(o, body, Zx, Zy, Zz, SLIDE[w]);         // (out of the arm's reach: the hand slides back along the fore end)
        V[27] = 0.35; V[28] = -1; V[29] = -0.1;
        armIK(o, body, 1); handTo(o, body, 1, 15, 18, RV);
        if (P.hero) {                                                  // (dev: how far the support hand's grip is off the fore end's axis, behind its place up to SLIDE)
            gripAt(o, body, 1, V, 45); const ex = V[45] - Fx, ey = V[46] - Fy, ez = V[47] - Fz, al = Math.min(0, Math.max(-(SLIDE[w] || 0) - 0.01, ex * Zx + ey * Zy + ez * Zz));
            const px = ex - Zx * al, py = ey - Zy * al, pz = ez - Zz * al; gripDbg.sup = Math.sqrt(px * px + py * py + pz * pz);
        }
    }
    if (hk < 1) for (let i = 24; i < 168; i++) LF[o + i] = BASE[i] + (LF[o + i] - BASE[i]) * hk;
    if (P.hero) { for (let i = 0; i < NB * 12; i++) HELD[i] = LF[o + i]; P.held = w; }
    // into the texture's integers (rotation / 32767, translation 4 / 32767)
    const A = crowd.J.anim, D = crowd.live, W = A.width;
    for (let bn = 0; bn < NB; bn++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const v = LF[o + bn * 12 + r * 4 + c] * (c === 3 ? 32767 / 4 : 32767);
        D[(slot * W + bn * 3 + r) * 4 + c] = v > 32767 ? 32767 : v < -32767 ? -32767 : Math.round(v);
    }
    P.live = slot;
    return true;
}

// (0.44.3, tests/perfchase.mjs) a gunman's held pose kept a frame: a chase's officers beyond ~18 m get their arm IK every other
// frame, the frame between draws the pose built the frame before (the matrices and the texture row). Cache k: one per agent.
const HCN = 24;
let HCF = null, HCD = null;
export function holdSave(k, slot) {                               // (loops, not subarray views: nothing allocated)
    const W = crowd.J.anim.width * 4, R = NB * 12, D = crowd.live;
    if (!HCF) { HCF = new Float32Array(HCN * R); HCD = new Int16Array(HCN * W); }
    for (let i = 0, a = slot * R, b = k * R; i < R; i++) HCF[b + i] = LF[a + i];
    for (let i = 0, a = slot * W, b = k * W; i < W; i++) HCD[b + i] = D[a + i];
}
export function holdLoad(P, k, slot) {
    const W = crowd.J.anim.width * 4, R = NB * 12, D = crowd.live;
    for (let i = 0, a = slot * R, b = k * R; i < R; i++) LF[a + i] = HCF[b + i];
    for (let i = 0, a = slot * W, b = k * W; i < W; i++) D[a + i] = HCD[b + i];
    P.live = slot;
}
// ---------------------------------------------------------------- holding his phone (0.10.4, owner: "the phone actually held by the
// character while walking, like the screenshot; no tapping with his fingers"): the clip as usual (he walks on), then the right arm
// raised by the same two-bone IK so the phone lies in front of his chest, its screen toward his eyes, and the head bowed to it.
// k (0..1) eases it in and out: the wrist goes from where the clip has it to the phone's place. Into live row `slot`.
export const PH_OFF = new Float32Array([0.0, -0.06, 0.34]);         // (dev: SK.PH_OFF)
const PREF = [null, null];                                         // per body: the shoulder and head of the standing pose (phonePose)
export function phonePose(P, slot, k) {
    if (!ready) { ready = setup() && gripSetup(); if (!ready) return false; }
    const o = slot * NB * 12, body = P.body;
    for (let bn = 0; bn < NB; bn++) boneNow(P, bn, LF, o + bn * 12);
    // (0.12.0, owner: "the phone not movable") the phone's place comes from the standing pose, not the clip of the moment: walking,
    // it stays put in front of his chest instead of swinging with the stride (the arm follows by IK)
    if (!PREF[body]) {
        const ic = clipOf('idle'), R = PREF[body] = new Float32Array(6);
        for (let bn = 0; bn < NB; bn++) boneAt(ic, 0, body, bn, LF, o + bn * 12);
        jointPos(o, UA[0], body, V, 33); jointPos(o, 5, body, V, 36); for (let i = 0; i < 6; i++) R[i] = V[33 + i];
        for (let bn = 0; bn < NB; bn++) boneNow(P, bn, LF, o + bn * 12);
    }
    { const R = PREF[body]; for (let i = 0; i < 6; i++) V[33 + i] = R[i]; }   // the right shoulder, the head (model space: he faces +z, his left is +x)
    // the phone's place: in front of his chest, toward the middle; its screen (+x of the grip's frame) facing his eyes
    // (0.12.0: out by his right side, low, so the camera behind him sees it past his body; it was in front of his chest, hidden)
    const Cx = V[33] + PH_OFF[0], Cy = V[34] + PH_OFF[1], Cz = V[35] + PH_OFF[2];
    let Xx = V[36] - Cx, Xy = V[37] + 0.06 - Cy, Xz = V[38] + 0.08 - Cz; let l = Math.sqrt(Xx * Xx + Xy * Xy + Xz * Xz) || 1; Xx /= l; Xy /= l; Xz /= l;
    let Zx = 0.12, Zy = 0.45, Zz = 0.88; const d = Zx * Xx + Zy * Xy + Zz * Xz; Zx -= Xx * d; Zy -= Xy * d; Zz -= Xz * d;
    l = Math.sqrt(Zx * Zx + Zy * Zy + Zz * Zz) || 1; Zx /= l; Zy /= l; Zz /= l;
    const Yx = Zy * Xz - Zz * Xy, Yy = Zz * Xx - Zx * Xz, Yz = Zx * Xy - Zy * Xx;     // y = z × x (so x = y × z)
    const Ox = Cx - Zx * 0.045, Oy = Cy - Zy * 0.045, Oz = Cz - Zz * 0.045;           // the grip (the palm under the phone's lower half)
    // the wrist: where the curled hand holds the phone there (0.16.19: as a weapon's grip), eased from where the clip has it
    V[15] = Zx; V[16] = Zy; V[17] = Zz; V[18] = Yx; V[19] = Yy; V[20] = Yz;
    const q = GPT[8]; gripWrist(o, body, 0, 8, Ox + Xx * q[0] + Yx * q[1] + Zx * q[2], Oy + Xy * q[0] + Yy * q[1] + Zy * q[2], Oz + Xz * q[0] + Yz * q[1] + Zz * q[2], Xx, Xy, Xz);
    jointPos(o, HA[0], body, V, 39);
    V[24] = V[39] + (V[24] - V[39]) * k; V[25] = V[40] + (V[25] - V[40]) * k; V[26] = V[41] + (V[26] - V[41]) * k;
    V[27] = -0.7; V[28] = -1; V[29] = -0.3;                            // (the elbow down and out)
    armIK(o, body, 0);
    if (k > 0.25) handTo(o, body, 0, 15, 18, RV);
    // the head bowed to it (about the neck, his left-right axis)
    const a = (PH_OFF[2] > 0.5 ? -0.05 : 0.38) * k, ca = Math.cos(a), sa = Math.sin(a);   // (0.14.0: a selfie: the arm far out, the head up, looking into the lens)
    R3[0] = 1; R3[1] = 0; R3[2] = 0; R3[3] = 0; R3[4] = ca; R3[5] = -sa; R3[6] = 0; R3[7] = sa; R3[8] = ca;
    jointPos(o, 4, body, V, 42); applyR(o, 5, V[42], V[43], V[44]);
    const A = crowd.J.anim, D = crowd.live, W = A.width;
    for (let bn = 0; bn < NB; bn++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const v = LF[o + bn * 12 + r * 4 + c] * (c === 3 ? 32767 / 4 : 32767);
        D[(slot * W + bn * 3 + r) * 4 + c] = v > 32767 ? 32767 : v < -32767 ? -32767 : Math.round(v);
    }
    P.live = slot;
    return true;
}

// ---------------------------------------------------------------- what he wears on his head and wrist (0.16.27, the clothes shops:
// src/sim/clothes.js): hats, glasses, watches, as small meshes in the cars' vertex format (parts: 0 gloss in the item's colour,
// 12 matte cloth in the item's colour, 1 dark glass, 2 chrome, 3 by vertex colour). Each is modelled in the rest pose (T-pose,
// facing +z, metres) about its bone's joint (the head's; the left hand's = the wrist) and carried by that bone's pose
// (accPose). Original shapes.
export const ACC_N = 16;                                              // cap, beanie, bucket, fedora, sunglasses, aviators, glasses, a watch (strap), a watch (metal)
const HC = [0, 0.12, 0.02];                                          // the head's centre from the head joint (rest, body 0: the head 1.58-1.81 m, the eyes 1.70 m, 8 cm before the joint's line)
function ell(cx, cy, cz, rx, ry, rz, a0, a1, rows, n, yBias) {        // rings of an ellipsoid from latitude a0 to a1 (radians, 0 the equator)
    const P = [];
    for (let i = 0; i <= rows; i++) {
        const a = a0 + (a1 - a0) * i / rows, cy2 = Math.cos(a), sy = Math.sin(a), ring = [];
        for (let k = 0; k < n; k++) { const t = k / n * 6.2832; ring.push([cx + Math.sin(t) * rx * cy2, cy + sy * ry + (yBias ? yBias(Math.cos(t)) * cy2 : 0), cz + Math.cos(t) * rz * cy2]); }
        P.push(ring);
    }
    return P;
}
function ringBand(cx, cy, cz, prof, n) {                              // a closed profile [r, y] swept round the vertical axis (a brim, a band)
    const P = prof.map(([r, y]) => { const R = []; for (let k = 0; k < n; k++) { const t = k / n * 6.2832; R.push([cx + Math.sin(t) * r, cy + y, cz + Math.cos(t) * r * 1.08]); } return R; });
    return P;
}
export function buildAcc(i) {
    const b = new Builder(4096), W = [255, 255, 255], DK = [24, 24, 26], hx = HC[0], hy = HC[1], hz = HC[2];
    if (i === 0) {                                                    // a baseball cap: six panels' crown, a button, a curved brim in front
        grid(b, ell(hx, hy + 0.012, hz - 0.004, 0.1, 0.098, 0.108, 0, 1.5, 6, 24, (c) => c * 0.012), 24, W, 12, 230, true, false);
        disc(b, hx, hy + 0.111, hz - 0.004, 0.011, 0, 1, 0, 10, W, 12);
        loft(b, [[hz + 0.07, hy + 0.012, 0.004, 0.092, 2.4], [hz + 0.12, hy + 0.004, 0.004, 0.086, 2.4], [hz + 0.165, hy - 0.006, 0.0035, 0.066, 2.2], [hz + 0.175, hy - 0.009, 0.003, 0.05, 2]], 16, W, 12, 220, true);
    } else if (i === 1) {                                             // a beanie: a knit dome down to the ears, a turned-up cuff
        grid(b, ell(hx, hy + 0.004, hz - 0.004, 0.103, 0.11, 0.112, 0, 1.52, 7, 24), 24, W, 12, 225, true, false);
        grid(b, ringBand(hx, hy, hz - 0.004, [[0.104, -0.02], [0.111, -0.016], [0.112, 0.018], [0.105, 0.024], [0.104, -0.02]], 24), 24, W, 12, 210, true, false);
    } else if (i === 2) {                                             // a bucket hat: a soft crown, a brim sloping down all round
        grid(b, ell(hx, hy + 0.02, hz - 0.004, 0.102, 0.09, 0.106, 0, 1.5, 6, 24), 24, W, 12, 228, true, false);
        grid(b, ringBand(hx, hy, hz - 0.004, [[0.1, 0.024], [0.158, -0.01], [0.158, -0.016], [0.1, 0.016], [0.1, 0.024]], 28), 28, W, 12, 215, true, false);
    } else if (i === 3) {                                             // a fedora: a tall crown with its pinch, a dark band, a flat brim turned up behind
        grid(b, ell(hx, hy + 0.03, hz - 0.004, 0.098, 0.105, 0.11, 0, 1.45, 6, 24, (c) => -0.012 * Math.max(0, c)), 24, W, 12, 228, true, false);
        grid(b, ringBand(hx, hy, hz - 0.004, [[0.1, 0.03], [0.102, 0.032], [0.102, 0.058], [0.099, 0.06], [0.1, 0.03]], 24), 24, DK, 3, 200, true, false);
        grid(b, ringBand(hx, hy, hz - 0.004, [[0.098, 0.034], [0.17, 0.03], [0.172, 0.024], [0.098, 0.028], [0.098, 0.034]], 28), 28, W, 12, 215, true, false);
    } else if (i >= 4 && i <= 6) {                                    // glasses: two lenses before the eyes, the bridge, the arms to the ears
        const ey = hy - 0.021, ez = hz + 0.094, fr = i === 5 ? 0 : 12, lp = 1;
        for (const s of [-1, 1]) {
            const cx = hx + s * 0.034, rx = i === 5 ? 0.025 : 0.024, ry = i === 4 ? 0.019 : i === 5 ? 0.022 : 0.017;
            const rim = []; for (let k = 0; k <= 24; k++) { const t = k / 24 * 6.2832; rim.push([cx + Math.cos(t) * rx, ey + Math.sin(t) * ry - (i === 5 ? Math.max(0, -Math.sin(t)) * 0.006 : 0), ez + 0.002 - Math.abs(Math.cos(t)) * 0.004]); }
            tube(b, rim, i === 6 ? 0.0028 : 0.0022, 6, W, fr, 225, false);
            if (i !== 6) { const L = []; L.push([cx, ey - (i === 5 ? 0.003 : 0), ez + 0.001]); for (let k = 0; k < 24; k++) L.push(rim[k]); const c0 = b.v(L[0][0], L[0][1], L[0][2], 0, 0, 1, 0, 0, 30, 30, 34, 245, 0, lp, 0, 0); const R = []; for (let k = 1; k < 25; k++) R.push(b.v(L[k][0], L[k][1], L[k][2], 0, 0, 1, 0, 0, 30, 30, 34, 235, 0, lp, 0, 0)); for (let k = 0; k < 24; k++) b.tri(c0, R[k], R[(k + 1) % 24]); }
            tube(b, [[cx + s * rx, ey + 0.004, ez - 0.002], [hx + s * 0.074, ey + 0.006, ez - 0.03], [hx + s * 0.08, ey + 0.004, hz - 0.03], [hx + s * 0.078, ey - 0.012, hz - 0.055]], 0.0022, 5, W, fr, 220, false);
        }
        tube(b, [[hx - 0.01, ey + 0.008, ez + 0.003], [hx, ey + 0.012, ez + 0.006], [hx + 0.01, ey + 0.008, ez + 0.003]], 0.0024, 5, W, fr, 225, false);
        if (i === 5) tube(b, [[hx - 0.058, ey + 0.021, ez - 0.001], [hx, ey + 0.024, ez + 0.006], [hx + 0.058, ey + 0.021, ez - 0.001]], 0.0016, 5, W, fr, 225, false);
    } else if (i === 9) {                                             // (0.42.0) a police peaked cap: the crown flaring to a flat top, a black
        // band with the cap's metal badge in front, a black lacquered visor
        grid(b, ringBand(hx, hy, hz - 0.006, [[0.105, 0.0], [0.108, 0.045], [0.128, 0.082], [0.132, 0.094], [0.124, 0.102], [0.0, 0.104]], 28), 28, W, 12, 228, true, false);
        grid(b, ringBand(hx, hy, hz - 0.006, [[0.104, -0.012], [0.109, -0.01], [0.109, 0.034], [0.105, 0.036], [0.104, -0.012]], 28), 28, DK, 3, 205, true, false);
        disc(b, hx, hy + 0.03, hz - 0.006 + 0.108 * 1.08 + 0.004, 0.016, 0, 0.2, 1, 12, [215, 180, 90], 2);
        loft(b, [[hz + 0.1, hy - 0.006, 0.003, 0.088, 2.2], [hz + 0.135, hy - 0.022, 0.003, 0.078, 2.2], [hz + 0.158, hy - 0.036, 0.0028, 0.058, 2], [hz + 0.165, hy - 0.04, 0.0025, 0.04, 2]], 16, [12, 12, 14], 3, 215, true);
    } else if (i === 10) {                                            // (0.42.0) a ballistic helmet: a high-cut shell over the ears, a rim, a
        // mount for night sight in front, the side rails
        grid(b, ell(hx, hy + 0.012, hz - 0.01, 0.124, 0.122, 0.134, -0.28, 1.52, 8, 28, (c) => (c > 0.4 ? (c - 0.4) * 0.05 : 0)), 28, W, 12, 228, true, false);
        grid(b, ringBand(hx, hy + 0.012 - 0.033, hz - 0.01, [[0.121, 0.0], [0.13, 0.002], [0.13, 0.01], [0.121, 0.012], [0.121, 0.0]], 28), 28, W, 12, 200, true, false);
        disc(b, hx, hy + 0.07, hz - 0.01 + 0.13 * 1.0, 0.022, 0, 0.45, 1, 4, DK, 3);
        for (const sx of [-1, 1]) tube(b, [[hx + sx * 0.125, hy + 0.005, hz - 0.07], [hx + sx * 0.127, hy + 0.012, hz + 0.03]], 0.008, 4, DK, 3, 205, true);
    } else if (i === 12 || i === 13) {                                // (0.52.0) a handcuff on the left / right wrist: the steel bow round
        // it, the cheek plate with the lock and its keyhole toward the other wrist
        const sg = i === 12 ? -1 : 1, x = sg * 0.012, P = [];
        for (let k = 0; k <= 28; k++) { const t = k / 28 * 6.2832; P.push([x, Math.sin(t) * 0.036 + 0.001, Math.cos(t) * 0.04 - 0.002]); }
        tube(b, P, 0.0062, 7, [214, 218, 226], 2, 245, false);
        loft(b, [[-0.02, -0.04, 0.009, 0.0085, 4], [-0.012, -0.043, 0.0125, 0.0095, 4], [0.012, -0.043, 0.0125, 0.0095, 4], [0.02, -0.04, 0.009, 0.0085, 4]], 10, [196, 200, 208], 2, 235, true, 0);
        disc(b, x, -0.0565, 0, 0.0035, 0, -1, 0, 8, [20, 20, 22], 3);
    } else if (i === 14) {                                            // the chain between them: two round eyes and two links, along +x, its middle at 0
        for (const [cx, up] of [[-0.027, 0], [-0.009, 1], [0.009, 0], [0.027, 1]]) {
            const P = []; for (let k = 0; k <= 14; k++) { const t = k / 14 * 6.2832, u = Math.sin(t) * 0.0085; P.push([cx + Math.cos(t) * 0.0135, up ? u : 0, up ? 0 : u]); }
            tube(b, P, 0.0028, 5, [206, 210, 218], 2, 240, false);
        }
    } else if (i === 15) {                                            // the pair ready in the officer's hand: both bows, folded over
        for (const s of [-1, 1]) { const P = []; for (let k = 0; k <= 24; k++) { const t = k / 24 * 6.2832; P.push([s * 0.008, Math.sin(t) * 0.036 + (s > 0 ? 0.02 : 0), 0.05 + Math.cos(t) * 0.038]); } tube(b, P, 0.0062, 6, [214, 218, 226], 2, 245, false); }
    } else if (i === 11) {                                            // (0.42.0) the motorcycle squad's open-face helmet: a deep white shell down to
        // the jaw behind and the brow in front, a dark peak, the chin strap
        grid(b, ell(hx, hy + 0.008, hz - 0.012, 0.128, 0.13, 0.14, -0.7, 1.55, 10, 28, (c) => (c > 0.0 ? c * c * 0.085 : 0)), 28, W, 12, 235, true, false);
        loft(b, [[hz + 0.115, hy + 0.045, 0.003, 0.09, 2.2], [hz + 0.15, hy + 0.04, 0.003, 0.08, 2.2], [hz + 0.17, hy + 0.033, 0.0026, 0.06, 2]], 16, [14, 14, 16], 3, 215, true);
        for (const sx of [-1, 1]) tube(b, [[hx + sx * 0.112, hy - 0.04, hz + 0.0], [hx + sx * 0.06, hy - 0.11, hz + 0.05], [hx, hy - 0.125, hz + 0.06]], 0.004, 4, DK, 3, 200, false);
    } else {                                                          // a watch on the left wrist (the back of the wrist up, +y): the strap round it, the case, the dial
        const sx = -0.03, P = [];
        for (const dx of [-0.011, 0.011]) { const R = []; for (let k = 0; k < 20; k++) { const t = k / 20 * 6.2832; R.push([sx + dx, Math.sin(t) * 0.03 + 0.002, Math.cos(t) * 0.034 - 0.002]); } P.push(R); }
        grid(b, P, 20, W, i === 7 ? 12 : 0, 225, true, false);
        // the case: a short cylinder standing on the back of the wrist, the dial a disc on it
        const cy = 0.033, cz = -0.002, cr = 0.018, ring0 = [], ring1 = [];
        for (let k = 0; k < 20; k++) { const t = k / 20 * 6.2832; ring0.push([sx + Math.cos(t) * cr, cy - 0.004, cz + Math.sin(t) * cr]); ring1.push([sx + Math.cos(t) * cr, cy + 0.007, cz + Math.sin(t) * cr]); }
        grid(b, [ring0, ring1], 20, [180, 180, 186], 2, 235, true, false);
        disc(b, sx, cy + 0.0075, cz, cr * 0.86, 0, 1, 0, 20, i === 7 ? [18, 18, 20] : [235, 232, 220], 3);
        disc(b, sx, cy + 0.008, cz, cr * 0.12, 0, 1, 0, 8, [200, 170, 80], 2);
    }
    return b;
}
// where accessory i goes on P: position + rotation (quaternion) into out[0..6]; false before the animation is in
function poseBone(P, bone, out) {
    if (P.live >= 0) { const o = (P.live * NB + bone) * 12; for (let i = 0; i < 12; i++) out[i] = LF[o + i]; return; }
    boneNow(P, bone, out, 0);
}
export function accPose(P, i, out) {
    if (!crowd.animI || !crowd.J.rest) return false;
    const bone = i === 7 || i === 8 || i === 12 ? 9 : i === 13 ? 13 : 5, M = MB, r = crowd.J.rest[P.body][bone];
    poseBone(P, bone, M);
    const hx = M[0] * r[0] + M[1] * r[1] + M[2] * r[2] + M[3], hy = M[4] * r[0] + M[5] * r[1] + M[6] * r[2] + M[7], hz = M[8] * r[0] + M[9] * r[1] + M[10] * r[2] + M[11];
    const sc = 0.9 + P.col[3] / 255 * 0.2, c = Math.cos(P.rh), s = Math.sin(P.rh);
    let xx = M[0], xy = M[4], xz = M[8], yx = M[1], yy = M[5], yz = M[9];
    let t1 = c * xx + s * xz, t2 = -s * xx + c * xz; xx = t1; xz = t2; t1 = c * yx + s * yz; t2 = -s * yx + c * yz; yx = t1; yz = t2;
    const xl = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const dd = yx * xx + yy * xy + yz * xz; yx -= xx * dd; yy -= xy * dd; yz -= xz * dd;
    const yl = Math.sqrt(yx * yx + yy * yy + yz * yz) || 1; yx /= yl; yy /= yl; yz /= yl;
    const zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
    out[0] = P.rx + (c * hx + s * hz) * sc; out[1] = P.y + hy * sc; out[2] = P.rz + (-s * hx + c * hz) * sc;
    toQuat(out, xx, xy, xz, yx, yy, yz, zx, zy, zz);
    return true;
}
// (0.52.0) the cuffs' chain between P's two wrists: its middle and its line into out[0..6]; false while the wrists are apart
const CHA = new Float32Array(7), CHB = new Float32Array(7);
export function chainPose(P, out) {
    if (!accPose(P, 12, CHA) || !accPose(P, 13, CHB)) return false;
    let x = CHB[0] - CHA[0], y = CHB[1] - CHA[1], z = CHB[2] - CHA[2]; const l = Math.sqrt(x * x + y * y + z * z); if (l > 0.3 || l < 0.01) return false;
    x /= l; y /= l; z /= l; let ux = -x * y, uy = 1 - y * y, uz = -z * y; const ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    out[0] = (CHA[0] + CHB[0]) / 2; out[1] = (CHA[1] + CHB[1]) / 2; out[2] = (CHA[2] + CHB[2]) / 2;
    toQuat(out, x, y, z, ux, uy, uz, y * uz - z * uy, z * ux - x * uz, x * uy - y * ux);
    return true;
}
