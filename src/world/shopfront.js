// Shop fronts (Phase 3, DESIGN.md 14 "the shops' doors on the buildings' fronts with signs"): the places of src/sim/shops.js get
// a real way in on the building behind their marker. A panelled door in a stone frame with a step (the safehouses, the gun
// dealer's "hardware shop", the courier office), a ribbed roll-up shutter for the respray garages, and over the businesses a
// sign board lit from inside at night, in French and Arabic as Tangier's signs are (every business fictional). The building
// face is found when its tile is loaded (a ray from the marker away from the street onto the lots' outlines); each front is one
// small mesh in the plain material (drawn with the plain group) and one sign quad (its own little shader, src/engine/shaders.js
// SIGN_FS). Built once, nothing per frame but the draw.
import { Builder, mesh, canvasTexture } from '../engine/gl.js';
import { K } from './materials.js';
import { world, onStreet, footAt } from './world.js';
import { bayAt } from './bays.js';

// the signs (0.11.0: one small texture per place, drawn from its name when its front is built: src/sim/places.js S.name)
const DOORS = { bus: [[24, 96, 150], [36, 124, 186]], safe: [[24, 58, 44], [32, 72, 56]], guns: [[58, 36, 22], [72, 46, 30]], courier: [[20, 42, 80], [28, 56, 102]], club: [[16, 16, 20], [30, 30, 36]], biz: [[22, 70, 128], [30, 88, 156]], clothes: [[30, 32, 36], [44, 46, 52]], drones: [[14, 74, 68], [22, 96, 88]] };
const STONE = [206, 196, 176], STEP = [178, 170, 152], BRASS = [208, 168, 76], METAL = [128, 134, 140], RIB = [150, 156, 162], BOARD = [26, 26, 30];

export const fronts = { list: [], tex: true, tried: 0 };
const FAN = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];
// a place's sign: 512 x 128 (3.2 m x 0.8 m): the board's gradient, a fine border, the big line and the small one (cached on S)
export function signTexture(S) {
    if (S.signTex) return S.signTex;
    const N = S.name || { big: S.id.toUpperCase(), small: '', bg: ['#202020', '#101010'], ink: '#ffffff' };
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const c = cv.getContext('2d'), bg = Array.isArray(N.bg) ? N.bg : [N.bg, N.bg];
    const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]);
    c.fillStyle = g; c.fillRect(0, 0, 512, 128);
    c.strokeStyle = N.ink; c.globalAlpha = 0.55; c.lineWidth = 3; c.strokeRect(7, 7, 498, 114); c.globalAlpha = 1;
    c.fillStyle = N.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    if (N.small) { c.font = '800 60px "Barlow Condensed", Arial, sans-serif'; c.fillText(N.big, 256, 70, 470); c.font = '600 24px "Barlow Condensed", Cairo, Arial, sans-serif'; c.fillText(N.small, 256, 106, 470); }
    else { c.font = '800 66px "Barlow Condensed", Arial, sans-serif'; c.fillText(N.big, 256, 86, 470); }
    S.signTex = canvasTexture(cv, false);
    return S.signTex;
}

