// (0.26.0, owner 2026-12-07: "the helicopter only in military locations with high guards ... in Tangier there are 2 military
// bases") Two military bases: the navy's at the port, an air base at Oum Banin, south of the city. The buildings are our own
// design (no photographs of the real ones were used). Built with the city's tiles into their ground mesh; walls and buildings
// are solid like any building (collision-only "lots", flag mil: people, cars, shots, the camera and the helicopter meet them).
// To move a base, change its x / z: everything in it is placed relative to them.
import { K, L } from './materials.js';
import { tube } from './props.js';

export const BASES = [
    // gate: which side of the wall is open ('n' = toward -z, 'w' = toward -x); pad: the helipad (from the centre)
    { id: 'air', x: -2465, z: 4030, hw: 55, hd: 42, gate: 'n', pad: [10, 16], padR: 9 },
    { id: 'navy', x: 600, z: -1088, hw: 38, hd: 28, gate: 'w', pad: [-8, 2], padR: 8 },
    // (0.28.0) Ibn Battouta airport: the compound by the real terminal's road, the runway west of it (park: his Cessna on the
    // apron, nose west; open: the side left open to the runway; run: the runway's west end)
    { id: 'airport', x: -9345, z: 6420, hw: 70, hd: 45, gate: 'e', open: 'w', park: [-38, 0], run: -10120 }
];
export function baseOf(id) { return BASES.find(B => B.id === id) || BASES[0]; }
export function inBase(B, x, z, m) { return Math.abs(x - B.x) < B.hw + (m || 0) && Math.abs(z - B.z) < B.hd + (m || 0); }
// where no tree or lamp may stand: inside a compound, on the runway
export function baseClear(B, x, z) { return inBase(B, x, z, 3) || (!!B.run && x > B.run - 30 && x < B.x - B.hw + 4 && Math.abs(z - B.z) < 24); }

const OLIVE = [92, 100, 62], DARK = [46, 48, 44], SAND = [164, 146, 104], WHITE = [226, 224, 214], RED = [170, 40, 36], ROOF = [112, 106, 90];

export function box(b, x0, y0, z0, x1, y1, z1, col, kind, layer, ao) {
    const T = kind === K.tex, A = ao || 235;
    const face = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, w, h) => {
        const u = T ? w / 3 : 0, v = T ? h / 3 : 0, lo = A - 45;
        const i0 = b.v(ax, ay, az, nx, ny, nz, 0, 0, col[0], col[1], col[2], lo, layer || 0, kind, 0, 0), i1 = b.v(bx, by, bz, nx, ny, nz, u, 0, col[0], col[1], col[2], lo, layer || 0, kind, 0, 0);
        const i2 = b.v(cx, cy, cz, nx, ny, nz, u, v, col[0], col[1], col[2], A, layer || 0, kind, 0, 0), i3 = b.v(dx, dy, dz, nx, ny, nz, 0, v, col[0], col[1], col[2], A, layer || 0, kind, 0, 0);
        b.quad(i0, i1, i2, i3);
    };
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    face(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, 0, 0, -1, w, h);
    face(x1, y0, z1, x0, y0, z1, x0, y1, z1, x1, y1, z1, 0, 0, 1, w, h);
    face(x0, y0, z1, x0, y0, z0, x0, y1, z0, x0, y1, z1, -1, 0, 0, d, h);
    face(x1, y0, z0, x1, y0, z1, x1, y1, z1, x1, y1, z0, 1, 0, 0, d, h);
    face(x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, 0, 1, 0, w, d);
}
// a flat triangle / quad lying on the ground (painted marks)
function flat(b, pts, h, col) {
    const i = [];
    for (let k = 0; k < pts.length; k += 2) i.push(b.v(pts[k], baseGround(pts[k], pts[k + 1]) + h, pts[k + 1], 0, 1, 0, 0, 0, col[0], col[1], col[2], 245, 0, K.paint, 0, 0));
    for (let k = 2; k < i.length; k++) b.tri(i[0], i[k - 1], i[k]);
}

// the pieces, in world coordinates: each knows where it stands (for the chunk that draws it), how to draw itself on the
// ground height there, and the box that is solid (hw, hd, h) if any
const PIECES = [];
function piece(x, z, draw, solid) { PIECES.push({ x, z, draw, solid: solid || null }); }

