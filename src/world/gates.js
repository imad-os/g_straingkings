// (0.39.0) The drone circuits' glowing gates (src/sim/circuits.js): rings and squares of light in the gate's plane (flat rings lie
// level), a soft band bright on its line and falling off both ways, and a faint veil across the opening. Drawn additively with the
// lamp pools' glow shader (GLOW_FS: uv's length = distance from the band's line), so they shine by day and blaze at night. Only
// the start (gold) before a run; during one the next gate (cyan, bright), the one after (dim), the third (dimmer); passed gates
// go out. The mesh is made again only when that changes (a gate passed: a few hundred triangles), never per frame.
import { Builder, mesh, freeMesh } from '../engine/gl.js';
import { circ } from '../sim/circuits.js';

const G = { m: null, ver: -1, b: new Builder(2048) };
const SEG = 40;
function band(b, i, rgb, a) {
    const x = circ.gx[i], y = circ.gy[i], z = circ.gz[i], r = circ.gs[i] * 0.5, k = circ.gk[i], w = 0.32 + r * 0.04;
    const fx = Math.sin(circ.gh[i]), fz = Math.cos(circ.gh[i]), sx = fz, sz = -fx;   // across the gate (sx, 0, sz), up (0, 1, 0)
    // a point of the outline at t (0..1 round it) and its outward direction, in the gate's own (across, up) frame
    const P = (t, out) => {
        if (k === 1) {                                              // a square: four sides, corners shared
            const s = t * 4, e = Math.floor(s) % 4, f = s - Math.floor(s), c = f * 2 - 1;
            const u = e === 0 ? c : e === 1 ? 1 : e === 2 ? -c : -1, v = e === 0 ? -1 : e === 1 ? c : e === 2 ? 1 : -c;
            out[0] = u * r; out[1] = v * r; out[2] = e === 1 ? 1 : e === 3 ? -1 : 0; out[3] = e === 0 ? -1 : e === 2 ? 1 : 0;
        } else { const a = t * 6.2832; out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = Math.cos(a); out[3] = Math.sin(a); }
    };
    const W = (u, v) => k === 2 ? [x + u, y, z + v] : [x + sx * u, y + v, z + sz * u];
    const q = [0, 0, 0, 0], n = k === 1 ? 4 * 10 : SEG;
    let pi = -1, po = -1, pc = -1;
    for (let s = 0; s <= n; s++) {
        let t = s / n; if (k === 1) t = Math.min(0.9999, t);
        if (k === 1 && s === n) t = 0;
        P(t, q);
        const A = W(q[0] - q[2] * w, q[1] - q[3] * w), B = W(q[0] + q[2] * w, q[1] + q[3] * w), C = W(q[0], q[1]);
        const ii = b.v(A[0], A[1], A[2], 0, 1, 0, -1, 0, rgb[0], rgb[1], rgb[2], a, 0, 0, 0, 0);
        const oo = b.v(B[0], B[1], B[2], 0, 1, 0, 1, 0, rgb[0], rgb[1], rgb[2], a, 0, 0, 0, 0);
        const cc = b.v(C[0], C[1], C[2], 0, 1, 0, 0, 0, rgb[0], rgb[1], rgb[2], a, 0, 0, 0, 0);
        if (s) { b.quad(pi, pc, cc, ii); b.quad(pc, po, oo, cc); b.quad(ii, cc, pc, pi); b.quad(cc, oo, po, pc); }   // (both faces)
        pi = ii; po = oo; pc = cc;
    }
    // the veil: a faint sheet across the opening (the uv near the edge of the fall-off: weak)
    const vc = b.v(...W(0, 0), 0, 1, 0, 0.75, 0, rgb[0], rgb[1], rgb[2], Math.round(a * 0.5), 0, 0, 0, 0);
    let prev = -1;
    for (let s = 0; s <= 24; s++) { P(k === 1 ? Math.min(0.9999, s / 24) % 1 : s / 24, q); const e = b.v(...W(q[0] * 0.97, q[1] * 0.97), 0, 1, 0, 0.75, 0, rgb[0], rgb[1], rgb[2], Math.round(a * 0.5), 0, 0, 0, 0); if (s) { b.tri(vc, prev, e); b.tri(vc, e, prev); } prev = e; }
}
const GOLD = [255, 190, 60], CYAN = [70, 230, 255];
function rebuild() {
    const b = G.b; b.reset();
    if (circ.C && circ.n > 1) {
        if (!circ.on) { band(b, 0, GOLD, 255); for (let i = 1; i < Math.min(circ.n, 3); i++) band(b, i, CYAN, 70); }
        else for (let j = 0; j < 3 && circ.i + j < circ.n; j++) band(b, circ.i + j, circ.i + j === circ.n - 1 ? GOLD : CYAN, j === 0 ? 255 : j === 1 ? 110 : 55);
    }
    freeMesh(G.m); G.m = mesh(b); G.ver = circ.ver;
}
// after the world's opaque passes: p = the glow program (u_vp, u_eye, u_night, u_fogDen), drawMesh from main.js
export function drawGates(gl, p, vp, eye, night, den, drawMesh) {
    if (G.ver !== circ.ver) rebuild();
    if (!G.m) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.u_vp, false, vp); gl.uniform3fv(p.u.u_eye, eye);
    gl.uniform1f(p.u.u_night, 1.6 - night * 0.6); gl.uniform1f(p.u.u_fogDen, den * 0.5);
    drawMesh(G.m);
    gl.disable(gl.BLEND); gl.depthMask(true);
}
