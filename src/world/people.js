// The crowd of the look test: people walking the sidewalks around the camera and standing in pairs, talking.
// Meshes, clips and the people texture come from tools/people.mjs (Quaternius CC0). One draw per body (man, woman) and
// level of detail; the animation runs on the GPU (shaders.js PEOPLE_VS). Nothing is allocated per frame: a fixed pool,
// typed arrays filled in place.
import { vehicleHits, ragDead, limpStep, ragFree } from '../sim/ragdoll.js';
import { gl } from '../engine/gl.js';
import { vcacheOptimize } from '../engine/vcache.js';
import { rng, sphereVisible } from '../engine/math.js';
import { world, pvsSees, unpack, insideBuilding, heightAt, onStreet, footAt, GQ, groundV } from './world.js';
import { season } from './rain.js';
import { age } from '../sim/age.js';
import { lightState } from './signals.js';

export const MAXP = 72;                       // pool (Quality 56, Performance 28 in use: GFX[].ppl)
const IST = 76;                               // instance: pos 16 + anim 16 + a second clip 16 + 6 colours x 4 + the ground's height 4 (0.9.7: the shadow's)
const PAVE = { 0: 3, 1: 4.5, 2: 5, 3: 4, 4: 3, 5: 3 };    // sidewalk width by road class (as tools/build-area.mjs)

export const crowd = { gTick: 0, crossP: 0.35, rush: false, only: false, ready: false, J: null, groups: [], anim: null, list: [], active: 0, roads: [], drawn: 0, tris: 0, extra: [], hits: 0, density: 1,
    social: { pairs: 0, greet: 0, argue: 0, entered: 0 },
    seatP: 0.16, pace: 1, doors: new Float32Array(24 * 2), doorN: 0, doorsHold: false };   // (0.16.10 routines: the café terraces' share by the hour, the walking pace, open doors near him to go into)   // (0.16.7: friends walking together, greetings, arguments: counted for the checks)
// people outside the crowd's pool (the hero, mission people): drawn first, in full detail near the camera
export function newPerson() { return person(); }
export { dress, clip as clipOf };

// ---------------------------------------------------------------- loading
export async function loadPeople(base, V) {
    const J = await (await fetch(base + 'people.json' + V)).json();
    const bin = await unpack(await (await fetch(base + 'people.bin' + V)).arrayBuffer());
    crowd.J = J;
    for (let b = 0; b < J.bodies.length; b++) for (let l = 0; l < J.bodies[b].lods.length; l++) {
        const L = J.bodies[b].lods[l];
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const S = J.stride;
        const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bin, L.v, L.nv * S), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, S, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, false, S, 16);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, true, S, 20);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, S, 24);
        gl.enableVertexAttribArray(13); gl.vertexAttribPointer(13, 3, gl.BYTE, true, S, 28);
        const ix = new Uint16Array(bin, L.i, L.ni); vcacheOptimize(ix, 0, L.ni, L.nv);   // (0.45.0: the triangles in the vertex cache's order: each vertex shaded ~once, was 1.3-1.7 a triangle)
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
        const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, MAXP * IST, gl.DYNAMIC_DRAW);
        instAttribs();
        gl.bindVertexArray(null);
        // the soft round shadow under each person, from the same instance data
        const bv = gl.createVertexArray(); gl.bindVertexArray(bv);
        gl.bindBuffer(gl.ARRAY_BUFFER, blobQuad()); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, IST, 0); gl.vertexAttribDivisor(5, 1);
        gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.FLOAT, false, IST, 72); gl.vertexAttribDivisor(6, 1);
        gl.bindVertexArray(null);
        const buf = new ArrayBuffer(MAXP * IST);
        crowd.groups.push({ body: b, lod: l, vao, blob: bv, inst, count: L.ni, tris: L.ni / 3, n: 0, f: new Float32Array(buf), u8: new Uint8Array(buf) });
    }
    // baked animation: RGBA16I, nearest
    const A = J.anim, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    crowd.animI = new Int16Array(bin, A.off, A.width * A.rows * A.bodies * 4);          // (kept: the hands' poses on the CPU, src/world/weapons.js)
    // + LIVE rows after the baked clips: poses built on the CPU each frame for whoever holds a gun in both hands (0.7.3,
    // src/world/weapons.js holdPose: the arms on the weapon), drawn as a one-frame clip
    crowd.liveRow0 = A.rows * A.bodies; crowd.live = new Int16Array(LIVE * A.width * 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16I, A.width, A.rows * A.bodies + LIVE, 0, gl.RGBA_INTEGER, gl.SHORT, null);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, A.width, A.rows * A.bodies, gl.RGBA_INTEGER, gl.SHORT, crowd.animI);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    crowd.anim = tex;
    for (let i = 0; i < MAXP; i++) crowd.list.push(person());
    crowd.ready = true;
}
function instAttribs() {
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, IST, 0); gl.vertexAttribDivisor(5, 1);
    gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, IST, 16); gl.vertexAttribDivisor(6, 1);
    gl.enableVertexAttribArray(14); gl.vertexAttribPointer(14, 4, gl.FLOAT, false, IST, 32); gl.vertexAttribDivisor(14, 1);
    for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(7 + k); gl.vertexAttribPointer(7 + k, 4, gl.UNSIGNED_BYTE, true, IST, 48 + k * 4); gl.vertexAttribDivisor(7 + k, 1); }
}
let quad = null;
function blobQuad() {
    if (!quad) { quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW); }
    return quad;
}
function person() {
    const p = { on: false, body: 0, x: 0, y: 0, z: 0, h: 0, rx: 0, rz: 0, rh: 0, road: -1, s: 0, dir: 1, side: 1, lane: 0.5, speed: 1, rate: 1,
        clip: null, frame: 0, clip2: null, frame2: 0, w2: 0, stand: false, free: 0, ox: 0, oz: 0, vx: 0, vz: 0, down: 0, fear: 0, base: null, seatArr: null, seatI: 0, hp: 100, threat: false, onHurt: null, onDeath: null, extraLife: 0, west: false, fstyle: 0, walk2: false, fbot: new Uint8Array(3), col: new Uint8Array(24), scale: 1,
        hurtT: 0.5, obey: 0, headShot: false, agent: null, blockT: 0.5, block: -0.5, lean: 0.5, rider: false, burn: 0.5, live: -1, inRoom: false, hideCam: false, brave: 0.5, probeT: 0.5, watch: 0.5,
        rag: -1, limp: 0.5, stag: 0.5, knock: 0, hitHead: false, agentUp: false, dodge: true, hero: false, gy: -1e9, vic: false,
        soc: 0.5, warm: 0.5, aggr: 0.5, cur: 0.5, mood: 0.5, met: 0.5, memV: 0.5, chat: 0.5, chatH: 0.5, nm: 0.5, said: 0.5, socT: 0.5, argue: false, lead: null, dx: 0.5, dz: 0.5, goIn: false, crs: 0, crT: 0.5, crS: 0.5, wit: 0, witH: 0.5,
        pc: null, pf: 0.5, pc2: null, pf2: 0.5, pw: 0.5, px: 0.5, pz: 0.5, e: 0.5, ed: 0.2, ec: null, ef: 0.5, es: -1, sp: 0.5, lw: 0.5, aimK: 0.5, holdK: 0.5, held: -1 };   // (0.74.0 src/world/ease.js: the pose of the frame before (p*), the fade from it (e*); sp the speed he has now (speed: the one he wants), lw how much of the run is in his walk   // (0.16.0 a mind: src/sim/talk.js)   // (0.9.2 src/sim/ragdoll.js: its ragdoll, seconds of limping / stumbling left)   // (every field from the start: one shape;
    p.lean = 0; p.burn = 0; p.limp = 0; p.stag = 0; p.hurtT = 0; p.met = 0; p.memV = 0; p.chat = 0; p.chatH = 0; p.nm = 0; p.said = 0; p.socT = 0; p.crT = 0; p.crS = 0; p.witH = 0; p.pf = p.pf2 = p.pw = p.px = p.pz = p.e = p.ef = p.sp = p.lw = p.aimK = p.holdK = 0; return p;          // block: a boxer's chance to block a punch, none below 0; lean: a rider's roll with his bike, rad; burn: seconds on fire left, src/sim/fire.js)
}

