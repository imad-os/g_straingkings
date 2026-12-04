// The crowd's people from the Quaternius CC0 packs (GitHub release `Cld` of this repo):
//   Universal Base Characters (2 bodies, hairstyles) + Universal Animation Library (clips on the same skeleton).
// Out (assets/people/):
//   people.json  layout of people.bin, the clips, the regions
//   people.bin   per body (male, female) 3 levels of detail (vertices 28 bytes + 16-bit indices) and the baked animation
//                (one row per frame: 22 bones x 3 texels RGBA16I = the bone's 3x4 skinning matrix)
//   people.ktx2  5 layers 512²: male skin, female skin, hair 1, hair 2, eye (ETC1S)
// Clothes are painted and shaped here: every body vertex gets a region (face, hands, forearm, torso, thigh, ...) and an
// offset (the body smoothed + pushed out along the normal) that the shader applies where the person's outfit covers it.
//   node tools/people.mjs [--info]      (downloads the two zips into raw/quaternius/ when missing)
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { loadGltf, invert, worldMats, mul, trs as trsM } from './lib/gltf.mjs';
import { readFbx } from './lib/fbx.mjs';

const INFO = process.argv.includes('--info');
const RAW = 'raw/quaternius', OUT = 'assets/people', REL = 'https://github.com/imad-os/g_straingkings/releases/download/Cld/';
const ZIPS = ['Universal.Base.Characters.Standard.zip', 'Universal.Animation.Library.Standard.zip', 'Universal.Animation.Library.2.Standard.zip'];
fs.mkdirSync(RAW, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
for (const z of ZIPS) {
    const f = path.join(RAW, z), d = path.join(RAW, z.replace('.zip', ''));
    if (!fs.existsSync(f)) execFileSync('curl', ['-sSL', '-o', f, REL + z], { stdio: 'inherit' });
    if (!fs.existsSync(d)) { fs.mkdirSync(d); execFileSync('unzip', ['-q', '-o', f, '-d', d]); }
}
const UBC = path.join(RAW, 'Universal.Base.Characters.Standard', 'Universal Base Characters[Standard]');
const UAL = path.join(RAW, 'Universal.Animation.Library.Standard', 'Universal Animation Library[Standard]');
const UAL2 = path.join(RAW, 'Universal.Animation.Library.2.Standard', 'Universal Animation Library 2[Standard]');   // (0.17.8, COMBAT.md Stage 2)
const BODY_DIR = path.join(UBC, 'Base Characters', 'Godot - UE');
const HAIR_DIR = path.join(UBC, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)');
const TEX_DIR = path.join(UBC, 'Base Characters', 'Textures');

// ---------------------------------------------------------------- skeleton: 22 bones kept (fingers -> hand, leaves -> parent)
const KEEP = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l',
    'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const NB = KEEP.length, KI = Object.fromEntries(KEEP.map((n, i) => [n, i]));
const CHILD = { spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head', clavicle_l: 'upperarm_l', upperarm_l: 'lowerarm_l',
    lowerarm_l: 'hand_l', clavicle_r: 'upperarm_r', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', thigh_l: 'calf_l', calf_l: 'foot_l', thigh_r: 'calf_r', calf_r: 'foot_r' };

// regions (the shader decides per person what covers each one, with straight hems drawn per pixel: shaders.js PEOPLE_*)
const R = { HEAD: 0, NECK: 1, HAND: 2, ARM: 3, TRUNK: 4, LEG: 5, ROBE: 6, HAIR1: 12, HAIR2: 13, HAIR3: 14, BEARD: 15, BROWS: 16, EYES: 17 };

const BODIES = [
    { name: 'male', file: 'Superhero_Male_FullBody.gltf', skin: 'T_Superhero_Male_Ligh.png', layer: 0,
        hair: [['Hair_SimpleParted', R.HAIR1], ['Hair_Buzzed', R.HAIR2], ['Hair_Beard', R.BEARD]],
        // the superhero's bulk down to a regular man: radial scale around each bone
        face: [0.068, 0.088],
        girth: { upperarm_l: 0.84, upperarm_r: 0.84, lowerarm_l: 0.9, lowerarm_r: 0.9, spine_03: 0.93, spine_02: 0.95, neck_01: 0.84, clavicle_l: 0.9, clavicle_r: 0.9, thigh_l: 0.95, thigh_r: 0.95, calf_l: 0.95, calf_r: 0.95 } },
    { name: 'female', file: 'Superhero_Female_FullBody.gltf', skin: 'T_Superhero_Female_Light_BaseColor.png', layer: 1,
        hair: [['Hair_Long', R.HAIR1], ['Hair_Buns', R.HAIR2], ['Hair_BuzzedFemale', R.HAIR3]],
        face: [0.062, 0.084],
        girth: { upperarm_l: 0.92, upperarm_r: 0.92, neck_01: 0.94, spine_03: 0.98 } }
];
const LAYER_OF_MAT = { MI_Hair_1: 2, MI_Hair_2: 3, MI_Eyes: 4 };
// levels of detail: triangles wanted per part
const LOD_TRIS = [{ body: 3600, robe: 480, hair: 700, beard: 260, brows: 140, eyes: 160 }, { body: 1150, robe: 160, hair: 220, beard: 80, brows: 40, eyes: 40 },
    { body: 360, robe: 60, hair: 70, beard: 24, brows: 0, eyes: 0 }];

// clips: [Universal Animation Library name, our name, loops]
const CLIPS = [['Idle_Loop', 'idle', 1], ['Idle_Talking_Loop', 'talk', 1], ['Walk_Loop', 'walk', 1], ['Walk_Formal_Loop', 'walk2', 1],
    ['Jog_Fwd_Loop', 'jog', 1], ['Sprint_Loop', 'run', 1], ['Sitting_Idle_Loop', 'sit', 1], ['Sitting_Talking_Loop', 'sitTalk', 1],
    ['Crouch_Idle_Loop', 'cower', 1], ['Death01', 'die', 0], ['Hit_Chest', 'hit', 0], ['Punch_Jab', 'jab', 0], ['Punch_Cross', 'cross', 0],
    ['Pistol_Idle_Loop', 'pistol', 1], ['Pistol_Shoot', 'shoot', 0], ['Interact', 'interact', 0], ['Dance_Loop', 'dance', 1], ['Driving_Loop', 'drive', 1],
    // Phase 2 (on foot, cars, combat): crouched walk, head hit, jump, aiming, reload, dodge roll, bat swing, pushing, picking up,
    // sitting down into a car seat and getting up out of it
    ['Crouch_Fwd_Loop', 'crouchWalk', 1], ['Hit_Head', 'hitHead', 0], ['Jump_Start', 'jumpStart', 0], ['Jump_Loop', 'jumpLoop', 1], ['Jump_Land', 'jumpLand', 0],
    ['Pistol_Aim_Neutral', 'aim', 0], ['Pistol_Aim_Up', 'aimUp', 0], ['Pistol_Aim_Down', 'aimDown', 0], ['Pistol_Reload', 'reload', 0], ['Roll', 'roll', 0],
    ['Sword_Attack', 'swing', 0], ['Sword_Idle', 'swingIdle', 1], ['Push_Loop', 'push', 1], ['PickUp_Table', 'pickup', 0], ['Sitting_Enter', 'sitEnter', 0], ['Sitting_Exit', 'sitExit', 0],
    // (COMBAT.md Stage 2) from Universal Animation Library 2 ('2:' = that file; 'A+B' = the clips played one after the other)
    // the lunge (a diving punch that reaches a man ~2 m away; its recovery ends in the jab / cross guard), knocked down, getting up
    ['2:Melee_Hook+Melee_Hook_Rec', 'lunge', 0], ['2:Hit_Knockback', 'knockback', 0], ['2:LayToIdle', 'getUp', 0],
    // (COMBAT.md Stage 2, the owner's Mixamo files 2026-12-04, 'mx:' = raw/mixamo/<name>.fbx, retargeted below): a power right hand
    // (Mixamo "Punching": the fist dips, drives straight, sweeps across) and a high front kick with the right leg
    ['mx:Punching', 'power', 0], ['mx:Kick', 'kick', 0],
    // (0.17.15, three more kicks; the 4th value: the frames kept, the clip's idle lead-in and tail cut off)
    ['mx:Roundhouse', 'round', 0, [14, 62]], ['mx:MmaKick', 'mma', 0, [10, 40]], ['mx:Kicking', 'snap', 0, [8, 40]]];
if (process.env.CAND) for (const c of process.env.CAND.split(',')) CLIPS.push(['2:' + c, 'cand_' + c, 0]);   // (dev: clips to look at)
const FPS = 30;

// ---------------------------------------------------------------- small vector helpers
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rot3 = (m) => { const c = [0, 4, 8].map(o => norm([m[o], m[o + 1], m[o + 2]])); return c; };   // columns
const m3mul = (a, b) => [0, 1, 2].map(c => [0, 1, 2].map(r => a[0][r] * b[c][0] + a[1][r] * b[c][1] + a[2][r] * b[c][2]));
const m3T = (a) => [0, 1, 2].map(c => [a[0][c], a[1][c], a[2][c]]);
const m3v = (a, v) => [a[0][0] * v[0] + a[1][0] * v[1] + a[2][0] * v[2], a[0][1] * v[0] + a[1][1] * v[1] + a[2][1] * v[2], a[0][2] * v[0] + a[1][2] * v[1] + a[2][2] * v[2]];
const pos4 = (m) => [m[12], m[13], m[14]];
const wrap = (u) => u < 0 || u > 1 ? u - Math.floor(u) : u;

// world matrices with every skeleton turned to face +Z (the game's forward, as the cars)
let Q = null;
function skeleton(G) {
    const { W, parent } = worldMats(G.J);
    const byName = {}; G.J.nodes.forEach((n, i) => byName[n.name] = i);
    return { G, W: W.map(m => mul(Q, m)), parent, byName };
}
// (0.16.19, owner: "the weapon is clearing off its place in the hand") the bodies' fingers are modelled straight and flat, and
// they are skinned to the hand (no finger bones in the game): every hand was an open plank and a gun or a knife sat against it.
// The fingers are now curled into a loose grip before skinning (the finger joints of the rest skeleton turned toward the palm,
// the thumb folded across): a hand that holds round a ~3.5 cm handle, natural when empty too. GRIP: per side, the point the
// handle runs through (the centre of the curl, rest space), written to people.json `grip` for src/world/weapons.js.
const CURL = { index: [62, 82, 50], middle: [66, 86, 52], ring: [70, 88, 52], pinky: [74, 90, 54] }, THUMB = [38, 22, 26];
function turnAbout(sk, root, ax, ang, c) {                       // turn joint `root` and everything under it by ang (rad) about axis ax through c
    const s = Math.sin(ang), co = Math.cos(ang), t = 1 - co, [x, y, z] = norm(ax);
    const R = [co + x * x * t, x * y * t - z * s, x * z * t + y * s, y * x * t + z * s, co + y * y * t, y * z * t - x * s, z * x * t - y * s, z * y * t + x * s, co + z * z * t];
    const under = (i) => { for (let n = i; n >= 0; n = sk.parent[n]) if (n === root) return true; return false; };
    for (let i = 0; i < sk.W.length; i++) {
        if (!under(i)) continue;
        const m = Float64Array.from(sk.W[i]);
        for (let col = 0; col < 3; col++) { const a = m[col * 4], b = m[col * 4 + 1], d = m[col * 4 + 2]; m[col * 4] = R[0] * a + R[1] * b + R[2] * d; m[col * 4 + 1] = R[3] * a + R[4] * b + R[5] * d; m[col * 4 + 2] = R[6] * a + R[7] * b + R[8] * d; }
        const px = m[12] - c[0], py = m[13] - c[1], pz = m[14] - c[2];
        m[12] = R[0] * px + R[1] * py + R[2] * pz + c[0]; m[13] = R[3] * px + R[4] * py + R[5] * pz + c[1]; m[14] = R[6] * px + R[7] * py + R[8] * pz + c[2];
        sk.W[i] = m;
    }
}
function curlHands(sk) {
    const grip = [];
    for (const sd of ['r', 'l']) {
        const id = (n) => sk.byName[n + '_' + sd], P = (n) => pos4(sk.W[id(n)]);
        const hand = P('hand'), palmN = [0, -1, 0];                 // (the rest pose: palms down)
        for (const f in CURL) for (let k = 0; k < 3; k++) {
            const j = f + '_0' + (k + 1), nx = k < 2 ? f + '_0' + (k + 2) : f + '_04_leaf';
            const p = P(j), dir = norm(sub(P(nx), p)), ax = norm([dir[1] * palmN[2] - dir[2] * palmN[1], dir[2] * palmN[0] - dir[0] * palmN[2], dir[0] * palmN[1] - dir[1] * palmN[0]]);
            turnAbout(sk, id(j), ax, CURL[f][k] * Math.PI / 180, p);
        }
        // the thumb: swung under the palm toward the fingers (about the hand's long axis), then bent at its two joints
        const along = norm(sub(P('middle_01'), hand)), sg = sd === 'r' ? 1 : -1;
        turnAbout(sk, id('thumb_01'), along, sg * THUMB[0] * Math.PI / 180, P('thumb_01'));
        for (let k = 1; k < 3; k++) {
            const j = 'thumb_0' + (k + 1), nx = k < 2 ? 'thumb_03' : 'thumb_04_leaf', p = P(j), dir = norm(sub(P(nx), p));
            const tw = norm(sub(P('index_02'), p)), ax = norm([dir[1] * tw[2] - dir[2] * tw[1], dir[2] * tw[0] - dir[0] * tw[2], dir[0] * tw[1] - dir[1] * tw[0]]);
            turnAbout(sk, id(j), ax, THUMB[k] * Math.PI / 180, p);
        }
        // the handle's centre: inside the middle finger's curl, at the depth of its knuckle and fingertip
        const m1 = P('middle_01'), m2 = P('middle_02'), m3 = P('middle_03'), m4 = P('middle_04_leaf');
        grip.push([0, 1, 2].map(a => +((m1[a] + m2[a] + m3[a] + m4[a]) / 4).toFixed(4)));
    }
    return grip;
}
function keptOf(sk, node) { for (let n = node; n >= 0; n = sk.parent[n]) { const k = KI[sk.G.J.nodes[n].name]; if (k !== undefined) return k; } return 0; }

// one skinned mesh node -> rest positions (world, facing +Z), normals, uvs, 2 bones per vertex, indices, layer
function readPart(sk, nodeName, attach) {
    const { G } = sk, J = G.J;
    const ni = J.nodes.findIndex(n => n.name === nodeName && n.mesh != null);
    if (ni < 0) throw new Error('no mesh node ' + nodeName);
    const node = J.nodes[ni], mesh = J.meshes[node.mesh], skin = J.skins[node.skin];
    const ibm = G.acc(skin.inverseBindMatrices);
    const jm = skin.joints.map((j, k) => mul(sk.W[j], Float64Array.from(ibm.subarray(k * 16, k * 16 + 16))));
    const P = [], N = [], UV = [], B = [], WT = [], I = [];
    let mat = null;
    for (const pr of mesh.primitives) {
        const base = P.length / 3;
        const pos = G.acc(pr.attributes.POSITION), nrm = G.acc(pr.attributes.NORMAL), uv = G.acc(pr.attributes.TEXCOORD_0);
        const jo = G.acc(pr.attributes.JOINTS_0, false), we = G.acc(pr.attributes.WEIGHTS_0);
        const idx = pr.indices != null ? G.acc(pr.indices, false) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
        mat = J.materials[pr.material].name;
        for (let v = 0; v < pos.length / 3; v++) {
            const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
            let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
            const acc = new Float64Array(NB);
            for (let k = 0; k < 4; k++) {
                const w = we[v * 4 + k]; if (!w) continue;
                const m = jm[jo[v * 4 + k]];
                px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
                qx += w * (m[0] * nx + m[4] * ny + m[8] * nz); qy += w * (m[1] * nx + m[5] * ny + m[9] * nz); qz += w * (m[2] * nx + m[6] * ny + m[10] * nz);
                acc[keptOf(sk, skin.joints[jo[v * 4 + k]])] += w;
            }
            let p = [px, py, pz], n = norm([qx, qy, qz]);
            if (attach) { p = attach(p); n = norm(attach(n, true)); }
            P.push(...p); N.push(...n); UV.push(uv[v * 2], uv[v * 2 + 1]);
            // two strongest bones, weights renormalised
            let b0 = 0, b1 = 0;
            for (let k = 1; k < NB; k++) if (acc[k] > acc[b0]) b0 = k;
            b1 = b0 === 0 ? 1 : 0;
            for (let k = 0; k < NB; k++) if (k !== b0 && acc[k] > acc[b1]) b1 = k;
            const s = acc[b0] + acc[b1];
            B.push(b0, b1); WT.push(s > 0 ? acc[b0] / s : 1);
        }
        for (let i = 0; i < idx.length; i++) I.push(base + idx[i]);
    }
    return { P: Float64Array.from(P), N: Float64Array.from(N), UV: Float32Array.from(UV), B: Uint8Array.from(B), WT: Float32Array.from(WT), I: Uint32Array.from(I), mat };
}

// ---------------------------------------------------------------- mesh tools
function weld(P) {                    // same position -> same id
    const map = new Map(), id = new Int32Array(P.length / 3); let n = 0;
    for (let v = 0; v < id.length; v++) {
        const key = Math.round(P[v * 3] * 2e4) + ',' + Math.round(P[v * 3 + 1] * 2e4) + ',' + Math.round(P[v * 3 + 2] * 2e4);
        let k = map.get(key); if (k === undefined) { k = n++; map.set(key, k); } id[v] = k;
    }
    return { id, n };
}
function neighbours(I, id, n) {
    const nb = Array.from({ length: n }, () => new Set());
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
        const a = id[I[t + e]], b = id[I[t + (e + 1) % 3]]; if (a !== b) { nb[a].add(b); nb[b].add(a); }
    }
    return nb.map(s => Int32Array.from(s));
}
// ambient occlusion: the mesh drawn into a 1.2 cm voxel grid, 32 rays per vertex
function bakeAO(occP, occI, P, N) {
    const C = 0.012, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < occP.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], occP[i + a]); mx[a] = Math.max(mx[a], occP[i + a]); }
    for (let a = 0; a < 3; a++) { mn[a] -= 0.35; mx[a] += 0.35; }
    const D = [0, 1, 2].map(a => Math.ceil((mx[a] - mn[a]) / C)), grid = new Uint8Array(D[0] * D[1] * D[2]);
    const cell = (x, y, z) => { const i = Math.floor((x - mn[0]) / C), j = Math.floor((y - mn[1]) / C), k = Math.floor((z - mn[2]) / C); return (i < 0 || j < 0 || k < 0 || i >= D[0] || j >= D[1] || k >= D[2]) ? -1 : (k * D[1] + j) * D[0] + i; };
    for (let t = 0; t < occI.length; t += 3) {
        const a = occI[t] * 3, b = occI[t + 1] * 3, c = occI[t + 2] * 3;
        const l = Math.max(Math.hypot(occP[a] - occP[b], occP[a + 1] - occP[b + 1], occP[a + 2] - occP[b + 2]), Math.hypot(occP[a] - occP[c], occP[a + 1] - occP[c + 1], occP[a + 2] - occP[c + 2]), Math.hypot(occP[b] - occP[c], occP[b + 1] - occP[c + 1], occP[b + 2] - occP[c + 2]));
        const n = Math.max(1, Math.ceil(l / (C * 0.5)));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
            const u = i / n, v = j / n, w = 1 - u - v;
            const q = cell(occP[a] * w + occP[b] * u + occP[c] * v, occP[a + 1] * w + occP[b + 1] * u + occP[c + 1] * v, occP[a + 2] * w + occP[b + 2] * u + occP[c + 2] * v);
            if (q >= 0) grid[q] = 1;
        }
    }
    const DIRS = []; for (let i = 0; i < 32; i++) { const r = Math.sqrt((i + 0.5) / 32), ph = i * 2.39996; DIRS.push([r * Math.cos(ph), r * Math.sin(ph), Math.sqrt(1 - r * r)]); }
    const ao = new Float32Array(P.length / 3);
    for (let v = 0; v < ao.length; v++) {
        const n = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], t = norm(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0]), bt = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
        let occ = 0;
        for (const d of DIRS) {
            const r = [t[0] * d[0] + bt[0] * d[1] + n[0] * d[2], t[1] * d[0] + bt[1] * d[1] + n[1] * d[2], t[2] * d[0] + bt[2] * d[1] + n[2] * d[2]];
            for (let s = 0.03; s < 0.3; s += C) {
                const q = cell(P[v * 3] + r[0] * s, P[v * 3 + 1] + r[1] * s, P[v * 3 + 2] + r[2] * s);
                if (q >= 0 && grid[q]) { occ += 1 - (s - 0.03) / 0.3; break; }
            }
        }
        ao[v] = Math.max(0.2, 1 - occ / DIRS.length * 1.15);
    }
    return ao;
}

