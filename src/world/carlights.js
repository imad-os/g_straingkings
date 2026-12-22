// Vehicles' lights as light (0.9.3, owner: "lights front and back: night lights and high beam on a button, brake lights,
// reversing lights; my car's tail lights cool, with special effects"). The lamps themselves are the car shader's (src/engine/
// shaders.js CAR_FS: flags 1 on, 16 braking, 32 reversing, 64 high beam, 128 his car); here, added over the world at dusk and
// night, in one instanced draw:
//  - a soft halo on every lamp lit near the camera, strongest seen head-on (a lamp seen from the side hardly glows): head
//    lights white (high beam bigger, bluish), tail lights red (braking: twice as bright), reversing lamps white;
//  - the light his head lights throw on the road ahead: a long soft pool (dipped ~24 m, high beam ~44 m), and a short one for
//    the nearest few cars in the traffic;
//  - his car's tail lights: a bigger pulsing glow, white-hot when braking, and at speed LIGHT TRAILS, a fading red streak of
//    where the lamps were over the last half second (a long exposure), a thin ribbon.
// Budget: one draw, at most MAXI quads (small, soft: cheap to shade); the beams are the only big ones (four at most, plus his);
// nothing allocated per frame.
import { gl, program } from '../engine/gl.js';
import { sphereVisible } from '../engine/math.js';
import { STYLES } from './car.js';

const MAXI = 320, STRIDE = 12;
const D = new Float32Array(MAXI * STRIDE);
export const CL = { p: null, vao: null, inst: null, n: 0, noPool: false };   // (noPool 0.78.0: the Console level lights the road ahead itself)
// his tail lights' trail: the last TR positions of each lamp (a ring), sampled each frame at speed
const TR = 18, LP = new Float32Array(3), TRL = new Float32Array(TR * 6), TRT = new Float32Array(TR);
let trI = 0, trN = 0;

const VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec4 i_p; layout(location=2) in vec4 i_c; layout(location=3) in vec4 i_d;
uniform mat4 u_vp; uniform vec3 u_eye, u_right, u_up; uniform float u_fogDen;
out vec2 v_q; flat out vec4 v_c; out float v_fog;
void main() {
    vec3 p;
    if (i_c.w < 0.5) p = i_p.xyz + (u_right * a_q.x + u_up * a_q.y) * i_p.w;             // a halo: facing the camera
    else if (i_c.w > 1.5) {                                                                 // a light trail's piece: a thin ribbon from p along i_d, facing the camera
        vec3 a = i_p.xyz + i_d.xyz * (a_q.y * 0.5 + 0.5), sd = cross(i_d.xyz, u_eye - a); float sl = length(sd);
        p = a + (sl > 1e-4 ? sd / sl : u_up) * (a_q.x * i_p.w);
    } else {                                                                                  // a pool of light on the road ahead
        vec3 f = vec3(i_d.x, 0.0, i_d.y), r = vec3(f.z, 0.0, -f.x);
        p = i_p.xyz + f * ((a_q.y * 0.5 + 0.5) * i_d.z) + r * (a_q.x * i_p.w * (0.45 + 0.55 * (a_q.y * 0.5 + 0.5)));
    }
    v_q = a_q; v_c = i_c; v_fog = exp(-length(u_eye - p) * u_fogDen);
    gl_Position = u_vp * vec4(p, 1.0);
}`;
const FS = `
precision mediump float; in vec2 v_q; flat in vec4 v_c; in float v_fog; out vec4 o;
void main() {
    float k;
    if (v_c.w < 0.5) { float d = dot(v_q, v_q); if (d > 1.0) discard; float e = 1.0 - d; k = e * e * 0.55 + pow(e, 10.0) * 1.4; }
    else if (v_c.w > 1.5) { float w = 1.0 - v_q.x * v_q.x; k = w * w; }                         // (a trail: soft across, even along)
    else { float t = v_q.y * 0.5 + 0.5, w = v_q.x; k = pow(max(1.0 - w * w, 0.0), 2.0) * smoothstep(0.02, 0.3, t) * pow(1.0 - t, 1.6) * 0.5; }   // (soft at the sides, rising off the bumper, fading far)
    o = vec4(v_c.rgb * k * v_fog, 1.0);
}`;
export function initCarLights() {
    CL.p = program(VS, FS, []);
    CL.vao = gl.createVertexArray(); gl.bindVertexArray(CL.vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    CL.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, CL.inst); gl.bufferData(gl.ARRAY_BUFFER, D.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, STRIDE * 4, k * 16); gl.vertexAttribDivisor(1 + k, 1); }
    gl.bindVertexArray(null);
}

// per style: [half length, half width, head light height, tail light height] (two-wheelers: one lamp each way, on the middle)
const GEO = {};
function geo(style) {
    let g = GEO[style]; if (g) return g;
    const s = STYLES[style === 'taxi' ? 'hatch' : style];
    g = s ? { hl: s.L / 2, hw: s.W / 2, hy: s.hood - 0.13, ty: s.deck - 0.21, bike: false } : { hl: style === 'pmoto' ? 1.1 : style === 'moto' ? 1.0 : 0.9, hw: 0, hy: 0.95, ty: 0.8, bike: true };
    GEO[style] = g; return g;
}
let EX = 0, EY = 0, EZ = 0;
function put(x, y, z, size, r, g, b, mode, dx, dz, len) {
    if (CL.noPool && mode === 1) return;
    if (CL.n >= MAXI) return;
    const o = CL.n++ * STRIDE;
    D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = size; D[o + 4] = r; D[o + 5] = g; D[o + 6] = b; D[o + 7] = mode; D[o + 8] = dx; D[o + 9] = dz; D[o + 10] = len; D[o + 11] = 0;
}
// a light trail's piece: from (x, y, z) along (dx, dy, dz), half as wide as w
function seg(x, y, z, dx, dy, dz, w, r, g, b) {
    if (CL.n >= MAXI) return;
    const o = CL.n++ * STRIDE;
    D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = w; D[o + 4] = r; D[o + 5] = g; D[o + 6] = b; D[o + 7] = 2; D[o + 8] = dx; D[o + 9] = dy; D[o + 10] = dz; D[o + 11] = 0;
}
// a point on his vehicle (its own axes: right, up, forward) -> LP, as the car is drawn (its origin and rotation, tilt included)
function lp(M, x, y, z) { const R = M.R; LP[0] = M.ox + R[0] * x + R[3] * y + R[6] * z; LP[1] = M.oy + R[1] * x + R[4] * y + R[7] * z; LP[2] = M.oz + R[2] * x + R[5] * y + R[8] * z; }
// a lamp's halo, as strong as it faces the camera (fx, fz: the way it shines)
function halo(x, y, z, fx, fz, size, r, g, b) {
    const ex = EX - x, ey = EY - y, ez = EZ - z, el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
    const f = (ex * fx + ez * fz) / el; if (f < -0.1) return;
    const k = 0.12 + 0.88 * Math.pow(Math.max(0, f), 1.6);
    put(x + fx * 0.06, y, z + fz * 0.06, size * (0.75 + 0.25 * k), r * k, g * k, b * k, 0, 0, 0, 0);
}
// one car seen from outside (traffic, police): its lamps at night; brk: braking; beam: a short pool ahead
function carLamps(x, y, z, h, style, night, brk, beam, gy) {
    const G = geo(style), fx = Math.sin(h), fz = Math.cos(h), rx = fz, rz = -fx;
    if (G.bike) {
        halo(x + fx * G.hl, y + G.hy, z + fz * G.hl, fx, fz, 0.55, 1.1 * night, 1.0 * night, 0.85 * night);
        halo(x - fx * G.hl, y + G.ty, z - fz * G.hl, -fx, -fz, 0.3, 1.0 * (night * 0.6 + brk), 0.05, 0.03);
        return;
    }
    for (let s = -1; s <= 1; s += 2) {
        const hx = x + fx * G.hl + rx * G.hw * 0.6 * s, hz = z + fz * G.hl + rz * G.hw * 0.6 * s;
        halo(hx, y + G.hy, hz, fx, fz, 0.6, 1.05 * night, 0.98 * night, 0.85 * night);
        const tx = x - fx * G.hl + rx * G.hw * 0.68 * s, tz = z - fz * G.hl + rz * G.hw * 0.68 * s;
        const k = night * 0.55 + brk * 1.1;
        if (k > 0.02) halo(tx, y + G.ty, tz, -fx, -fz, 0.32 + brk * 0.12, 1.0 * k, 0.04 * k, 0.03 * k);
    }
    if (beam > 0) put(x + fx * (G.hl + 0.2), gy + 0.06, z + fz * (G.hl + 0.2), 1.4, 0.32 * beam, 0.3 * beam, 0.26 * beam, 1, fx, fz, 9);
}

// fill and draw. eye / right / up: the camera; night 0..1; me: his vehicle as drawn this frame ({ on, x, y, z (its ground), fx, fz,
// style, head (0 off, 1 dipped, 2 high), brake, rev, speed }) or null; lists: the traffic and the police (records x, y, z, h, style, v,
// lights, bk); planes: the view's
export function drawCarLights(vp, eye, view, fogDen, night, me, lists, planes, time, stats) {
    if (!CL.p) return;
    CL.n = 0; EX = eye[0]; EY = eye[1]; EZ = eye[2];
    const nk = Math.min(1, Math.max(0, (night - 0.15) / 0.35));     // (dusk: they come in)
    // his car first (never left out)
    if (me && me.on) {                                   // (0.9.4: every lamp placed with the car's own origin and rotation, as it is drawn:
        const G = geo(me.style), fx = me.fx, fz = me.fz;  //  they had been put at its centre of mass, flat, and so stood off the lamps)
        const head = me.head > 0, hk = me.head === 2 ? 1.35 : 1;
        if (head && nk > 0) {
            for (let s = -1; s <= 1; s += 2) {
                if (G.bike && s > 0) break;
                lp(me, G.bike ? 0 : G.hw * 0.6 * s, G.hy, G.hl); halo(LP[0], LP[1], LP[2], fx, fz, (G.bike ? 0.8 : 0.85) * hk, 1.25 * hk, 1.18 * hk, me.head === 2 ? 1.25 : 1.0);
            }
            // the light on the road ahead (owner: "the head lights are very low": brighter and longer than 0.9.3)
            const len = me.head === 2 ? 44 : 24, wid = me.head === 2 ? 3.6 : 2.8, b = (me.head === 2 ? 1.05 : 0.85) * nk;
            lp(me, 0, 0, G.hl + 0.1);
            put(LP[0], me.oy + 0.07, LP[2], wid, b * 1.0, b * 0.92, b * 0.76, 1, fx, fz, len);   // (warm, as halogen on asphalt)
        }
        // his tail lights: a bigger glow that breathes with the lamps' sweep, white-hot braking; reversing lamps white
        const pulse = 0.85 + 0.15 * Math.sin(time * 2.6), on = head ? 1 : 0, bk = me.brake ? 1 : 0;
        const tk = Math.max(nk * on * 0.8 * pulse, bk * (0.7 + nk * 0.8));
        for (let s = -1; s <= 1; s += 2) {
            if (G.bike && s > 0) break;
            if (tk > 0.02) {
                lp(me, G.bike ? 0 : G.hw * 0.68 * s, G.ty, -G.hl - 0.02);
                halo(LP[0], LP[1], LP[2], -fx, -fz, 0.3 + bk * 0.12, 0.75 * tk, (0.04 + bk * 0.16) * tk, 0.03 * tk);   // (small: the LED segments stay seen)
                if (bk) halo(LP[0], LP[1], LP[2], -fx, -fz, 0.11, 0.9, 0.6, 0.5);          // (the white-hot core)
            }
            if (me.rev && !G.bike) { lp(me, G.hw * 0.56 * s, G.ty, -G.hl - 0.02); halo(LP[0], LP[1], LP[2], -fx, -fz, 0.4, 0.9, 0.9, 0.85); }
        }
        // light trails at speed, at dusk and night: where the lamps were (a ring of the last TR frames), fading; a thin line
        // (owner: "20 % of the size and density": one thin ribbon piece per frame gap instead of a row of big dots)
        if (nk > 0 && on && me.speed > 7) {
            const o = trI * 6; trI = (trI + 1) % TR; trN = Math.min(TR, trN + 1); TRT[o / 6] = time;
            for (let s = 0; s < 2; s++) { lp(me, G.bike ? 0 : G.hw * 0.68 * (s ? 1 : -1), G.ty, -G.hl - 0.02); TRL[o + s * 3] = LP[0]; TRL[o + s * 3 + 1] = LP[1]; TRL[o + s * 3 + 2] = LP[2]; }
            for (let k = 1; k < trN; k++) {
                const j = ((trI - 1 - k) % TR + TR) % TR, i = ((trI - k) % TR + TR) % TR, age = time - TRT[j]; if (age > 0.5) continue;
                const a = (1 - age / 0.5) * nk * 0.42 * Math.min(1, (me.speed - 7) / 6);
                for (let s = 0; s < (G.bike ? 1 : 2); s++) {
                    const b = j * 6 + s * 3, c = i * 6 + s * 3;
                    seg(TRL[b], TRL[b + 1], TRL[b + 2], TRL[c] - TRL[b], TRL[c + 1] - TRL[b + 1], TRL[c + 2] - TRL[b + 2], 0.045, a, a * 0.06, a * 0.04);
                }
            }
        } else trN = 0;
    }
    // the traffic and the police: lamps at night, brake lights; short pools ahead of the four nearest
    if (nk > 0) {
        let beams = 0;
        for (let L = 0; L < lists.length; L++) {
            const A = lists[L];
            for (let i = 0; i < A.length && CL.n < MAXI - 6; i++) {
                const c = A[i]; if (c.on === false || c.x > 1e8 || !(c.lights & 1)) continue;
                const dx = c.x - EX, dz = c.z - EZ, d2 = dx * dx + dz * dz; if (d2 > 150 * 150 || !sphereVisible(planes, c.x, c.y + 0.8, c.z, 3)) continue;
                const beam = beams < 4 && d2 < 60 * 60 ? 0.85 * nk : 0; if (beam) beams++;
                carLamps(c.x, c.y, c.z, c.h, c.style, nk, c.bk > 0 ? 1 : 0, beam, c.y);
            }
        }
    }
    if (!CL.n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, CL.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, CL.n * STRIDE);
    const u = CL.p.u;
    gl.useProgram(CL.p.p); gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform3fv(u.u_eye, eye);
    gl.uniform3f(u.u_right, view[0], view[4], view[8]); gl.uniform3f(u.u_up, view[1], view[5], view[9]); gl.uniform1f(u.u_fogDen, fogDen);
    gl.bindVertexArray(CL.vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, CL.n); stats.draws++;
    gl.disable(gl.BLEND); gl.depthMask(true);
}