// ---------------------------------------------------------------- the sidewalks: every street but roundabouts, as polylines
// onStreet(x, z, margin): is that point on some street's asphalt (a sidewalk line of one road can run on its neighbour's)
export function setupCrowd(area, seed, onStreet) {
    crowd.onStreet = onStreet;
    const R = [];
    for (const r of area.roads) {
        if (r.ra || r.p.length < 6) continue;
        const n = r.p.length / 3, cum = new Float32Array(n);
        let l = 0, cx = 0, cz = 0;
        for (let i = 1; i < n; i++) { l += Math.sqrt((r.p[i * 3] - r.p[i * 3 - 3]) * (r.p[i * 3] - r.p[i * 3 - 3]) + (r.p[i * 3 + 2] - r.p[i * 3 - 1]) * (r.p[i * 3 + 2] - r.p[i * 3 - 1])); cum[i] = l; }
        if (l < 12) continue;
        for (let i = 0; i < n; i++) { cx += r.p[i * 3]; cz += r.p[i * 3 + 2]; }
        cx /= n; cz /= n;
        let rad = 0; for (let i = 0; i < n; i++) rad = Math.max(rad, Math.sqrt((r.p[i * 3] - cx) * (r.p[i * 3] - cx) + (r.p[i * 3 + 2] - cz) * (r.p[i * 3 + 2] - cz)));
        // a street's walkers keep to its pavements (hw + pave x lane); a lane's (the medina) walk inside it, along its sides
        const lane = !!r.lane, hw = lane ? r.hw * 0.2 : r.hw, pave = lane ? r.hw * 0.55 : r.pv > 0.5 ? r.pv : PAVE[r.cls] || 3;
        R.push({ p: r.p, src: r, cls: r.cls, n, cum, len: l, hw, pave, lane, cx, cz, rad, next: [[], []], ok: [0, 0], busy: /pasteur|france/i.test(r.name || '') ? 12 : lane ? 3 : r.cls <= 3 ? 2 : r.cls >= 5 ? 0.6 : 1 });
    }
    // which streets continue each end (within 7 m): a walker reaching the end goes on along one of them (ends in 8 m cells)
    const ends = new Map(), key = (x, z) => Math.floor(x / 8) * 65536 + Math.floor(z / 8);
    for (let a = 0; a < R.length; a++) for (let e = 0; e < 2; e++) {
        const r = R[a], x = e ? r.p[(r.n - 1) * 3] : r.p[0], z = e ? r.p[(r.n - 1) * 3 + 2] : r.p[2], k = key(x, z);
        let l = ends.get(k); if (!l) ends.set(k, l = []); l.push(a * 2 + e, x, z);
    }
    for (let a = 0; a < R.length; a++) for (let e = 0; e < 2; e++) {
        const ra = R[a], ex = e ? ra.p[(ra.n - 1) * 3] : ra.p[0], ez = e ? ra.p[(ra.n - 1) * 3 + 2] : ra.p[2];
        const ci = Math.floor(ex / 8), cj = Math.floor(ez / 8);
        for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
            const l = ends.get((ci + u) * 65536 + cj + v); if (!l) continue;
            for (let q = 0; q < l.length; q += 3) if ((l[q] >> 1) !== a && (ex - l[q + 1]) ** 2 + (ez - l[q + 2]) ** 2 < 49) ra.next[e].push(l[q]);
        }
    }
    // the streets in 128 m cells: people appear on streets near the camera, picked by length x how busy they are
    const grid = new Map();
    for (let a = 0; a < R.length; a++) {
        const r = R[a];
        for (let j = Math.floor((r.cz - r.rad) / 128); j <= Math.floor((r.cz + r.rad) / 128); j++) for (let i = Math.floor((r.cx - r.rad) / 128); i <= Math.floor((r.cx + r.rad) / 128); i++) {
            const k = i * 65536 + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(a);
        }
    }
    crowd.grid = grid; crowd.stamp = new Int32Array(R.length); crowd.near = new Int32Array(R.length); crowd.nearW = new Float32Array(R.length); crowd.nearN = 0;
    crowd.roads = R; crowd.rand = rng(seed || 777);
}

// point on a road at distance s, offset sideways by o (left of the drawing direction when o > 0); writes into OUT
const OUT = new Float32Array(5);
function roadAt(r, s, o) {
    s = Math.max(0, Math.min(r.len - 0.01, s));
    let i = 1; while (i < r.n - 1 && r.cum[i] < s) i++;
    const p = r.p, a = (i - 1) * 3, b = i * 3, l = r.cum[i] - r.cum[i - 1] || 1, t = (s - r.cum[i - 1]) / l;
    const dx = (p[b] - p[a]) / l, dz = (p[b + 2] - p[a + 2]) / l;
    OUT[0] = p[a] + (p[b] - p[a]) * t - dz * o; OUT[2] = p[a + 2] + (p[b + 2] - p[a + 2]) * t + dx * o;
    GQ[0] = OUT[0]; GQ[1] = OUT[2]; groundV(); OUT[1] = GQ[2]; OUT[3] = dx; OUT[4] = dz;   // (0.16.24: the pavement as drawn, not the street's line + 0.15 m)
}

