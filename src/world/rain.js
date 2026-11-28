// Rain (Phase 2, DESIGN.md 5): streaks falling in a 36 x 18 x 36 m box that wraps around the camera, one instanced draw of
// up to 900 thin quads (the count follows how hard it rains). Their places are fixed random seeds: the vertex shader moves
// them (falling, wind slant, the wrap), so nothing is updated on the CPU. The rest of the weather (a grey sky, denser fog,
// the wet streets' darker sheen, fewer people out) is in src/main.js blendLight and LIGHT's u_wet; its sound is a recorded
// loop (src/audio/sound.js, owner rule: no generated audio).
import { gl, program } from '../engine/gl.js';
import { rng } from '../engine/math.js';

const N = 900;
export const weather = { rain: 0, want: 0, t: 150, p: null, vao: null };
const VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec3 i_s;
uniform mat4 u_vp; uniform vec3 u_eye, u_right; uniform float u_t;
out vec2 v_q; out float v_f;
const vec3 BOX = vec3(36.0, 18.0, 36.0);
void main() {
    vec3 p = i_s * BOX + vec3(u_t * 1.3, -u_t * 11.0 * (0.85 + i_s.x * 0.3), 0.0);       // falling, a little wind
    p = mod(p - u_eye + BOX * 0.5, BOX) + u_eye - BOX * 0.5;                              // around the camera
    vec3 r = normalize(vec3(u_right.x, 0.0, u_right.z));
    p += r * a_q.x * 0.011 + vec3(0.11, 1.0, 0.0) * a_q.y * 0.32;
    v_q = a_q; v_f = clamp(1.0 - length(p - u_eye) / 20.0, 0.0, 1.0);
    gl_Position = u_vp * vec4(p, 1.0);
}`;
const FS = `
precision mediump float; in vec2 v_q; in float v_f; uniform vec3 u_col; out vec4 o;
void main() { float k = (1.0 - abs(v_q.y)) * (1.0 - abs(v_q.x)) * v_f; o = vec4(u_col * k, 1.0); }`;
export function initRain() {
    weather.p = program(VS, FS, []);
    weather.vao = gl.createVertexArray(); gl.bindVertexArray(weather.vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    const R = rng(31337), s = new Float32Array(N * 3); for (let i = 0; i < s.length; i++) s[i] = R();
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 12, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
}
// the weather changes now and then (about a fifth of the time it rains), fading in and out over half a minute
export function updateWeather(dt, R) {
    if ((weather.t -= dt) <= 0) { weather.t = 180 + R() * 240; weather.want = R() < 0.22 ? 0.6 + R() * 0.4 : 0; }
    weather.rain += Math.max(-dt / 30, Math.min(dt / 30, weather.want - weather.rain));
}
const RIGHT = new Float32Array(3), COL = new Float32Array(3);
export function drawRain(vp, view, eye, t, night, stats) {
    if (!weather.p || weather.rain < 0.02) return;
    RIGHT[0] = view[0]; RIGHT[1] = view[4]; RIGHT[2] = view[8];
    const k = 0.27 * (1 - night * 0.55); COL[0] = k; COL[1] = k * 1.05; COL[2] = k * 1.12;
    gl.useProgram(weather.p.p); gl.uniformMatrix4fv(weather.p.u.u_vp, false, vp); gl.uniform3fv(weather.p.u.u_eye, eye); gl.uniform3fv(weather.p.u.u_right, RIGHT);
    gl.uniform1f(weather.p.u.u_t, t % 1000); gl.uniform3fv(weather.p.u.u_col, COL);
    gl.bindVertexArray(weather.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(N * weather.rain)); stats.draws++;
    gl.disable(gl.BLEND); gl.depthMask(true);
}