function wall(x, z, alongX, len) {
    const hw = alongX ? len / 2 : 0.2, hd = alongX ? 0.2 : len / 2;
    piece(x, z, (b, y) => {
        box(b, x - hw, y - 0.8, z - hd, x + hw, y + 2.4, z + hd, [196, 188, 168], K.tex, L.plaster);
        box(b, x - hw, y + 2.4, z - hd, x + hw, y + 2.5, z + hd, OLIVE, K.paint);
        // a post and two strands of wire
        const px = alongX ? x - len / 2 : x, pz = alongX ? z : z - len / 2;
        box(b, px - 0.05, y + 2.4, pz - 0.05, px + 0.05, y + 3.0, pz + 0.05, DARK, K.paint);
        for (const h of [2.72, 2.94]) box(b, alongX ? x - len / 2 : x - 0.02, y + h, alongX ? z - 0.02 : z - len / 2, alongX ? x + len / 2 : x + 0.02, y + h + 0.03, alongX ? z + 0.02 : z + len / 2, DARK, K.paint);
    }, [alongX ? len / 2 : 0.55, alongX ? 0.55 : len / 2, 2.4]);
}
function perimeter(B) {
    const sides = [['n', true, 0, -B.hd, B.hw], ['s', true, 0, B.hd, B.hw], ['w', false, -B.hw, 0, B.hd], ['e', false, B.hw, 0, B.hd]];
    for (const [name, alongX, ox, oz, half] of sides) {
        const n = Math.ceil(half * 2 / 4), len = half * 2 / n;
        for (let i = 0; i < n; i++) {
            const t = -half + len * (i + 0.5);
            if (name === B.gate && Math.abs(t) < 5.5) continue;
            if (name === B.open && Math.abs(t) < 15) continue;
            wall(B.x + (alongX ? t : ox), B.z + (alongX ? oz : t), alongX, len);
        }
    }
    // the gate: two pillars, a raised red-and-white barrier
    const gx = B.gate === 'w' ? B.x - B.hw : B.gate === 'e' ? B.x + B.hw : B.x, gz = B.gate === 'n' ? B.z - B.hd : B.z, ax = B.gate === 'n';
    for (const s of [-1, 1]) {
        const x = gx + (ax ? s * 6 : 0), z = gz + (ax ? 0 : s * 6);
        piece(x, z, (b, y) => { box(b, x - 0.55, y - 0.5, z - 0.55, x + 0.55, y + 3.3, z + 0.55, OLIVE, K.tex, L.plaster); box(b, x - 0.65, y + 3.3, z - 0.65, x + 0.65, y + 3.5, z + 0.65, WHITE, K.paint); }, [0.55, 0.55, 3.3]);
    }
    const bx = gx + (ax ? -5 : 0), bz = gz + (ax ? 0 : -5);
    piece(bx, bz, (b, y) => { for (let i = 0; i < 8; i++) box(b, bx - 0.07 + (ax ? 0.3 : 0), y + 1 + i * 0.6, bz - 0.07 + (ax ? 0 : 0.3), bx + 0.07 + (ax ? 0.3 : 0), y + 1.6 + i * 0.6, bz + 0.07 + (ax ? 0 : 0.3), i & 1 ? WHITE : RED, K.paint); });
}
function tower(x, z) {
    piece(x, z, (b, y) => {
        for (const sx of [-1.3, 1.3]) for (const sz of [-1.3, 1.3]) box(b, x + sx - 0.13, y - 0.5, z + sz - 0.13, x + sx + 0.13, y + 5, z + sz + 0.13, DARK, K.paint);
        box(b, x - 1.8, y + 4.8, z - 1.8, x + 1.8, y + 5.0, z + 1.8, OLIVE, K.paint);
        for (const s of [-1.7, 1.55]) { box(b, x + s, y + 5, z - 1.7, x + s + 0.15, y + 6, z + 1.7, OLIVE, K.paint); box(b, x - 1.7, y + 5, z + s, x + 1.7, y + 6, z + s + 0.15, OLIVE, K.paint); }
        for (const sx of [-1.6, 1.6]) for (const sz of [-1.6, 1.6]) box(b, x + sx - 0.06, y + 6, z + sz - 0.06, x + sx + 0.06, y + 7.2, z + sz + 0.06, DARK, K.paint);
        box(b, x - 2.1, y + 7.2, z - 2.1, x + 2.1, y + 7.45, z + 2.1, ROOF, K.paint);
        box(b, x - 0.25, y + 6.4, z - 1.95, x + 0.25, y + 6.8, z - 1.6, [255, 236, 190], K.light);
    }, [1.45, 1.45, 4.8]);
}
// a long block with rows of windows; cut into 8 m pieces (each drawn and solid with its own chunk)
function block(x, z, w, d, h, col) {
    const n = Math.ceil(w / 8), len = w / n;
    for (let i = 0; i < n; i++) {
        const cx = x - w / 2 + len * (i + 0.5), first = i === 0, last = i === n - 1;
        piece(cx, z, (b, y) => {
            box(b, cx - len / 2, y - 1.2, z - d / 2, cx + len / 2, y + h, z + d / 2, col, K.tex, L.plaster);
            box(b, cx - len / 2 - (first ? 0.3 : 0), y + h, z - d / 2 - 0.3, cx + len / 2 + (last ? 0.3 : 0), y + h + 0.3, z + d / 2 + 0.3, ROOF, K.tex, L.roof);
            for (let wy = 1.1; wy + 1.2 < h; wy += 2.6) for (let k = -1; k <= 1; k += 2) for (const s of [-1, 1]) {
                const wx = cx + k * len / 4, wz = z + s * (d / 2 + 0.03);
                box(b, wx - 0.6, y + wy, wz - 0.03, wx + 0.6, y + wy + 1.2, wz + 0.03, [40, 56, 70], K.glass);
                box(b, wx - 0.7, y + wy - 0.1, wz - 0.05, wx + 0.7, y + wy, wz + 0.05, WHITE, K.paint);
            }
            if (first) box(b, cx - len / 2 - 0.05, y, z - 0.8, cx - len / 2 + 0.02, y + 2.3, z + 0.8, OLIVE, K.paint);
        }, [len / 2, d / 2, h + 0.3]);
    }
}
function hangar(x, z) {                              // 24 x 18, its great doors to the south
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const cx = x - 8 + i * 8, cz = z - 4.5 + j * 9;
        piece(cx, cz, (b, y) => {
            box(b, cx - 4, y - 0.8, cz - 4.5, cx + 4, y + 5.5, cz + 4.5, [152, 160, 152], K.paint);
            // the arched roof: three flat bands
            const H = [6.5, 7.4, 6.5][i];
            box(b, cx - 4.1, y + 5.5, cz - 4.7, cx + 4.1, y + H, cz + 4.7, [120, 128, 122], K.paint);
            for (let k = -3; k <= 3; k += 1.5) box(b, cx + k - 0.05, y, cz + (j ? 4.5 : -4.58), cx + k + 0.05, y + 5.4, cz + (j ? 4.58 : -4.5), [128, 136, 128], K.paint);
            if (j) { box(b, cx - 3.6, y, cz + 4.5, cx + 3.6, y + 4.8, cz + 4.62, DARK, K.paint); box(b, cx - 3.6, y + 4.8, cz + 4.5, cx + 3.6, y + 5.1, cz + 4.7, [220, 180, 40], K.paint); }
        }, [4, 4.5, 7]);
    }
}
function sandbags(x, z, alongX, len) {
    piece(x, z, (b, y) => {
        for (let row = 0; row < 3; row++) {
            const off = row & 1 ? 0.35 : 0;
            for (let t = -len / 2 + off; t < len / 2 - 0.5; t += 0.72) {
                const x0 = alongX ? x + t : x - 0.28, z0 = alongX ? z - 0.28 : z + t;
                box(b, x0, y - 0.05 + row * 0.34, z0, x0 + (alongX ? 0.68 : 0.56), y + 0.28 + row * 0.34, z0 + (alongX ? 0.56 : 0.68), SAND, K.paint, 0, 215 + row * 15);
            }
        }
    }, [alongX ? len / 2 : 0.35, alongX ? 0.35 : len / 2, 1.05]);
}
function truck(x, z) {                               // an army lorry, its nose to +x
    piece(x, z, (b, y) => {
        for (const wx of [-2.3, -0.9, 2.2]) for (const s of [-1.15, 0.85]) box(b, x + wx - 0.5, y, z + s, x + wx + 0.5, y + 1.0, z + s + 0.3, [26, 26, 26], K.paint);
        box(b, x - 3.1, y + 0.7, z - 1.1, x + 3.1, y + 1.05, z + 1.1, DARK, K.paint);
        box(b, x - 3.1, y + 1.05, z - 1.2, x + 0.9, y + 2.9, z + 1.2, OLIVE, K.paint);
        box(b, x + 1.2, y + 1.05, z - 1.15, x + 2.9, y + 2.5, z + 1.15, [84, 90, 54], K.paint);
        box(b, x + 2.9, y + 1.75, z - 1.0, x + 2.95, y + 2.35, z + 1.0, [40, 56, 70], K.glass);
        box(b, x + 2.9, y + 1.05, z - 0.9, x + 3.15, y + 1.55, z + 0.9, DARK, K.paint);
    }, [3.15, 1.25, 2.8]);
}
function crates(x, z, col, w, d, h) {
    piece(x, z, (b, y) => {
        box(b, x - w / 2, y - 0.1, z - d / 2, x + w / 2, y + h, z + d / 2, col, K.paint);
        for (let t = -w / 2 + 0.4; t < w / 2; t += 0.8) for (const s of [-d / 2 - 0.04, d / 2]) box(b, x + t - 0.08, y + 0.1, z + s, x + t + 0.08, y + h - 0.1, z + s + 0.04, DARK, K.paint);
    }, [w / 2, d / 2, h]);
}
function tank(x, z) {
    piece(x, z, (b, y) => {
        tube(b, x, y - 0.4, z, x, y + 4, z, 3, 3, 14, [188, 190, 182], 190, 235, K.paint);
        tube(b, x, y + 4, z, x, y + 4.7, z, 3, 0.2, 14, [160, 162, 156], 235, 245, K.paint);
        tube(b, x, y + 2.4, z, x, y + 2.9, z, 3.03, 3.03, 14, RED, 230, 235, K.paint);
    }, [2.7, 2.7, 4]);
}
function mast(x, z) {
    piece(x, z, (b, y) => {
        tube(b, x, y, z, x, y + 13, z, 0.22, 0.09, 6, [150, 152, 150], 200, 240, K.paint);
        for (const h of [6, 9, 12]) box(b, x - 0.9, y + h, z - 0.05, x + 0.9, y + h + 0.08, z + 0.05, DARK, K.paint);
        box(b, x - 1.2, y + 13, z - 0.25, x + 1.2, y + 13.6, z + 0.25, WHITE, K.paint);
        box(b, x - 0.1, y + 13.9, z - 0.1, x + 0.1, y + 14.2, z + 0.1, [255, 60, 50], K.light);
    }, [0.35, 0.35, 4]);
}
function flag(x, z) {                               // Morocco's: red with the green five-pointed star
    piece(x, z, (b, y) => {
        tube(b, x, y, z, x, y + 8, z, 0.09, 0.06, 6, WHITE, 210, 245, K.paint);
        box(b, x + 0.08, y + 6.4, z - 0.02, x + 2.5, y + 7.95, z + 0.02, [193, 39, 45], K.paint, 0, 255);
        const cx = x + 1.29, cy = y + 7.17, P = [];
        for (let k = 0; k < 5; k++) P.push([cx + Math.sin(k * 1.25664) * 0.46, cy + Math.cos(k * 1.25664) * 0.46]);
        for (let k = 0; k < 5; k++) {                // the pentagram: five thin bands from point to point
            const a = P[k], c = P[(k + 2) % 5], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy), ox = -dy / l * 0.035, oy = dx / l * 0.035;
            for (const s of [-0.035, 0.035]) {
                const v = (px, py) => b.v(px, py, z + s, 0, 0, s < 0 ? -1 : 1, 0, 0, 0, 122, 61, 255, 0, K.paint, 0, 0);
                b.quad(v(a[0] + ox, a[1] + oy), v(c[0] + ox, c[1] + oy), v(c[0] - ox, c[1] - oy), v(a[0] - ox, a[1] - oy));
            }
        }
    });
}
function helipad(B) {
    const x = B.x + B.pad[0], z = B.z + B.pad[1], R = B.padR;
    piece(x, z, (b) => {
        const ring = (r0, r1, h, col) => { for (let k = 0; k < 28; k++) { const a = k / 28 * 6.2832, c = (k + 1) / 28 * 6.2832; flat(b, [x + Math.sin(a) * r0, z + Math.cos(a) * r0, x + Math.sin(a) * r1, z + Math.cos(a) * r1, x + Math.sin(c) * r1, z + Math.cos(c) * r1, x + Math.sin(c) * r0, z + Math.cos(c) * r0], h, col); } };
        for (let i = 0; i < 3; i++) ring(R * i / 3, R * (i + 1) / 3, 0.13, [74, 76, 78]);
        ring(R - 0.9, R - 0.35, 0.17, [232, 188, 46]);
        for (const s of [-1.6, 1.0]) flat(b, [x + s, z - 2.8, x + s + 0.6, z - 2.8, x + s + 0.6, z + 2.8, x + s, z + 2.8], 0.17, WHITE);
        flat(b, [x - 1.0, z - 0.3, x + 1.0, z - 0.3, x + 1.0, z + 0.3, x - 1.0, z + 0.3], 0.175, WHITE);
    });
}
// the yard: gravel and concrete over the whole base, laid on the ground in 4 m squares
function yard(B, ground) {
    const nx = Math.ceil(B.hw * 2 / 4), nz = Math.ceil(B.hd * 2 / 4), sx = B.hw * 2 / nx, sz = B.hd * 2 / nz;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const x0 = B.x - B.hw + i * sx, z0 = B.z - B.hd + j * sz;
        piece(x0 + sx / 2, z0 + sz / 2, (b) => {
            const v = (x, z) => b.v(x, ground(x, z) + 0.07, z, 0, 1, 0, x / 6, z / 6, 190, 182, 162, 240, L.curb, K.tex, 0, 0);
            const i0 = v(x0, z0), i1 = v(x0, z0 + sz), i2 = v(x0 + sx, z0 + sz), i3 = v(x0 + sx, z0);
            b.quad(i0, i1, i2, i3);
        });
    }
}

