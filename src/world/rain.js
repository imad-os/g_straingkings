// The weather (Phase 2 rain; Phase 3 0.5.0 the whole set, DESIGN.md 5 and 14): clear, cloudy, rain, sea fog and the wind
// (Tangier's Chergui and Levante). Each kind sets four amounts the rest of the game reads, and the weather fades from one to
// the next over a minute: cloud (the sky's cover, the sun dimmed: softer shadows), rain (the streaks here, wet streets,
// fewer people), fog (the Strait's sea fog: a dense pale haze, the sky veiled, people and police see less far) and wind (palm
// fronds and leaves moving, the rain slanted, a rougher sea, the clouds running). The light is blended in src/main.js
// blendLight; the shaders read u_wind / u_windDir (src/engine/shaders.js). Its sound is a recorded loop (src/audio/sound.js,
// owner rule: no generated audio). Rain: streaks falling in a 36 x 18 x 36 m box that wraps around the camera, one instanced
// draw of up to 900 thin quads; their places are fixed random seeds and the vertex shader moves them (nothing on the CPU).
// Dev: ?weather=clear|cloudy|rain|fog|wind (held), ?rain (= rain), Developer tools > Weather. No allocation per frame.
import { gl, program } from '../engine/gl.js';
import { rng } from '../engine/math.js';

const N = 900;
// the kinds: [cloud, rain, fog, wind] and how often each comes (sea fog more at night)
export const KINDS = ['clear', 'cloudy', 'rain', 'fog', 'wind'];
const AIM = [[0.12, 0, 0, 0.15], [0.85, 0, 0.04, 0.3], [1, 0.8, 0.1, 0.45], [0.35, 0, 1, 0.04], [0.3, 0, 0, 1]];
// (0.10.5, owner: "the fog is too common: half as often, it costs frames; everything with its own percentage, a clear day the most
// common") each change's chance by kind: clear 50 %, cloudy 20 %, rain 13 %, sea fog 5 % (a little more at night: 6.5 %), wind 12 %
const ODDS = [0.5, 0.2, 0.13, 0.05, 0.12];
// (0.14.6, owner: "a setting for the season, the four of them, each with its own chances of weather") Tangier's year: a dry
// sunny summer with the Levante (the east wind) and the strait's sea fog, a mild wet winter (the rain comes from the Atlantic),
// spring and autumn between. Odds of clear, cloudy, rain, sea fog, wind. Settings > Season; saved (MyPC.save('season'));
// the first start takes the season of the date. People dress for it too (src/world/people.js dress).
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const SEASON_ODDS = [
    [0.48, 0.2, 0.15, 0.06, 0.11],      // spring: showers now and then, morning fog off the strait
    [0.7, 0.07, 0.02, 0.07, 0.14],      // summer: sun, the Levante blowing, sea fog on the strait, rain almost never
    [0.45, 0.22, 0.18, 0.05, 0.1],      // autumn: the first rains, grey days
    [0.3, 0.26, 0.31, 0.05, 0.08]];     // winter: rain fronts from the Atlantic, cloud, some bright cold days
export const season = { v: -1 };
export function setSeason(v, save) {
    season.v = ((v % 4) + 4) % 4; const O = SEASON_ODDS[season.v];
    for (let i = 0; i < 5; i++) ODDS[i] = O[i];
    weather.q.length = 0; weather.qd.length = 0;                       // (the forecast picked again with the new odds)
    if (save) { try { MyPC.save('season', { v: season.v }); } catch (e) { /* no storage */ } }
}
export function loadSeason() {
    let s = null; try { s = MyPC.load('season', null); } catch (e) { s = null; }
    const m = new Date().getMonth();                                    // (none saved: the season of the date, the northern one)
    setSeason(s && s.v >= 0 && s.v <= 3 ? s.v : m >= 2 && m <= 4 ? 0 : m >= 5 && m <= 7 ? 1 : m >= 8 && m <= 10 ? 2 : 3, false);
}
export const weather = { kind: 0, rain: 0, cloud: 0.12, fog: 0, wind: 0.15, want: 0, wantC: 0.12, wantF: 0, wantW: 0.15, t: 150, held: false, q: [], qd: [], ver: 0,
    dirA: 0.5, dirX: 0.5, dirZ: 0.5, cloudX: 0.5, cloudZ: 0.5, rainX: 0.5, rainZ: 0.5, p: null, vao: null };