// ---------------------------------------------------------------- read everything
const ANIM = loadGltf(path.join(UAL, 'Unreal-Godot', 'UAL1_Standard.glb'));
{   // which way the rig faces: from the ankle to the toes
    Q = new Float64Array(16); Q[0] = Q[5] = Q[10] = Q[15] = 1;
    const G = loadGltf(path.join(BODY_DIR, BODIES[0].file)), sk = skeleton(G);
    const fw = sub(pos4(sk.W[sk.byName.ball_l]), pos4(sk.W[sk.byName.foot_l]));
    if (fw[2] < 0) { Q[0] = -1; Q[10] = -1; }
    if (INFO) console.log('toes', fw.map(v => v.toFixed(3)).join(','), 'turned', fw[2] < 0);
}
const animSk = skeleton(ANIM);
const ANIM2 = loadGltf(path.join(UAL2, 'Unreal-Godot', 'UAL2_Standard.glb')), animSk2 = skeleton(ANIM2);

const meshesOut = [], bodyRest = [];
for (const BD of BODIES) {
    const G = loadGltf(path.join(BODY_DIR, BD.file)), sk = skeleton(G);
    const rest = KEEP.map(n => sk.W[sk.byName[n]]);
    const RP = rest.map(pos4), RR = rest.map(rot3);
    const grip = curlHands(sk);                                     // (0.16.19: the fingers curled into a grip)
    if (INFO) console.log(BD.name, 'grip', JSON.stringify(grip));
    bodyRest.push({ RP, RR, sk, grip });
    const meshNodes = G.J.nodes.filter(n => n.mesh != null).map(n => n.name);
    const bodyNode = meshNodes.find(n => !/^Eye/.test(n));
    const body = readPart(sk, bodyNode);
    if (INFO) {
        let mn = [9, 9, 9], mx = [-9, -9, -9];
        for (let v = 0; v < body.P.length / 3; v++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], body.P[v * 3 + a]); mx[a] = Math.max(mx[a], body.P[v * 3 + a]); }
        console.log(BD.name, 'mesh nodes', meshNodes.join(','), 'bbox', mn.map(v => v.toFixed(2)), mx.map(v => v.toFixed(2)));
        console.log('  head', RP[KI.Head].map(v => v.toFixed(3)).join(','), 'hand_l', RP[KI.hand_l].map(v => v.toFixed(3)).join(','), 'upperarm_l', RP[KI.upperarm_l].map(v => v.toFixed(3)).join(','), 'pelvis', RP[0].map(v => v.toFixed(3)).join(','));
    }
    // --- girth: radial scale around the bone's segment
    const segOf = (k) => { const c = CHILD[KEEP[k]]; return c ? [RP[k], RP[KI[c]]] : null; };
    for (let v = 0; v < body.P.length / 3; v++) {
        const p = [body.P[v * 3], body.P[v * 3 + 1], body.P[v * 3 + 2]];
        let out = [0, 0, 0];
        for (let s = 0; s < 2; s++) {
            const k = body.B[v * 2 + s], w = s ? 1 - body.WT[v] : body.WT[v], g = BD.girth[KEEP[k]], seg = segOf(k);
            let q = p;
            if (g && seg) {
                const ab = sub(seg[1], seg[0]), t = Math.max(0, Math.min(1, dot(sub(p, seg[0]), ab) / dot(ab, ab)));
                const c = [seg[0][0] + ab[0] * t, seg[0][1] + ab[1] * t, seg[0][2] + ab[2] * t];
                q = [c[0] + (p[0] - c[0]) * g, c[1] + (p[1] - c[1]) * g, c[2] + (p[2] - c[2]) * g];
            }
            out = [out[0] + q[0] * w, out[1] + q[1] * w, out[2] + q[2] * w];
        }
        body.P[v * 3] = out[0]; body.P[v * 3 + 1] = out[1]; body.P[v * 3 + 2] = out[2];
    }
    // --- reference lines of the rest pose (T-pose, facing +Z) for the shader: sleeves, trouser legs, collar, waist, face
    const H = RP[KI.Head];
    let hy0 = 9, hy1 = -9, hz0 = 9, hz1 = -9;
    for (let v = 0; v < body.P.length / 3; v++) if (KEEP[body.B[v * 2]] === 'Head') { hy0 = Math.min(hy0, body.P[v * 3 + 1]); hy1 = Math.max(hy1, body.P[v * 3 + 1]); hz0 = Math.min(hz0, body.P[v * 3 + 2]); hz1 = Math.max(hz1, body.P[v * 3 + 2]); }
    const shoulderX = Math.abs(RP[KI.upperarm_l][0]), wristX = Math.abs(RP[KI.hand_l][0]), hipY = RP[KI.thigh_l][1], ankleY = RP[KI.foot_l][1];
    const waistY = RP[0][1] + 0.09, collarY = RP[KI.neck_01][1] - 0.03, neckZ = RP[KI.neck_01][2], shoeY = ankleY + 0.035;
    const legT = (y) => (hipY - y) / (hipY - ankleY) * 2, shoeT = legT(shoeY);
    const ref = { b0: [shoulderX, wristX, hipY, ankleY], b1: [collarY, waistY, shoeT, neckZ],
        b2: [hy0 + 0.31 * (hy1 - hy0), hz0 + 0.6 * (hz1 - hz0), BD.face[0], BD.face[1]],
        b3: [Math.abs(RP[KI.thigh_l][0]), RP[KI.thigh_l][2], (wristX - shoulderX) / 2, (hipY - ankleY) / 2] };
    if (INFO) console.log('  head y', hy0.toFixed(3), hy1.toFixed(3), 'z', hz0.toFixed(3), hz1.toFixed(3), 'ref', JSON.stringify(ref, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
    const vreg = new Uint8Array(body.P.length / 3);
    for (let v = 0; v < vreg.length; v++) {
        const b = KEEP[body.B[v * 2]];
        vreg[v] = b === 'Head' ? R.HEAD : b === 'neck_01' ? R.NECK : b.startsWith('hand') ? R.HAND : b.startsWith('lowerarm') || b.startsWith('upperarm') ? R.ARM
            : b.startsWith('thigh') || b.startsWith('calf') || b.startsWith('foot') || b.startsWith('ball') ? R.LEG : R.TRUNK;
    }
    const parts = [{ kind: 'body', P: body.P, N: body.N, UV: body.UV, B: body.B, WT: body.WT, I: body.I, REG: vreg, OFF: new Float32Array(body.P.length), layer: BD.layer }];
    clothes(parts[0], { waistY, shoeY, legT, hipY, pelvisZ: RP[0][2] });
    parts.push(robe(parts[0], { waistY, ankleY, hipY }));
    // --- eyebrows and eyes (from the body file), hair (rigged to the head bone, moved onto this body's head)
    for (const nm of meshNodes) if (nm !== bodyNode) {
        const p = readPart(sk, nm), r = p.mat === 'MI_Eyes' ? R.EYES : R.BROWS;
        parts.push(fixedPart(p, r, LAYER_OF_MAT[p.mat], r === R.EYES ? 'eyes' : 'brows'));
    }
    for (const [file, r] of BD.hair) {
        const HG = loadGltf(path.join(HAIR_DIR, file + '.gltf')), hsk = skeleton(HG);
        const M = mul(sk.W[sk.byName.Head], invert(hsk.W[hsk.byName.Head]));
        const attach = (p, dir) => dir ? [M[0] * p[0] + M[4] * p[1] + M[8] * p[2], M[1] * p[0] + M[5] * p[1] + M[9] * p[2], M[2] * p[0] + M[6] * p[1] + M[10] * p[2]]
            : [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];
        const p = readPart(hsk, HG.J.nodes.find(n => n.mesh != null).name, attach);
        if (INFO) console.log('  hair', file, 'head moved by', [M[12], M[13], M[14]].map(v => v.toFixed(3)).join(','), 'tris', p.I.length / 3);
        parts.push(fixedPart(p, r, LAYER_OF_MAT[p.mat], r === R.BEARD ? 'beard' : 'hair'));
    }
    // --- ambient occlusion: body + eyes + brows always; each hair part also against itself
    {
        const always = parts.filter(p => p.kind !== 'hair' && p.kind !== 'beard');
        const [oP, oI] = merge(always);
        for (const p of always) p.AO = bakeAO(oP, oI, p.P, p.N);
        for (const p of parts) if (p.kind === 'hair' || p.kind === 'beard') { const [hP, hI] = merge([...always, p]); p.AO = bakeAO(hP, hI, p.P, p.N); }
    }
    meshesOut.push({ BD, parts, ref });
}

function fixedPart(p, r, layer, kind) {
    return { kind, P: p.P, N: p.N, UV: p.UV, B: p.B, WT: p.WT, I: p.I, REG: new Uint8Array(p.P.length / 3).fill(r), OFF: new Float32Array(p.P.length), layer };
}
function merge(parts) {
    let nv = 0, ni = 0; for (const p of parts) { nv += p.P.length; ni += p.I.length; }
    const P = new Float64Array(nv), I = new Uint32Array(ni); let ov = 0, oi = 0;
    for (const p of parts) { P.set(p.P, ov); for (let i = 0; i < p.I.length; i++) I[oi + i] = p.I[i] + ov / 3; ov += p.P.length; oi += p.I.length; }
    return [P, I];
}
// Clothes as offsets: Taubin smoothing per group (shirt + trousers, headscarf, shoes) with the group borders fixed,
// then pushed out along the normal: trousers wider toward the ankle, a looser shirt, the scarf well off the head.
function clothes(p, ref) {
    const W = weld(p.P), nb = neighbours(p.I, W.id, W.n);
    const grp = new Int8Array(W.n).fill(-1), border = new Uint8Array(W.n);
    const groupOf = (v) => { const r = p.REG[v]; return r === R.HAND ? 0 : r === R.HEAD || r === R.NECK ? 2 : r === R.LEG && p.P[v * 3 + 1] < ref.shoeY + 0.015 ? 3 : 1; };
    for (let v = 0; v < W.id.length; v++) { const w = W.id[v], g = groupOf(v); if (grp[w] >= 0 && grp[w] !== g) border[w] = 1; grp[w] = g; }
    for (let w = 0; w < W.n; w++) for (const q of nb[w]) if (grp[q] !== grp[w]) border[w] = 1;
    const near = new Uint8Array(W.n);
    for (let w = 0; w < W.n; w++) if (border[w]) for (const q of nb[w]) near[q] = 1;
    const pos = new Float64Array(W.n * 3), nrm = new Float64Array(W.n * 3);
    for (let v = 0; v < W.id.length; v++) for (let a = 0; a < 3; a++) { pos[W.id[v] * 3 + a] = p.P[v * 3 + a]; nrm[W.id[v] * 3 + a] += p.N[v * 3 + a]; }
    const orig = Float64Array.from(pos);
    // trousers do not show the body between the legs: the front of the crotch no further out than the thighs beside it
    for (let w = 0; w < W.n; w++) {
        if (grp[w] !== 1) continue;
        const x = pos[w * 3], y = pos[w * 3 + 1], z = pos[w * 3 + 2];
        if (Math.abs(x) > 0.075 || y < ref.hipY - 0.17 || y > ref.hipY + 0.07 || z < ref.pelvisZ) continue;
        let zr = -9;
        for (let q = 0; q < W.n; q++) { if (grp[q] !== 1) continue; const ax = Math.abs(pos[q * 3]); if (ax > 0.075 && ax < 0.125 && Math.abs(pos[q * 3 + 1] - y) < 0.02) zr = Math.max(zr, pos[q * 3 + 2]); }
        if (zr > -9 && z > zr - 0.01) pos[w * 3 + 2] = zr - 0.01;
    }
    const rest = orig, ITER = [0, 30, 16, 4];
    const step = (f, it) => {
        const nx = Float64Array.from(pos);
        for (let w = 0; w < W.n; w++) {
            if (grp[w] <= 0 || border[w] || it >= ITER[grp[w]]) continue;
            let sx = 0, sy = 0, sz = 0, c = 0;
            for (const q of nb[w]) { sx += pos[q * 3]; sy += pos[q * 3 + 1]; sz += pos[q * 3 + 2]; c++; }
            if (!c) continue;
            nx[w * 3] += f * (sx / c - pos[w * 3]); nx[w * 3 + 1] += f * (sy / c - pos[w * 3 + 1]); nx[w * 3 + 2] += f * (sz / c - pos[w * 3 + 2]);
        }
        pos.set(nx);
    };
    for (let it = 0; it < 30; it++) { step(0.6, it); step(-0.62, it); }
    for (let it = 0; it < 8; it++) step(0.5, 0);                      // and a plain blur: no muscles under a shirt
    for (let v = 0; v < W.id.length; v++) {
        const w = W.id[v], r = p.REG[v], y = p.P[v * 3 + 1], g = grp[w]; if (!g) continue;
        let th;
        if (g === 2) th = 0.02;
        else if (g === 3) th = 0.007;
        else if (r === R.ARM) th = 0.012;
        else if (r === R.TRUNK) th = y < ref.waistY ? 0.024 : 0.016;
        else th = 0.017 + 0.012 * Math.max(0, Math.min(1, ref.legT(y) / 2));
        const k = border[w] ? 0.25 : near[w] ? 0.65 : 1;
        const n = norm([nrm[w * 3], nrm[w * 3 + 1], nrm[w * 3 + 2]]);
        for (let a = 0; a < 3; a++) p.OFF[v * 3 + a] = (pos[w * 3 + a] - rest[w * 3 + a]) + n[a] * th * k;
    }
    // the clothes' own normals (smooth fabric), from the smoothed surface
    const cn = new Float64Array(W.n * 3);
    for (let t = 0; t < p.I.length; t += 3) {
        const a = W.id[p.I[t]] * 3, b = W.id[p.I[t + 1]] * 3, c = W.id[p.I[t + 2]] * 3;
        const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        for (const q of [a, b, c]) { cn[q] += n[0]; cn[q + 1] += n[1]; cn[q + 2] += n[2]; }
    }
    p.CN = new Float64Array(p.P.length);
    for (let v = 0; v < W.id.length; v++) {
        const w = W.id[v], n = grp[w] > 0 ? norm([cn[w * 3], cn[w * 3 + 1], cn[w * 3 + 2]]) : [p.N[v * 3], p.N[v * 3 + 1], p.N[v * 3 + 2]];
        if (dot(n, [p.N[v * 3], p.N[v * 3 + 1], p.N[v * 3 + 2]]) < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
        p.CN[v * 3] = n[0]; p.CN[v * 3 + 1] = n[1]; p.CN[v * 3 + 2] = n[2];
    }
}
// A long robe (djellaba, long skirt): a flared tube from the hips to the ankles around the legs. Its sides follow the
// legs (thigh, then calf), the front and back follow both; the shader thins the legs inside it.
function robe(body, ref) {
    const RINGS = 11, SEG = 24, y0 = ref.waistY - 0.03, y1 = ref.ankleY + 0.05;
    const P = [], N = [], B = [], WT = [], I = [], UV = [];
    let prev = null;
    for (let k = 0; k < RINGS; k++) {
        const f = k / (RINGS - 1), y = y0 + (y1 - y0) * f;
        // the body's extent at this height (legs + hips), never narrower than the ring above, flared toward the hem
        let xm = 0.1, zf = 0.08, zb = -0.08;
        for (let v = 0; v < body.P.length / 3; v++) {
            const r = body.REG[v]; if (r !== R.LEG && r !== R.TRUNK) continue;
            if (Math.abs(body.P[v * 3 + 1] - y) > 0.04) continue;
            xm = Math.max(xm, Math.abs(body.P[v * 3])); zf = Math.max(zf, body.P[v * 3 + 2]); zb = Math.min(zb, body.P[v * 3 + 2]);
        }
        const fl = 0.03 + 0.06 * f * f, cur = [xm + fl, zf + fl + 0.04 * f, zb - fl - 0.03 * f];
        if (prev) { cur[0] = Math.max(cur[0], prev[0]); cur[1] = Math.max(cur[1], prev[1]); cur[2] = Math.min(cur[2], prev[2]); }
        prev = cur;
        const zc = (cur[1] + cur[2]) / 2, rz = (cur[1] - cur[2]) / 2;
        for (let s = 0; s < SEG; s++) {
            const a = s / SEG * Math.PI * 2, x = Math.sin(a) * cur[0], z = zc + Math.cos(a) * rz;
            P.push(x, y, z); N.push(...norm([Math.sin(a) / cur[0], 0.12, Math.cos(a) / rz])); UV.push(0, 0);
            const side = Math.max(-1, Math.min(1, x / cur[0] * 1.25)), wl = 0.5 + 0.5 * side;
            if (k === 0) { B.push(KI.pelvis, KI.pelvis); WT.push(1); }
            else { const up = y > (ref.hipY + ref.ankleY) / 2 + 0.06; B.push(up ? KI.thigh_l : KI.calf_l, up ? KI.thigh_r : KI.calf_r); WT.push(wl); }
        }
    }
    for (let k = 0; k < RINGS - 1; k++) for (let s = 0; s < SEG; s++) {
        const a = k * SEG + s, b = k * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG;
        I.push(a, c, b, b, c, d);
    }
    const n = P.length / 3;
    return { kind: 'robe', P: Float64Array.from(P), N: Float64Array.from(N), UV: Float32Array.from(UV), B: Uint8Array.from(B), WT: Float32Array.from(WT), I: Uint32Array.from(I),
        REG: new Uint8Array(n).fill(R.ROBE), OFF: new Float32Array(n * 3), layer: 0 };
}

// ---------------------------------------------------------------- levels of detail
await MeshoptSimplifier.ready;
function simplifyPart(p, tris) {
    const nt = p.I.length / 3;
    if (tris <= 0) return null;
    if (tris >= nt) return p.I;
    const P32 = Float32Array.from(p.P);
    let [I] = MeshoptSimplifier.simplify(p.I, P32, 3, tris * 3, 0.08);
    if (I.length / 3 > tris * 1.25) [I] = MeshoptSimplifier.simplify(p.I, P32, 3, tris * 3, 0.3);
    return I;
}

// ---------------------------------------------------------------- write the meshes: 28-byte vertices
// 0 pos f32x3 | 12 normal i8x3 + ao | 16 cloth offset i8x3 (0.5 mm) + region | 20 uv u16x2 | 24 bone0, bone1, weight0, layer (u8)
// | 28 the clothes' normal i8x3 + 0
const chunks = [], layout = { stride: 32, bodies: [] };
let binLen = 0;
function push(buf) { const off = binLen; chunks.push(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength)); binLen += buf.byteLength; const pad = (4 - binLen % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); binLen += pad; } return off; }
for (const { BD, parts } of meshesOut) {
    const lods = [];
    for (let L = 0; L < LOD_TRIS.length; L++) {
        const used = [], idx = [];
        let nv = 0;
        const verts = [];
        for (const p of parts) {
            const want = LOD_TRIS[L][p.kind];
            const I = simplifyPart(p, want); if (!I || !I.length) continue;
            const remap = new Int32Array(p.P.length / 3).fill(-1);
            for (let i = 0; i < I.length; i++) { const v = I[i]; if (remap[v] < 0) { remap[v] = nv++; verts.push([p, v]); } idx.push(remap[v]); }
        }
        const vb = new DataView(new ArrayBuffer(nv * 32));
        verts.forEach(([p, v], i) => {
            const o = i * 32;
            for (let a = 0; a < 3; a++) vb.setFloat32(o + a * 4, p.P[v * 3 + a], true);
            for (let a = 0; a < 3; a++) vb.setInt8(o + 12 + a, Math.round(Math.max(-1, Math.min(1, p.N[v * 3 + a])) * 127));
            vb.setInt8(o + 15, Math.round((p.AO ? p.AO[v] : 1) * 127));
            for (let a = 0; a < 3; a++) vb.setInt8(o + 16 + a, Math.max(-127, Math.min(127, Math.round(p.OFF[v * 3 + a] * 2000))));
            vb.setInt8(o + 19, p.REG[v]);
            vb.setUint16(o + 20, Math.round(wrap(p.UV[v * 2]) * 65535), true); vb.setUint16(o + 22, Math.round(wrap(p.UV[v * 2 + 1]) * 65535), true);
            vb.setUint8(o + 24, p.B[v * 2]); vb.setUint8(o + 25, p.B[v * 2 + 1]); vb.setUint8(o + 26, Math.round(p.WT[v] * 255)); vb.setUint8(o + 27, p.layer);
            const CN = p.CN || p.N;
            for (let a = 0; a < 3; a++) vb.setInt8(o + 28 + a, Math.round(Math.max(-1, Math.min(1, CN[v * 3 + a])) * 127));
        });
        if (nv > 65535) throw new Error('too many vertices');
        const ib = Uint16Array.from(idx);
        lods.push({ v: push(new Uint8Array(vb.buffer)), nv, i: push(ib), ni: ib.length });
        console.log(BD.name, 'lod' + L, nv, 'vertices', ib.length / 3, 'triangles');
    }
    layout.bodies.push({ name: BD.name, lods, ref: meshesOut.find(m => m.BD === BD).ref });
}