// ---------------------------------------------------------------- looks: Tangier street clothes
const SKIN = [[1.0, 0.9, 0.82], [0.62, 0.46, 0.36]];
const HAIR = [[0.06, 0.05, 0.045], [0.12, 0.08, 0.06], [0.2, 0.13, 0.08], [0.09, 0.07, 0.06], [0.42, 0.4, 0.38]];
const TOPS_M = [[0.92, 0.92, 0.9], [0.55, 0.68, 0.82], [0.16, 0.2, 0.32], [0.1, 0.1, 0.11], [0.45, 0.45, 0.47], [0.72, 0.64, 0.5], [0.36, 0.4, 0.28], [0.45, 0.16, 0.16], [0.3, 0.42, 0.58], [0.82, 0.8, 0.74]];
const TOPS_F = [[0.1, 0.1, 0.12], [0.86, 0.82, 0.76], [0.5, 0.2, 0.3], [0.25, 0.3, 0.45], [0.62, 0.55, 0.5], [0.3, 0.38, 0.3], [0.85, 0.6, 0.62], [0.55, 0.45, 0.65], [0.92, 0.9, 0.88]];
const BOTS = [[0.2, 0.28, 0.45], [0.16, 0.22, 0.36], [0.1, 0.1, 0.11], [0.35, 0.35, 0.37], [0.7, 0.62, 0.48], [0.22, 0.2, 0.18], [0.3, 0.38, 0.55]];
const SHOES = [[0.08, 0.07, 0.07], [0.3, 0.2, 0.13], [0.9, 0.9, 0.88], [0.4, 0.4, 0.42], [0.15, 0.12, 0.1], [0.06, 0.06, 0.07], [0.22, 0.15, 0.1]];
const TOPS_W = [[0.95, 0.95, 0.94], [0.08, 0.08, 0.09], [0.93, 0.72, 0.76], [0.82, 0.74, 0.62], [0.72, 0.12, 0.16], [0.42, 0.46, 0.3], [0.62, 0.76, 0.9], [0.95, 0.85, 0.45], [0.55, 0.42, 0.7]];   // (0.14.6 a Western style's tops)
const SKIRTS = [[0.07, 0.07, 0.08], [0.2, 0.3, 0.5], [0.8, 0.72, 0.6], [0.7, 0.1, 0.14], [0.92, 0.92, 0.9]];
const DRESSES = [[0.06, 0.06, 0.07], [0.72, 0.08, 0.12], [0.94, 0.94, 0.92], [0.05, 0.4, 0.3], [0.1, 0.14, 0.35], [0.95, 0.6, 0.7], [0.85, 0.7, 0.2]];
const JEANS = [[0.16, 0.24, 0.42], [0.28, 0.39, 0.58], [0.4, 0.52, 0.7], [0.07, 0.07, 0.08], [0.14, 0.2, 0.33], [0.88, 0.86, 0.82]];   // denim dark / mid / light wash, black, white
const SHOES_W = [[0.95, 0.95, 0.94], [0.08, 0.07, 0.07], [0.82, 0.72, 0.6], [0.6, 0.35, 0.25]];
const ROBE_M = [[0.86, 0.82, 0.74], [0.55, 0.47, 0.38], [0.32, 0.28, 0.25], [0.6, 0.62, 0.64], [0.9, 0.89, 0.86], [0.25, 0.3, 0.42]];
const ROBE_F = [[0.12, 0.12, 0.14], [0.42, 0.3, 0.42], [0.2, 0.3, 0.42], [0.62, 0.5, 0.44], [0.3, 0.36, 0.3], [0.55, 0.2, 0.25], [0.8, 0.74, 0.66]];
const SCARF = [[0.08, 0.08, 0.1], [0.62, 0.5, 0.36], [0.16, 0.2, 0.34], [0.45, 0.14, 0.2], [0.72, 0.42, 0.55], [0.4, 0.44, 0.32], [0.55, 0.55, 0.58], [0.92, 0.9, 0.86], [0.3, 0.42, 0.55]];   // (0.14.6: no skin-like beiges: a scarf must not read as a bald head)
const TMP3 = new Float32Array(3);
function pick(R, list) { return list[Math.floor(R() * list.length)]; }
function put(col, k, c, a, jit, R) {
    for (let i = 0; i < 3; i++) col[k * 4 + i] = Math.max(0, Math.min(255, Math.round((c[i] * (1 + (R() - 0.5) * jit)) * 255)));
    col[k * 4 + 3] = a;
}
// (0.14.7, owner: "the girls in the street with curvy shapes are only for 18 or older") the Western style's figure-hugging cut
// (tight jeans, a fitted top) only when the player said 18 or older (src/sim/age.js, v 1); under 18 or not asked yet, the same
// clothes in a regular cut (the cloth further off the body: hair byte 4 = the cut, PEOPLE_VS 'loose')
function westFit(R) { return age.x ? R() * 30 : 110 + R() * 70; }
// (0.14.8, owner: "under 18 see ordinary Western styles; the very appealing looks and new animation styles are for 18+") about half
// of the Western-style women get a fashion look (P.fstyle: 1 a crop top + jeans, 2 a sleeveless top + a mini skirt, 3 a short
// dress, 4 a crop top + denim shorts; drawn by PEOPLE_VS from the scarf's fourth byte) and walk with a runway walk ('strut', made
// in tools/people.mjs) when the player is 18 or older; under 18 (or not asked) the same women wear their ordinary style.
function fashionOn(P) { return P.fstyle > 0 && age.x; }
function applyFashion(P) {
    const c = P.col, on = fashionOn(P);
    c[23] = on ? P.fstyle : 0;
    const b = P.fstyle > 4 ? P.fstyle - 3 : P.fstyle;
    if (b === 4) c[7] = on ? c[7] | 2 : c[7] & ~2;                              // (denim shorts)
    if (b === 3) for (let i = 0; i < 3; i++) c[8 + i] = on ? c[4 + i] : P.fbot[i];   // (a dress: the top's colour all down)
}
// (0.15.0) a club night (src/sim/club.js): the guests dressed for it (women in short party dresses or a top and a mini skirt, some in
// sequins; men in shirts), the podium dancers in sequinned stage outfits, the doormen big, in black. The sequins and the short
// looks only for a player 18 or older (applyFashion); otherwise the same people in their ordinary clothes.
const PARTY = [[0.85, 0.66, 0.24], [0.76, 0.77, 0.82], [0.06, 0.06, 0.07], [0.72, 0.06, 0.12], [0.04, 0.36, 0.28], [0.1, 0.12, 0.32], [0.92, 0.45, 0.6], [0.55, 0.1, 0.5]];
const SHIRTS = [[0.92, 0.92, 0.9], [0.06, 0.06, 0.07], [0.12, 0.16, 0.3], [0.45, 0.08, 0.12], [0.3, 0.32, 0.35]];
export function partyDress(P, R, role) {
    const c = P.col;
    if (role === 'door' || role === 'vip') {                         // a doorman: heavy, shaved head, all in black
        P.body = 0; P.west = false; P.fstyle = 0;
        c.set([14, 14, 16, 1], 4); c.set([12, 12, 14, 0], 8); c.set([10, 10, 11, Math.round(225 + R() * 25)], 12); c[19] = 120; c[23] = 0;
        return;
    }
    if (role === 'pod') P.body = 1;
    if (P.body === 1) {
        const top = pick(R, PARTY), sq = role === 'pod' || R() < 0.4;
        P.west = true; c[7] = 0;                                          // (no scarf, no robe)
        P.fstyle = role === 'pod' ? (R() < 0.5 ? 5 : 7) : R() < 0.5 ? (sq ? 6 : 3) : (sq ? 5 : 2);
        put(c, 1, top, 0, 0.05, R);
        const bot = P.fstyle === 3 || P.fstyle === 6 ? top : pick(R, R() < 0.5 ? PARTY : SKIRTS);
        put(c, 2, bot, c[11] || 1, 0.05, R); P.fbot[0] = c[8]; P.fbot[1] = c[9]; P.fbot[2] = c[10];
        put(c, 3, R() < 0.5 ? [0.05, 0.05, 0.05] : top, c[15], 0.05, R);
        c[19] = Math.round(westFit(R));
        if (P.fstyle >= 5 && !age.x) { P.fstyle -= 3; }              // (no sequinned stage looks without the 18+ answer)
        applyFashion(P);
    } else {
        P.west = false; P.fstyle = 0;
        put(c, 1, pick(R, SHIRTS), 1 | (c[7] & 8), 0.08, R);             // a shirt, long sleeves (the beard kept)
        put(c, 2, R() < 0.7 ? [0.07, 0.07, 0.08] : [0.16, 0.22, 0.36], c[11], 0.06, R); c[23] = 0;
    }
}
export function footFrame(c, body, ph) { const f = c.foot ? c.foot[body] || 0 : 0; let u = ph + f; if (u >= 1) u -= 1; return u * c.n; }   // phase 0 = the left foot down
export function phaseOf(c, body, frame) { let u = frame / c.n - (c.foot ? c.foot[body] || 0 : 0); if (u < 0) u += 1; return u; }
export function walkClipOf(P) { return clip(fashionOn(P) ? 'strut' : P.walk2 ? 'walk2' : 'walk'); }
export function refitCrowd() {
    const R = crowd.rand || Math.random;
    for (let i = 0; i < crowd.list.length; i++) {
        const P = crowd.list[i]; if (!P.west) continue;
        P.col[19] = Math.round(westFit(R)); applyFashion(P);
        if (P.on && !P.stand && P.clip && (P.clip.row === clip('walk').row || P.clip.row === clip('walk2').row || P.clip.row === clip('strut').row)) { P.clip = walkClipOf(P); P.speed = P.clip.speed[P.body] * P.scale * P.rate; }
    }
}
function dress(P, R) {
    P.hp = 100; P.threat = false; P.onHurt = null; P.onDeath = null; P.extraLife = 0; P.west = false; P.fstyle = 0; P.walk2 = R() < 0.2;
    const male = R() < 0.56, c = P.col;
    P.body = male ? 0 : 1;
    P.pc = null; P.sp = 0; P.lw = 0;                                  // (0.74.0: another person: no fade from the pose of the one before)
    P.brave = R() * (male ? 1 : 0.7); P.watch = 0; P.probeT = R() * 0.3;            // (0.8.2: how each one reacts: src/sim/combat.js hurt, alarm)
    // (0.16.0) a personality (src/sim/talk.js): sociable, warm, quick to anger, curious, the mood today; nothing remembered yet
    P.soc = R(); P.warm = 0.15 + R() * 0.85; P.aggr = R() * (male ? 0.9 : 0.6); P.cur = R(); P.mood = 0.25 + R() * 0.6;
    P.met = 0; P.memV = 0; P.chat = 0; P.obey = 0; P.said = 0; P.nm = Math.floor(R() * 24); P.socT = 5 + R() * 20; P.argue = false; P.lead = null; P.goIn = false;
    const t = Math.pow(R(), 1.3), s = TMP3;
    for (let i = 0; i < 3; i++) s[i] = SKIN[0][i] + (SKIN[1][i] - SKIN[0][i]) * t;
    P.scale = male ? 0.96 + R() * 0.08 : 0.95 + R() * 0.08;
    put(c, 0, s, Math.round((P.scale - 0.9) / 0.2 * 255), 0.04, R);
    let flags = 0, hair = 0;
    const hc = R() < 0.1 ? HAIR[4] : HAIR[Math.floor(R() * 4)];
    // (0.14.6, owner: "Tangier's people dress like Europe's and America's today: traditional clothes are under 10 % of the women;
    // half of the women in a Western style, tight jeans; men in shorts and T-shirts too") and dressed for the season (Settings >
    // Season): short sleeves and shorts in summer, long sleeves in winter, the djellaba mostly a winter coat.
    const sv = season.v < 0 ? 1 : season.v, longP = [0.4, 0.15, 0.45, 0.8][sv];
    let robe = false, robeOne = true, fit = -1, tight = false;
    if (male) {
        if (R() < longP) flags |= 1;                      // long sleeves (a shirt, a sweater, a jacket)
        if (R() < [0.12, 0.32, 0.1, 0.02][sv]) flags |= 2;   // shorts (with a T-shirt)
        if (R() < 0.38) flags |= 8;                       // beard
        hair = R() < 0.05 ? 0 : R() < 0.52 ? 1 : 2;
        robe = R() < [0.05, 0.03, 0.06, 0.1][sv];
        put(c, 1, pick(R, TOPS_M), flags, 0.12, R);
    } else {
        const st = R();
        hair = R() < 0.5 ? 1 : R() < 0.75 ? 2 : 3;
        if (st < 0.5) {                                   // a Western style: fitted top, tight jeans, no headscarf
            if (R() < longP * 0.8) flags |= 1;
            tight = true; fit = westFit(R);               // (0.14.7: the fitted cut only for a player 18 or older)
            put(c, 1, pick(R, TOPS_W), flags, 0.12, R);
        } else if (st < 0.93) {                           // modern, more covered: long sleeves mostly, a headscarf on about half
            if (R() < 0.55 + longP * 0.4) flags |= 1;
            if (R() < 0.5) flags |= 4;
            put(c, 1, pick(R, TOPS_F), flags, 0.12, R);
        } else { robe = true; robeOne = R() < 0.6; if (R() < 0.6) flags |= 4; put(c, 1, pick(R, TOPS_F), flags, 0.12, R); }   // traditional: under one in ten
    }
    if (robe) {                                         // a long robe: djellaba (one colour) or a long skirt
        flags |= 16 | 1;                                  // with long sleeves
        if (male || robeOne) { flags |= 64 | (R() < (male ? 0.35 : 0.2) ? 32 : 0); const rc = pick(R, male ? ROBE_M : ROBE_F); put(c, 1, rc, flags, 0.08, R); put(c, 2, rc, hair, 0.08, R); }   // (0.14.0: a djellaba, its hood up on some)
        else put(c, 2, pick(R, ROBE_F), hair, 0.08, R);
        c[7] = flags;
    } else put(c, 2, pick(R, tight ? JEANS : BOTS), hair, tight ? 0.06 : 0.1, R);
    // (0.14.0) the build (shoe byte 4: 1 thin .. 128 as modelled .. 255 heavy) and the cut (hair byte 4: fitted .. loose)
    const b = R(), build = b < 0.18 ? 40 + R() * 60 : b < 0.72 ? 100 + R() * 60 : b < 0.92 ? 160 + R() * 50 : 210 + R() * 45;
    put(c, 3, pick(R, tight ? SHOES_W : SHOES), Math.round(build), 0.1, R);
    put(c, 4, hc, Math.round(fit >= 0 ? fit : R() < 0.35 ? 150 + R() * 105 : R() * 90), 0.1, R);
    P.west = tight;
    put(c, 5, pick(R, SCARF), 0, 0.08, R);
    if (tight && R() < 0.5) {                           // (0.14.8) a fashion look (worn only for a player 18 or older: applyFashion)
        const u = R(); P.fstyle = u < 0.3 ? 1 : u < 0.55 ? 2 : u < 0.8 ? 3 : 4;
        if (P.fstyle === 2) put(c, 2, pick(R, SKIRTS), c[11], 0.06, R);
        if (P.fstyle === 3) { const dc = pick(R, DRESSES); put(c, 1, dc, c[7], 0.05, R); }
        P.fbot[0] = c[8]; P.fbot[1] = c[9]; P.fbot[2] = c[10];
        applyFashion(P);
    }
}

