// The police helicopter (0.8.4, the wanted levels 4 and 5: src/sim/heli.js) shaped in code like the cars (DESIGN.md 11b): a
// light single-engine helicopter of an original design, no brand: a rounded cabin with a big glazed nose, the engine cowling
// and the mast on top, a slim tail boom with its fin, stabiliser and tail rotor, skids on struts, a searchlight under the nose.
// Parts as the cars (src/engine/shaders.js CAR_FS): 0 paint (the instance's colour: navy for the police, olive for the army),
// 1 glass, 2 chrome, 3 dark plastic / metal (vertex colour), 4 a lamp (lit at night). Local frame: y up, z forward, the
// origin on the ground under the cabin. The main rotor is its own mesh (it spins), its hub at the origin.
import { Builder } from '../engine/gl.js';
import { loft, tube, disc } from './bike.js';

const DARK = [34, 36, 40], METAL = [92, 96, 102], WHITE = [255, 255, 255];
export const HELI = { mast: 3.32, rotorR: 5.3 };
function box(b, cx, cy, cz, hx, hy, hz, col, pt) {           // an axis-aligned box, each face wound to face out
    const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy, z0 = cz - hz, z1 = cz + hz;
    const F = [[1, 0, 0, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [-1, 0, 0, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
        [0, 1, 0, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, -1, 0, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
        [0, 0, 1, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, -1, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]];
    for (const f of F) {
        const I = [3, 4, 5, 6].map(k => b.v(f[k][0], f[k][1], f[k][2], f[0], f[1], f[2], 0, 0, col[0], col[1], col[2], 235, 0, pt, 0, 0));
        b.quad(I[0], I[1], I[2], I[3]);
    }
}
export function buildHeli(lod) {
    const b = new Builder(6000), n = lod ? 10 : 18;
    // the cabin: the glazed nose, then the painted body narrowing into the boom
    loft(b, [[3.35, 1.42, 0.12, 0.1, 2.2], [3.1, 1.4, 0.52, 0.5, 2.4], [2.55, 1.48, 0.84, 0.74, 2.6], [1.5, 1.58, 0.98, 0.84, 2.8]], n, WHITE, 1, 235, true);
    loft(b, [[1.52, 1.58, 0.98, 0.84, 2.8], [0.4, 1.66, 1.02, 0.86, 2.9], [-0.7, 1.72, 0.96, 0.8, 2.8], [-1.5, 1.86, 0.68, 0.54, 2.6], [-2.05, 2.0, 0.36, 0.3, 2.4]], n, WHITE, 0, 235, true);
    // the floor's dark belly and the doors' frames
    if (!lod) { box(b, 0, 0.7, 0.6, 0.62, 0.05, 1.5, DARK, 3); for (const sg of [1, -1]) box(b, sg * 0.85, 1.6, 1.25, 0.02, 0.62, 0.035, DARK, 3); }
    // the engine cowling and the mast
    loft(b, [[0.75, 2.62, 0.08, 0.3, 2.4], [0.4, 2.68, 0.32, 0.46, 2.6], [-0.9, 2.7, 0.3, 0.44, 2.6], [-1.6, 2.56, 0.12, 0.22, 2.4]], lod ? 8 : 12, WHITE, 0, 230, true);
    tube(b, [[0, 2.9, 0], [0, HELI.mast, 0]], 0.12, 8, METAL, 2, 230, true);
    // the tail boom, the fin, the stabiliser, the tail rotor (a blurred disc each side)
    tube(b, [[0, 1.98, -1.9], [0, 2.06, -4.2], [0, 2.14, -6.55]], [0.3, 0.2, 0.13], lod ? 8 : 12, WHITE, 0, 235, true);
    box(b, 0, 2.75, -6.45, 0.04, 0.7, 0.42, WHITE, 0);
    box(b, 0, 2.12, -5.6, 0.95, 0.03, 0.22, WHITE, 0);
    for (const sg of [1, -1]) box(b, sg * 0.95, 2.22, -5.6, 0.02, 0.16, 0.24, DARK, 3);
    if (!lod) for (const sg of [1, -1]) disc(b, sg * 0.12, 2.75, -6.55, 0.78, sg, 0, 0, 16, [70, 72, 76], 3);
    // the skids on their struts
    for (const sg of [1, -1]) {
        tube(b, [[sg * 1.08, 0.36, 2.35], [sg * 1.08, 0.12, 2.05], [sg * 1.08, 0.08, 0.9], [sg * 1.08, 0.08, -1.35]], 0.055, 6, METAL, 2, 230, true);
        for (const z of [1.25, -0.75]) tube(b, [[sg * 0.55, 0.78, z], [sg * 0.95, 0.4, z], [sg * 1.08, 0.1, z]], 0.06, 6, METAL, 2, 230, true);
    }
    // the searchlight under the nose (lit at night) and the anti-collision lamp on the boom
    box(b, 0.32, 0.86, 2.55, 0.14, 0.1, 0.16, DARK, 3);
    disc(b, 0.32, 0.86, 2.72, 0.11, 0, 0, 1, 12, WHITE, 4);
    if (!lod) disc(b, 0, 2.31, -3.2, 0.06, 0, 1, 0, 8, [255, 40, 30], 5);
    return b;
}
// the main rotor: the hub and four blades (a thin aerofoil each), spun by the instance's rotation
export function buildRotor() {
    const b = new Builder(1200), R = HELI.rotorR;
    loft(b, [[-0.25, 0, 0.1, 0.22, 2.2], [0, 0, 0.14, 0.26, 2.2], [0.25, 0, 0.1, 0.22, 2.2]], 10, DARK, 3, 230, true);
    for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
        // a blade from the hub to the tip: two triangles a side, thin and slightly twisted
        const w = 0.16, t = 0.025, P = [[0.25, -w], [R, -w * 0.8], [R, w * 0.8], [0.25, w]];
        for (const y of [t, -t]) {
            const ny = y > 0 ? 1 : -1, I = P.map(([r, s]) => b.v(ca * r - sa * s, y, sa * r + ca * s, 0, ny, 0, 0, 0, 40, 42, 46, 230, 0, 3, 0, 0));
            if (ny > 0) b.quad(I[0], I[3], I[2], I[1]); else b.quad(I[0], I[1], I[2], I[3]);
        }
    }
    return b;
}
