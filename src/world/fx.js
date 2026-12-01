// Effects (Phase 2): camera-facing billboards from one fixed pool, two instanced draws a frame: added light (muzzle
// flashes, sparks, the lock-on marker) and darkening (blood spray and pools when blood is on: app_config.blood). Each
// effect has a life, a size that grows or shrinks, a velocity and gravity. Ground decals (blood pools) lie flat. Nothing
// is allocated after the start.
import { gl, program } from '../engine/gl.js';

const MAX = 384;
export const fx = { p: null, vao: null, inst: null, n: 0, x: new Float32Array(MAX), y: new Float32Array(MAX), z: new Float32Array(MAX),
    vx: new Float32Array(MAX), vy: new Float32Array(MAX), vz: new Float32Array(MAX), life: new Float32Array(MAX), age: new Float32Array(MAX),
    s0: new Float32Array(MAX), s1: new Float32Array(MAX), r: new Float32Array(MAX), g: new Float32Array(MAX), b: new Float32Array(MAX),
    kind: new Uint8Array(MAX), grav: new Float32Array(MAX), data: new Float32Array((MAX + 36) * 8), marker: { on: false, x: 0, y: 0, z: 0, t: 0 },
    bd: new Float32Array(16 * 8), bn: 0, night: 0,                 // bd / bn: the police light bars' halos (src/sim/police.js: x, y, z, lit, r, g, b)
    goal: { on: false, x: 0, y: 0, z: 0 }, start: { on: false, x: 0, y: 0, z: 0 }, navb: { on: false, x: 0, y: 0, z: 0, k: 1 },   // (navb 0.10.0: the phone's destination, green)
    pins: new Float32Array(8 * 8), pinN: 0,        // pins over shop doors (x, y, z, size, r, g, b, -): src/main.js; goal / start: the mission's target and the next mission's marker (beams of light)
    glow: new Float32Array(8 * 8), glowN: 0 };     // fires' glow on the ground (src/sim/fire.js: x, y, z, size, r, g, b, -)
