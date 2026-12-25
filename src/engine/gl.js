// WebGL 2 basics: the low-latency context, programs, meshes (one interleaved vertex format), KTX2 texture arrays.
// TV tests 0.0.2 / 0.0.3: a desynchronized canvas sized at the internal resolution runs a steady 60 FPS on the owner's
// TV where a normal canvas averages 50 (DESIGN.md 18.2).

import { TUNE, tuneFrame } from './gputune.js';
export let gl = null;
export const caps = { astc: false, etc: false, bptc: false, s3tc: false, aniso: null, desync: false, maxAniso: 1, d3d: false };

export function createContext(canvas, lowLatency) {
    const attrs = { antialias: false, alpha: false, depth: true, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false,
        powerPreference: 'high-performance', desynchronized: !!lowLatency };
    gl = canvas.getContext('webgl2', attrs);
    if (!gl) return null;
    caps.desync = !!(gl.getContextAttributes() || {}).desynchronized;
    caps.astc = !!gl.getExtension('WEBGL_compressed_texture_astc');
    caps.etc = !!gl.getExtension('WEBGL_compressed_texture_etc');
    caps.bptc = !!gl.getExtension('EXT_texture_compression_bptc');
    caps.s3tc = !!gl.getExtension('WEBGL_compressed_texture_s3tc');
    caps.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const ri = gl.getExtension('WEBGL_debug_renderer_info');
    caps.d3d = /Direct3D|D3D1/i.test(String(gl.getParameter(ri ? ri.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));   // (0.75.0: Windows, the Xbox)
    if (caps.aniso) caps.maxAniso = gl.getParameter(caps.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    return gl;
}

// ---------------------------------------------------------------- frames in flight (0.4.7)
// A low-latency canvas has no back-pressure of its own: where the chip falls behind (the browser check's software GPU),
// every rAF still hands over a frame and they pile up in memory (one full-screen image each, 15 MB a second, until the
// page crashed). So each drawn frame ends with an empty occlusion query (4 reused objects, nothing allocated); a new frame
// is drawn only while fewer than LIMIT queries are out, i.e. a bounded number of frames in flight; a slow chip that still answers
// is waited for. A driver that answers nothing for 2 s (some never do) turns the limit off for the session (gpu.off), so it
// can never hold frames back for nothing. gpu.waits: frames held back (the reports).
// 0.9.4: the owner's TV answers late (reports: at 60 FPS 10-15 frames a second held back even in light scenes, Light 60 down
// from 60 to ~40 since 0.4.7), so the ring is 8 queries and a frame waits only with 6 in flight; gpu.lag / lagMax: frames in
// flight seen (the reports), to tell a chip that is truly behind from one that only answers late.
// (0.87.1, owner on an Xbox: "60 fps but it feels delayed") six frames waiting are 110-220 ms between the controller and the picture where the chip is behind (measured
// on his PC, Console at 60: tests/latency.mjs). On a PC and an Xbox as few as the chip can do with (gputune.js, from three; main.js starts it); the TV and phones keep six.
export const gpu = { waits: 0, answerT: 0, off: false, lagSum: 0, lagN: 0, lagMax: 0 };
const NQ = 8, GQ = [], GQB = new Uint8Array(NQ);
let gqi = 0;
export function gpuBehind(now) {
    if (gpu.off || !GQ.length) return false;
    let pend = 0;
    for (let k = 1; k <= NQ; k++) {                       // oldest first: gqi is the oldest slot
        const i = (gqi + k - 1) % NQ; if (!GQB[i]) continue;
        if (gl.getQueryParameter(GQ[i], gl.QUERY_RESULT_AVAILABLE)) { GQB[i] = 0; gpu.answerT = now; } else pend++;
    }
    gpu.lagSum += pend; gpu.lagN++; if (pend > gpu.lagMax) gpu.lagMax = pend;
    const held = pend >= TUNE.limit; tuneFrame(now, held);
    if (!held) return false;
    if (!gpu.answerT) gpu.answerT = now;
    if (now - gpu.answerT > 2000) { gpu.off = true; return false; }
    gpu.waits++; return true;
}
export function gpuMark() {
    if (!GQ.length) for (let i = 0; i < NQ; i++) GQ.push(gl.createQuery());
    if (GQB[gqi]) return;                                  // (still out: the slot is reused once it answers)
    gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, GQ[gqi]); gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
    GQB[gqi] = 1; gqi = (gqi + 1) % NQ;
}

// (0.45.0, dev profiler) the chip's time per pass: TIME_ELAPSED queries one after the other through a frame (gt(k) ends the
// pass before and starts pass k, gt(-1) ends the last); a fixed pool reused, read a few frames later (gtPoll); only while
// gpuT.on (SK.prof) and where the driver has the timer (EXT_disjoint_timer_query_webgl2)
export const GT_NAMES = ['shadow', 'walls', 'plain', 'glass', 'cars', 'people', 'seaBlobs', 'cutouts', 'sky', 'effects', 'pools', 'hud', 'clear', 'walls150', 'farCity', 'ground'];
export const gpuT = { on: false, ms: new Float64Array(GT_NAMES.length), draws: new Float64Array(GT_NAMES.length), frames: 0, ext: undefined };
const GTN = 160, GTQ = [], GTK = new Int8Array(GTN).fill(-1);
let gtw = 0, gtCur = -1, gtK = -1, gtD = 0;
export function gt(k, draws) {                                  // (draws: the frame's draw calls so far: counted per pass)
    if (!gpuT.on) return;
    if (gtK >= 0) gpuT.draws[gtK] += draws - gtD;
    gtK = k; gtD = draws;
    if (gpuT.ext === undefined) gpuT.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const E = gpuT.ext; if (!E) return;
    if (gtCur >= 0) { gl.endQuery(E.TIME_ELAPSED_EXT); gtCur = -1; }
    if (k < 0) return;
    if (!GTQ.length) for (let i = 0; i < GTN; i++) GTQ.push(gl.createQuery());
    if (GTK[gtw] >= 0) return;                             // (the pool is full: this pass is not timed)
    gl.beginQuery(E.TIME_ELAPSED_EXT, GTQ[gtw]); GTK[gtw] = k; gtCur = gtw; gtw = (gtw + 1) % GTN;
}
export function gtPoll() {
    const E = gpuT.ext; if (!E || !GTQ.length) return;
    const dis = gl.getParameter(E.GPU_DISJOINT_EXT);
    for (let i = 0; i < GTN; i++) {
        const k = GTK[i]; if (k < 0 || i === gtCur || !gl.getQueryParameter(GTQ[i], gl.QUERY_RESULT_AVAILABLE)) continue;
        const ns = gl.getQueryParameter(GTQ[i], gl.QUERY_RESULT); GTK[i] = -1;
        if (!dis && gpuT.on) { gpuT.ms[k] += ns / 1e6; if (k === 1) gpuT.frames++; }
    }
}

// ---------------------------------------------------------------- programs
export const lite = { n: 0, why: '', reject: '' };   // (reject: dev ?reject=name, a driver refusing that shader's full version)          // (shaders that fell back: how many, which and the driver's first error)
// (0.17.0-0.17.1, owner's TV: "shader SHADOW: 0:332: Type mismatch, cannot convert from 'float' to 'vec4'", a driver that rejects
// a shader the browser accepted) a rejected shader is tried again: without its optional parts (#define LITE), then without the
// sun's shadow, then both; the game starts whatever the driver refuses, and bug reports say which one fell back and why
function begin(vs, fs, defines) {
    const head = '#version 300 es\n' + defines.map(d => '#define ' + d + '\n').join('');
    const p = gl.createProgram();
    const v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(v, head + vs); gl.compileShader(v);
    gl.shaderSource(f, head + fs); gl.compileShader(f);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); return { p, v, f };
}
function result({ p, v, f }) {                       // (waits until the driver has finished it) the program, or what is wrong with it
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const msg = (gl.getShaderInfoLog(v) || '') + ' | ' + (gl.getShaderInfoLog(f) || '') + ' | ' + (gl.getProgramInfoLog(p) || '');
        gl.deleteProgram(p); gl.deleteShader(v); gl.deleteShader(f);
        return msg;
    }
    gl.deleteShader(v); gl.deleteShader(f);
    return p;
}
// (0.78.0) programs made inside fn are all handed to the driver first and asked about after: it works on them side by side (the Console level's own
// set on the owner's PC: 6.1 s one after the other). Not on a TV: not measured there
let together = null;
export function programsTogether(fn) { gl.getExtension('KHR_parallel_shader_compile'); const T = together = []; try { fn(); } finally { together = null; } for (const f of T) f(); }
export const defs = { extra: [] };                 // (0.77.0: what every program made from now on is defined with: 'HDR', main.js hdrSet)
export function program(vs, fs, defines, name) {
    defines = (defines || []).concat(caps.d3d ? 'GRAD' : [], defs.extra);
    const tries = [defines, defines.concat('LITE')];
    if (defines.includes('SHADOW')) { const ns = defines.filter(d => d !== 'SHADOW'); tries.push(ns, ns.concat('LITE')); }
    const no = lite.reject && lite.reject === name, q = { p: null, u: null, tex: null, name: name || (defines.join(' ') || 'small') }, one = no ? null : begin(vs, fs, defines);
    if (together) together.push(() => finish(q, vs, fs, defines, name, tries, no, one)); else finish(q, vs, fs, defines, name, tries, no, one);
    return q;
}
function finish(q, vs, fs, defines, name, tries, no, one) {
    let p = null, first = '';
    for (let k = 0; k < tries.length && !p; k++) {
        const r = no && !tries[k].includes('LITE') ? 'rejected (dev)' : result(k || !one ? begin(vs, fs, tries[k]) : one);
        if (typeof r === 'string') { if (!first) first = r; }
        else { p = r; if (k) { lite.n++; if (!lite.why) lite.why = (name || fs.slice(0, 40)) + ' -> ' + tries[k].join(',') + ': ' + first.slice(0, 260); } }
    }
    if (!p) throw new Error(('shader ' + (name || '') + ' ' + defines.join(',') + ': ' + first).slice(0, 1500));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    const tex = [];
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name); u[a.name.replace('[0]', '')] = l; const k = SAMPLERS.indexOf(a.type); if (k >= 0) tex.push(l, 8 + k); }
    q.p = p; q.u = u; q.tex = tex; made.push(q);
}
const SAMPLERS = [0x8B5E, 0x8DC1, 0x8B62, 0x8DCA, 0x8DCF, 0x8B60, 0x8B5F, 0x8DC4];   // (2D, 2D array, 2D shadow, int 2D, int 2D array, cube, 3D, 2D array shadow)
const made = [];                                   // every program made (warmUp)
// (0.75.0, todo.md item 12) every program draws one triangle of no size, in one pixel, behind the loading screen: a driver finishes
// a shader at its first draw, and that was in play (the first rain, the first officer's lights, the first far shop sign). vaoOf(q):
// the vertex layout it is used with, null for its own small one. each(q): called after each (tests/warm.mjs measures)
export function warmUp(vaoOf, none, each) {
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.depthMask(false);
    for (const q of made) {
        if (!gl.isProgram(q.p)) continue;
        gl.useProgram(q.p);
        for (let k = 0; k < q.tex.length; k += 2) gl.uniform1i(q.tex[k], q.tex[k + 1]);      // (each kind of picture on its own unit: two kinds on one are an error; every pass sets its own again)
        gl.bindVertexArray(vaoOf(q) || none); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1);
        if (each) each(q);
    }
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true);
    return made.length;
}