// ---------------------------------------------------------------- spawning and walking
function clip(name) { return crowd.J.clips[name]; }
let nearX = 1e9, nearZ = 1e9, nearStamp = 0;
function refreshNear(eyeX, eyeZ, maxD) {           // the streets within reach of the camera, with their running weights
    if ((eyeX - nearX) ** 2 + (eyeZ - nearZ) ** 2 < 900 && crowd.nearN) return;
    nearX = eyeX; nearZ = eyeZ; nearStamp++;
    const RD = crowd.roads, g = crowd.grid, st = crowd.stamp, N = crowd.near, W = crowd.nearW, c = Math.ceil(maxD / 128);
    let n = 0, tot = 0;
    const ci = Math.floor(eyeX / 128), cj = Math.floor(eyeZ / 128);
    for (let u = -c; u <= c; u++) for (let v = -c; v <= c; v++) {
        const l = g.get((ci + u) * 65536 + cj + v); if (!l) continue;
        for (let k = 0; k < l.length; k++) {
            const a = l[k]; if (st[a] === nearStamp) continue; st[a] = nearStamp;
            const r = RD[a]; if (Math.sqrt((r.cx - eyeX) * (r.cx - eyeX) + (r.cz - eyeZ) * (r.cz - eyeZ)) - r.rad > maxD) continue;
            tot += r.len * r.busy; N[n] = a; W[n] = tot; n++;
        }
    }
    crowd.nearN = n;
}
// a side of a street is walkable when its sidewalk line keeps off every street's asphalt (checked once, every 15 m)
function sideOk(r, side) {
    const k = side > 0 ? 1 : 0;
    if (!r.ok[k]) {
        let bad = 0, n = 0;
        for (let s = 5; s < r.len; s += 15) { roadAt(r, s, side * (r.hw + r.pave * 0.55)); n++; if (crowd.onStreet && crowd.onStreet(OUT[0], OUT[2], 0.3)) bad++; }
        r.ok[k] = bad * 4 <= n ? 1 : 2;
    }
    return r.ok[k] === 1;
}
function place(P, eyeX, eyeZ, minD, maxD, planes) {
    const R = crowd.rand, RD = crowd.roads;
    refreshNear(eyeX, eyeZ, maxD);
    const n = crowd.nearN; if (!n) return false;
    for (let tries = 0; tries < 40; tries++) {
        const W = crowd.nearW, u = R() * W[n - 1];
        let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (W[m] < u) lo = m + 1; else hi = m; }
        const ri = crowd.near[lo], r = RD[ri];
        if (Math.sqrt((r.cx - eyeX) * (r.cx - eyeX) + (r.cz - eyeZ) * (r.cz - eyeZ)) - r.rad > maxD) continue;
        const s = R() * r.len, side = R() < 0.5 ? 1 : -1, lane = 0.35 + R() * 0.4;
        if (!sideOk(r, side)) continue;
        roadAt(r, s, side * (r.hw + r.pave * lane));
        const d = Math.sqrt((OUT[0] - eyeX) * (OUT[0] - eyeX) + (OUT[2] - eyeZ) * (OUT[2] - eyeZ));
        if (d < minD || d > maxD) continue;
        if (planes && d < 95 && sphereVisible(planes, OUT[0], OUT[1] + 1, OUT[2], 1.4)) continue;   // appear out of view (0.8.2: never in sight)
        P.road = ri; P.s = s; P.side = side; P.lane = lane; P.dir = R() < 0.5 ? 1 : -1;
        P.x = P.rx = OUT[0]; P.y = OUT[1]; P.z = P.rz = OUT[2];
        return true;
    }
    return false;
}
// a free seat at a café terrace near the camera (chunks within maxD), picked at random among those found; true if taken
function seat(P, eyeX, eyeZ, minD, maxD, planes) {
    const C = world.chunks, R = crowd.rand;
    let found = 0, arr = null, idx = -1;
    for (let c = 0; c < C.length; c++) {
        const S = C[c].seats; if (!S || !S.length) continue;
        const dx = C[c].cx - eyeX, dz = C[c].cz - eyeZ; if (dx * dx + dz * dz > (maxD + 40) ** 2) continue;
        for (let k = 0; k < S.length; k += 5) {
            if (S[k + 4]) continue;
            const d = Math.sqrt((S[k] - eyeX) * (S[k] - eyeX) + (S[k + 2] - eyeZ) * (S[k + 2] - eyeZ)); if (d < minD || d > maxD) continue;
            if (planes && d < 95 && sphereVisible(planes, S[k], S[k + 1] + 1, S[k + 2], 1.2)) continue;          // sit down out of view
            if (R() * ++found < 1) { arr = S; idx = k; }
        }
    }
    if (!arr) return false;
    dress(P, R);
    arr[idx + 4] = 1; P.seatArr = arr; P.seatI = idx; P.crs = 0; P.wit = 0;
    P.on = true; P.stand = true; P.free = 0; P.w2 = 0; P.ox = P.oz = P.vx = P.vz = 0; P.down = 0; P.knock = 0; P.fear = 0; P.road = -1; P.speed = 0; P.burn = 0;
    P.x = P.rx = arr[idx]; P.y = arr[idx + 1]; P.z = P.rz = arr[idx + 2]; P.h = P.rh = arr[idx + 3];
    P.clip = clip(R() < 0.65 ? 'sitTalk' : 'sit'); P.frame = R() * P.clip.n; P.rate = 0.9 + R() * 0.2;
    return true;
}
function spawn(P, eyeX, eyeZ, minD, maxD, planes) {
    const R = crowd.rand; P.vic = false;
    if (P.rag >= 0 || P.stag > 0 || P.limp > 0) ragFree(P);              // (nothing of a ragdoll carried into the new person)
    if (P.seatArr) { P.seatArr[P.seatI + 4] = 0; P.seatArr = null; }       // the seat they had is free again
    if (R() < crowd.seatP && seat(P, eyeX, eyeZ, minD, maxD, planes)) return;      // some sit at a café terrace (by the hour: 0.16.10)
    if (!place(P, eyeX, eyeZ, minD, maxD, planes)) { P.on = false; return; }
    dress(P, R);
    P.on = true; P.free = 0; P.w2 = 0; P.ox = P.oz = P.vx = P.vz = 0; P.down = 0; P.knock = 0; P.fear = 0; P.burn = 0; P.dodge = true; P.crs = 0; P.wit = 0;
    P.stand = R() < 0.22;
    const c = P.stand ? clip(R() < 0.6 ? 'talk' : 'idle') : walkClipOf(P);
    P.clip = c; P.frame = R() * c.n;
    P.rate = 0.9 + R() * 0.2;
    P.rate *= P.stand ? 1 : crowd.pace;                               // (0.16.10: the morning rush walks faster, the evening strolls)
    P.speed = P.stand ? 0 : c.speed[P.body] * P.scale * P.rate;
    roadAt(crowd.roads[P.road], P.s, 0);
    P.h = P.rh = P.stand ? Math.atan2(OUT[4] * P.side, -OUT[3] * P.side) : Math.atan2(OUT[3] * P.dir, OUT[4] * P.dir);   // standing: facing the street
}
// (0.16.11) crossing the street he walks along, straight over at s (P.crS): first at the kerb, facing the street, until it is
// clear (a light red for its traffic with time left to cross; without a light: no vehicle coming that would reach the line within
// ~6 s), then across at a brisk walk. The drivers see him in world.peds (src/world/world.js updateCars) and stop for him.
// (0.74.0) his steps at the rate that keeps his feet planted at v m/s (a walk clip; assets/people/people.json `speed`: its own speed)
function pace(P, v) { const s = P.clip.speed; P.rate = s && s.length ? Math.max(0.6, Math.min(1.7, v / Math.max(0.3, s[P.body] * P.scale))) : 1; }
function startCross(P, r, go) {
    P.crs = go ? 2 : 1; P.crT = 0; P.crS = P.s;
    roadAt(r, P.s, -P.side * (r.hw + r.pave * P.lane)); P.dx = OUT[0]; P.dz = OUT[2];
    if (!go) { P.clip = clip('idle'); P.frame = crowd.rand() * P.clip.n; P.h = Math.atan2(P.dx - P.x, P.dz - P.z); }
    else pace(P, Math.max(1.2, P.speed * 1.15));
}
const CR = 30, CR_RED = 15;                                             // (the lights' cycle: src/world/signals.js)
function crossClear(P, r) {
    const src = r.src, e = P.dir > 0 ? 1 : 0, LT = src.light && src.light[e];
    if (LT) {
        let c = (world.time + LT.L.off) % CR; if (LT.ph) c = (c + 15) % CR;
        return c >= CR_RED + 0.5 && c < CR - 8;                         // (red for the cars on this street, 8 s of it left at least)
    }
    const M = world.cars && world.cars.moving; if (!M) return true;
    const T = P.aggr > 0.8 || crowd.rush ? 2.2 : 6;                    // (a short temper steps out with a car ~2 s away: it brakes for him)
    for (let i = 0; i < M.length; i++) {
        const m = M[i]; if (m.far || m.v < 1) continue;
        const rx = P.x - m.x, rz = P.z - m.z, hx = Math.sin(m.h), hz = Math.cos(m.h), ahead = rx * hx + rz * hz;
        if (ahead > 4 && ahead < 45 && Math.abs(rx * hz - rz * hx) < r.hw * 2 + 3 && ahead / m.v < T) return false;
        if (ahead > -2 && ahead <= 4 && Math.abs(rx * hz - rz * hx) < r.hw * 2 + 3) return false;
    }
    const W = world.pcar;
    if (W.on && W.speed > 1) { const rx = P.x - W.x, rz = P.z - W.z, ahead = rx * W.fx + rz * W.fz; if (ahead > -2 && ahead < 50 && Math.abs(rx * W.fz - rz * W.fx) < r.hw * 2 + 3 && ahead / W.speed < 6) return false; }   // (his car: never in front of it)
    return true;
}
function crossStep(P, dt) {
    const r = crowd.roads[P.road];
    if (P.crs === 1) {
        P.crT += dt;
        if (!(P.crT > 0.8 && (crossClear(P, r) || P.crT > 20))) return;     // (a look both ways first; after 20 s he goes anyway: the cars stop)
        P.crs = 2; P.clip = walkClipOf(P); P.frame = 0; pace(P, Math.max(1.2, P.speed * 1.15));
    }
    const ex = P.dx - P.x, ez = P.dz - P.z, ed = Math.sqrt(ex * ex + ez * ez);
    if (ed < 0.35) { P.crs = 0; P.side = -P.side; P.s = P.crS; pace(P, P.speed); return; }  // over: on along the other pavement
    P.h = Math.atan2(ex, ez); const st = Math.min(ed, Math.max(1.2, P.speed * 1.15) * dt); P.x += ex / ed * st; P.z += ez / ed * st;
    P.y = footAt(P.x, P.z) + 0.02;
    if (world.pedN < 24) { world.peds[world.pedN * 2] = P.x; world.peds[world.pedN * 2 + 1] = P.z; world.pedN++; }
}
// (0.16.11) a witness (src/sim/police.js): stops, turns away from what they saw and calls; witEnd: back to their way (a silenced
// one keeps wit -1: they will not call about him again)
export function witStart(P, x, z) {
    P.wit = 1; P.crs = 0; P.goIn = false; P.witH = Math.atan2(P.rx - x, P.rz - z);
    if (!P.seatArr) { P.clip = clip('talk'); P.frame = crowd.rand() * P.clip.n; P.rate = 1; }
}
export function witEnd(P) {
    if (P.wit > 0) P.wit = 0;
    if (!P.seatArr && P.free <= 0 && P.fear <= 0 && P.watch <= 0 && P.down <= 0 && P.chat <= 0 && P.rag < 0) {
        P.clip = P.stand ? clip('idle') : walkClipOf(P); P.frame = 0;
        if (!P.stand) P.rate = Math.max(0.75, Math.min(1.3, P.speed / Math.max(0.3, P.clip.speed[P.body] * P.scale)));
    }
}
// (0.16.10) a walker passing an open door (crowd.doors, set each second by src/main.js): one in five goes in; looked at again later
function wantsIn(P) {
    const D = crowd.doors;
    P.socT = 4 + crowd.rand() * 6;
    for (let k = 0; k < crowd.doorN; k++) {
        const ex = D[k * 2] - P.x, ez = D[k * 2 + 1] - P.z, d2 = ex * ex + ez * ez;
        if (d2 < 144 && crowd.rand() < 0.2) { P.goIn = true; P.dx = D[k * 2]; P.dz = D[k * 2 + 1]; P.clip = walkClipOf(P); return true; }
    }
    return false;
}
// (0.16.7) a friend walking beside the first: the same pavement, the same way, a step beside, at the same pace
function companion(Q, P) {
    const R = crowd.rand;
    dress(Q, R);
    Q.on = true; Q.stand = false; Q.road = P.road; Q.side = P.side; Q.dir = P.dir; Q.free = 0; Q.w2 = 0; Q.ox = Q.oz = Q.vx = Q.vz = 0; Q.down = 0; Q.knock = 0; Q.fear = 0; Q.burn = 0; Q.dodge = true;
    Q.lane = P.lane > 0.55 ? P.lane - 0.3 : P.lane + 0.3;
    const r = crowd.roads[Q.road]; Q.s = Math.max(0.05, Math.min(r.len - 0.05, P.s - 0.2 * P.dir));
    roadAt(r, Q.s, Q.side * (r.hw + r.pave * Q.lane));
    Q.x = Q.rx = OUT[0]; Q.y = OUT[1]; Q.z = Q.rz = OUT[2]; Q.h = Q.rh = P.h;
    Q.clip = walkClipOf(Q); Q.frame = R() * Q.clip.n; Q.speed = P.speed; Q.lead = P;
    Q.rate = Math.max(0.75, Math.min(1.3, P.speed / Math.max(0.3, Q.clip.speed[Q.body] * Q.scale)));
    crowd.social.pairs++;
}
// (0.16.7) a walker alone 40-110 m away and out of view who gets P as a friend beside (no one appears in sight)
function joinFriend(P, eyeX, eyeZ, planes) {
    const L = crowd.list, n = crowd.active;
    for (let tries = 0; tries < 6; tries++) {
        const Ld = L[Math.floor(crowd.rand() * n)];
        if (Ld === P || !Ld.on || Ld.stand || Ld.seatArr || Ld.lead || Ld.road < 0 || Ld.chat > 0 || Ld.free > 0 || Ld.fear > 0) continue;
        const dx = Ld.rx - eyeX, dz = Ld.rz - eyeZ, d2 = dx * dx + dz * dz; if (d2 < 1600 || d2 > 12100) continue;
        if (planes && sphereVisible(planes, Ld.rx, Ld.y + 1, Ld.rz, 2.5)) continue;
        let taken = false; for (let k = 0; k < n; k++) if (L[k].on && L[k].lead === Ld) { taken = true; break; }
        if (taken) continue;
        companion(P, Ld); return true;
    }
    return false;
}
// a second person facing the first (people talk in pairs)
function partner(Q, P) {
    const R = crowd.rand;
    dress(Q, R);
    Q.on = true; Q.stand = true; Q.road = P.road; Q.side = P.side; Q.lane = P.lane; Q.dir = P.dir;
    const r = crowd.roads[Q.road];
    Q.s = P.s + 0.95 <= r.len - 0.05 ? P.s + 0.95 : Math.max(0.05, P.s - 0.95);   // (0.8.2: at a street's end the two stood inside each other)
    roadAt(r, Q.s, Q.side * (r.hw + r.pave * Q.lane));
    Q.x = Q.rx = OUT[0]; Q.y = OUT[1]; Q.z = Q.rz = OUT[2];
    const dx = P.x - Q.x, dz = P.z - Q.z;
    Q.h = Q.rh = Math.atan2(dx, dz); P.h = P.rh = Math.atan2(-dx, -dz);
    Q.clip = clip(R() < 0.7 ? 'talk' : 'idle'); Q.frame = R() * Q.clip.n; Q.rate = 0.9 + R() * 0.2; Q.speed = 0;
}