// kinds: 0 added light (flash, spark), 1 darkening (blood), 2 a flat decal on the ground (darkening)
export function spawnFx(kind, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, grav) {
    let i = fx.n < MAX ? fx.n++ : -1;
    if (i < 0) { let o = 0; for (let k = 1; k < MAX; k++) if (fx.age[k] / fx.life[k] > fx.age[o] / fx.life[o]) o = k; i = o; }   // the oldest goes
    fx.kind[i] = kind; fx.x[i] = x; fx.y[i] = y; fx.z[i] = z; fx.vx[i] = vx; fx.vy[i] = vy; fx.vz[i] = vz; fx.life[i] = life; fx.age[i] = 0;
    fx.s0[i] = s0; fx.s1[i] = s1; fx.r[i] = r; fx.g[i] = g; fx.b[i] = b; fx.grav[i] = grav || 0;
}
function copyFx(i, j) {
    fx.x[i] = fx.x[j]; fx.y[i] = fx.y[j]; fx.z[i] = fx.z[j]; fx.vx[i] = fx.vx[j]; fx.vy[i] = fx.vy[j]; fx.vz[i] = fx.vz[j]; fx.life[i] = fx.life[j]; fx.age[i] = fx.age[j];
    fx.s0[i] = fx.s0[j]; fx.s1[i] = fx.s1[j]; fx.r[i] = fx.r[j]; fx.g[i] = fx.g[j]; fx.b[i] = fx.b[j]; fx.kind[i] = fx.kind[j]; fx.grav[i] = fx.grav[j];
}
export function updateFx(dt) {
    for (let i = 0; i < fx.n; i++) {
        fx.age[i] += dt;
        if (fx.age[i] >= fx.life[i]) {                                   // gone: the last one takes its place
            const j = --fx.n;
            if (i < j) { copyFx(i, j); i--; }
            continue;
        }
        fx.vy[i] -= fx.grav[i] * dt; fx.x[i] += fx.vx[i] * dt; fx.y[i] += fx.vy[i] * dt; fx.z[i] += fx.vz[i] * dt;
    }
    fx.marker.t += dt;
}
const VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec4 i_p; layout(location=2) in vec4 i_c;
uniform mat4 u_vp; uniform vec3 u_right, u_up; out vec2 v_q; out vec4 v_c;
void main() {
    vec3 p = i_p.xyz;
    if (i_c.a > 2.5) { vec3 r = normalize(vec3(u_right.x, 0.0, u_right.z)); p += r * a_q.x * i_p.w + vec3(0.0, (a_q.y * 0.5 + 0.5) * (i_c.a - 3.0) * 100.0, 0.0); }   // a beam: upright, (a - 3) x 100 m tall
    else if (i_c.a > 1.5) p += vec3(a_q.x, 0.0, a_q.y) * i_p.w + vec3(0.0, 0.03, 0.0);   // a decal: flat on the ground
    else p += (u_right * a_q.x + u_up * a_q.y) * i_p.w;
    v_q = a_q; v_c = i_c; gl_Position = u_vp * vec4(p, 1.0);
}`;
const FS = `
precision mediump float; in vec2 v_q; in vec4 v_c; uniform float u_mode; out vec4 o;
void main() {
    if (v_c.a > 2.5) { float h = v_q.y * 0.5 + 0.5, e = 1.0 - abs(v_q.x); o = vec4(v_c.rgb * e * e * (1.0 - h) * (1.0 - h * 0.6), 1.0); return; }   // a beam
    float d = dot(v_q, v_q); if (d > 1.0) discard;
    float k = 1.0 - d;
    if (u_mode < 0.5) o = vec4(v_c.rgb * k * k, 1.0);                         // added light
    else o = vec4(mix(vec3(1.0), v_c.rgb, smoothstep(0.0, 0.5, k)), 1.0);    // multiplied: darkening, soft edge
}`;
export function initFx() {
    fx.p = program(VS, FS, []);
    fx.vao = gl.createVertexArray(); gl.bindVertexArray(fx.vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    fx.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fx.inst); gl.bufferData(gl.ARRAY_BUFFER, fx.data.byteLength, gl.DYNAMIC_DRAW);   // (+ 20: the marker and the halos)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
}
const RIGHT = new Float32Array(3), UP = new Float32Array(3);
// after the opaque world: the darkening ones first (multiplied), then the light (added); view = the camera's view matrix
export function drawFx(vp, view, stats) {
    if (!fx.p || (!fx.n && !fx.marker.on && !fx.bn && !fx.goal.on && !fx.start.on && !fx.navb.on && !fx.pinN && !fx.glowN)) return;
    RIGHT[0] = view[0]; RIGHT[1] = view[4]; RIGHT[2] = view[8]; UP[0] = view[1]; UP[1] = view[5]; UP[2] = view[9];
    gl.useProgram(fx.p.p); gl.uniformMatrix4fv(fx.p.u.u_vp, false, vp); gl.uniform3fv(fx.p.u.u_right, RIGHT); gl.uniform3fv(fx.p.u.u_up, UP);
    gl.bindVertexArray(fx.vao); gl.depthMask(false); gl.enable(gl.BLEND);
    for (let mode = 1; mode >= 0; mode--) {
        const d = fx.data; let n = 0;
        for (let i = 0; i < fx.n; i++) {
            const dark = fx.kind[i] > 0; if (dark !== (mode === 1)) continue;
            const t = fx.age[i] / fx.life[i], fade = fx.kind[i] === 2 ? 1 : 1 - t, o = n * 8;
            d[o] = fx.x[i]; d[o + 1] = fx.y[i]; d[o + 2] = fx.z[i]; d[o + 3] = fx.s0[i] + (fx.s1[i] - fx.s0[i]) * t;
            if (dark) { d[o + 4] = 1 - (1 - fx.r[i]) * fade; d[o + 5] = 1 - (1 - fx.g[i]) * fade; d[o + 6] = 1 - (1 - fx.b[i]) * fade; }
            else { d[o + 4] = fx.r[i] * fade; d[o + 5] = fx.g[i] * fade; d[o + 6] = fx.b[i] * fade; }
            d[o + 7] = fx.kind[i]; n++;
        }
        if (mode === 0 && fx.marker.on) {                                  // the lock-on marker: a pulsing amber dot over the target
            const o = n * 8, M = fx.marker, k = 0.75 + 0.25 * Math.sin(M.t * 9);
            d[o] = M.x; d[o + 1] = M.y; d[o + 2] = M.z; d[o + 3] = 0.11; d[o + 4] = 1.6 * k; d[o + 5] = 0.85 * k; d[o + 6] = 0.15 * k; d[o + 7] = 0; n++;
        }
        if (mode === 0) for (let b = 0; b < 3; b++) {                    // the beams: the target (tall), the next mission (gold, shorter), the phone's destination (green)
            const G = b === 2 ? fx.navb : b ? fx.start : fx.goal; if (!G.on) continue;
            const o = n * 8, k = (0.75 + 0.25 * Math.sin(fx.marker.t * 3)) * (b === 2 ? G.k : 1);
            d[o] = G.x; d[o + 1] = G.y; d[o + 2] = G.z; d[o + 3] = b === 1 ? 1.1 : 0.8;
            if (b === 2) { d[o + 4] = 0.2 * k; d[o + 5] = 1.05 * k; d[o + 6] = 0.62 * k; d[o + 7] = 3.14; }
            else { d[o + 4] = (b ? 1.3 : 1.1) * k; d[o + 5] = (b ? 0.8 : 0.85) * k; d[o + 6] = (b ? 0.15 : 0.3) * k; d[o + 7] = b ? 3.06 : 3.14; }
            n++;
        }
        if (mode === 0) for (let i = 0; i < fx.pinN; i++) {                // pins over the doors of shops and safehouses
            const o = n * 8, q = i * 8, k = 0.85 + 0.15 * Math.sin(fx.marker.t * 3 + i);
            for (let j = 0; j < 8; j++) d[o + j] = fx.pins[q + j];
            d[o + 4] *= k; d[o + 5] *= k; d[o + 6] *= k; d[o + 7] = 0; n++;
        }
        if (mode === 0) for (let i = 0; i < fx.glowN; i++) {              // the fires' glow: flat on the ground, added light
            const o = n * 8, q = i * 8;
            for (let j = 0; j < 7; j++) d[o + j] = fx.glow[q + j];
            d[o + 7] = 2; n++;
        }
        if (mode === 0) for (let i = 0; i < fx.bn; i++) {                  // the light bars' halos: small by day, wide at night
            const B = fx.bd, q = i * 8; if (!B[q + 3]) continue;
            const o = n * 8, s = 0.3 + 1.1 * fx.night, k = 0.6 + 0.9 * fx.night;
            d[o] = B[q]; d[o + 1] = B[q + 1]; d[o + 2] = B[q + 2]; d[o + 3] = s; d[o + 4] = B[q + 4] * k; d[o + 5] = B[q + 5] * k; d[o + 6] = B[q + 6] * k; d[o + 7] = 0; n++;
        }
        if (!n) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, fx.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 8);
        if (mode === 1) gl.blendFunc(gl.DST_COLOR, gl.ZERO); else gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform1f(fx.p.u.u_mode, mode);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); stats.draws++;
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
}