weather.dirA = 1.2; weather.dirX = Math.sin(weather.dirA); weather.dirZ = Math.cos(weather.dirA); weather.cloudX = weather.cloudZ = weather.rainX = weather.rainZ = 0;
const VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec3 i_s;
uniform mat4 u_vp; uniform vec3 u_eye, u_right, u_slant; uniform vec2 u_drift; uniform float u_t;
out vec2 v_q; out float v_f;
const vec3 BOX = vec3(36.0, 18.0, 36.0);
void main() {
    vec3 p = i_s * BOX + vec3(u_drift.x, -u_t * 11.0 * (0.85 + i_s.x * 0.3), u_drift.y);   // falling, carried by the wind
    p = mod(p - u_eye + BOX * 0.5, BOX) + u_eye - BOX * 0.5;                              // around the camera
    vec3 r = normalize(vec3(u_right.x, 0.0, u_right.z));
    p += r * a_q.x * 0.011 + u_slant * a_q.y * 0.32;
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
// a kind from now on: its four amounts are where the weather heads (now: at once, for the developer's menu and the checks)
export function setWeather(k, now) {
    const A = AIM[k]; weather.kind = k;
    weather.wantC = A[0]; weather.want = A[1] > 0 ? A[1] * (0.75 + Math.random() * 0.25) : 0; weather.wantF = A[2]; weather.wantW = A[3];
    if (now) { weather.cloud = weather.wantC; weather.rain = weather.want; weather.fog = weather.wantF; weather.wind = weather.wantW; }
}
// the weather changes every 3-7 minutes, fading over about a minute; the wind turns slowly
export function updateWeather(dt, R, night) {
    while (weather.q.length < 2) {                                     // (0.10.0) the next two changes picked ahead: the phone's forecast is true
        let r = R() * (1 + ODDS[3] * 0.3 * night), k = 0;              // (the sea fog a little more often at night: x1.3)
        for (; k < KINDS.length - 1; k++) { r -= ODDS[k] * (k === 3 ? 1 + 0.3 * night : 1); if (r < 0) break; }
        weather.q.push(k); weather.qd.push(180 + R() * 240);
    }
    if (!weather.held && (weather.t -= dt) <= 0) {
        const k = weather.q.shift(); weather.t = weather.qd.shift();
        setWeather(k, false); weather.ver++;
        if (k === 4 || R() < 0.3) weather.dirA = R() < 0.5 ? 1.57 + (R() - 0.5) * 0.6 : -1.57 + (R() - 0.5) * 0.6;   // the Levante (from the east) or the west wind
    }
    const f = dt / 30;
    weather.rain += Math.max(-f, Math.min(f, weather.want - weather.rain));
    weather.cloud += Math.max(-f, Math.min(f, weather.wantC - weather.cloud));
    weather.fog += Math.max(-f * 0.7, Math.min(f * 0.7, weather.wantF - weather.fog));
    weather.wind += Math.max(-f, Math.min(f, weather.wantW - weather.wind));
    // the direction the wind blows toward (x, z), turning slowly; the clouds and the rain carried along (summed: no jumps)
    const a = Math.atan2(weather.dirX, weather.dirZ), d = weather.dirA - a, dd = d - Math.round(d / 6.2832) * 6.2832;
    const na = a + Math.max(-dt * 0.02, Math.min(dt * 0.02, dd)); weather.dirX = Math.sin(na); weather.dirZ = Math.cos(na);
    const cs = 0.004 + 0.02 * weather.wind, rs = 1.3 + 6 * weather.wind;
    weather.cloudX += weather.dirX * cs * dt; weather.cloudZ += weather.dirZ * cs * dt; weather.cloudX %= 10; weather.cloudZ %= 10;   // (0.47.0: wrap at 10, not 1000: the cloud texture repeats every 1 and its second octave (x 2.3) every 10 / 23, so the wrap is seamless, and the offset stays small for 16-bit floats)
    weather.rainX += weather.dirX * rs * dt; weather.rainZ += weather.dirZ * rs * dt; weather.rainX %= 36; weather.rainZ %= 36;
}
const RIGHT = new Float32Array(3), COL = new Float32Array(3), SLANT = new Float32Array(3);
export function drawRain(vp, view, eye, t, night, stats) {
    if (!weather.p || weather.rain < 0.02) return;
    RIGHT[0] = view[0]; RIGHT[1] = view[4]; RIGHT[2] = view[8];
    const k = 0.27 * (1 - night * 0.55); COL[0] = k; COL[1] = k * 1.05; COL[2] = k * 1.12;
    const s = (1.3 + 6 * weather.wind) / 11; SLANT[0] = weather.dirX * s; SLANT[1] = 1; SLANT[2] = weather.dirZ * s;
    const sl = Math.sqrt(1 + s * s); SLANT[0] /= sl; SLANT[1] /= sl; SLANT[2] /= sl;
    const u = weather.p.u;
    gl.useProgram(weather.p.p); gl.uniformMatrix4fv(u.u_vp, false, vp); gl.uniform3fv(u.u_eye, eye); gl.uniform3fv(u.u_right, RIGHT);
    gl.uniform1f(u.u_t, t % 1000); gl.uniform3fv(u.u_col, COL); gl.uniform3fv(u.u_slant, SLANT); gl.uniform2f(u.u_drift, weather.rainX, weather.rainZ);
    gl.bindVertexArray(weather.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(N * weather.rain)); stats.draws++;
    gl.disable(gl.BLEND); gl.depthMask(true);
}