export function startCrowd(count, eyeX, eyeZ) {
    crowd.active = Math.min(count, MAXP);
    for (let i = 0; i < MAXP; i++) crowd.list[i].on = false;
    for (let i = 0; i < crowd.active; i++) {
        const P = crowd.list[i]; if (P.on) continue;
        spawn(P, eyeX, eyeZ, 4, 95, null);
        if (P.on && P.stand && P.road >= 0 && crowd.roads[P.road].len > 2.2 && i + 1 < crowd.active && !crowd.list[i + 1].on && crowd.rand() < 0.75) partner(crowd.list[i + 1], P);
        else if (P.on && !P.stand && !P.seatArr && P.road >= 0 && i + 1 < crowd.active && !crowd.list[i + 1].on && crowd.rand() < 0.3) companion(crowd.list[i + 1], P);
    }
}
export function setCrowdSize(count, eyeX, eyeZ) {
    const n = Math.min(count, MAXP);
    for (let i = n; i < MAXP; i++) crowd.list[i].on = false;
    for (let i = crowd.active; i < n; i++) spawn(crowd.list[i], eyeX, eyeZ, 30, 95, null);
    crowd.active = n;
}

// danger at (x, z) (a gunshot, a crash, a fight): everyone within r runs away from it for a while, a few cower where they are
// (0.8.2, owner: "make them smarter, not every time running"): each by temper and by what it is. A fight (r under 30): the bold
// stop and watch it, the rest walk off, a few run; a shot or worse: most run, some cower, the boldest walk briskly away
export function alarm(x, z, r) {
    const fight = r < 30;
    for (let i = 0; i < crowd.active; i++) {
        const P = crowd.list[i]; if (!P.on || P.down > 0 || P.seatArr || P.rag >= 0 || P.stag > 0 || !P.dodge || P.hurtT >= 0.39) continue;   // (!dodge: placed by a check; hurtT: the one just hit has his own reaction)
        const dx = P.rx - x, dz = P.rz - z, d = Math.sqrt(dx * dx + dz * dz); if (d > r) continue;
        const u = crowd.rand();
        if (fight && P.brave > 0.55 && d > 3) {                         // they stop and watch it a while
            if (P.free > 0 || P.watch > 0) continue;
            P.watch = 5 + crowd.rand() * 6; P.stand = true; P.speed = 0; P.h = Math.atan2(-dx, -dz); P.clip = clip(u < 0.5 ? 'talk' : 'idle'); P.rate = 1; P.frame = u * P.clip.n; P.base = null;
            continue;
        }
        if (!fight && u < 0.2 && d < r * 0.5) { P.fear = 4 + crowd.rand() * 3; P.free = 0; P.stand = true; P.speed = 0; P.clip = clip('cower'); P.frame = crowd.rand() * P.clip.n; P.rate = 1; P.base = null; continue; }
        flee(P, Math.atan2(dx, dz) + (crowd.rand() - 0.5) * 0.8, fight ? (u < 0.25 ? 2 : 1) : P.brave > 0.8 ? 1 : 2);
    }
}
// away along heading h: kind 2 runs (then slows to a jog), 1 walks briskly
export function flee(P, h, kind) {
    if (P.free <= 0) { P.sp = P.stand || P.chat > 0 || P.fear > 0 || P.watch > 0 || P.wit > 0 || P.crs === 1 ? 0 : P.speed; P.lw = 0; P.w2 = 0; }   // (0.74.0: from the speed he had, up to the one he wants)
    P.watch = 0; P.crs = 0; P.free = kind === 2 ? 7 + crowd.rand() * 4 : 8 + crowd.rand() * 4; P.h = h; P.stand = false;   // (he turns to it: turnTo)
    P.speed = kind === 2 ? 4.6 + crowd.rand() * 1.2 : 1.6;
    if (!P.clip || !P.clip.foot || (kind === 2 && P.clip === clip('strut'))) { P.clip = kind === 2 ? clip(P.walk2 ? 'walk2' : 'walk') : walkClipOf(P); P.frame = footFrame(P.clip, P.body, crowd.rand() < 0.5 ? 0 : 0.5); }   // (already walking: on with the same step)
}
// (0.74.0) one stride for every speed, for everyone who walks and runs (the hero and the officers too): the walk with as much of
// the run in it as makes the steps long enough, at the step rate people walk and run at. The run clip alone is a sprint of 9 m/s and
// the jog one of 6: played at 3-6 m/s their feet slid by half. Mixed so, a foot on the ground stays where it was put down (the
// strides of the two clips add up to within 2 % for every mix, measured on the ball of the foot). gaitOf: the step for v m/s into
// GAIT: [0] how much of the run is in it (below 0: standing still .. -0 the walk whole: 1 + it is the walk's share), [1] full steps a second
const RATE0 = 1.12, RATE1 = 1.4;                                       // full steps (left + right) a second up to 1.5 m/s and at 5.5 m/s
export const GAIT = new Float32Array(2);
export function gaitOf(v, body, scale) {
    const c = crowd.J.clips.walk, R = crowd.J.clips.run, S0 = c.speed[body] * c.n / 30 * scale, S1 = R.speed[body] * R.n / 30 * scale;   // (metres a full step of each covers)
    const f = v < 1.5 ? RATE0 : RATE0 + (RATE1 - RATE0) * (v - 1.5) / 4;
    if (v < S0 * RATE0) { GAIT[0] = v / (S0 * RATE0) - 1; GAIT[1] = RATE0; return; }
    const w = Math.min(1, (v / f - S0) / (S1 - S0));
    GAIT[0] = w; GAIT[1] = v / (S0 + (S1 - S0) * w);
}
// someone moving on their own (running off, hurrying away): speeding up and slowing down as a body does, slower while he turns
// round. The run waits until the pose he comes from has faded (the chip mixes two clips).
function stride(P, dt) {
    let dh = P.h - P.rh; dh -= Math.round(dh / 6.283185) * 6.283185;
    const want = P.speed * Math.max(0.1, 1 - Math.abs(dh) * 0.75), c = P.clip, R = crowd.J.clips.run, b = P.body;
    P.sp += Math.max(-9 * dt, Math.min(7 * dt, want - P.sp));
    if (!c.foot) return;
    gaitOf(P.sp, b, P.scale);
    const w = P.e > 0 && P.ec ? 0 : Math.max(0, GAIT[0]), S0 = c.speed[b] * c.n / 30 * P.scale, S1 = R.speed[b] * R.n / 30 * P.scale;
    P.lw += Math.max(-4 * dt, Math.min(4 * dt, w - P.lw));
    P.rate = Math.max(0.35, Math.min(2.1, P.sp / (S0 + (S1 - S0) * P.lw))) * c.n / 30;
    if (P.lw > 0.002) { P.clip2 = R; P.frame2 = footFrame(R, b, phaseOf(c, b, P.frame)); P.w2 = P.lw; } else P.w2 = 0;
}
// turned toward the heading he wants, at most w rad/s, easing in at the end
function turnTo(P, dt, w) { let dh = P.h - P.rh; dh -= Math.round(dh / 6.283185) * 6.283185; const s = dh * Math.min(1, dt * 10), m = w * dt; P.rh += s > m ? m : s < -m ? -m : s; }
// gone only out of sight (0.8.2, owner: "they spawn and disappear in front of me")
function canGo(P, eyeX, eyeZ, planes) {
    const dx = P.rx - eyeX, dz = P.rz - eyeZ, d2 = dx * dx + dz * dz;
    if (P.vic) { if (d2 < 95 * 95 || (planes && sphereVisible(planes, P.rx, P.y + 1, P.rz, 1.4))) return false; P.vic = false; return true; }   // (owner: the one robbed never just disappears)
    return d2 > 95 * 95 || !planes || !sphereVisible(planes, P.rx, P.y + 1, P.rz, 1.4);
}
// a step along heading h that keeps out of buildings (a probe every quarter second: the way ahead blocked, turn along the wall)
function steer(P, dt) {
    if ((P.probeT -= dt) > 0) return;
    P.probeT = 0.25;
    const ax = P.x + Math.sin(P.h) * 1.4, az = P.z + Math.cos(P.h) * 1.4;
    if (!insideBuilding(ax, P.y + 1, az)) return;
    for (let k = 1; k <= 4; k++) for (let s = -1; s <= 1; s += 2) {
        const h = P.h + s * k * 0.55;
        if (!insideBuilding(P.x + Math.sin(h) * 1.4, P.y + 1, P.z + Math.cos(h) * 1.4)) { P.h = h; return; }
    }
    P.h += Math.PI;
}
function ground(P) { GQ[0] = P.rx; GQ[1] = P.rz; groundV(); P.y = GQ[2]; }   // (0.44.3: no number boxed)   // (0.16.24: on the ground as drawn)
// hit by a car moving (vx, vz): thrown along it, falls and lies there, then is gone
export function knockDown(P, vx, vz) {
    P.down = 7; P.free = 0; P.fear = 0; P.vx = vx * 0.8; P.vz = vz * 0.8; P.clip = clip('die'); P.frame = 0; P.rate = 1.4; P.w2 = 0; P.stand = true; P.speed = 0;
    P.h = P.rh = Math.atan2(-vx, -vz);
}
// someone thrown out of a car (its driver when the player takes it): runs away from (fx, fz) for a few seconds, then leaves
export function ejectPerson(x, y, z, fx, fz) {
    let P = null, far = -1;
    for (let i = 0; i < crowd.active; i++) { const Q = crowd.list[i]; if (!Q.on) { P = Q; break; } const d = (Q.rx - x) ** 2 + (Q.rz - z) ** 2; if (d > far) { far = d; P = Q; } }
    if (!P) return null;
    ragFree(P);
    if (P.seatArr) { P.seatArr[P.seatI + 4] = 0; P.seatArr = null; }       // (0.47.0: a seated person reused: their café seat stayed taken and they kept acting seated)
    for (let i = 0; i < crowd.active; i++) if (crowd.list[i].lead === P) crowd.list[i].lead = null;   // (0.47.0: a friend walking beside them no longer follows the new person)
    P.down = 0; P.knock = 0; P.fear = 0; P.burn = 0; P.crs = 0; P.wit = 0; P.ox = P.oz = P.vx = P.vz = 0; P.dodge = true;   // (0.47.0: as spawn: nothing of the reused person's state kept)
    dress(P, crowd.rand);
    const h = Math.atan2(x - fx, z - fz);
    P.on = true; P.stand = false; P.free = 5; P.road = -1; P.x = P.rx = x; P.y = y; P.z = P.rz = z; P.h = P.rh = h;
    P.clip = clip(P.walk2 ? 'walk2' : 'walk'); P.frame = 0; P.rate = 1; P.speed = 5.2; P.sp = 1.5; P.lw = 0; P.w2 = 0; P.vic = true;   // (0.10.8: a victim: gone only far away and out of sight)
    return P;
}
export function updateCrowd(dt, eyeX, eyeZ, planes) {
    if (!crowd.ready) return;
    world.pedN = 0;                                                     // (0.16.11: the people on the asphalt, for the drivers)
    const RD = crowd.roads, k = 1 - Math.exp(-dt * 5);
    crowd.gTick = (crowd.gTick + 1) | 0;
    for (let i = 0; i < crowd.active; i++) {
        const P = crowd.list[i];
        if (!P.on) {
            if (!crowd.frozen && i < crowd.active * crowd.density) {
                if (crowd.rand() < 0.22 && joinFriend(P, eyeX, eyeZ, planes)) continue;   // (0.16.7: someone walking alone, out of view, gets a friend beside)
                spawn(P, eyeX, eyeZ, 40, 110, planes);                  // fewer at night
            }
            continue;
        }
        const c = P.clip;
        if (P.free <= 0) P.w2 = 0;                                       // (0.74.0: two clips mixed only while running off)
        if (P.hurtT > 0) P.hurtT -= dt;
        if (P.rag >= 0) {                                               // a ragdoll (src/sim/ragdoll.js) moves him; dead: the body goes once unseen
            if (P.down > 0 && ragDead(P) && (P.down -= dt) <= 0) { if (canGo(P, eyeX, eyeZ, planes)) P.on = false; else P.down = 2; }
            continue;
        }
        if (P.stag > 0) continue;                                       // a stumble (src/sim/ragdoll.js)
        if (P.knock > 0) continue;                                      // knocked down by a blow (src/sim/fight/fight.js moves him)
        if (P.stand && !P.seatArr && !P.inRoom && P.down <= 0 && ((i + crowd.gTick) & 31) === 0) P.y = footAt(P.rx, P.rz);   // (0.16.24: standing people kept on the drawn ground, its tile may come after them)
        if ((P.fear > 0 || P.watch > 0 || P.free > 0) && !P.seatArr && P.down <= 0) {   // (cowering, watching, running off: still hit by a car)
            AV[0] = dt; AV[1] = eyeX; AV[2] = eyeZ; avoid(P); if (P.rag >= 0 || P.stag > 0) continue;
        }
        P.frame += dt * 30 * P.rate; if (P.frame >= c.n) P.frame -= c.n;
        if (P.down > 0) {                                               // knocked down: slides to a stop (not into a wall), lies there
            if (P.frame > c.n - 1.5) P.frame = c.n - 1.01;
            const k2 = Math.exp(-dt * 3); P.vx *= k2; P.vz *= k2;
            if (P.vx * P.vx + P.vz * P.vz > 0.01) {
                const nx = P.rx + P.vx * dt, nz = P.rz + P.vz * dt;
                if (insideBuilding(nx, P.y + 0.5, nz)) { P.vx = P.vz = 0; } else { P.rx = nx; P.rz = nz; ground(P); }
            }
            P.down -= dt;
            if (P.down <= 0) { if (canGo(P, eyeX, eyeZ, planes)) P.on = false; else P.down = 2; }   // (the body stays while he can see it)
            continue;
        }
        if (P.fear > 0) {                                               // cowering, then up and walking off
            P.fear -= dt; turnTo(P, dt, 9); if (P.fear <= 0) { if (canGo(P, eyeX, eyeZ, planes)) P.on = false; else flee(P, P.h + Math.PI + (crowd.rand() - 0.5), 2); }   // (then off at a run, 0.9.4)
            continue;
        }
        if (P.watch > 0) {                                              // watching a fight; then on their way
            P.watch -= dt; turnTo(P, dt, 6); if (P.watch <= 0) { if (canGo(P, eyeX, eyeZ, planes)) P.on = false; else flee(P, P.h + Math.PI * 0.5 * (crowd.rand() < 0.5 ? 1 : -1), 1); }
            continue;
        }
        if (P.free > 0) {                                               // away from danger: around the buildings, slowing down; gone out of sight
            P.free -= dt; steer(P, dt);
            if (P.limp > 0) { limpStep(P, dt); P.sp = P.speed; P.lw = 0; P.w2 = 0; }   // hurt by a car: limping away (0.9.2)
            else { if (P.speed > 3.4 && P.free < 4) P.speed = 3.2; stride(P, dt); }   // (out of breath: a jog)
            turnTo(P, dt, 7);                                           // (0.74.0: he turns, he no longer snaps round)
            P.x += Math.sin(P.rh) * P.sp * dt; P.z += Math.cos(P.rh) * P.sp * dt; P.rx = P.x; P.rz = P.z;
            if (world.solid) { world.solid(P, false); P.x = P.rx; P.z = P.rz; }   // (0.24.0 running off: round the cars, not through)
            ground(P);
            if (P.free <= 0) { if (canGo(P, eyeX, eyeZ, planes)) P.on = false; else { P.free = 1.5; if (P.speed > 1.5) P.speed = 1.5; } }
            continue;
        }
        if (P.crs && P.chat <= 0) {                                     // (0.16.11) crossing the street: waiting at the kerb, then across (a talk holds them)
            crossStep(P, dt);
        } else if (P.goIn) {                                                   // (0.16.10) into an open place: off the pavement to its door, then inside
            const ex = P.dx - P.x, ez = P.dz - P.z, ed = Math.sqrt(ex * ex + ez * ez);
            if (ed < 0.6) { P.on = false; P.goIn = false; crowd.social.entered++; continue; }
            P.h = Math.atan2(ex, ez); const st = Math.min(ed, Math.max(0.6, P.speed) * dt); P.x += ex / ed * st; P.z += ez / ed * st; ground(P);
        } else if (P.chat > 0) {                                        // (0.16.0) talking with him: still, turned to him (src/sim/talk.js)
            P.chat -= dt; let dh = P.chatH - P.h; dh -= Math.round(dh / 6.283185) * 6.283185; P.h += dh * Math.min(1, dt * 6);
            if (P.chat <= 0 && !P.stand && !P.seatArr) { P.clip = walkClipOf(P); P.frame = 0; P.rate = Math.max(0.75, Math.min(1.3, P.speed / Math.max(0.3, P.clip.speed[P.body] * P.scale))); P.argue = false; }   // (their own pace again)
        } else if (P.wit > 0) {                                         // (0.16.11) a witness on the phone to the police: still, turned away
            if (!P.seatArr) { let dh = P.witH - P.h; dh -= Math.round(dh / 6.283185) * 6.283185; P.h += dh * Math.min(1, dt * 4); if (P.clip !== clip('talk')) { P.clip = clip('talk'); P.frame = 0; P.rate = 1; } }
        } else if (!P.stand && P.lead && P.lead.on && P.lead.chat > 0 && P.lead.free <= 0) {   // (0.16.7) the friend stops too while the other talks
            P.chat = P.lead.chat; P.chatH = Math.atan2(P.lead.rx - P.rx, P.lead.rz - P.rz); P.clip = clip('idle'); P.frame = crowd.rand() * P.clip.n;
        } else if (!P.stand && P.lead && P.lead.on && P.lead.crs && P.lead.road === P.road) {   // (0.16.11) crossing with the one he walks with
            P.s = P.lead.crS; startCross(P, RD[P.road], P.lead.crs === 2);
        } else if (!P.stand && P.lead && P.lead.on && !P.lead.stand && P.lead.free <= 0 && P.lead.road >= 0) {   // (0.16.7) a friend: beside the one he walks with, the same way
            const Ld = P.lead, r = RD[Ld.road];
            P.road = Ld.road; P.dir = Ld.dir; P.side = Ld.side; P.s = Math.max(0, Math.min(r.len, Ld.s - 0.25 * Ld.dir)); P.speed = Ld.speed;
            roadAt(r, P.s, P.side * (r.hw + r.pave * P.lane));
            P.x = OUT[0]; P.y = OUT[1]; P.z = OUT[2]; P.h = Math.atan2(OUT[3] * P.dir, OUT[4] * P.dir);
        } else if (!P.stand && P.socT <= 0 && !P.lead && crowd.doorN && wantsIn(P)) {   // (0.16.10) an open place he passes: in he goes
        } else if (!P.stand) {
            if (P.lead) P.lead = null;                                 // (the one he walked with stopped or went: on alone)
            let r = RD[P.road];
            P.s += P.speed * dt * P.dir;
            if (!r.lane && r.cls <= 4 && r.len > 30) {                   // (0.16.11) 10 m before a junction (where the zebra is): some cross over
                const toE = P.dir > 0 ? r.len - P.s : P.s;
                const at = toE < 10 && toE + P.speed * dt >= 10 ? crowd.crossP                     // (or, on a side street, anywhere along it: Tangier)
                    : r.cls >= 3 && toE > 15 && toE < r.len - 15 ? dt * crowd.crossP * 0.05 : 0;
                if (at > 0 && crowd.rand() < at && sideOk(r, -P.side)) { startCross(P, r, false); continue; }
            }
            if (P.s < 0 || P.s > r.len) {                           // end of the street: go on along another, or turn back
                const end = P.s > r.len ? 1 : 0, nx = r.next[end];
                const pick = nx.length ? nx[Math.floor(crowd.rand() * nx.length)] : -1, nr = pick >> 1, nf = pick & 1;
                if (pick >= 0 && sideOk(RD[nr], P.side * P.dir * (nf ? -1 : 1))) {
                    const over = end ? P.s - r.len : -P.s;
                    const rel = P.side * P.dir;                     // keep to the same side of the walk
                    P.road = nr; r = RD[nr]; P.dir = nf ? -1 : 1; P.side = rel * P.dir;
                    P.s = nf ? r.len - over : over;
                } else { P.dir = -P.dir; P.s = Math.max(0, Math.min(r.len, P.s)); }
            }
            roadAt(r, P.s, P.side * (r.hw + r.pave * P.lane));
            P.x = OUT[0]; P.y = OUT[1]; P.z = OUT[2];
            P.h = Math.atan2(OUT[3] * P.dir, OUT[4] * P.dir);
        }
        // the player: they make room for him on foot, and jump clear of his car when it comes at them (or are hit)
        if (!P.seatArr) { AV[0] = dt; AV[1] = eyeX; AV[2] = eyeZ; avoid(P); }                       // (seated people stay in their chair)
        if (!P.on || P.down > 0 || P.free > 0) continue;
        // (0.24.0) near enough to be seen: neither where he walks to nor where he is drawn may be in a wall or a car
        const solid = !P.seatArr && !P.inRoom && world.solid && (P.rx - eyeX) * (P.rx - eyeX) + (P.rz - eyeZ) * (P.rz - eyeZ) < SOLID * SOLID;
        if (solid) world.solid(P, true);
        // smoothed position and heading (corners, a new street's sidewalk), plus the step aside
        P.rx += (P.x + P.ox - P.rx) * k; P.rz += (P.z + P.oz - P.rz) * k;
        if (solid) world.solid(P, false);
        let dh = P.h - P.rh; dh -= Math.round(dh / 6.283185) * 6.283185; const tm = 7 * dt; dh *= k; P.rh += dh > tm ? tm : dh < -tm ? -tm : dh;   // (0.74.0: 400 degrees a second at most)
        const dx = P.rx - eyeX, dz = P.rz - eyeZ;
        if (dx * dx + dz * dz > 130 * 130 && !crowd.frozen) P.on = false;   // far: comes back near the camera, out of view
    }
}