// ---------------------------------------------------------------- animation: retarget (world rotation change from rest) and bake
function channelsOf(G, anim) {
    const ch = new Map();
    for (const c of anim.channels) {
        const s = anim.samplers[c.sampler];
        if (!ch.has(c.target.node)) ch.set(c.target.node, {});
        ch.get(c.target.node)[c.target.path] = { t: G.acc(s.input), v: G.acc(s.output), step: s.interpolation === 'STEP' };
    }
    return ch;
}
function sample(c, t, n) {
    const T = c.t; let k = 0;
    if (t <= T[0]) k = 0; else if (t >= T[T.length - 1]) k = T.length - 1; else while (k < T.length - 2 && T[k + 1] <= t) k++;
    const k1 = Math.min(k + 1, T.length - 1), f = c.step || k1 === k ? 0 : Math.max(0, Math.min(1, (t - T[k]) / (T[k1] - T[k])));
    const a = c.v.subarray(k * n, k * n + n), b = c.v.subarray(k1 * n, k1 * n + n);
    if (n === 4) {
        let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1;
        const q = [0, 1, 2, 3].map(i => a[i] * (1 - f) + b[i] * f * s), l = Math.hypot(...q);
        return q.map(x => x / l);
    }
    return [0, 1, 2].map(i => a[i] * (1 - f) + b[i] * f);
}
function poseAt(sk, ch, t) {
    const J = sk.G.J;
    const { W } = worldMats(J, (i) => {
        const n = J.nodes[i], c = ch.get(i);
        const tr = c && c.translation ? sample(c.translation, t, 3) : n.translation || [0, 0, 0];
        const ro = c && c.rotation ? sample(c.rotation, t, 4) : n.rotation || [0, 0, 0, 1];
        const sc = c && c.scale ? sample(c.scale, t, 3) : n.scale || [1, 1, 1];
        return trsM(tr, ro, sc);
    });
    return W.map(m => mul(Q, m));
}