// ---------------------------------------------------------------- the world vertex (32 bytes)
// 0 pos (3 x f32) | 12 normal (3 x i8 normalised + pad) | 16 uv (2 x f32) | 24 colour RGBA8 (tint rgb, ambient occlusion a)
// | 28 material 4 x u8 (layer, kind, random, extra). Builders grow by doubling while loading; nothing is built per frame.
// Triangles are sorted by material group (kind -> group), so each group is drawn with its own small shader:
// 0 photo materials (kinds 0, 7), 1 glass (1), 2 plain (2, 3, 4, 8, 9, 11), 3 sea (10), 4 cut-outs (6).
export const NG = 5;
export const GROUP = new Uint8Array(16);
GROUP[1] = 1; GROUP[2] = GROUP[3] = GROUP[4] = GROUP[8] = GROUP[9] = GROUP[11] = 2; GROUP[10] = 3; GROUP[6] = 4;
let IDX = new Uint32Array(65536);                // (0.47.0: Builder.indices' scratch, shared by every builder)
export class Builder {
    constructor(cap) {
        this.alloc(cap || 4096); this.n = 0; this.ni = 0;
        this.gi = []; this.gn = new Int32Array(NG); this.two = false;
        for (let g = 0; g < NG; g++) this.gi.push(new Uint32Array(Math.max(64, (cap || 4096) >> 1)));
    }
    alloc(cap) {
        const old = this.f;
        this.cap = cap; this.f = new Float32Array(cap * 8); this.i8 = new Int8Array(this.f.buffer); this.u8 = new Uint8Array(this.f.buffer);
        if (old) this.f.set(old);
    }
    v(x, y, z, nx, ny, nz, u, w, r, g, b, ao, layer, kind, rnd, extra) {
        if (this.n >= this.cap) this.alloc(this.cap * 2);
        const o = this.n * 8, ob = o * 4;
        this.f[o] = x; this.f[o + 1] = y; this.f[o + 2] = z;
        this.i8[ob + 12] = Math.round(nx * 127); this.i8[ob + 13] = Math.round(ny * 127); this.i8[ob + 14] = Math.round(nz * 127);
        this.f[o + 4] = u; this.f[o + 5] = w;
        this.u8[ob + 24] = r; this.u8[ob + 25] = g; this.u8[ob + 26] = b; this.u8[ob + 27] = ao;
        this.u8[ob + 28] = layer; this.u8[ob + 29] = kind; this.u8[ob + 30] = rnd; this.u8[ob + 31] = extra || 0;
        return this.n++;
    }
    // (0.75.0) every triangle turned to face the way its normal points (half the city's were the other way round), so the chip can skip
    // the ones turned away from the camera (CULL_FACE, main.js render). c stays the last corner: the flat values are read from it
    tri(a, b, c) {
        const g = GROUP[this.u8[a * 32 + 29] & 15], f = this.f, n = this.i8, A = a * 8, B = b * 8, C = c * 8, na = a * 32 + 12, nb = b * 32 + 12, nc = c * 32 + 12;
        const ux = f[B] - f[A], uy = f[B + 1] - f[A + 1], uz = f[B + 2] - f[A + 2], vx = f[C] - f[A], vy = f[C + 1] - f[A + 1], vz = f[C + 2] - f[A + 2];
        if ((uy * vz - uz * vy) * (n[na] + n[nb] + n[nc]) + (uz * vx - ux * vz) * (n[na + 1] + n[nb + 1] + n[nc + 1]) + (ux * vy - uy * vx) * (n[na + 2] + n[nb + 2] + n[nc + 2]) < 0) { const t = a; a = b; b = t; }
        this.put(g, a, b, c); if (this.two) this.put(g, b, a, c);          // (two: a sheet seen from both sides, an awning)
    }
    put(g, a, b, c) {
        let arr = this.gi[g], k = this.gn[g];
        if (k + 3 > arr.length) { const o = arr; arr = this.gi[g] = new Uint32Array(o.length * 2); arr.set(o); }
        arr[k] = a; arr[k + 1] = b; arr[k + 2] = c; this.gn[g] = k + 3; this.ni += 3;
    }
    quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
    reset() { this.n = 0; this.ni = 0; this.gn.fill(0); }
    indices() {                       // all groups in one index list + [start, count] per group
        if (IDX.length < this.ni) IDX = new Uint32Array(Math.max(this.ni, IDX.length * 2));   // (0.47.0: one scratch list, grown as needed: a new array per mesh (MBs for a detailed chunk) was garbage; every caller uploads it at once, bufferData copies)
        const out = IDX.subarray(0, this.ni), ranges = new Int32Array(NG * 2);
        let o = 0;
        for (let g = 0; g < NG; g++) { const k = this.gn[g]; ranges[g * 2] = o; ranges[g * 2 + 1] = k; out.set(this.gi[g].subarray(0, k), o); o += k; }
        return { out, ranges };
    }
}