// making room: a step aside from someone on foot close in front (pushed apart when touching); a car coming at them over
// 4 m/s within 9 m: a jump aside (the step grows fast); a car that reaches them anyway knocks them down. The step decays.
const AV = new Float32Array(3);                      // (dt, the camera's x / z)                      // (dt for avoid: a number argument per person would be boxed)
function avoid(P) {
    const dt = AV[0];
    if (P.rag >= 0 || P.stag > 0) return;
    const W = world.walker, C = world.pcar;
    let tx = 0, tz = 0;
    if (W.on) {
        const dx = P.rx - W.x, dz = P.rz - W.z, d2 = dx * dx + dz * dz;
        if (d2 < 2.2 * 2.2 && d2 > 1e-4) { const d = Math.sqrt(d2), k = (2.2 - d) / d; tx += dx * k * 0.6; tz += dz * k * 0.6; }
    }
    if (C.on && C.speed > 0.8) {
        const dx = P.rx - C.x, dz = P.rz - C.z, d2 = dx * dx + dz * dz;
        if (d2 < 81) {
            // reached by its body (its own frame, length and width: a car reversing or sliding sideways too; a ragdoll from here
            // on, src/sim/ragdoll.js 0.9.2), else the old fall when no ragdoll can be had
            const hl = C.hl || 2, hw = C.hw || 0.9, gx = C.fx || 0, gz = C.fz || 1, m = 0.35 + C.speed * dt;
            const al = dx * gx + dz * gz, sl = dx * gz - dz * gx;
            if (Math.abs(sl) < hw + m && Math.abs(al) < hl + m) {
                const r = vehicleHits(P, C.x, C.z, gx, gz, C.vx, C.vz, hl, AV[1], AV[2]);
                if (r === 3) knockDown(P, C.vx, C.vz);
                if (r === 1) { alarm(P.rx, P.rz, 8); return; }           // a nudge: he stumbles, the ones near step back (no crime)
                if (r) { crowd.hits++; alarm(P.rx, P.rz, 24); return; }   // the others run
            }
            if (C.speed > 4 && P.dodge) {                               // coming at them: a jump aside
                const fx = C.vx / C.speed, fz = C.vz / C.speed, ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
                if (ahead > 0 && Math.abs(side) < 2.5) { const s = side >= 0 ? 1 : -1; tx += fz * s * 3.2; tz += -fx * s * 3.2; }
            }
        }
    }
    const k = Math.min(1, dt * (tx || tz ? 6 : 1.2));
    P.ox += (tx - P.ox) * k; P.oz += (tz - P.oz) * k;
}

