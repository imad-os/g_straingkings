// Traffic lights (Phase 2, DESIGN.md 5): the 82 light sets of the map (tools/build-city.mjs: per junction its approaches,
// split into two phases by direction). Each approach has a pole at the right of its stop line with a head of three lamps
// facing the traffic; the cycle is 30 s (each phase 12 s green, 3 s amber, then red), shifted per junction. The poles are
// built into the chunks' meshes (signalPole); the lamps are one instanced draw of small discs, lit by the state, with a halo
// at night. Traffic stops at the line on amber (when it can) and red (world.js updateCars).
import { gl, program } from '../engine/gl.js';
import { sphereVisible } from '../engine/math.js';

export const signals = { list: [], poles: [], byChunk: new Map(), p: null, vao: null, inst: null, data: new Float32Array(512 * 8), n: 0 };
const CYCLE = 30, GREEN = 12, AMBER = 3;
// 0 green, 1 amber, 2 red for a phase of a junction at time t (s)
export function lightState(L, ph, t) {
    let c = (t + L.off) % CYCLE; if (ph) c = (c + GREEN + AMBER) % CYCLE;
    return c < GREEN ? 0 : c < GREEN + AMBER ? 1 : 2;
}
// from the index: the junctions, their approaches on the roads (road.light[end] = { L, ph }), a pole per approach
export function setupSignals(I, roads, bx, bz, CH) {
    for (const s of I.lights || []) {
        const L = { x: s[0], z: s[1], r: s[2], off: s[3], app: [] };
        for (const [ri, end, ph] of s[4]) {
            let r = roads[ri]; if (!r) continue; if (end) while (r.tail) r = r.tail;   // (0.85.0: a street cut in two: its far end is the last piece's)
            if (!r.light) r.light = [null, null];
            r.light[end] = { L, ph };
            // the stop line: back from the junction along the road; the pole on the right of the incoming traffic
            const p = r.p, n = p.length / 3, k0 = end ? n - 1 : 0, k1 = end ? Math.max(0, n - 2) : Math.min(n - 1, 1);
            let ux = p[k0 * 3] - p[k1 * 3], uz = p[k0 * 3 + 2] - p[k1 * 3 + 2]; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;   // toward the junction
            const back = L.r + 1.5, sx = p[k0 * 3] - ux * back, sz = p[k0 * 3 + 2] - uz * back, o = r.hw + 0.7;
            const pole = { x: sx - uz * o, y: p[k0 * 3 + 1] + 0.15, z: sz + ux * o, fx: -ux, fz: -uz, L, ph };
            signals.poles.push(pole); L.app.push(pole);
            const key = Math.floor((pole.x - bx) / CH) * 4096 + Math.floor((pole.z - bz) / CH);
            let l = signals.byChunk.get(key); if (!l) signals.byChunk.set(key, l = []); l.push(pole);
        }
        signals.list.push(L);
    }
}
// a pole (dark grey), its arm and the head with its visor, facing (fx, fz): built into a chunk's mesh
export function signalPole(b, s, kindPaint) {
    const { x, y, z, fx, fz } = s, rx = fz, rz = -fx;                       // right of the way the head faces
    const AX = [[rx, 0, rz, 0], [0, 1, 0, 0], [fx, 0, fz, 0]];
    const box = (cx, cy, cz, hw, hh, hd, col) => {                          // a box along (right, up, facing)
        AX[0][3] = hw; AX[1][3] = hh; AX[2][3] = hd;
        for (let i = 0; i < 3; i++) {
            const A = AX[i], B = AX[(i + 1) % 3], C = AX[(i + 2) % 3];
            for (let sg = -1; sg <= 1; sg += 2) {
                const ox = cx + A[0] * A[3] * sg, oy = cy + A[1] * A[3] * sg, oz = cz + A[2] * A[3] * sg;
                const v = (p, q) => b.v(ox + B[0] * B[3] * p + C[0] * C[3] * q, oy + B[1] * B[3] * p + C[1] * C[3] * q, oz + B[2] * B[3] * p + C[2] * C[3] * q,
                    A[0] * sg, A[1] * sg, A[2] * sg, 0, 0, col[0], col[1], col[2], 235, 0, kindPaint, 0, 0);
                const i0 = v(-1, -1), i1 = v(1, -1), i2 = v(1, 1), i3 = v(-1, 1);
                b.quad(i0, i1, i2, i3);                                     // (no culling: one side is enough)
            }
        }
    };
    const G = [44, 48, 52], H = [22, 24, 26];
    box(x, y + 1.6, z, 0.06, 1.6, 0.06, G);                                 // the pole
    box(x, y + 3.15, z, 0.17, 0.5, 0.13, H);                                // the head
    box(x + fx * 0.14, y + 3.15, z + fz * 0.14, 0.2, 0.54, 0.02, H);        // its back plate
}

const VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec4 i_p; layout(location=2) in vec4 i_c;
uniform mat4 u_vp; uniform vec3 u_eye; uniform float u_fogDen; out vec2 v_q; out vec4 v_c; out float v_fog;
void main() {
    vec3 f = vec3(cos(i_p.w), 0.0, sin(i_p.w)), r = vec3(f.z, 0.0, -f.x);  // the disc faces f (packed as an angle)
    float s = i_c.w < 0.0 ? -i_c.w : 0.11;                                  // a halo (night) or the lamp itself
    vec3 p = i_p.xyz + f * 0.02 + r * a_q.x * s + vec3(0.0, a_q.y * s, 0.0);
    v_q = a_q; v_c = i_c; v_fog = 1.0 - exp(-length(u_eye - p) * u_fogDen);
    gl_Position = u_vp * vec4(p, 1.0);
}`;
const FS = `
precision mediump float; in vec2 v_q; in vec4 v_c; in float v_fog; uniform vec3 u_fogCol; out vec4 o;
void main() {
    float d = dot(v_q, v_q); if (d > 1.0) discard;
    if (v_c.w < 0.0) { float k = (1.0 - d); o = vec4(v_c.rgb * k * k * 0.5 * (1.0 - v_fog), 1.0); return; }   // halo: added
    vec3 c = v_c.rgb * (0.75 + 0.25 * (1.0 - d));
    o = vec4(mix(c, u_fogCol, v_fog * 0.7), 1.0);
}`;
export function initSignals() {
    signals.p = program(VS, FS, []);
    signals.vao = gl.createVertexArray(); gl.bindVertexArray(signals.vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    signals.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, signals.inst); gl.bufferData(gl.ARRAY_BUFFER, signals.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
}
// the lamps near the camera: the lit one bright, the others dark; halos at night (drawn added, after the opaque world)
const LAMP = [[[0.12, 1.6, 0.35], [0.03, 0.12, 0.06]], [[1.9, 1.15, 0.12], [0.14, 0.1, 0.03]], [[2.2, 0.16, 0.1], [0.14, 0.03, 0.03]]];   // green, amber, red: on / off
export function drawSignals(t, eye, planes, vp, fog, fogDen, night, stats) {
    if (!signals.p || !signals.poles.length) return;
    const P = signals.poles, d = signals.data;
    let n = 0;
    for (let i = 0; i < P.length && n < 500; i++) {
        const s = P[i], dx = s.x - eye[0], dz = s.z - eye[2];
        if (dx * dx + dz * dz > 230 * 230 || !sphereVisible(planes, s.x, s.y + 3.1, s.z, 1)) continue;
        const st = lightState(s.L, s.ph, t), a = Math.atan2(s.fz, s.fx);
        for (let k = 0; k < 3; k++) {                                        // red on top, amber, green at the bottom
            const lamp = 2 - k, on = st === lamp, c = LAMP[lamp][on ? 0 : 1], o = n * 8;
            d[o] = s.x + s.fx * 0.15; d[o + 1] = s.y + 3.47 - k * 0.31; d[o + 2] = s.z + s.fz * 0.15; d[o + 3] = a;
            d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = 1; n++;
            if (on && night > 0.2 && n < 511) { const h = n * 8; for (let q = 0; q < 8; q++) d[h + q] = d[o + q]; d[h + 4] *= 0.35 * night; d[h + 5] *= 0.35 * night; d[h + 6] *= 0.35 * night; d[h + 7] = -0.9; n++; }
        }
    }
    signals.n = n; if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, signals.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 8);
    gl.useProgram(signals.p.p); gl.uniformMatrix4fv(signals.p.u.u_vp, false, vp); gl.uniform3fv(signals.p.u.u_eye, eye);
    gl.uniform1f(signals.p.u.u_fogDen, fogDen); gl.uniform3fv(signals.p.u.u_fogCol, fog);
    gl.bindVertexArray(signals.vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);   // the lamps are bright: added over the head (dark), halos too
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); stats.draws++;
    gl.disable(gl.BLEND); gl.depthMask(true);
}