// a strip laid on the ground from (x0, z0) to (x1, z1), w wide, in pieces of 8 m (each with its own chunk)
function strip(x0, z0, x1, z1, w, lift, col, layer) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 8), dx = (x1 - x0) / len, dz = (z1 - z0) / len, ox = -dz * w / 2, oz = dx * w / 2;
    for (let i = 0; i < n; i++) {
        const a = len / n * i, c = len / n * (i + 1), ax = x0 + dx * a, az = z0 + dz * a, cx = x0 + dx * c, cz = z0 + dz * c;
        piece((ax + cx) / 2, (az + cz) / 2, (b) => {
            const quad = (px, pz, qx, qz, rx, rz, sx, sz) => {
                const v = (x, z) => b.v(x, baseGround(x, z) + lift, z, 0, 1, 0, layer ? x / 6 : 0, layer ? z / 6 : 0, col[0], col[1], col[2], 240, layer || 0, layer ? K.tex : K.paint, 0, 0);
                b.quad(v(px, pz), v(qx, qz), v(rx, rz), v(sx, sz));
            };
            // (two lanes across, so a cross slope is followed)
            quad(ax - ox, az - oz, cx - ox, cz - oz, cx, cz, ax, az); quad(ax, az, cx, cz, cx + ox, cz + oz, ax + ox, az + oz);
        });
    }
}
function runway(B) {
    const east = B.x - B.hw, z = B.z, west = B.run;
    strip(west, z, east, z, 30, 0.2, [120, 122, 124], L.curb);
    for (let x = west + 30; x < east - 20; x += 24) strip(x, z, x + 11, z, 0.9, 0.24, [236, 236, 230]);
    for (const s of [-13.5, 13.5]) strip(west + 4, z + s, east - 4, z + s, 0.5, 0.24, [232, 188, 46]);
    for (let k = -5; k <= 5; k += 2) strip(west + 4, z + k * 2, west + 18, z + k * 2, 1.4, 0.24, [236, 236, 230]);
    // edge lamps
    for (let x = west; x < east; x += 40) for (const s of [-16, 16]) piece(x, z + s, (b, y) => { box(b, x - 0.12, y - 0.1, z + s - 0.12, x + 0.12, y + 0.35, z + s + 0.12, [255, 214, 120], K.light); });
}
function controlTower(x, z) {
    piece(x, z, (b, y) => {
        box(b, x - 2.2, y - 1, z - 2.2, x + 2.2, y + 13, z + 2.2, WHITE, K.tex, L.plaster);
        box(b, x - 3.4, y + 13, z - 3.4, x + 3.4, y + 13.4, z + 3.4, ROOF, K.paint);
        box(b, x - 3, y + 13.4, z - 3, x + 3, y + 15.8, z + 3, [60, 90, 112], K.glass);
        box(b, x - 3.6, y + 15.8, z - 3.6, x + 3.6, y + 16.3, z + 3.6, WHITE, K.paint);
        box(b, x - 0.08, y + 16.3, z - 0.08, x + 0.08, y + 19, z + 0.08, DARK, K.paint);
        box(b, x - 0.2, y + 19, z - 0.2, x + 0.2, y + 19.4, z + 0.2, [255, 60, 50], K.light);
    }, [2.2, 2.2, 15.8]);
}
function build(ground) {
    const [A, N, P] = BASES;
    for (const B of BASES) { yard(B, ground); perimeter(B); if (B.pad) helipad(B); for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(B.x + sx * (B.hw - 3.2), B.z + sz * (B.hd - 3.2)); }
    // the air base at Oum Banin
    let x = A.x, z = A.z;
    block(x - 32, z - 20, 26, 9, 4.2, [178, 166, 128]); block(x - 32, z - 3, 26, 9, 4.2, [178, 166, 128]);
    hangar(x + 32, z - 16);
    block(x + 10, z - 32, 5, 4, 3, OLIVE);
    sandbags(x - 9, z - 36, true, 5); sandbags(x + 9, z - 27, true, 5);
    truck(x - 40, z + 20); truck(x - 40, z + 28);
    crates(x - 22, z + 30, OLIVE, 4.8, 2.4, 2.4); crates(x - 15, z + 32, SAND, 2.4, 2.4, 1.8);
    tank(x + 43, z + 28); mast(x + 46, z + 8); flag(x - 8, z - 26);
    // the navy base at the port
    x = N.x; z = N.z;
    block(x + 14, z - 17, 24, 9, 6.6, [214, 212, 202]); block(x + 14, z + 17, 24, 8, 4.2, [178, 166, 128]);
    block(x - 31, z + 12, 5, 4, 3, OLIVE);
    sandbags(x - 30, z - 8, false, 4.5);
    crates(x + 29, z - 4, [52, 74, 110], 6, 2.5, 2.6); crates(x + 29, z + 1, [64, 98, 80], 6, 2.5, 2.6); crates(x + 18, z - 2, [140, 66, 46], 6, 2.5, 2.6);
    mast(x + 32, z + 9); flag(x - 30, z - 14);
    // the airport: the terminal along the north wall, the hangar and the stores south, the control tower by the gate
    x = P.x; z = P.z;
    block(x + 2, z - 33, 48, 11, 7.2, [226, 224, 214]);
    controlTower(x + 52, z - 30);
    hangar(x + 6, z + 33);
    block(x + 52, z + 30, 12, 9, 4.2, [178, 166, 128]);
    truck(x - 40, z + 34); crates(x - 22, z + 36, [52, 74, 110], 4.8, 2.4, 2.2); tank(x + 40, z + 36);
    sandbags(x + 62, z - 10, false, 4.5); sandbags(x + 62, z + 10, false, 4.5);
    flag(x + 60, z - 20); mast(x + 62, z + 24);
    runway(P);
    // the way in from the terminal's road
    strip(P.x + P.hw, P.z, -9238, P.z, 9, 0.09, [92, 92, 94], L.curb);
    strip(-9242, P.z - 2, -9118, 6501, 9, 0.095, [92, 92, 94], L.curb);
}

