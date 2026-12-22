// (0.77.0) what an Xbox (or a strong PC) can really draw from a web page: part of "Measure and send" there. The same still street is drawn into
// pictures of 1080p, 1440p and 4K, then each pass of the Console picture (post.js) alone; every number is the chip's time for one frame. The
// clock: the work is sent several times, then one pixel is read back, which waits until the chip has finished: no driver timer is needed (Edge on
// the console may have none) and the screen's 60 a second do not round it.
//   out: { gpu, dpr, screen, sizes: { '1920x1080': { scene, cpu, ms4, ao, ssr, glow, rays, geo, lit, dof, move, final, mb } ... }, lod: {...}, shadow: {...}, err: [] }
// The biggest pictures come last, and what is known so far is handed to env.keep() before each step: if the console gives the page up in the
// middle, the next start still has it (main.js conLeft), it is sent with the next measuring, and that size is not tried again (env.stop).
import { gl, caps } from './gl.js';
import { post, postOpen, postClose, postBegin, postEnd, passGeo, passAO, passSSR, passLit, passGlow, passRays, passDof, passMove, passFinal, LAMPS, lampAdd, postTargets } from './post.js';

export function gpuName() { const ri = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(ri ? ri.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 120); }
export const CB = { on: false, out: null, step: 0, steps: 0 };
const SIZES = [[1920, 1080], [2560, 1440], [3840, 2160]], PX = new Uint8Array(4), ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const USE = { ao: 0.8, ssr: 1, glow: 0.1, rays: 0.5, lit: 1, edges: 1, sun: [1, 0.9, 0.7], amb: [0.14, 0.14, 0.18], tint: [1, 1, 1], sat: 1.06, con: 0.2 };
const next = () => new Promise(r => requestAnimationFrame(r));
function wait() { const T = postTargets(); gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.one.fb : null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PX); }
// the chip's ms for one fn(): the middle of five tries, each of so many in a row that it lasts about 50 ms; [ms, the JavaScript's part of it]
function time(fn) {
    fn(); wait(); let t = performance.now(); fn(); wait(); t = performance.now() - t;
    const a = [], c = [], n = Math.max(2, Math.min(40, Math.ceil(50 / Math.max(t, 0.5))));
    for (let k = 0; k < 5; k++) { const t0 = performance.now(); for (let i = 0; i < n; i++) fn(); c.push((performance.now() - t0) / n); wait(); a.push((performance.now() - t0) / n); }
    a.sort((x, y) => x - y); c.sort((x, y) => x - y); return [+a[2].toFixed(2), +c[2].toFixed(2)];
}
// env: { scene(): draws the city into post.fb at post.w x post.h, PROJ, VIEW, lod(k): how far full detail reaches (x k; 1 = back), shadow(size): one whole
// redraw of the sun's shadow (0 = back to the game's), keep(out), say(text), size: the largest height worth trying, stop: the step that ended an earlier try }
export async function consoleBench(env) {
    const out = CB.out = { gpu: '', sizes: {}, lod: {}, shadow: {}, err: [], done: false };
    out.gpu = gpuName();
    out.dpr = devicePixelRatio; out.screen = screen.width + 'x' + screen.height; out.timer = !!gl.getExtension('EXT_disjoint_timer_query_webgl2'); out.samples = gl.getParameter(gl.MAX_SAMPLES); out.tex = gl.getParameter(gl.MAX_TEXTURE_SIZE); out.d3d = caps.d3d ? 1 : 0;
    CB.on = true; CB.step = 0; const steps = [];
    const size = (w, h) => w + 'x' + h, err = (n) => { const e = gl.getError(); if (e) out.err.push(n + ' gl ' + e); };
    const passes = async (w, h) => {
        const name = size(w, h), S = out.sizes[name] = {};
        if (!postOpen(w, h, 0)) { S.err = post.err; out.err.push(name + ': ' + post.err); return; }
        S.hdr = post.hdr ? 1 : 0; S.mb = Math.round(post.bytes / 1048576); [S.scene, S.cpu] = time(env.scene); await next();
        const one = async (k, fn) => { env.scene(); S[k] = time(() => { postBegin(env.PROJ); fn(); postEnd(); })[0]; await next(); };
        await one('geo', passGeo); await one('ao', passAO); await one('ssr', () => passSSR(env.VIEW, 1, -1e4)); await one('glow', passGlow); await one('rays', () => passRays(0.5, 0.7, 1)); await one('lit', () => { LAMPS.n = 0; for (let k = 0; k < 24; k++) lampAdd(env.eye[0] + (k % 6) * 14 - 35, env.eye[1] + 4, env.eye[2] + (k >> 2) * 14 - 35, 20, 0.5, 0.4, 0.2, 0.4, 0, -1, 0, -0.3); passLit(env.VIEW, 1); }); await one('dof', () => passDof(6, 1)); await one('move', () => passMove(ONE, 1)); await one('final', () => passFinal(USE)); err(name);
    };
    const smooth = async (w, h) => {
        const name = size(w, h), S = out.sizes[name] || (out.sizes[name] = {});
        if (postOpen(w, h, 4)) { S.ms4 = time(() => { env.scene(); postBegin(env.PROJ); postEnd(); })[0]; S.mb4 = Math.round(post.bytes / 1048576); err(name + ' x4'); } else { S.ms4 = 0; out.err.push(name + ' x4: ' + post.err); }
    };
    for (const [w, h] of SIZES) {
        if (h > (env.size || 2160)) continue;
        if (h > 1500) {                                                 // (before the biggest size: what does not depend on it)
            steps.push(['detail', async () => { if (postOpen(1920, 1080, 0)) for (const k of [1, 1.6, 2.4]) { const r = env.lod(k); await next(); const q = time(env.scene); out.lod[k] = [q[0], q[1], r()]; await next(); } env.lod(1); err('detail'); }],
                ['shadows', async () => { for (const s of [2048, 4096]) { const f = env.shadow(s); if (f) { out.shadow[s] = time(f)[0]; await next(); } } env.shadow(0); err('shadows'); }]);
        }
        steps.push([size(w, h), () => passes(w, h)], [size(w, h) + ' x4', () => smooth(w, h)]);
    }
    CB.steps = steps.length;
    for (const [name, fn] of steps) {
        if (name === env.stop) { out.err.push('not tried again: ' + name); break; }
        out.at = name; await env.keep(out); CB.step++; env.say(name.replace('x4', '×4').replace(/(\d)x(\d)/, '$1×$2')); await next(); await next();
        try { await fn(); } catch (x) { out.err.push(name + ': ' + String(x && x.message || x).slice(0, 200)); }
        postClose(); await next(); if (gl.isContextLost()) { out.err.push('lost at ' + name); await env.keep(out); CB.on = false; return out; }
    }
    try { env.lod(1); env.shadow(0); } catch (x) { out.err.push('end: ' + String(x.message || x).slice(0, 100)); }
    out.at = ''; out.done = true; await env.keep(out); CB.on = false; return out;
}