// upload a builder as a mesh: { vao, vb, ib, count, ranges, x, y, z, r } (bounding sphere for culling)
export function mesh(b) {
    if (!b.ni) return null;
    const I = b.indices();
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b.f.subarray(0, b.n * 8), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, 24);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, 32, 28);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.out, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < b.n; i++) { const o = i * 8, x = b.f[o], y = b.f[o + 1], z = b.f[o + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    return { vao, vb, ib, count: b.ni, tris: b.ni / 3, ranges: I.ranges, x: cx, y: cy, z: cz, r: Math.sqrt((x1 - cx) ** 2 + (y1 - cy) ** 2 + (z1 - cz) ** 2) };
}
export function freeMesh(m) { if (!m) return; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); }

// ---------------------------------------------------------------- KTX2 (Basis Universal) texture arrays
let BASIS = null;
export async function initBasis(jsUrl, wasmUrl) {
    if (BASIS) return BASIS;
    if (!window.BASIS) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = jsUrl; s.onload = res; s.onerror = () => rej(new Error('basis transcoder')); document.head.appendChild(s); });
    const wasmBinary = await (await fetch(wasmUrl)).arrayBuffer();
    BASIS = await window.BASIS({ wasmBinary });
    BASIS.initializeBasis();
    return BASIS;
}
// transcoder formats (basisu): ASTC 4x4 = 10, BC7 = 6, ETC2 RGBA = 1, ETC1 RGB = 0, BC3 = 3, RGBA32 = 13
function target(hasAlpha) {
    if (caps.astc) return { tf: 10, gl: 0x93B0, block: 16 };                                   // COMPRESSED_RGBA_ASTC_4x4_KHR
    if (caps.bptc) return { tf: 6, gl: 0x8E8C, block: 16 };                                    // COMPRESSED_RGBA_BPTC_UNORM_EXT
    if (caps.etc) return hasAlpha ? { tf: 1, gl: 0x9278, block: 16 } : { tf: 0, gl: 0x9274, block: 8 };  // RGBA8_ETC2_EAC / RGB8_ETC2
    if (caps.s3tc) return { tf: 3, gl: 0x83F3, block: 16 };                                    // COMPRESSED_RGBA_S3TC_DXT5_EXT
    return { tf: 13, gl: 0, block: 0 };
}
export async function loadArray(url, hasAlpha, aniso) {      // (aniso: how sharp at a slant; each step is one more read)
    const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
    const k = new BASIS.KTX2File(buf);
    if (!k.isValid()) { k.close(); k.delete(); throw new Error('bad ktx2 ' + url); }
    const w = k.getWidth(), h = k.getHeight(), layers = Math.max(1, k.getLayers()), levels = k.getLevels();
    const t = target(hasAlpha || k.getHasAlpha());
    if (!k.startTranscoding()) throw new Error('transcode ' + url);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    if (t.gl) gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, t.gl, w, h, layers);
    else gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, w, h, layers);
    for (let m = 0; m < levels; m++) {
        const mw = Math.max(1, w >> m), mh = Math.max(1, h >> m);
        for (let l = 0; l < layers; l++) {
            const size = k.getImageTranscodedSizeInBytes(m, l, 0, t.tf), dst = new Uint8Array(size);
            if (!k.transcodeImage(dst, m, l, 0, t.tf, 0, -1, -1)) throw new Error('transcode level ' + m);
            if (t.gl) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, m, 0, 0, l, mw, mh, 1, t.gl, dst);
            else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, m, 0, 0, l, mw, mh, 1, gl.RGBA, gl.UNSIGNED_BYTE, dst);
        }
    }
    k.close(); k.delete();
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (caps.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, caps.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso || 4, caps.maxAniso));
    return { tex, w, h, layers, format: t.tf };
}

// a texture drawn on a 2D canvas at load (cloud noise, signs)
export function canvasTexture(cv, repeat) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return tex;
}

// the sun's shadow map: a depth texture compared in the shader (2 x 2 filtering by the hardware)
// (0.75.0: 16 bits deep, was 24: 6 mm steps over its 400 m, half the memory to write and to read on a TV's chip)
export function shadowTarget(size, deep) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, deep ? gl.DEPTH_COMPONENT24 : gl.DEPTH_COMPONENT16, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok ? { tex, fb, size } : null;
}