// a box in the facade's frame: s along the wall, h up (absolute), d out of the wall; five faces (no back)
function box(b, F, s0, s1, h0, h1, d0, d1, col) {
    const P = (s, d) => [F.ax + F.tx * s + F.nx * d, F.az + F.tz * s + F.nz * d];
    const face = (p0, p1, y0, y1, nx, ny, nz) => {
        const i0 = b.v(p0[0], y0, p0[1], nx, ny, nz, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0);
        const i1 = b.v(p1[0], y0, p1[1], nx, ny, nz, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0);
        const i2 = b.v(p1[0], y1, p1[1], nx, ny, nz, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0);
        const i3 = b.v(p0[0], y1, p0[1], nx, ny, nz, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0);
        b.quad(i0, i1, i2, i3);
    };
    face(P(s0, d1), P(s1, d1), h0, h1, F.nx, 0, F.nz);                       // front
    face(P(s0, d0), P(s0, d1), h0, h1, -F.tx, 0, -F.tz);                     // left side
    face(P(s1, d1), P(s1, d0), h0, h1, F.tx, 0, F.tz);                       // right side
    const a = P(s0, d1), c = P(s1, d1), e = P(s1, d0), f = P(s0, d0);        // top
    const i0 = b.v(a[0], h1, a[1], 0, 1, 0, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0), i1 = b.v(c[0], h1, c[1], 0, 1, 0, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0);
    const i2 = b.v(e[0], h1, e[1], 0, 1, 0, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0), i3 = b.v(f[0], h1, f[1], 0, 1, 0, 0, 0, col[0], col[1], col[2], 255, 0, K.paint, 0, 0);
    b.quad(i0, i3, i2, i1);
}
function door(b, F, y, kind, pal) {
    let [leaf, panel] = DOORS[kind] || DOORS.safe;
    if (pal && kind === 'biz') { leaf = pal.accent; panel = pal.accent.map(v => Math.min(255, v + 24)); }   // (a café's door in its own colour)
    box(b, F, -0.85, 0.85, y - 0.05, y + 0.14, 0, 0.38, STEP);                  // the step
    box(b, F, -0.78, -0.62, y, y + 2.5, 0, 0.14, STONE);                       // the stone frame
    box(b, F, 0.62, 0.78, y, y + 2.5, 0, 0.14, STONE);
    box(b, F, -0.82, 0.82, y + 2.36, y + 2.6, 0, 0.17, STONE);
    box(b, F, -0.62, 0.62, y + 0.14, y + 2.36, 0, 0.05, leaf);                 // the leaf, two raised panels a side, the knob
    for (const [s0, s1] of [[-0.5, -0.06], [0.06, 0.5]]) { box(b, F, s0, s1, y + 0.34, y + 1.18, 0.05, 0.08, panel); box(b, F, s0, s1, y + 1.36, y + 2.16, 0.05, 0.08, panel); }
    box(b, F, 0.4, 0.47, y + 1.08, y + 1.16, 0.05, 0.12, BRASS);
    if (kind === 'safe') box(b, F, -0.12, 0.12, y + 2.66, y + 2.84, 0, 0.04, [30, 74, 142]);   // a blue enamel house number
}
// a night club's door: a frame of neon in its two colours round the doorway (the light material)
function neon(b, F, y, pal) {
    if (!pal) return;
    const lit = (s0, s1, h0, h1, col) => { const P = (s, d) => [F.ax + F.tx * s + F.nx * d, F.az + F.tz * s + F.nz * d], a = P(s0, 0.2), c = P(s1, 0.2);
        const i0 = b.v(a[0], h0, a[1], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 255, 0, K.light, 0, 0), i1 = b.v(c[0], h0, c[1], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 255, 0, K.light, 0, 0);
        const i2 = b.v(c[0], h1, c[1], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 255, 0, K.light, 0, 0), i3 = b.v(a[0], h1, a[1], F.nx, 0, F.nz, 0, 0, col[0], col[1], col[2], 255, 0, K.light, 0, 0); b.quad(i0, i1, i2, i3); };
    lit(-0.95, -0.88, y + 0.1, y + 2.7, pal.n1); lit(0.88, 0.95, y + 0.1, y + 2.7, pal.n1); lit(-0.95, 0.95, y + 2.66, y + 2.73, pal.n2);
}
function shutter(b, F, y) {
    box(b, F, -1.95, -1.8, y, y + 3.0, 0, 0.16, STONE); box(b, F, 1.8, 1.95, y, y + 3.0, 0, 0.16, STONE);   // pillars and lintel
    box(b, F, -1.95, 1.95, y + 2.86, y + 3.12, 0, 0.2, STONE);
    box(b, F, -1.8, 1.8, y, y + 2.86, 0, 0.06, METAL);                                                     // the shutter, ribbed
    for (let h = y + 0.16; h < y + 2.8; h += 0.17) box(b, F, -1.78, 1.78, h, h + 0.035, 0.06, 0.085, RIB);
    box(b, F, -1.8, 1.8, y + 2.6, y + 2.86, 0.06, 0.16, METAL);                                              // its roller box
}
// the sign: a dark board with the lettered face in front of it (uv: its row of the atlas)
function sign(b, face, F, y, w) {
    box(b, F, -w / 2 - 0.06, w / 2 + 0.06, y - 0.06, y + w / 4 + 0.06, 0, 0.15, BOARD);
    const P = (s, d) => [F.ax + F.tx * s + F.nx * d, F.az + F.tz * s + F.nz * d], a = P(-w / 2, 0.155), c = P(w / 2, 0.155), v0 = 0.996, v1 = 0.004;
    const i0 = face.v(a[0], y, a[1], F.nx, 0, F.nz, 0.004, v0, 255, 255, 255, 255, 0, K.paint, 0, 0), i1 = face.v(c[0], y, c[1], F.nx, 0, F.nz, 0.996, v0, 255, 255, 255, 255, 0, K.paint, 0, 0);
    const i2 = face.v(c[0], y + w / 4, c[1], F.nx, 0, F.nz, 0.996, v1, 255, 255, 255, 255, 0, K.paint, 0, 0), i3 = face.v(a[0], y + w / 4, a[1], F.nx, 0, F.nz, 0.004, v1, 255, 255, 255, 255, 0, K.paint, 0, 0);
    face.quad(i0, i1, i2, i3);
}

