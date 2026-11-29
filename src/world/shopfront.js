// Shop fronts (Phase 3, DESIGN.md 14 "the shops' doors on the buildings' fronts with signs"): the places of src/sim/shops.js get
// a real way in on the building behind their marker. A panelled door in a stone frame with a step (the safehouses, the gun
// dealer's "hardware shop", the courier office), a ribbed roll-up shutter for the respray garages, and over the businesses a
// sign board lit from inside at night, in French and Arabic as Tangier's signs are (every business fictional). The building
// face is found when its tile is loaded (a ray from the marker away from the street onto the lots' outlines); each front is one
// small mesh in the plain material (drawn with the plain group) and one sign quad (its own little shader, src/engine/shaders.js
// SIGN_FS). Built once, nothing per frame but the draw.
import { Builder, mesh, canvasTexture } from '../engine/gl.js';
import { K } from './materials.js';
import { world, heightAt } from './world.js';

// the signs: a row of the atlas each (512 x 128 = 3.2 m x 0.8 m): board, lettering, the big line and the small one
const SIGNS = {
    hakim: { row: 0, bg: ['#0e3a2c', '#0a2a20'], ink: '#e9c56a', big: 'HAKIM', small: 'QUINCAILLERIE  ·  خردوات' },
    mourad: { row: 1, bg: ['#8e1f1a', '#661511'], ink: '#fff4e2', big: 'GARAGE MOURAD', small: 'CARROSSERIE · PEINTURE  ·  مرآب مراد' },
    atlas: { row: 2, bg: ['#173f73', '#0f2c52'], ink: '#f2f5fa', big: 'GARAGE ATLAS', small: 'CARROSSERIE · PEINTURE  ·  مرآب الأطلس' },
    colis: { row: 3, bg: ['#e7b928', '#c99a12'], ink: '#14110a', big: 'COLIS RAPIDE', small: 'LIVRAISON EXPRESS  ·  توصيل سريع' },
    phare: { row: 4, bg: ['#0b1626', '#060c16'], ink: '#5fe3d6', big: 'LE PHARE', small: 'CLUB · LOUNGE  ·  نادي لو فار' },                 // the businesses (0.7.2)
    zarqa: { row: 5, bg: ['#1d5fa6', '#154a84'], ink: '#f6f1e4', big: 'CAFÉ ZARQA', small: 'THÉ · CAFÉ · PANORAMA  ·  مقهى الزرقاء' },
    nejma: { row: 6, bg: ['#efe3c4', '#ddcca2'], ink: '#1f4a35', big: 'CAFÉ NEJMA', small: 'CAFÉ · PÂTISSERIE  ·  مقهى النجمة' }
};
const ROWS = 8;                                       // (the atlas: 512 x 1024, eight rows)
// the door's colours by place (Tangier's painted doors): leaf, panels
const DOORS = { safe: [[24, 58, 44], [32, 72, 56]], guns: [[58, 36, 22], [72, 46, 30]], courier: [[20, 42, 80], [28, 56, 102]],
    phare: [[16, 16, 20], [30, 30, 36]], zarqa: [[22, 70, 128], [30, 88, 156]], nejma: [[34, 78, 56], [44, 96, 70]] };
const STONE = [206, 196, 176], STEP = [178, 170, 152], BRASS = [208, 168, 76], METAL = [128, 134, 140], RIB = [150, 156, 162], BOARD = [26, 26, 30];

export const fronts = { list: [], tex: null, tried: 0 };
const FAN = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];

