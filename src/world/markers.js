// Place markers (0.15.5, owner 2026-12-02: "the coloured spheres are bad indicators of places, it needs a more premium way, and a
// place must be on a building"). Two parts for every place near the camera whose door is on a building (src/world/shopfront.js):
//  - on the pavement before its door, a ring of light laid on the ground in the place's colour: a fine outer ring, three arcs
//    turning slowly inside it, a soft glow in the middle (added light, stronger at night);
//  - over the door, a badge facing the camera: a dark rounded square with a coloured rim and the place's icon (a cocktail glass,
//    a coffee cup, a pistol, a house, a spray can, a parcel, a chequered flag, a fist), drawn once into a small atlas; it fades
//    out from 100 to 130 m and grows with the distance so it stays readable from a car (0.22.2).
// A race start (on the street, no building) gets the ring and the badge on the street. One instanced draw for the rings, one
// for the badges; nothing allocated per frame.
import { gl, program, canvasTexture } from '../engine/gl.js';

const MAX = 24;
export const marks = { n: 0, d: new Float32Array(MAX * 8), t: 0, night: 0, on: true };   // x, y, z, size, r, g, b, icon (a < 0: the ring)
// the icons' order in the atlas (8 across, 128 px each)
export const ICON = { club: 0, biz: 1, guns: 2, safe: 3, respray: 4, courier: 5, race: 6, fight: 7, clothes: 8, parking: 9, garage: 10, station: 11, fuel: 12, bus: 13 };   // (0.41.0 the police stations) (0.58.0 the fuel stations, the bus stations)
export const MARK_COL = { station: [0.27, 0.55, 1.0], club: [1.0, 0.25, 0.72], biz: [0.15, 0.85, 0.7], safe: [0.25, 0.9, 0.45], guns: [1.0, 0.3, 0.22], respray: [0.3, 0.6, 1.0], courier: [1.0, 0.76, 0.18], race: [0.95, 0.95, 0.95], fight: [0.72, 0.32, 1.0], clothes: [0.2, 0.85, 0.95], parking: [0.2, 0.5, 1.0], garage: [0.3, 0.78, 0.5], fuel: [1.0, 0.55, 0.12], bus: [0.2, 0.72, 0.95] };

const VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec4 i_p; layout(location=2) in vec4 i_c;
uniform mat4 u_vp; uniform vec3 u_right, u_up; uniform float u_ring; out vec2 v_q; out vec3 v_c; flat out float v_i;
void main() {
    vec3 p = i_p.xyz;
    if (u_ring > 0.5) p += vec3(a_q.x, 0.0, a_q.y) * i_p.w + vec3(0.0, 0.04, 0.0);
    else p += (u_right * a_q.x + u_up * a_q.y) * i_p.w;
    v_q = a_q; v_c = i_c.rgb; v_i = i_c.a; gl_Position = u_vp * vec4(p, 1.0);
}`;
// the ring: radius 1 = the quad's edge; local, small numbers only (DESIGN.md 19)
const RING_FS = `
precision mediump float; in vec2 v_q; in vec3 v_c; flat in float v_i; uniform float u_t, u_k; out vec4 o;
void main() {
    float r = length(v_q); if (r > 1.0) discard;
    float a = atan(v_q.y, v_q.x);
    float outer = smoothstep(0.035, 0.0, abs(r - 0.9));
    float arcs = smoothstep(0.05, 0.0, abs(r - 0.72)) * step(0.0, sin(a * 3.0 + u_t * 1.4));
    float glow = (1.0 - smoothstep(0.0, 0.8, r)) * 0.45;
    float pulse = 0.8 + 0.2 * sin(u_t * 2.6);
    o = vec4(v_c * (outer * 0.9 + arcs * 0.7 + glow) * pulse * u_k, 1.0);
}`;
// the badge: a rounded square (corner 0.28), the rim in the place's colour, the icon from the atlas (cell v_i)
const BADGE_FS = `
precision mediump float; in vec2 v_q; in vec3 v_c; flat in float v_i; uniform sampler2D u_tex; out vec4 o;
void main() {
    float cellI = floor(v_i + 0.001), fade = (v_i - cellI) / 0.99;     // (the icon's cell, and the fade with distance in its fraction)
    vec2 q = abs(v_q) - vec2(0.72); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.28;
    if (d > 0.0) discard;
    float edge = smoothstep(0.0, -0.03, d);
    float rim = smoothstep(-0.13, -0.1, d);
    vec2 uv = vec2((cellI + 0.5 + v_q.x * 0.36) / 16.0, 0.5 - v_q.y * 0.36);
    float ic = texture(u_tex, uv).a;
    vec3 base = mix(vec3(0.05, 0.06, 0.08), v_c * 0.22, 0.35);
    vec3 col = mix(mix(base, vec3(1.0), ic), v_c, rim);
    o = vec4(col, edge * fade * 0.94);
}`;
let ringP = null, badgeP = null, vao = null, inst = null, tex = null;
const RIGHT = new Float32Array(3), UP = new Float32Array(3), BUF = new Float32Array(MAX * 8);

// the icons, white on transparent, 128 px cells
function atlas() {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 128;   // (0.16.27: 16 cells, 9 used)
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round';
    const cell = (i, f) => { c.save(); c.translate(i * 128 + 64, 64); f(); c.restore(); };
    cell(0, () => {                                                   // a cocktail glass
        c.beginPath(); c.moveTo(-34, -34); c.lineTo(34, -34); c.lineTo(0, 6); c.closePath(); c.fill();
        c.lineWidth = 8; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, 34); c.moveTo(-20, 36); c.lineTo(20, 36); c.stroke();
        c.lineWidth = 5; c.beginPath(); c.moveTo(14, -30); c.lineTo(30, -50); c.stroke(); c.beginPath(); c.arc(22, -34, 7, 0, 6.283); c.fill();
    });
    cell(1, () => {                                                   // a coffee cup with steam
        c.beginPath(); c.moveTo(-34, -8); c.lineTo(22, -8); c.lineTo(16, 30); c.quadraticCurveTo(14, 36, 8, 36); c.lineTo(-20, 36); c.quadraticCurveTo(-26, 36, -28, 30); c.closePath(); c.fill();
        c.lineWidth = 7; c.beginPath(); c.arc(26, 8, 11, -1.4, 1.6); c.stroke();
        c.lineWidth = 5; for (const x of [-18, -4, 10]) { c.beginPath(); c.moveTo(x, -16); c.quadraticCurveTo(x - 7, -26, x, -34); c.quadraticCurveTo(x + 7, -42, x, -50); c.stroke(); }
    });
    cell(2, () => {                                                   // a pistol
        c.beginPath(); c.moveTo(-42, -24); c.lineTo(40, -24); c.lineTo(40, -6); c.lineTo(-6, -6); c.lineTo(-12, 34); c.lineTo(-34, 34); c.lineTo(-26, -6); c.lineTo(-42, -6); c.closePath(); c.fill();
        c.lineWidth = 6; c.beginPath(); c.arc(-2, 2, 10, 0.2, 2.6); c.stroke();
    });
    cell(3, () => {                                                   // a house
        c.beginPath(); c.moveTo(0, -42); c.lineTo(44, -2); c.lineTo(32, -2); c.lineTo(32, 38); c.lineTo(-32, 38); c.lineTo(-32, -2); c.lineTo(-44, -2); c.closePath(); c.fill();
        c.globalCompositeOperation = 'destination-out'; c.fillRect(-9, 12, 18, 26); c.globalCompositeOperation = 'source-over';
    });
    cell(4, () => {                                                   // a spray can and its mist
        c.fillRect(-18, -16, 30, 54); c.fillRect(-12, -30, 18, 12); c.fillRect(-6, -38, 8, 8);
        for (const [x, y, r] of [[20, -40, 4], [30, -32, 5], [24, -24, 3.5], [36, -44, 3], [38, -22, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); }
    });
    cell(5, () => {                                                   // a parcel
        c.beginPath(); c.moveTo(0, -40); c.lineTo(40, -20); c.lineTo(40, 22); c.lineTo(0, 42); c.lineTo(-40, 22); c.lineTo(-40, -20); c.closePath(); c.fill();
        c.globalCompositeOperation = 'destination-out'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(-40, -20); c.lineTo(0, 0); c.lineTo(40, -20); c.moveTo(0, 0); c.lineTo(0, 42); c.moveTo(-20, -30); c.lineTo(20, -10); c.stroke();
        c.globalCompositeOperation = 'source-over';
    });
    cell(6, () => {                                                   // a chequered flag
        c.fillRect(-36, -44, 7, 88);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) c.fillRect(-29 + i * 16, -42 + j * 16, 16, 16);
        c.lineWidth = 3; c.strokeRect(-29, -42, 64, 48);
    });
    cell(7, () => {                                                   // a fist
        c.beginPath(); c.moveTo(-30, -18); c.lineTo(26, -18); c.quadraticCurveTo(38, -18, 38, -4); c.lineTo(38, 22); c.quadraticCurveTo(38, 40, 20, 40); c.lineTo(-18, 40); c.quadraticCurveTo(-34, 40, -34, 24); c.lineTo(-34, -12); c.closePath(); c.fill();
        c.globalCompositeOperation = 'destination-out'; c.lineWidth = 4;
        for (const x of [-16, 0, 16]) { c.beginPath(); c.moveTo(x, -18); c.lineTo(x, 4); c.stroke(); }
        c.beginPath(); c.moveTo(-34, 6); c.quadraticCurveTo(-6, 6, 4, 18); c.stroke();
        c.globalCompositeOperation = 'source-over';
    });
    cell(8, () => {                                                   // a T-shirt on its hanger (the clothes shops, 0.16.27)
        c.lineWidth = 5; c.beginPath(); c.arc(0, -40, 6, 3.4, 6.6); c.stroke(); c.beginPath(); c.moveTo(0, -34); c.lineTo(-30, -18); c.lineTo(30, -18); c.closePath(); c.stroke();
        c.beginPath(); c.moveTo(-14, -18); c.lineTo(-40, -6); c.lineTo(-30, 10); c.lineTo(-20, 4); c.lineTo(-20, 40); c.lineTo(20, 40); c.lineTo(20, 4); c.lineTo(30, 10); c.lineTo(40, -6); c.lineTo(14, -18); c.quadraticCurveTo(0, -8, -14, -18); c.closePath(); c.fill();
    });
    cell(9, () => {                                                   // (0.39.0) a P: the car parks
        c.lineWidth = 15; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-18, 40); c.lineTo(-18, -38); c.lineTo(6, -38); c.arc(6, -14, 24, -1.5708, 1.5708); c.lineTo(-18, 10); c.stroke();
    });
    cell(10, () => {                                                  // (0.39.0) a garage: a roof over a roller door
        c.beginPath(); c.moveTo(0, -42); c.lineTo(44, -12); c.lineTo(-44, -12); c.closePath(); c.fill();
        for (let k = 0; k < 4; k++) c.fillRect(-32, -4 + k * 11, 64, 7);
    });
    cell(11, () => {                                                  // (0.41.0) a police station: a shield, a star cut out of it
        c.beginPath(); c.moveTo(0, -46); c.lineTo(40, -32); c.lineTo(36, 10); c.quadraticCurveTo(26, 34, 0, 46); c.quadraticCurveTo(-26, 34, -36, 10); c.lineTo(-40, -32); c.closePath(); c.fill();
        c.globalCompositeOperation = 'destination-out'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 9 : 22; c.lineTo(Math.cos(a) * r, Math.sin(a) * r - 2); } c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
    });
    cell(12, () => {                                                  // (0.58.0) a fuel pump and its hose
        c.fillRect(-34, -40, 40, 80); c.globalCompositeOperation = 'destination-out'; c.fillRect(-26, -32, 24, 20); c.globalCompositeOperation = 'source-over';
        c.lineWidth = 7; c.beginPath(); c.moveTo(6, -22); c.lineTo(22, -22); c.lineTo(30, -10); c.lineTo(30, 22); c.quadraticCurveTo(30, 30, 22, 30); c.stroke();
    });
    cell(13, () => {                                                  // (0.58.0) a coach seen from the front
        c.beginPath(); c.moveTo(-34, -40); c.lineTo(34, -40); c.quadraticCurveTo(40, -40, 40, -32); c.lineTo(40, 30); c.lineTo(-40, 30); c.lineTo(-40, -32); c.quadraticCurveTo(-40, -40, -34, -40); c.fill();
        c.fillRect(-36, 30, 16, 12); c.fillRect(20, 30, 16, 12);
        c.globalCompositeOperation = 'destination-out'; c.fillRect(-32, -32, 64, 30); c.beginPath(); c.arc(-24, 16, 7, 0, 6.283); c.arc(24, 16, 7, 0, 6.283); c.fill(); c.globalCompositeOperation = 'source-over';
    });
    return canvasTexture(cv, false);
}
function init() {
    ringP = program(VS, RING_FS, []); badgeP = program(VS, BADGE_FS, []);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, BUF.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    tex = atlas();
}
// the places near the eye: (x, z) of the ring, (bx, by, bz) of the badge, the kind; filled by src/main.js placeMarks each frame
export const MK = { n: 0, ring: new Float32Array(MAX * 3), badge: new Float32Array(MAX * 3), kind: new Uint8Array(MAX) };
export function initMarkers() { if (!ringP) init(); }                // (0.47.0: called at load (src/main.js, beside initFx): the first marker compiled two programs and drew the atlas mid-game)
export function markersTick(dt, night) { marks.t = (marks.t + dt) % 31.41593; marks.night = night; }   // (10 pi: both waves loop, small for mediump)
export function drawMarkers(vp, view, eye, stats) {
    if (!MK.n || !marks.on) return;
    if (!ringP) init();
    RIGHT[0] = view[0]; RIGHT[1] = view[4]; RIGHT[2] = view[8]; UP[0] = view[1]; UP[1] = view[5]; UP[2] = view[9];
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    gl.depthMask(false); gl.enable(gl.BLEND);
    // the rings: light laid on the pavement
    let n = 0;
    for (let i = 0; i < MK.n; i++) {
        const o = n * 8, c = MARK_COL_L[MK.kind[i]];
        BUF[o] = MK.ring[i * 3]; BUF[o + 1] = MK.ring[i * 3 + 1]; BUF[o + 2] = MK.ring[i * 3 + 2]; BUF[o + 3] = 1.7;
        BUF[o + 4] = c[0]; BUF[o + 5] = c[1]; BUF[o + 6] = c[2]; BUF[o + 7] = 0; n++;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, BUF, 0, n * 8);
    gl.useProgram(ringP.p); gl.uniformMatrix4fv(ringP.u.u_vp, false, vp); gl.uniform3fv(ringP.u.u_right, RIGHT); gl.uniform3fv(ringP.u.u_up, UP);
    gl.uniform1f(ringP.u.u_ring, 1); gl.uniform1f(ringP.u.u_t, marks.t); gl.uniform1f(ringP.u.u_k, 1.5 - 0.5 * marks.night);   // (added light: stronger by day against the bright stone)
    gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); stats.draws++;
    // the badges: over the door, facing the camera, fading with the distance
    n = 0;
    for (let i = 0; i < MK.n; i++) {
        const bx = MK.badge[i * 3], by = MK.badge[i * 3 + 1], bz = MK.badge[i * 3 + 2], dx = bx - eye[0], dy = by - eye[1], dz = bz - eye[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > 130) continue;
        const o = n * 8, c = MARK_COL_L[MK.kind[i]], s = Math.min(2.0, Math.max(0.46, d * 0.021)), a = d < 100 ? 1 : 1 - (d - 100) / 30;
        BUF[o] = bx; BUF[o + 1] = by; BUF[o + 2] = bz; BUF[o + 3] = s;
        BUF[o + 4] = c[0]; BUF[o + 5] = c[1]; BUF[o + 6] = c[2]; BUF[o + 7] = MK.kind[i] + Math.max(0.02, a) * 0.99; n++;
    }
    if (n) {
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, BUF, 0, n * 8);
        gl.useProgram(badgeP.p); gl.uniformMatrix4fv(badgeP.u.u_vp, false, vp); gl.uniform3fv(badgeP.u.u_right, RIGHT); gl.uniform3fv(badgeP.u.u_up, UP);
        gl.uniform1f(badgeP.u.u_ring, 0);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(badgeP.u.u_tex, 0);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); stats.draws++;
    }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
}
const MARK_COL_L = []; for (const k in ICON) MARK_COL_L[ICON[k]] = MARK_COL[k];