let built = false;
// a chunk being built (its corner ux, uz; 64 m): draw the pieces standing in it into its ground mesh, add what is solid
export function baseChunk(sb, lots, ux, uz, ground) {
    let any = false;
    for (let i = 0; i < BASES.length; i++) {
        const B = BASES[i];
        if (B.x + B.hw + (B.run ? 110 : 8) > ux && (B.run ? B.run - 10 : B.x - B.hw - 8) < ux + 64 && B.z + B.hd + 8 > uz && B.z - B.hd - (B.run ? 210 : 8) < uz + 64) any = true;
    }
    if (!any) return;
    if (!built) { built = true; build((x, z) => baseGround(x, z)); }
    baseGround = ground;
    for (let i = 0; i < PIECES.length; i++) {
        const P = PIECES[i]; if (P.x < ux || P.x >= ux + 64 || P.z < uz || P.z >= uz + 64) continue;
        const y = ground(P.x, P.z); P.draw(sb, y);
        const S = P.solid; if (!S) continue;
        const x0 = P.x - S[0], x1 = P.x + S[0], z0 = P.z - S[1], z1 = P.z + S[1];
        if (lots.some(l => l.mil && l.x0 === x0 && l.z0 === z0)) continue;
        // (a lot's top is y + 2.2 with n = 0: y is set so that it is this piece's height)
        lots.push({ p: [x0, z0, x1, z0, x1, z1, x0, z1], f: [], fy: [], n: 0, y: y + S[2] - 2.2, s: 0, c: 0, d: 5, k: 0, b: 0, x0, z0, x1, z1, mil: 1 });
    }
}
let baseGround = () => 0;
