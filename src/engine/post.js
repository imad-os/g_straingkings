// (0.77.0) the "Console" picture: the city is drawn into a picture of its own (any size up to 4K, more light range than a screen has,
// smooth edges), then finished in passes: soft contact shadows, reflections, glow, light shafts, depth of field, the film curve.
// docs/XBOX_TV_PLAN.md step 6. Nothing here exists on a device that does not use it: no shader is compiled and no picture is made
// before postOpen().
//
// The scene's colours are stored as sqrt(light) without a top (the shaders' tonemap() with HDR defined): the screen's own way of
// mixing stays as it is for smoke, halos and rain, and light can be brighter than white. final() squares them again.
import { gl, program } from './gl.js';

export const post = { on: false, hdr: false, w: 0, h: 0, ms: 0, fb: null, bytes: 0, err: '' };
let T = null, Q = null, vao = null, frame = 0;
const RAY = new Float32Array(4), PREV = new Float32Array(16), prevOk = { v: false };

const VS = `
precision highp float;
out vec2 v_uv;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); v_uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
// depth: metres ahead of the eye; pos: the place seen at uv (x right, y up, z ahead)
const HEAD = `
precision highp float; precision highp sampler2D;
in vec2 v_uv; out vec4 o; uniform vec4 u_ray; uniform vec2 u_px;
float lin(float d) { return u_ray.z * u_ray.w / (u_ray.w - d * (u_ray.w - u_ray.z)); }
float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const POS = `
uniform sampler2D u_depth;
vec3 pos(vec2 uv) { float z = lin(textureLod(u_depth, uv, 0.0).r); return vec3((uv * 2.0 - 1.0) * u_ray.xy * z, z); }
vec3 face(vec2 uv, vec3 p) {                 // the face's direction from its nearer neighbours (no line along the edges)
    vec3 a = pos(uv + vec2(u_px.x, 0.0)) - p, b = p - pos(uv - vec2(u_px.x, 0.0)), c = pos(uv + vec2(0.0, u_px.y)) - p, d = p - pos(uv - vec2(0.0, u_px.y));
    return normalize(cross(abs(c.z) < abs(d.z) ? c : d, abs(a.z) < abs(b.z) ? a : b));
}
`;
// soft contact shadows, half size: how much of the half ball over a point is hidden by what stands near it (12 tries on a spiral)
const AO_FS = HEAD + POS + `
void main() {
    vec3 p = pos(v_uv); if (p.z > 90.0) { o = vec4(1.0, 0.0, 0.0, 1.0); return; }
    vec3 n = face(v_uv, p); float r = 0.75, rad = min(r / (u_ray.y * p.z) * 0.5, 0.12), a0 = noise(gl_FragCoord.xy) * 6.2832, s = 0.0;
    for (int i = 0; i < 12; i++) {
        float k = (float(i) + 0.5) / 12.0, a = a0 + float(i) * 2.39996; vec2 uv = v_uv + vec2(cos(a) * u_ray.y / u_ray.x, sin(a)) * rad * k;
        vec3 v = pos(uv) - p; float d2 = dot(v, v); s += max(dot(v, n) - 0.015 * p.z * 0.1 - 0.02, 0.0) / (d2 + 0.06) * step(d2, r * r * 2.0);
    }
    o = vec4(mix(clamp(1.0 - s * 0.16, 0.0, 1.0), 1.0, smoothstep(50.0, 90.0, p.z)), 0.0, 0.0, 1.0);
}`;
const AOB_FS = HEAD + `
uniform sampler2D u_a, u_depth; uniform vec2 u_dir;
void main() {
    float z = lin(textureLod(u_depth, v_uv, 0.0).r), s = 0.0, w = 0.0;
    for (int i = -3; i <= 3; i++) { vec2 uv = v_uv + u_dir * float(i); float q = lin(textureLod(u_depth, uv, 0.0).r), k = max(0.0, 1.0 - abs(q - z) / (0.15 + z * 0.02)) + 1e-4; s += textureLod(u_a, uv, 0.0).r * k; w += k; }
    o = vec4(s / w, 0.0, 0.0, 1.0);
}`;
// reflections: a ray from every wet or smooth place across the picture (half size); u_wet = how wet the streets are
const SSR_FS = HEAD + POS + `
uniform sampler2D u_a; uniform vec3 u_up; uniform vec2 u_wet;        // (x: the streets' wetness; y: the sea's height from the eye)
void main() {
    vec3 p = pos(v_uv); o = vec4(0.0); if (p.z > 120.0) return;
    float wet = max(u_wet.x, 1.0 - step(0.05 + p.z * 0.004, abs(dot(p, u_up) - u_wet.y))); if (wet < 0.02) return;
    vec3 n = face(v_uv, p); float flatness = smoothstep(0.93, 0.99, dot(n, u_up)); if (flatness * wet < 0.02) return;
    vec3 v = normalize(p), r = reflect(v, normalize(mix(n, u_up, 0.7))); float t = 0.25 + noise(gl_FragCoord.xy) * 0.3, hit = 0.0; vec2 uv = v_uv;
    for (int i = 0; i < 24; i++) {
        vec3 q = p + r * t; if (q.z < 0.3) break; uv = q.xy / (q.z * u_ray.xy) * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) break;
        float z = lin(textureLod(u_depth, uv, 0.0).r); if (q.z > z && q.z - z < 0.5 + t * 0.25) { hit = 1.0; break; } t *= 1.28;
    }
    float f = 1.0 - max(dot(-v, n), 0.0), fr = 0.04 + 0.96 * f * f * f * f * f, edge = smoothstep(0.0, 0.08, min(min(uv.x, 1.0 - uv.x), 1.0 - uv.y));
    vec3 c = textureLod(u_a, uv, 0.0).rgb; o = vec4(c * c, hit * edge * fr * flatness * wet);
}`;
// glow: the bright parts, halved again and again (13 reads), then added up again on the way back (9 reads)
const DOWN_FS = HEAD + `
uniform sampler2D u_a; uniform float u_first;
vec3 g(vec2 d) { return textureLod(u_a, v_uv + d * u_px, 0.0).rgb; }
void main() {
    vec3 a = g(vec2(-2.0, 2.0)) + g(vec2(2.0, 2.0)) + g(vec2(-2.0, -2.0)) + g(vec2(2.0, -2.0)), b = g(vec2(0.0, 2.0)) + g(vec2(-2.0, 0.0)) + g(vec2(2.0, 0.0)) + g(vec2(0.0, -2.0)), c = g(vec2(-1.0, 1.0)) + g(vec2(1.0, 1.0)) + g(vec2(-1.0, -1.0)) + g(vec2(1.0, -1.0));
    vec3 s = a * 0.03125 + b * 0.0625 + c * 0.125 + g(vec2(0.0)) * 0.125;
    if (u_first > 0.5) { s = min(s * s, vec3(24.0)); float l = max(s.r, max(s.g, s.b)); s *= smoothstep(0.75, 1.9, l); }
    o = vec4(s, 1.0);
}`;
const UP_FS = HEAD + `
uniform sampler2D u_a; uniform float u_k;
vec3 g(vec2 d) { return textureLod(u_a, v_uv + d * u_px, 0.0).rgb; }
void main() { o = vec4((g(vec2(0.0)) * 4.0 + (g(vec2(-1.0, 0.0)) + g(vec2(1.0, 0.0)) + g(vec2(0.0, 1.0)) + g(vec2(0.0, -1.0))) * 2.0 + g(vec2(-1.0)) + g(vec2(1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0))) / 16.0 * u_k, 1.0); }`;
// light shafts: how much open sky lies between a point of the picture and the sun (half size, 20 steps toward it)
const RAYS_FS = HEAD + `
uniform sampler2D u_depth; uniform vec3 u_sun;
void main() {
    vec2 d = (u_sun.xy - v_uv) / 20.0, uv = v_uv + d * noise(gl_FragCoord.xy); float s = 0.0, k = 1.0;
    for (int i = 0; i < 20; i++) { s += step(0.99999, textureLod(u_depth, clamp(uv, 0.0, 1.0), 0.0).r) * k; k *= 0.94; uv += d; }
    vec2 q = (v_uv - u_sun.xy) * vec2(u_ray.x / u_ray.y, 1.0); o = vec4(s / 12.0 * exp(-dot(q, q) * 2.2) * u_sun.z, 0.0, 0.0, 1.0);
}`;
// smooth edges over time: the picture before, moved to where its places are now, kept within the colours around each pixel
const TAA_FS = HEAD + `
uniform sampler2D u_a, u_b, u_depth; uniform mat4 u_back; uniform float u_keep;
void main() {
    vec3 c = textureLod(u_a, v_uv, 0.0).rgb, lo = c, hi = c, m = c;
    for (int i = 0; i < 8; i++) { int k = i < 4 ? i : i + 1; vec3 q = textureLod(u_a, v_uv + vec2(float(k % 3) - 1.0, float(k / 3) - 1.0) * u_px, 0.0).rgb; lo = min(lo, q); hi = max(hi, q); m += q; }
    m /= 9.0; lo = mix(m, lo, 0.8); hi = mix(m, hi, 0.8);
    vec4 q = u_back * vec4(v_uv * 2.0 - 1.0, textureLod(u_depth, v_uv, 0.0).r * 2.0 - 1.0, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5;
    float ok = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0) * step(0.0, q.w) * u_keep;
    vec3 h = clamp(textureLod(u_b, uv, 0.0).rgb, lo, hi); o = vec4(mix(c, h, 0.88 * ok), 1.0);
}`;
// the finished picture on the screen: contact shadows, reflections, glow and shafts put together, the film curve, a light colour grade, and
// edges smoothed once more (FXAA's short form) where the size drawn is not the screen's
const FINAL_FS = HEAD + `
uniform sampler2D u_a, u_ao, u_ssr, u_glow, u_rays; uniform vec4 u_mix; uniform vec3 u_shaft; uniform vec2 u_grade;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
    vec3 c = textureLod(u_a, v_uv, 0.0).rgb;
    if (u_mix.w > 0.5) {
        float a = lum(textureLod(u_a, v_uv + vec2(-1.0, 1.0) * u_px, 0.0).rgb), b = lum(textureLod(u_a, v_uv + vec2(1.0, 1.0) * u_px, 0.0).rgb), d = lum(textureLod(u_a, v_uv + vec2(-1.0, -1.0) * u_px, 0.0).rgb), e = lum(textureLod(u_a, v_uv + vec2(1.0, -1.0) * u_px, 0.0).rgb), m = lum(c);
        float lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
        if (hi - lo > max(0.04, hi * 0.1)) {
            vec2 g = vec2(-((a + b) - (d + e)), (a + d) - (b + e)); g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + d + e) * 0.03, 0.008)), -8.0, 8.0) * u_px;
            vec3 p = 0.5 * (textureLod(u_a, v_uv - g / 6.0, 0.0).rgb + textureLod(u_a, v_uv + g / 6.0, 0.0).rgb), q = p * 0.5 + 0.25 * (textureLod(u_a, v_uv - g * 0.5, 0.0).rgb + textureLod(u_a, v_uv + g * 0.5, 0.0).rgb); float l = lum(q); c = l < lo || l > hi ? p : q;
        }
    }
    c *= c;                                                                         // light again
    float ao = mix(1.0, textureLod(u_ao, v_uv, 0.0).r, u_mix.x); c *= mix(vec3(ao), vec3(1.0), clamp(lum(c) * 0.35, 0.0, 0.5));
    vec4 r = textureLod(u_ssr, v_uv, 0.0); c = mix(c, r.rgb, r.a * u_mix.y);
    c += textureLod(u_glow, v_uv, 0.0).rgb * u_mix.z + u_shaft * textureLod(u_rays, v_uv, 0.0).r;
    c = film(c); float l = lum(c); c = mix(vec3(l), c, u_grade.x); c = mix(c, c * c * (3.0 - 2.0 * c), u_grade.y);
    c = sqrt(c); vec2 e = v_uv - 0.5; o = vec4(c * (1.0 - dot(e, e) * 0.22) + (noise(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

const LV = 5;                                       // (the glow's sizes)
function tex(w, h, fmt, f, t, filter) {
    const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    post.bytes += w * h * (f === gl.RED ? 1 : f === gl.RGBA && t === gl.HALF_FLOAT ? 8 : 4); return x;
}
function target(w, h, fmt, f, t, depth) {
    const x = tex(w, h, fmt, f, t, gl.LINEAR), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('target ' + w + 'x' + h);
    return { x, fb, w, h };
}
// the pictures for a size; ms: 0, 2 or 4 samples a pixel. False when the device cannot (post.err says why)
export function postOpen(w, h, ms) {
    if (post.on && post.w === w && post.h === h && post.ms === ms) return true;
    postClose(); while (gl.getError() !== gl.NO_ERROR) { /* (older errors are not ours) */ }
    try {
        post.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
        const F = post.hdr ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], R8 = [gl.R8, gl.RED, gl.UNSIGNED_BYTE], hw = w >> 1, hh = h >> 1;
        T = { depth: tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST), glow: [], hist: [] };
        T.scene = target(w, h, ...F, T.depth); T.ao = target(hw, hh, ...R8); T.ao2 = target(hw, hh, ...R8); T.rays = target(hw, hh, ...R8); T.ssr = target(hw, hh, ...F);
        for (let i = 0; i < LV; i++) T.glow.push(target(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)), ...F));
        T.hist = [target(w, h, ...F), target(w, h, ...F)];
        T.none = target(1, 1, ...F); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); T.one = target(1, 1, ...R8); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        if (ms) {
            const n = Math.min(ms, gl.getParameter(gl.MAX_SAMPLES)), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), fb = gl.createFramebuffer();
            gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, F[0], w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
            T.ms = { fb, c, d }; post.bytes += w * h * n * ((post.hdr ? 8 : 4) + 4);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('samples ' + n);
        }
        const e = gl.getError(); if (e !== gl.NO_ERROR) throw new Error('gl ' + e);
        if (!Q) {
            Q = {}; for (const [k, fs] of [['ao', AO_FS], ['aob', AOB_FS], ['ssr', SSR_FS], ['down', DOWN_FS], ['up', UP_FS], ['rays', RAYS_FS], ['taa', TAA_FS], ['final', FINAL_FS]]) Q[k] = program(VS, fs, [], 'post ' + k);
            vao = gl.createVertexArray();
        }
    } catch (x) { post.err = String(x.message || x).slice(0, 200); postClose(); return false; }
    post.on = true; post.w = w; post.h = h; post.ms = ms; post.fb = T.ms ? T.ms.fb : T.scene.fb; prevOk.v = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return true;
}
export function postClose() {
    if (T) {
        for (const t of [T.scene, T.ao, T.ao2, T.rays, T.ssr, T.none, T.one, ...T.glow, ...T.hist]) if (t) { gl.deleteTexture(t.x); gl.deleteFramebuffer(t.fb); }
        gl.deleteTexture(T.depth); if (T.ms) { gl.deleteFramebuffer(T.ms.fb); gl.deleteRenderbuffer(T.ms.c); gl.deleteRenderbuffer(T.ms.d); }
    }
    T = null; post.on = false; post.fb = null; post.bytes = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function bind(unit, x) { gl.activeTexture(gl.TEXTURE8 + unit); gl.bindTexture(gl.TEXTURE_2D, x); }
function pass(q, to, from) {                         // to: a target or null = the screen; from: whose pixel size the reads step by
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : gl.drawingBufferWidth, to ? to.h : gl.drawingBufferHeight); gl.useProgram(q.p);
    if (q.u.u_ray) gl.uniform4fv(q.u.u_ray, RAY); if (q.u.u_px) gl.uniform2f(q.u.u_px, 1 / from.w, 1 / from.h);
}
function draw() { gl.drawArrays(gl.TRIANGLES, 0, 3); }
function tex2(q, name, unit, x) { if (q.u[name]) { bind(unit, x); gl.uniform1i(q.u[name], 8 + unit); } }
// after the scene: its samples put together, the passes' state set. PROJ: the camera's projection
export function postBegin(PROJ) {
    if (T.ms) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.fb);
        gl.blitFramebuffer(0, 0, post.w, post.h, 0, 0, post.w, post.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    const n = PROJ[14] / (PROJ[10] - 1), f = PROJ[14] / (PROJ[10] + 1); RAY[0] = 1 / PROJ[0]; RAY[1] = 1 / PROJ[5]; RAY[2] = n; RAY[3] = f;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.bindVertexArray(vao); frame++;
}
export function postEnd() { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
export function passAO() {
    let q = Q.ao; pass(q, T.ao, T.scene); tex2(q, 'u_depth', 0, T.depth); draw();
    q = Q.aob; pass(q, T.ao2, T.ao); tex2(q, 'u_depth', 0, T.depth); tex2(q, 'u_a', 1, T.ao.x); gl.uniform2f(q.u.u_dir, 1 / T.ao.w, 0); draw();
    pass(q, T.ao, T.ao); tex2(q, 'u_a', 1, T.ao2.x); gl.uniform2f(q.u.u_dir, 0, 1 / T.ao.h); draw();
}
export function passSSR(VIEW, wet, sea) {
    const q = Q.ssr; pass(q, T.ssr, T.scene); tex2(q, 'u_depth', 0, T.depth); tex2(q, 'u_a', 1, T.scene.x); gl.uniform3f(q.u.u_up, VIEW[4], VIEW[5], -VIEW[6]); gl.uniform2f(q.u.u_wet, wet, sea); draw();
}
export function passGlow() {
    let q = Q.down; for (let i = 0; i < LV; i++) { const from = i ? T.glow[i - 1] : T.scene; pass(q, T.glow[i], from); tex2(q, 'u_a', 0, from.x); gl.uniform1f(q.u.u_first, i ? 0 : 1); draw(); }
    q = Q.up; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = LV - 1; i > 0; i--) { pass(q, T.glow[i - 1], T.glow[i]); tex2(q, 'u_a', 0, T.glow[i].x); gl.uniform1f(q.u.u_k, 0.85); draw(); }
    gl.disable(gl.BLEND);
}
export function passRays(x, y, k) { const q = Q.rays; pass(q, T.rays, T.scene); tex2(q, 'u_depth', 0, T.depth); gl.uniform3f(q.u.u_sun, x, y, k); draw(); }
// BACK = the view before x this view's inverse (clip space to clip space); returns the picture to go on with
export function passTAA(BACK) {
    const q = Q.taa, to = T.hist[frame & 1], old = T.hist[1 - (frame & 1)]; pass(q, to, T.scene); tex2(q, 'u_a', 0, T.scene.x); tex2(q, 'u_b', 1, old.x); tex2(q, 'u_depth', 2, T.depth);
    gl.uniformMatrix4fv(q.u.u_back, false, BACK); gl.uniform1f(q.u.u_keep, prevOk.v ? 1 : 0); draw(); prevOk.v = true; return to;
}
// use: { ao, ssr, glow, rays: 0 .. 1 how much of each (0 = the pass was not drawn), edges, sun: [r, g, b], sat, con }
export function passFinal(use, from, to) {
    const q = Q.final, a = from || T.scene; pass(q, to || null, a); tex2(q, 'u_a', 0, a.x); tex2(q, 'u_ao', 1, use.ao ? T.ao.x : T.one.x); tex2(q, 'u_ssr', 2, use.ssr ? T.ssr.x : T.none.x);
    tex2(q, 'u_glow', 3, use.glow ? T.glow[0].x : T.none.x); tex2(q, 'u_rays', 4, use.rays ? T.rays.x : T.none.x);
    gl.uniform4f(q.u.u_mix, use.ao, use.ssr, use.glow, use.edges ? 1 : 0); gl.uniform3f(q.u.u_shaft, use.sun[0] * use.rays, use.sun[1] * use.rays, use.sun[2] * use.rays); gl.uniform2f(q.u.u_grade, use.sat, use.con); draw();
}
export const postTargets = () => T;