// the building face behind a place: from its marker, away from the street (dx, dz), the nearest lot outline within 24 m
function faceBehind(x, z, dx, dz) {
    let best = 24, F = null;
    const C = world.chunks;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c]; if (x < ch.lx0 - 24 || x > ch.lx1 + 24 || z < ch.lz0 - 24 || z > ch.lz1 + 24) continue;
        for (const lot of ch.lots) {
            const q = lot.p, n = q.length;
            for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
                const ax = q[j], az = q[j + 1], ex = q[i] - ax, ez = q[i + 1] - az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue;
                const t = ((ax - x) * ez - (az - z) * ex) / den, u = ((ax - x) * dz - (az - z) * dx) / den;
                if (t < 0.3 || t >= best || u < 0.05 || u > 0.95) continue;          // (not at a corner: the door needs the wall)
                const l = Math.sqrt(ex * ex + ez * ez); if (l < 3.2) continue;
                let nx = -ez / l, nz = ex / l; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; }   // the normal toward the street
                best = t; F = { ax: x + dx * t, az: z + dz * t, tx: nz, tz: -nx, nx, nz };   // (t: to the right of someone facing the wall, so signs read)
            }
        }
    }
    return F;
}

// (0.15.5, owner: "a place must be on a building") no wall behind the marker: the nearest building face within 80 m that looks
// onto a street (asphalt 2-12 m out from it), not at a corner, at least 25 m from another place's door; the place moves there
function nearestFace(x, z, others) {
    let best = 80 * 80, F = null;
    const C = world.chunks;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c]; if (x < ch.lx0 - 80 || x > ch.lx1 + 80 || z < ch.lz0 - 80 || z > ch.lz1 + 80) continue;
        for (const lot of ch.lots) {
            const q = lot.p, n = q.length;
            for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
                const ax = q[j], az = q[j + 1], ex = q[i] - ax, ez = q[i + 1] - az, l = Math.sqrt(ex * ex + ez * ez); if (l < 4) continue;
                let u = ((x - ax) * ex + (z - az) * ez) / (l * l); u = Math.max(0.25, Math.min(0.75, u));
                const px = ax + ex * u, pz = az + ez * u, d2 = (px - x) ** 2 + (pz - z) ** 2; if (d2 >= best) continue;
                let nx = -ez / l, nz = ex / l;
                let st = 0, st2 = 0; for (let k = 2; k <= 12; k += 2) { if (onStreet(px + nx * k, pz + nz * k, 0)) st++; if (onStreet(px - nx * k, pz - nz * k, 0)) st2++; }
                if (st2 > st) { nx = -nx; nz = -nz; st = st2; }
                if (!st || onStreet(px + nx * 1.2, pz + nz * 1.2, 0)) continue;   // (a street out there, and a pavement at the door)
                let clash = false; for (const o of others) if (o.front && (o.front.x - px) ** 2 + (o.front.z - pz) ** 2 < 625) { clash = true; break; }
                if (clash || inLot(px + nx * 1.3, pz + nz * 1.3)) continue;
                best = d2; F = { ax: px, az: pz, tx: nz, tz: -nx, nx, nz };
            }
        }
    }
    return F;
}
// every tile within r m (30 by default) of (x, z) built (so the nearest wall is really there)
function built(x, z, r) {
    r = r || 30;
    for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) {
        const t = world.tiles.get(Math.floor((x + a * r - world.bx) / world.T) * 1000 + Math.floor((z + b * r - world.bz) / world.T));
        if (t && t.st !== 4) return false;                              // (no tile there: sea or open land, nothing to wait for)
    }
    return true;
}
// (0.64.0) inside a building's outline? (a wall whose front is another building's: a door there is hidden, as Sidi Kacem's
// coach station's was)
function inLot(x, z) {
    const C = world.chunks;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c]; if (x < ch.lx0 || x > ch.lx1 || z < ch.lz0 || z > ch.lz1) continue;
        for (const lot of ch.lots) {
            if (x < lot.x0 || x > lot.x1 || z < lot.z0 || z > lot.z1) continue;
            const q = lot.p; let ins = false;
            for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) ins = !ins;
            if (ins) return true;
        }
    }
    return false;
}
// the wall a place's door goes on (null: its buildings not loaded yet). (0.64.0: on its own, so tests/town-travel.mjs can check
// that each town's coach station gets one)
export function frontFor(S, SHOPS) {
    const dx = Math.cos(S.h), dz = -Math.sin(S.h);                         // (shops.js: the pavement, then the building, lie that way from the street)
    let F = null;                                                           // straight in, then a fan either side, then behind
    for (const a of FAN) { const c = Math.cos(a), s = Math.sin(a); F = faceBehind(S.px, S.pz, dx * c - dz * s, dx * s + dz * c); if (F && !inLot(F.ax + F.nx * 1.3, F.az + F.nz * 1.3)) break; F = null; }
    if (!F) { F = faceBehind(S.px, S.pz, -dx, -dz); if (F && inLot(F.ax + F.nx * 1.3, F.az + F.nz * 1.3)) F = null; }
    if (!F) { if (!built(S.px, S.pz, 100)) return null; F = nearestFace(S.px, S.pz, SHOPS); }   // (0.15.5: no wall there: the nearest one that looks onto a street)
    return F;
}
// each second: the places near the camera whose building is loaded get their front (once; at most three a second)
// (0.22.2, owner: "places should have a ring on the ground and a banner over the door, now none": it waited until nothing at all
// was streaming, which hardly happens at the wheel; the tiles round the place, checked by built(), are what it needs)
export function updateShopFronts(SHOPS, ex, ez) {
    // (0.82.0) a fuel pump inside a house: back towards the street until it is clear; else the nearest clear spot round it (once, when its houses are there)
    for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i]; if (S.kind !== 'fuel' || S.moved || S.px === undefined || (S.px - ex) ** 2 + (S.pz - ez) ** 2 > 220 * 220 || !built(S.px, S.pz)) continue;
        const dx = Math.cos(S.h) * 0.5, dz = -Math.sin(S.h) * 0.5, X = S.px, Z = S.pz, shut = (x, z) => inLot(x, z) || inLot(x + dx * 2, z + dz * 2) || inLot(x - dx * 2, z - dz * 2); S.moved = true; let k = 0;
        while (k < 14 && shut(X - dx * k, Z - dz * k)) k++;
        if (k < 14) { S.px = X - dx * k; S.pz = Z - dz * k; continue; }
        for (let q = 0; q < 24 * 12; q++) { const r = 1.5 + Math.floor(q / 24) * 1.5, u = q * 0.2618, x = X + Math.cos(u) * r, z = Z + Math.sin(u) * r; if (!shut(x, z)) { S.px = x; S.pz = z; break; } }
    }
    let made = 0;
    for (let i = 0; i < SHOPS.length && made < 1; i++) {                 // (0.47.0: one a call (a second): each is two meshes and a sign texture drawn and uploaded, three in one frame was a hitch)
        const S = SHOPS[i];
        if (S.front || S.px === undefined || S.kind === 'race' || S.kind === 'parking' || S.kind === 'fuel') continue;   // (0.39.0: a car park has its own signs) (0.58.0: a fuel station's forecourt) (0.64.0, owner: "in Sidi Kacem's bus station the icon and door are not visible": a coach station has its door and sign as a shop has, its marker at the door)
        const d2 = (S.px - ex) ** 2 + (S.pz - ez) ** 2; if (d2 > 220 * 220 || !built(S.px, S.pz)) continue;
        if (S.kind === 'respray' || S.kind === 'garage') {                      // (0.32.0) a workshop: only its sign, over its door (0.39.0: his garages too)
            const B = bayAt(S.id); if (!B || B.y === null) continue;
            const F = { ax: B.x - B.fx * 4.37, az: B.z - B.fz * 4.37, tx: -B.fz, tz: B.fx, nx: -B.fx, nz: -B.fz };
            const b = new Builder(64), face = new Builder(16);
            sign(b, face, F, B.y + 3.14, 1.9);
            const f = { m: mesh(b), face: mesh(face), tex: signTexture(S), x: F.ax, y: B.y + 3.4, z: F.az, nx: F.nx, nz: F.nz, vis: false };
            S.front = f; fronts.list.push(f); made++; continue;
        }
        const F = S.signTex && frontFor(S, SHOPS);
        if (!S.signTex) { signTexture(S); made++; continue; }                     // (0.75.0: the lettered sign in one call, the door in the next: together a late frame on a TV)
        if (!F) continue;                                                       // (its building not loaded yet: tried again next time)
        if (!(S.kind === 'safe' && S.garage)) {        // (0.15.5) the place's spot: on the pavement at its door, facing in
            S.px = F.ax + F.nx * 1.3; S.pz = F.az + F.nz * 1.3; S.h = Math.atan2(F.nz, -F.nx); S.moved = true;
        }
        const y = footAt(F.ax + F.nx * 0.8, F.az + F.nz * 0.8) - 0.12;   // (0.22.2: the door stands on the pavement as drawn)
        const b = new Builder(1024), face = new Builder(16);
        if (S.kind === 'fight') shutter(b, F, y); else door(b, F, y, S.id === 'phare' ? 'club' : S.kind, S.pal);
        sign(b, face, F, y + (S.kind === 'fight' ? 3.3 : 2.95), S.kind === 'fight' ? 3.6 : 3.0);
        if (S.kind === 'club' || S.id === 'phare') neon(b, F, y, S.pal);
        const f = { m: mesh(b), face: mesh(face), tex: signTexture(S), x: F.ax, y: y + 1.6, z: F.az, nx: F.nx, nz: F.nz, vis: false };
        S.front = f; fronts.list.push(f); made++;
    }
}