export const SOLID = 45;                              // (0.24.0) people nearer than this to the camera are kept out of walls and cars
export const LIVE = 20;                                // (COMBAT.md: 8 ragdolls + 6 fighters + guns / the phone)
// ---------------------------------------------------------------- drawing: fill one instance buffer per body and level
// the live poses written this frame (rows 0 .. n - 1): uploaded once, before the crowd is drawn
export function uploadLive(n) {
    if (!n) return;
    const A = crowd.J.anim;
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, crowd.anim);   // (its own unit: bound on whichever was active it broke every draw sampling that unit)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, crowd.liveRow0, A.width, n, gl.RGBA_INTEGER, gl.SHORT, crowd.live);
}
export function fillCrowd(eye, planes, D) {          // D: [detail 0 within, detail 1 within, drawn within] (m)
    crowd.drawn = 0; crowd.tris = 0;
    const G = crowd.groups, nl = crowd.J.bodies[0].lods.length;
    for (let g = 0; g < G.length; g++) G[g].n = 0;
    const far2 = D[2] * D[2], l0 = D[0] * D[0], l1 = D[1] * D[1];
    const NE = crowd.extra.length;
    for (let i = -NE; i < crowd.active; i++) {
        const P = i < 0 ? crowd.extra[i + NE] : crowd.list[i]; if (!P.on || P.hideCam || (crowd.only && !P.inRoom && !P.hero)) continue;   // (0.16.26: he is drawn in a room too)      // the hero and mission people first (in a room: its people only)
        const dx = P.rx - eye[0], dz = P.rz - eye[2], d2 = dx * dx + dz * dz;
        if (d2 > far2 || !sphereVisible(planes, P.rx, P.y + 0.9, P.rz, 1.1) || (i >= 0 && !pvsSees(Math.floor((P.rx - world.bx) / 64), Math.floor((P.rz - world.bz) / 64)))) continue;
        const l = P.hero && d2 < 900 ? 0 : d2 < l0 ? 0 : d2 < l1 ? 1 : 2;   // (0.9.4: only he always full; fighters by distance like everyone)
        const gr = G[P.body * nl + l], n = gr.n, o = n * (IST / 4);
        if (n >= MAXP) continue;                                          // (0.47.0: the pool plus the extra people could pass a group's MAXP rows: u8.set threw a RangeError)
        const f = gr.f; let loop = false;
        f[o] = P.rx; f[o + 1] = P.y; f[o + 2] = P.rz; f[o + 3] = P.rh; f[o + 18] = P.gy > -1e8 ? P.gy : P.y;   // (the shadow on the ground: P.gy while in the air)
        if (P.live >= 0) { f[o + 4] = crowd.liveRow0 + P.live; f[o + 5] = 0; f[o + 6] = 1; f[o + 7] = 0; f[o + 11] = 0; }   // (his pose built this frame)
        else {
            const m = P.e > 0 && P.ec && P.clip2 && P.w2 > 0.5, c = m ? P.clip2 : P.clip;   // (0.74.0: while a pose fades out, the clip that shows most: the chip mixes two)
            f[o + 4] = c.row + P.body * crowd.J.anim.rows; f[o + 5] = m ? P.frame2 : P.frame; f[o + 6] = c.n; loop = c.loop;
        }
        if (P.live < 0) f[o + 7] = (loop ? 1 : 0) + (P.lean !== 0 ? 4 * Math.round((P.lean + 1.5) * 1000) : 0);   // + a rider's lean (the shader: k / 4)
        if (P.live >= 0) { /* one frame, no blend */ }
        else if (P.e > 0 && P.ec) { const c = P.ec; f[o + 8] = c.row + P.body * crowd.J.anim.rows; f[o + 9] = P.ef; f[o + 10] = c.loop ? -c.n : c.n; f[o + 11] = P.e * P.e * (3 - 2 * P.e); }   // (0.74.0 src/world/ease.js)
        else if (P.clip2 && P.w2 > 0.001) { f[o + 8] = P.clip2.row + P.body * crowd.J.anim.rows; f[o + 9] = P.frame2; f[o + 10] = P.clip2.loop ? -P.clip2.n : P.clip2.n; f[o + 11] = P.w2; }
        else f[o + 11] = 0;
        gr.u8.set(P.col, n * IST + 48);
        gr.n = n + 1;
    }
    for (let g = 0; g < G.length; g++) {
        const gr = G[g]; if (!gr.n) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, gr.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, gr.u8, 0, gr.n * IST);
    }
}
export function drawCrowd(stats, prog) {
    const G = crowd.groups, B = crowd.J.bodies;
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, crowd.anim);
    let body = -1;
    for (let g = 0; g < G.length; g++) {
        const gr = G[g]; if (!gr.n) continue;
        if (gr.body !== body) {                                  // this body's reference lines (sleeves, hems, face)
            body = gr.body; const r = B[body].ref;
            gl.uniform4fv(prog.u.u_b0, r.b0); gl.uniform4fv(prog.u.u_b1, r.b1); gl.uniform4fv(prog.u.u_b2, r.b2); gl.uniform4fv(prog.u.u_b3, r.b3);
        }
        gl.bindVertexArray(gr.vao); gl.drawElementsInstanced(gl.TRIANGLES, gr.count, gl.UNSIGNED_SHORT, 0, gr.n);
        stats.draws++; stats.tris += gr.tris * gr.n; crowd.drawn += gr.n;
    }
}
export function drawCrowdBlobs(stats) {
    const G = crowd.groups;
    for (let g = 0; g < G.length; g++) { const gr = G[g]; if (!gr.n) continue; gl.bindVertexArray(gr.blob); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, gr.n); stats.draws++; }
}

// dev (?dev&lineup=idle|walk|talk): a row of people facing the camera, to look at them up close
export function lineup(x, y, z, dx, dz, name, n) {
    const R = crowd.rand;
    crowd.active = Math.min(n, MAXP);
    for (let i = 0; i < MAXP; i++) crowd.list[i].on = false;
    for (let i = 0; i < crowd.active; i++) {
        const P = crowd.list[i];
        dress(P, R);
        const o = (i - (crowd.active - 1) / 2) * 0.95;
        P.on = true; P.stand = true; P.speed = 0; P.road = -1;
        P.x = P.rx = x - dz * o; P.y = y; P.z = P.rz = z + dx * o; P.h = P.rh = Math.atan2(-dx, -dz);
        P.clip = clip(name) || clip('idle'); P.frame = (i * 7) % P.clip.n; P.rate = 1;
    }
    crowd.frozen = true;
}
