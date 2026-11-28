// The debug overlay (DESIGN.md 12): menu > Debug overlay, or both sticks pressed on a controller. A graph of the last 240
// frames drawn with WebGL (one instanced draw: a bar per frame, green under 17 ms, yellow under 34 ms, red above, lines at
// 16.7 and 33.3 ms) and a text panel written twice a second: FPS, 1 % low, worst frame, hitches in the last 10 s, draw
// calls, triangles, tiles (loaded / being built), people and cars drawn, JavaScript memory and ms per frame.
// Nothing is allocated per frame (the bars' data lives in one typed array; text only twice a second).
import { gl, program } from '../engine/gl.js';

const N = 240;
const VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=1) in vec2 i_v;
uniform vec4 u_box; out vec3 v_c;
void main() {
    float ms = i_v.y, h = clamp(ms / 50.0, 0.0, 1.0);
    vec2 p;
    if (i_v.x < 0.0) { p = vec2(u_box.x + a_q.x * u_box.z, u_box.y + (ms / 50.0) * u_box.w + (a_q.y - 0.5) * 0.004); v_c = vec3(0.9, 0.9, 0.95); }
    else { p = vec2(u_box.x + (i_v.x + a_q.x * 0.8) / ${N}.0 * u_box.z, u_box.y + a_q.y * h * u_box.w);
        v_c = ms < 17.5 ? vec3(0.25, 0.85, 0.45) : ms < 34.5 ? vec3(0.95, 0.78, 0.2) : vec3(0.95, 0.3, 0.25); }
    gl_Position = vec4(p, 0.0, 1.0);
}`;
const FS = `precision mediump float; in vec3 v_c; out vec4 o; void main() { o = vec4(v_c, 1.0); }`;

export const dbg = { on: false, ring: new Float32Array(N), sorted: new Float32Array(N), head: 0, count: 0, hitches: new Float32Array(600), hh: 0,
    p: null, vao: null, inst: null, data: new Float32Array((N + 2) * 2), el: null, t: 0, low: 0, worst: 0, nHitch: 0 };

export function initDebug(hudEl) {
    dbg.p = program(VS, FS, []);
    dbg.vao = gl.createVertexArray(); gl.bindVertexArray(dbg.vao);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    dbg.inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dbg.inst); gl.bufferData(gl.ARRAY_BUFFER, dbg.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 8, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    dbg.el = document.createElement('div'); dbg.el.className = 'dbg'; dbg.el.style.display = 'none'; hudEl.appendChild(dbg.el);
}
export function setDebug(on) { dbg.on = on; if (dbg.el) dbg.el.style.display = on ? 'block' : 'none'; }

// every drawn frame: its time (ms since the last one) and the time now (s)
export function debugFrame(ms, now) {
    dbg.ring[dbg.head] = ms; dbg.head = (dbg.head + 1) % N; if (dbg.count < N) dbg.count++;
    if (ms > 50) { dbg.hitches[dbg.hh] = now; dbg.hh = (dbg.hh + 1) % dbg.hitches.length; }
}
// the graph, over the finished picture (bottom left, above the hints)
export function drawDebug() {
    if (!dbg.on || !dbg.p) return;
    const d = dbg.data;
    for (let i = 0; i < N; i++) { d[i * 2] = i; d[i * 2 + 1] = dbg.ring[(dbg.head + i) % N]; }
    d[N * 2] = -1; d[N * 2 + 1] = 16.7; d[N * 2 + 2] = -1; d[N * 2 + 3] = 33.3;
    gl.bindBuffer(gl.ARRAY_BUFFER, dbg.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(dbg.p.p); gl.uniform4f(dbg.p.u.u_box, -0.92, -0.62, 0.62, 0.3);
    gl.bindVertexArray(dbg.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, N + 2);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
}
// the text, twice a second: info = { fps, draws, tris, tiles, building, people, cars, cpu, labels }
export function debugText(now, info) {
    if (!dbg.on || !dbg.el || now - dbg.t < 0.5) return;
    dbg.t = now;
    const n = dbg.count, s = dbg.sorted;
    for (let i = 0; i < n; i++) s[i] = dbg.ring[i];
    const v = s.subarray(0, n); v.sort();
    const p99 = n ? v[Math.min(n - 1, Math.floor(n * 0.99))] : 0;
    dbg.low = p99 > 0 ? 1000 / p99 : 0; dbg.worst = n ? v[n - 1] : 0;
    let h = 0; for (let i = 0; i < dbg.hitches.length; i++) if (dbg.hitches[i] > 0 && now - dbg.hitches[i] < 10) h++;
    dbg.nHitch = h;
    const L = info.labels, mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '–';
    dbg.el.textContent = Math.round(info.fps) + ' ' + L[0] + '   ' + Math.round(dbg.low) + ' ' + L[1] + '   ' + dbg.worst.toFixed(0) + ' ms ' + L[2] + '   ' + h + ' ' + L[3] + '\n'
        + info.draws + ' ' + L[4] + '   ' + Math.round(info.tris / 1000) + 'k ' + L[5] + '   ' + info.hidden + ' ' + L[12] + '\n'
        + info.tiles + ' ' + L[6] + ' (' + info.building + ' ' + L[7] + ')   ' + info.people + ' ' + L[8] + '   ' + info.cars + ' ' + L[9] + '\n'
        + L[10] + ' ' + mem + '   ' + L[11] + ' ' + info.cpu.toFixed(1) + ' ms';
}