// each library: its skeleton, the kept bones, their rest rotations, the pelvis at rest
const LIBS = [ANIM, ANIM2].map((G, li) => {
    const sk = li ? animSk2 : animSk, keep = KEEP.map(n => sk.byName[n]);
    return { G, sk, keep, restR: keep.map(i => rot3(sk.W[i])), pelvis0: pos4(sk.W[keep[0]]) };
});
if (Math.abs(LIBS[0].pelvis0[1] - LIBS[1].pelvis0[1]) > 0.005) throw new Error('UAL2 pelvis height ' + LIBS[1].pelvis0[1] + ' vs ' + LIBS[0].pelvis0[1]);
// (Stage 2) a Mixamo clip on our skeleton: each kept bone turns in the world as its Mixamo bone turns from Mixamo's T-pose,
// after a fixed turn that lays our rest bone along the Mixamo rest bone (our rest is not a T-pose); the pelvis moves as the hips,
// scaled by the two pelvis heights. Both skeletons face +Z with Y up (Mixamo's own frame; ours turned by Q).
const MX = { pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head' };
for (const [s, S] of [['l', 'Left'], ['r', 'Right']]) Object.assign(MX, { ['clavicle_' + s]: S + 'Shoulder', ['upperarm_' + s]: S + 'Arm', ['lowerarm_' + s]: S + 'ForeArm',
    ['hand_' + s]: S + 'Hand', ['thigh_' + s]: S + 'UpLeg', ['calf_' + s]: S + 'Leg', ['foot_' + s]: S + 'Foot', ['ball_' + s]: S + 'ToeBase' });
// the bone's direction at rest (to this child), ours and Mixamo's, for the bones with no kept child
const AIM = { Head: null, hand_l: ['middle_01_l', 'LeftHandMiddle1'], hand_r: ['middle_01_r', 'RightHandMiddle1'], foot_l: ['ball_l', 'LeftToeBase'], foot_r: ['ball_r', 'RightToeBase'],
    ball_l: ['ball_leaf_l', 'LeftToe_End'], ball_r: ['ball_leaf_r', 'RightToe_End'] };
function arc(a, b) {   // the shortest turn taking unit a onto unit b (3x3, columns)
    const c = dot(a, b); if (c > 0.99999) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    let ax = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; if (len(ax) < 1e-6) ax = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const [x, y, z] = norm(ax), an = Math.acos(Math.max(-1, Math.min(1, c))), C = Math.cos(an), S = Math.sin(an), t = 1 - C;
    return [[t * x * x + C, t * x * y + S * z, t * x * z - S * y], [t * x * y - S * z, t * y * y + C, t * y * z + S * x], [t * x * z + S * y, t * y * z - S * x, t * z * z + C]];
}
function mixamoFrames(name) {
    const file = path.join('raw/mixamo', name + '.fbx');
    if (!fs.existsSync(file)) throw new Error(file + ' missing: the owner Mixamo download (Without Skin, 30 fps), named ' + name + '.fbx');
    const F = readFbx(file), Lb = LIBS[0], sk = Lb.sk, R0 = F.world(0, true), mxn = (n) => 'mixamorig:' + n;
    const P = (W, n) => { const m = W.get(mxn(n)); return [m[12], m[13], m[14]]; };
    const ual = (n) => pos4(sk.W[sk.byName[n]]);
    const A = KEEP.map((n, k) => {
        let ours, theirs;
        if (n in AIM) { if (!AIM[n]) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; ours = sub(ual(AIM[n][0]), ual(n)); theirs = sub(P(R0, AIM[n][1]), P(R0, MX[n])); }
        else { const c = CHILD[n] || KEEP[k + 1]; if (!CHILD[n] && n !== 'pelvis') return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
            if (n === 'pelvis') return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
            ours = sub(ual(c), ual(n)); theirs = sub(P(R0, MX[c]), P(R0, MX[n])); }
        return arc(norm(ours), norm(theirs));
    });
    const restS = KEEP.map(n => rot3(R0.get(mxn(MX[n])))), hips0 = P(R0, 'Hips'), k = Lb.pelvis0[1] / hips0[1];
    const m = Math.max(2, Math.round(F.dur * FPS) + 1), fr = [];
    for (let f = 0; f < m; f++) {
        const W = F.world(Math.min(F.dur, f / FPS));
        fr.push(KEEP.map((n, i) => ({ D: m3mul(m3mul(rot3(W.get(mxn(MX[n]))), m3T(restS[i])), A[i]), P: i ? null : sub(P(W, 'Hips'), hips0).map(v => v * k) })));
    }
    return { fr, dur: F.dur };
}
const keptParent = KEEP.map((n, k) => { if (!k) return -1; const sk = bodyRest[0].sk; return keptOf(sk, sk.parent[sk.byName[n]]); });
const clipsOut = {};
const rowsPer = [];
let rows = 0;
const frames = [];   // per clip: [frame][bone] = { D (3x3 rotation change), P (pelvis change) }
for (const [src0, id, loop, cut] of CLIPS) {
    if (src0.startsWith('mx:')) {                                 // (a Mixamo file, above)
        const M = mixamoFrames(src0.slice(3));
        if (cut) { M.fr = M.fr.slice(cut[0], cut[1] + 1); M.dur = (M.fr.length - 1) / FPS; }
        clipsOut[id] = { row: rows, n: M.fr.length, loop: !!loop, dur: +M.dur.toFixed(3), speed: 0 };
        frames.push(M.fr); rows += M.fr.length; continue;
    }
    const Lb = LIBS[src0.startsWith('2:') ? 1 : 0], names = src0.replace(/^2:/, '').split('+');
    const fr = []; let dur = 0, n = 0;
    for (let q = 0; q < names.length; q++) {                       // (a clip and its recovery: one after the other, the join once)
        const anim = Lb.G.J.animations.find(a => a.name === names[q]); if (!anim) throw new Error('no clip ' + names[q]);
        const ch = channelsOf(Lb.G, anim);
        let d = 0; for (const c of ch.values()) for (const k in c) d = Math.max(d, c[k].t[c[k].t.length - 1]);
        const m = loop ? Math.max(2, Math.round(d * FPS)) : Math.max(2, Math.round(d * FPS) + 1);
        for (let f = q ? 1 : 0; f < m; f++) {
            const W = poseAt(Lb.sk, ch, Math.min(d, f / FPS * (loop ? d / (m / FPS) : 1)));
            fr.push(Lb.keep.map((i, k) => ({ D: m3mul(rot3(W[i]), m3T(Lb.restR[k])), P: k ? null : sub(pos4(W[i]), Lb.pelvis0) })));
        }
        dur += d;
    }
    n = fr.length;
    clipsOut[id] = { row: rows, n, loop: !!loop, dur: +dur.toFixed(3), speed: 0 };
    frames.push(fr); rows += n;
}
// (0.14.8, owner: "new animation styles") a confident runway walk, made from the walk (the free library has no such clip): the
// pelvis swings further over the standing leg (its sideways sway x2.2) and tilts with it (the swinging side's hip lower, up to
// 7 degrees), the chest counters it so the head stays level and the shoulders sit back, the knees step toward the middle line (the
// feet nearly in one line) and the arms hang closer to the body. Bones' changes are world rotations (D), applied after the walk's.
{
    const wi = CLIPS.findIndex(c => c[1] === 'walk'), W0 = frames[wi], n = W0.length;
    const rz = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], rx = (a) => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]];
    let maxS = 1e-4; for (const f of W0) maxS = Math.max(maxS, Math.abs(f[0].P[0]));
    const sideOf = (name) => Math.sign(bodyRest[0].RP[KI[name]][0]) || 1, D2R = Math.PI / 180;
    const fr = W0.map((f) => {
        const s = f[0].P[0] / maxS, roll = 7 * D2R * s;
        const g = f.map((b, k) => ({ D: b.D.map(c => c.slice()), P: b.P ? b.P.slice() : null }));
        g[0].P[0] *= 2.2;
        g[0].D = m3mul(rz(roll), g[0].D);
        for (const [nm, k] of [['spine_01', -0.35], ['spine_02', -0.35], ['spine_03', -0.3]]) g[KI[nm]].D = m3mul(rz(roll * k), g[KI[nm]].D);
        g[KI.spine_03].D = m3mul(rx(-3 * D2R), g[KI.spine_03].D);                      // (the chest up, the shoulders back)
        for (const nm of ['thigh_l', 'thigh_r']) g[KI[nm]].D = m3mul(rz(-5 * D2R * sideOf(nm)), g[KI[nm]].D);   // knees in
        for (const nm of ['upperarm_l', 'upperarm_r']) g[KI[nm]].D = m3mul(rz(-6 * D2R * sideOf(nm)), g[KI[nm]].D);   // arms in
        return g;
    });
    clipsOut.strut = { row: rows, n, loop: true, dur: clipsOut.walk.dur, speed: 0 };
    CLIPS.push(['(made)', 'strut', 1]); frames.push(fr); rows += n;
}
const W3 = NB * 3, anim = new Int16Array(BODIES.length * rows * W3 * 4);
const speeds = {};
const foots = {};
BODIES.forEach((BD, b) => {
    const { RP } = bodyRest[b], hr = RP[0][1] / LIBS[0].pelvis0[1];   // (both libraries: the same rig, the same pelvis height: checked below)
    let row = b * rows;
    for (let c = 0; c < frames.length; c++) {
    const fr = frames[c], id = CLIPS[c][1], feet = [];
    for (const f of fr) {
        const P = new Array(NB);
        for (let k = 0; k < NB; k++) {
            if (!k) P[0] = [RP[0][0] + f[0].P[0] * hr, RP[0][1] + f[0].P[1] * hr, RP[0][2] + f[0].P[2] * hr];
            else { const q = keptParent[k], d = m3v(f[q].D, sub(RP[k], RP[q])); P[k] = [P[q][0] + d[0], P[q][1] + d[1], P[q][2] + d[2]]; }
            const D = f[k].D, t = sub(P[k], m3v(D, RP[k]));
            for (let r = 0; r < 3; r++) {
                const o = ((row * W3) + k * 3 + r) * 4;
                anim[o] = Math.round(D[0][r] * 32767); anim[o + 1] = Math.round(D[1][r] * 32767); anim[o + 2] = Math.round(D[2][r] * 32767);
                anim[o + 3] = Math.max(-32767, Math.min(32767, Math.round(t[r] / 4 * 32767)));
            }
        }
        feet.push([P[KI.ball_l], P[KI.ball_r]]);
        row++;
    }
    // walking speed = how fast the planted foot slides back in the in-place clip (no foot sliding in the game)
    if (/walk|jog|run|strut/.test(id)) {
        let sum = 0, cnt = 0;
        for (let side = 0; side < 2; side++) {
            let lo = 9; for (const q of feet) lo = Math.min(lo, q[side][1]);
            for (let i = 0; i < feet.length; i++) {
                const a = feet[i][side], q = feet[(i + 1) % feet.length][side];
                if (a[1] < lo + 0.015 && q[1] < lo + 0.015) { sum += -(q[2] - a[2]) * FPS; cnt++; }
            }
        }
        (speeds[id] = speeds[id] || [])[b] = cnt ? +(sum / cnt).toFixed(3) : 0;
        // (0.16.2) where in the cycle the left foot is planted (its lowest point, 0-1): the game lines the walk, jog and run clips
        // up on it, so a blend between two of them (speeding up, slowing down) has both feet in step instead of a wobble
        let li = 0; for (let i = 1; i < feet.length; i++) if (feet[i][0][1] < feet[li][0][1]) li = i;
        (foots[id] = foots[id] || [])[b] = +(li / feet.length).toFixed(3);
    }
    }
});
for (const id in speeds) clipsOut[id].speed = speeds[id];
for (const id in foots) clipsOut[id].foot = foots[id];
layout.anim = { off: push(anim), width: W3, rows, bodies: BODIES.length, fps: FPS, tScale: 4 };
layout.clips = clipsOut;
layout.bones = KEEP;
layout.regions = R;
layout.height = bodyRest.map(b => +(b.RP[KI.Head][1] + 0.12).toFixed(3));
layout.rest = bodyRest.map(b => b.RP.map(p => p.map(v => +v.toFixed(4))));          // each bone's rest position (the hands: weapons, src/world/weapons.js)
layout.grip = bodyRest.map(b => b.grip);                                              // (0.16.19) the curled hands' handle points [right, left], rest space
fs.writeFileSync(path.join(OUT, 'people.bin'), zlib.gzipSync(Buffer.concat(chunks), { level: 9 }));      // gzip: the game unpacks it
fs.writeFileSync(path.join(OUT, 'people.json'), JSON.stringify(layout));
console.log('people.bin', (binLen / 1024).toFixed(0) + ' KB', 'clips', rows, 'rows', Object.entries(clipsOut).map(([k, c]) => k + (c.speed ? ' ' + c.speed.join('/') + ' m/s' : '')).join(', '));