function signAtlas() {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128 * ROWS;
    const c = cv.getContext('2d');
    for (const id in SIGNS) {
        const S = SIGNS[id], y = S.row * 128;
        const g = c.createLinearGradient(0, y, 0, y + 128); g.addColorStop(0, S.bg[0]); g.addColorStop(1, S.bg[1]);
        c.fillStyle = g; c.fillRect(0, y, 512, 128);
        c.strokeStyle = S.ink; c.globalAlpha = 0.55; c.lineWidth = 3; c.strokeRect(7, y + 7, 498, 114); c.globalAlpha = 1;   // a fine border
        c.fillStyle = S.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.font = '800 60px "Barlow Condensed", Arial, sans-serif'; c.fillText(S.big, 256, y + 70, 470);
        c.font = '600 24px "Barlow Condensed", Cairo, Arial, sans-serif'; c.fillText(S.small, 256, y + 106, 470);
    }
    return canvasTexture(cv, false);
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
function door(b, F, y, kind) {
    const [leaf, panel] = DOORS[kind] || DOORS.safe;
    box(b, F, -0.85, 0.85, y - 0.05, y + 0.14, 0, 0.38, STEP);                  // the step
    box(b, F, -0.78, -0.62, y, y + 2.5, 0, 0.14, STONE);                       // the stone frame
    box(b, F, 0.62, 0.78, y, y + 2.5, 0, 0.14, STONE);
    box(b, F, -0.82, 0.82, y + 2.36, y + 2.6, 0, 0.17, STONE);
    box(b, F, -0.62, 0.62, y + 0.14, y + 2.36, 0, 0.05, leaf);                 // the leaf, two raised panels a side, the knob
    for (const [s0, s1] of [[-0.5, -0.06], [0.06, 0.5]]) { box(b, F, s0, s1, y + 0.34, y + 1.18, 0.05, 0.08, panel); box(b, F, s0, s1, y + 1.36, y + 2.16, 0.05, 0.08, panel); }
    box(b, F, 0.4, 0.47, y + 1.08, y + 1.16, 0.05, 0.12, BRASS);
    if (kind === 'safe') box(b, F, -0.12, 0.12, y + 2.66, y + 2.84, 0, 0.04, [30, 74, 142]);   // a blue enamel house number
}
function shutter(b, F, y) {
    box(b, F, -1.95, -1.8, y, y + 3.0, 0, 0.16, STONE); box(b, F, 1.8, 1.95, y, y + 3.0, 0, 0.16, STONE);   // pillars and lintel
    box(b, F, -1.95, 1.95, y + 2.86, y + 3.12, 0, 0.2, STONE);
    box(b, F, -1.8, 1.8, y, y + 2.86, 0, 0.06, METAL);                                                     // the shutter, ribbed
    for (let h = y + 0.16; h < y + 2.8; h += 0.17) box(b, F, -1.78, 1.78, h, h + 0.035, 0.06, 0.085, RIB);
    box(b, F, -1.8, 1.8, y + 2.6, y + 2.86, 0.06, 0.16, METAL);                                              // its roller box
}
// the sign: a dark board with the lettered face in front of it (uv: its row of the atlas)
function sign(b, face, F, y, w, row) {
    box(b, F, -w / 2 - 0.06, w / 2 + 0.06, y - 0.06, y + w / 4 + 0.06, 0, 0.15, BOARD);
    const P = (s, d) => [F.ax + F.tx * s + F.nx * d, F.az + F.tz * s + F.nz * d], a = P(-w / 2, 0.155), c = P(w / 2, 0.155), v0 = (row + 1) / ROWS - 0.002, v1 = row / ROWS + 0.002;
    const i0 = face.v(a[0], y, a[1], F.nx, 0, F.nz, 0.004, v0, 255, 255, 255, 255, 0, K.paint, 0, 0), i1 = face.v(c[0], y, c[1], F.nx, 0, F.nz, 0.996, v0, 255, 255, 255, 255, 0, K.paint, 0, 0);
    const i2 = face.v(c[0], y + w / 4, c[1], F.nx, 0, F.nz, 0.996, v1, 255, 255, 255, 255, 0, K.paint, 0, 0), i3 = face.v(a[0], y + w / 4, a[1], F.nx, 0, F.nz, 0.004, v1, 255, 255, 255, 255, 0, K.paint, 0, 0);
    face.quad(i0, i1, i2, i3);
}

// the building face behind a place: from its marker, away from the street (dx, dz), the nearest lot outline within 24 m
function faceBehind(x, z, dx, dz) {
    let best = 24, F = null;
    const C = world.chunks;
    for (let c = 0; c < C.length; c++) {
        const ch = C[c]; if (Math.abs(ch.cx - x) > 90 || Math.abs(ch.cz - z) > 90) continue;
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

// every tile within 30 m of (x, z) built (so the nearest wall is really there)
function built(x, z) {
    for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) {
        const t = world.tiles.get(Math.floor((x + a * 30 - world.bx) / world.T) * 1000 + Math.floor((z + b * 30 - world.bz) / world.T));
        if (!t || t.st !== 4) return false;
    }
    return true;
}
// each second: the places near the camera whose building is loaded get their front (once)
let streaming = () => false;
export function updateShopFronts(SHOPS, ex, ez, busy) {
    if (busy) streaming = busy;
    if (streaming()) return;                                                   // (tiles still building: their lots may be nearer)
    if (!fronts.tex) fronts.tex = signAtlas();
    for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i];
        if (S.front || S.px === undefined || S.kind === 'race' || S.kind === 'fight') continue;
        const d2 = (S.px - ex) ** 2 + (S.pz - ez) ** 2; if (d2 > 220 * 220 || !built(S.px, S.pz)) continue;
        const dx = Math.cos(S.h), dz = -Math.sin(S.h);                         // (shops.js: the pavement, then the building, lie that way from the street)
        let F = null;                                                           // straight in, then a fan either side, then behind
        for (const a of FAN) { const c = Math.cos(a), s = Math.sin(a); F = faceBehind(S.px, S.pz, dx * c - dz * s, dx * s + dz * c); if (F) break; }
        if (!F) F = faceBehind(S.px, S.pz, -dx, -dz);
        if (!F) continue;                                                       // (its building not loaded yet, or none there: tried again next time)
        const y = heightAt(F.ax + F.nx * 0.8, F.az + F.nz * 0.8);
        const b = new Builder(1024), face = new Builder(16);
        if (S.kind === 'respray') shutter(b, F, y); else door(b, F, y, S.kind === 'biz' ? S.id : S.kind);
        const sg = S.kind === 'guns' ? SIGNS.hakim : S.kind === 'courier' ? SIGNS.colis : S.kind === 'respray' ? (S.id === 'mourad' ? SIGNS.mourad : SIGNS.atlas) : S.kind === 'biz' ? SIGNS[S.id] : null;
        if (sg) sign(b, face, F, y + (S.kind === 'respray' ? 3.3 : 2.95), S.kind === 'respray' ? 3.6 : 3.0, sg.row);
        const f = { m: mesh(b), face: sg ? mesh(face) : null, x: F.ax, y: y + 1.6, z: F.az, nx: F.nx, nz: F.nz, vis: false };
        S.front = f; fronts.list.push(f);
    }
}