// ---------------------------------------------------------------- textures: 5 layers 512², ETC1S (glTF UVs: no flip)
const TMP = path.join(RAW, 'png'); fs.mkdirSync(TMP, { recursive: true });
const TEX = [path.join(TEX_DIR, BODIES[0].skin), path.join(TEX_DIR, BODIES[1].skin), path.join(BODY_DIR, 'T_Hair_1_BaseColor.png'), path.join(BODY_DIR, 'T_Hair_2_BaseColor.png'), path.join(BODY_DIR, 'T_Eye_Brown.png')];
const pngs = [];
for (let i = 0; i < TEX.length; i++) { const f = path.join(TMP, 'people' + i + '.png'); await sharp(TEX[i]).removeAlpha().resize(512, 512, { fit: 'fill' }).png().toFile(f); pngs.push(f); }
execFileSync('node_modules/basis_universal/bin/basisu', ['-ktx2', '-q', '255', '-comp_level', '2', '-mipmap', '-tex_type', '2darray', ...pngs, '-output_file', path.join(OUT, 'people.ktx2')], { stdio: ['ignore', 'ignore', 'inherit'] });
console.log('people.ktx2', (fs.statSync(path.join(OUT, 'people.ktx2')).size / 1024).toFixed(0) + ' KB');
fs.mkdirSync('assets/LICENSES', { recursive: true });
fs.writeFileSync('assets/LICENSES/quaternius.txt', 'People: Universal Base Characters and Universal Animation Library 1 and 2 by Quaternius (https://quaternius.com), CC0 1.0 (public domain).\nReworked for Strait Kings by tools/people.mjs (proportions, clothes, fewer triangles, baked animation).\n');
