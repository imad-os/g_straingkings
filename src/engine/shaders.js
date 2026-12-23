// GLSL for the game. Rules from the TV tests (DESIGN.md 19): mediump is 16-bit on TVs, so UVs stay small (local to a
// facade or a 64 m ground chunk, and `highp` in the world's fragment shaders), ids reach the fragment shader as `flat`
// values, and nothing interpolated feeds a hash.
// Material kinds (a_mat.y): 0 photo material, 1 glass, 2 flat paint, 3 light, 4 awning, 6 cut-out (railing, palm frond),
// 7 wall with windows drawn by the shader (far / simplified buildings), 8 palm trunk, 9 road paint, 10 sea, 11 far ground.

// uniforms shared by vertex and fragment shaders: same precision on both sides (mediump)
const UNI = `
uniform mediump vec3 u_sunDir, u_sunCol, u_skyCol, u_gndCol, u_fogCol, u_horizon, u_zenith;
uniform mediump float u_night, u_fogDen, u_litRatio, u_wet, u_wind; uniform mediump vec2 u_windDir; uniform highp float u_time;`;   // (wind: 0..1, toward x / z) (0.47.0: u_time highp in both stages: fp16 steps 2-4 s after an hour of play)
const SKYFN = `
vec3 skyColor(vec3 r) {                      // the sky seen in a direction (what the sky, glass and the sea show)
    float h = clamp(r.y, -0.2, 1.0);
    vec3 c = mix(u_horizon, u_zenith, sqrt(max(h, 0.0)));
    float s = max(dot(r, u_sunDir), 0.0), s2 = s * s, s4 = s2 * s2, s8 = s4 * s4;
    c += u_sunCol * (s8 * s4 * 0.18) * (1.0 - u_night);
    if (h < 0.0) c = mix(c, u_gndCol * 0.8, clamp(-h * 6.0, 0.0, 1.0));   // below the horizon: the city and the sea
    return c;
}`;
const TONE = `
vec3 tonemap(vec3 x) {                       // ACES fit, then to the screen's gamma (about sqrt)
#ifdef HDR
    return sqrt(clamp(x, 0.0, 64.0));        // (0.77.0 the Console picture: the light kept whole; src/engine/post.js puts the film curve on)
#else
    x = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    return sqrt(x);
#endif
}
vec3 seaDepth() { return vec3(0.022, 0.13, 0.17) * (u_skyCol * 1.5 + u_sunCol * 0.1 * max(u_sunDir.y, 0.0)); }   // (0.76.0) what clear water shows where nothing lies under it (main.js clearSea: the same sum)`;
const LIGHT = UNI + SKYFN + TONE + `
vec3 fogged(vec3 c, float d) { return mix(c, u_fogCol, 1.0 - exp(-d * u_fogDen)); }
`;

// The world's vertex shader, one per material group (TEX, GLASS, PLAIN, SEA, CUT) + SHADOW / NORMALMAP.
// Work moves here where a corner's value is good enough: fog, the window's reflection, highlights on paint.
export const WORLD_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv;
layout(location=3) in vec4 a_col; layout(location=4) in vec4 a_mat;
uniform mat4 u_vp; uniform vec3 u_eye;
${UNI}
#ifdef SHADOW
uniform mat4 u_shadowVP; out vec3 v_sh;
#endif
out vec3 v_n; out vec2 v_uv; out vec4 v_col; flat out vec4 v_mat; out float v_fog;
#if defined(NORMALMAP) || defined(SEA) || defined(GND)
out vec3 v_view;
#endif
#ifdef GLASS
out vec3 v_refl; out float v_fr;
#endif
#ifdef PLAIN
out float v_spec;
#endif
${SKYFN}
void main() {
    vec3 pos = a_pos;
#ifdef CUT
    if (a_mat.w > 1.5 && a_mat.w < 3.5) {    // palm fronds (2: the tip moves, the base holds) and leaf cards (3) in the wind: a sway
        float k = a_mat.w < 2.5 ? a_uv.x * a_uv.x : 0.3;   // that leans with the gusts and a flutter running along the frond
        float ph = dot(a_pos.xz, vec2(0.071, 0.053)), gust = u_wind * (0.6 + 0.4 * sin(u_time * 0.55 + ph * 0.3));
        pos += (vec3(u_windDir.x, -0.15, u_windDir.y) * gust * 0.55 + vec3(sin(u_time * 2.3 + ph), 0.5 * sin(u_time * 3.1 + ph * 1.3), cos(u_time * 2.7 + ph)) * (0.03 + 0.13 * u_wind)) * k;
    }
#endif
    vec3 view = u_eye - pos; float d = length(view); vec3 V = view / max(d, 0.01);
    v_n = a_nrm; v_uv = a_uv; v_col = a_col; v_mat = a_mat;
    v_fog = 1.0 - exp(-d * u_fogDen);
#if defined(NORMALMAP) || defined(SEA) || defined(GND)
    v_view = view;
#endif
#ifdef GLASS
    vec3 R = reflect(-V, a_nrm);
    float nv = clamp(dot(a_nrm, V), 0.0, 1.0), q = 1.0 - nv, q2 = q * q;
    v_fr = 0.75 * q2 * q2;
    float s = max(dot(R, u_sunDir), 0.0), s2 = s * s, s4 = s2 * s2, s16 = s4 * s4; s16 *= s16;
    v_refl = skyColor(R) * 0.55 + u_sunCol * s16 * s16 * s16 * 1.5 * (1.0 - u_night);
#endif
#ifdef PLAIN
    vec3 H = normalize(u_sunDir + V);
    float nh = max(dot(a_nrm, H), 0.0), n2 = nh * nh, n4 = n2 * n2, n8 = n4 * n4, n32 = n8 * n8; n32 *= n32;
    float k = a_mat.y;
    v_spec = (abs(k - 2.0) < 0.5 ? 0.25 * n32 * n32 : abs(k - 9.0) < 0.5 ? 0.18 * n32 : 0.0) * max(dot(a_nrm, u_sunDir), 0.0);
#endif
#ifdef SHADOW
    vec4 sp = u_shadowVP * vec4(pos + a_nrm * 0.12, 1.0); v_sh = sp.xyz * 0.5 + 0.5;
#endif
    gl_Position = u_vp * vec4(pos, 1.0);
}`;

// (0.78.0 the Console level, src/engine/post.js) the sun's shadow from three maps, each with a soft rim (9 reads): the block round him, the city out to
// ~240 m (u_shF: from the first map's places to this one's), and what moves near him, cars and people, drawn anew every frame (u_shD). u_shP: a point's size in each
const SUN_HDR = `
uniform sampler2DShadow u_shadow, u_shFar, u_shDyn; uniform highp mat4 u_shF, u_shD; uniform highp vec3 u_shP; in highp vec3 v_sh;
float ring(sampler2DShadow m, highp vec3 q, highp float px) {
    float s = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += textureLod(m, vec3(q.xy + vec2(float(i), float(j)) * px, q.z), 0.0);
    return s / 9.0;
}
float rim(highp vec3 q) { highp vec2 b = abs(q.xy - 0.5); return max(b.x, b.y); }
float sunShadow() {
    float e = rim(v_sh), s = 1.0;
    if (e > 0.42 && u_shP.y > 0.0) { highp vec3 q = (u_shF * vec4(v_sh, 1.0)).xyz; float f = rim(q); if (f < 0.5) s = mix(ring(u_shFar, q, u_shP.y), 1.0, smoothstep(0.4, 0.5, f)); }
    if (e < 0.5) s = mix(ring(u_shadow, v_sh, u_shP.x), s, smoothstep(0.42, 0.5, e));
    if (u_shP.z > 0.0 && s > 0.0) { highp vec3 q = (u_shD * vec4(v_sh, 1.0)).xyz; float f = rim(q); if (f < 0.5) s = min(s, mix(ring(u_shDyn, q, u_shP.z), 1.0, smoothstep(0.4, 0.5, f))); }
    return s;
}
`;
const FS_HEAD = `
precision mediump float; precision mediump sampler2DArray; precision mediump sampler2DShadow;
uniform sampler2DArray u_alb, u_nrm;
#if defined(SHADOW) && defined(HDR)
${SUN_HDR}
#elif defined(SHADOW)
uniform sampler2DShadow u_shadow; in vec3 v_sh;
#ifdef V74
float sunShadow() { return (v_sh.x > 0.0 && v_sh.x < 1.0 && v_sh.y > 0.0 && v_sh.y < 1.0) ? texture(u_shadow, v_sh) : 1.0; }
#else
float sunShadow() { return (v_sh.x > 0.0 && v_sh.x < 1.0 && v_sh.y > 0.0 && v_sh.y < 1.0) ? textureLod(u_shadow, v_sh, 0.0) : 1.0; }
#endif
#else
float sunShadow() { return 1.0; }
#endif
in vec3 v_n; in highp vec2 v_uv; in vec4 v_col; flat in vec4 v_mat; in float v_fog;
#if defined(NORMALMAP) || defined(SEA) || defined(GND)
in vec3 v_view;
#endif
out vec4 o;
${UNI}${TONE}
float sunLit = 0.0; bool sunRead = false;            // (1 in the sun, 0 in shadow or turned away from it; the shadow map read once at most)
void shadeRead() { if (!sunRead) { sunLit = sunShadow(); sunRead = true; } }
vec3 lightIt(vec3 albedo, vec3 N) {                  // the sun (with its shadow), the sky and the ground's bounce
    float nl = dot(N, u_sunDir);
#ifdef V74
    sunLit = sunShadow();
#else
    if (nl > 0.0) shadeRead();              // (0.75.0: a face turned away from the sun never reads the shadow map; textureLod: no derivatives, so the chip can really skip it)
#endif
    vec3 c = albedo * albedo * (u_sunCol * max(nl, 0.0) * sunLit + mix(u_gndCol, u_skyCol, N.y * 0.5 + 0.5) * v_col.a);
    if (u_wet > 0.01) { float up = max(N.y, 0.0); up *= up * up; c = c * (1.0 - u_wet * 0.4 * up) + u_horizon * (u_wet * 0.16 * up); }   // wet: darker, a grey sheen
    return c;
}
void finish(vec3 c) { o = vec4(tonemap(mix(c, u_fogCol, v_fog)), 1.0); }
`;

// photo materials (kind 0) and walls with windows drawn by the shader (kind 7)
export const TEX_FS = FS_HEAD + `
float hash1(highp float n) { highp float s = sin(n * 12.9898) * 43758.5453; return fract(s); }   // (0.47.0: highp: in 16-bit mediump the product's fract was 0)
#ifdef WALL
// (0.76.0) a wall's windows drawn per pixel, no triangles: side and back walls, and every wall far away. uv: one bay = 1.75, one floor
// = 1.55, floor 1 = the first above the ground floor (src/world/facade.js winwall). v_mat.z: shutters' and frames' colour + a seed;
// v_mat.w: floors + 32 a street front + 64 shops + 128 a stone ground floor. Near him the glass lies 22 cm behind the wall (the
// opening's sides show as he walks by), with a frame, a sill and shutters; far away what is thinner than a pixel melts into its mean
vec3 wallWindows(inout vec3 albedo) {
    highp vec2 g = vec2(v_uv.x * 0.571429, v_uv.y * 0.645161), c = floor(g);
    vec2 f = g - c, pr = vec2(fwidth(g.x), fwidth(g.y)), pw = clamp(pr, 0.0005, 1.0);
    float ex = v_mat.w, stone = step(127.5, ex); ex -= 128.0 * stone; float shop = step(63.5, ex); ex -= 64.0 * shop;
    float front = step(31.5, ex), nf = ex - 32.0 * front, wide = shop * (1.0 - front);         // (wide: a front of bands of glass; its shops are in the stone's bit)
    front = max(front, wide); shop = mix(shop, stone, wide); stone *= 1.0 - wide;
    float code = mod(v_mat.z, 15.0), si = floor(code / 3.0 + 0.01), fi = code - si * 3.0;
    float r = hash1(c.x * 7.0 + c.y * 131.0 + v_mat.z * 0.38), r2 = hash1(c.x * 3.1 + c.y * 17.0 + v_mat.z), r3 = fract(r * 7.31 + r2 * 3.17);
    if (v_mat.z > 254.5) {                                                                      // (0.82.0) a curtain wall from afar (GLASS_FS has the near one): panes with the sky in them, with the stone's bit white bands between the floors
        float bd = stone * clamp((0.42 - f.y) / pw.y + 0.5, 0.0, 1.0), on = step(fract(r * 5.7), u_litRatio * 0.7) * u_night * (1.0 - bd); vec3 gl = albedo * (0.5 + 0.12 * r) + u_horizon * albedo * 0.35;
        albedo = mix(gl, vec3(0.88, 0.88, 0.86), bd); return on * vec3(0.95, 0.72, 0.45) * 0.4;
    }
    float near = 1.0 - smoothstep(0.012, 0.035, max(pw.x, pw.y)), away = smoothstep(0.3, 0.9, max(pr.x, pr.y));                              // (the thin things: from ~20 m on they fade)
    vec3 frame = fi < 0.5 ? vec3(0.92, 0.91, 0.89) : fi < 1.5 ? vec3(0.36, 0.25, 0.17) : vec3(0.16, 0.17, 0.19);
    float gy = (g.y - 1.0) * 3.1 + 4.3;                                                         // metres above the ground floor's foot
    vec3 emit = vec3(0.0);
    if (gy < 4.3) {                                                                             // ---- the ground floor
        if (front > 0.5) {
            albedo *= mix(vec3(1.0), vec3(0.66, 0.58, 0.5), stone);
            float bay = clamp((f.x - 0.1) / pw.x + 0.5, 0.0, 1.0) * clamp((0.9 - f.x) / pw.x + 0.5, 0.0, 1.0);
            if (shop > 0.5) {
                float roll = step(r, 0.2), win = bay * step(0.4, gy) * step(gy, 3.05), sg = bay * step(3.05, gy) * step(gy, 3.8), b = bay * step(3.22, gy) * step(gy, 3.63) * step(0.14, f.x) * step(f.x, 0.86);
                vec3 tint = vec3(0.45 + 0.3 * r2, 0.42 + 0.3 * r3, 0.4 + 0.25 * fract(r2 * 9.0));
                vec3 sign = r3 < 0.2 ? vec3(1.0, 0.8, 0.47) : r3 < 0.4 ? vec3(0.5, 0.86, 1.0) : r3 < 0.6 ? vec3(1.0, 0.47, 0.63) : r3 < 0.8 ? vec3(0.63, 1.0, 0.67) : vec3(1.0, 0.94, 0.78);
                albedo = mix(albedo, mix(tint * 0.45, vec3(0.62), roll), win); albedo = mix(albedo, vec3(0.1), sg); albedo = mix(albedo, sign * 0.55, b);
                emit = (win * (1.0 - roll) * vec3(1.0, 0.85, 0.65) * 0.5 * step(0.25, r2) + sign * sign * b * 0.8) * u_night;
            } else {
                float w = step(0.32, f.x) * step(f.x, 0.68) * step(1.1, gy) * step(gy, 3.0);
                vec2 gq = vec2((f.x - 0.32) / 0.36, (gy - 1.1) / 1.9); float gb = near * w * clamp(step(gq.x, 0.07) + step(0.93, gq.x) + step(gq.y, 0.05) + step(0.95, gq.y) + step(abs(gq.x - 0.5), 0.03), 0.0, 1.0);   // (0.80.0: its frame and its iron bars)
                float bars = near * w * clamp(step(0.84, fract(gq.x * 8.0)) + step(0.9, fract(gq.y * 4.0)), 0.0, 1.0);
                albedo = mix(albedo, vec3(0.09, 0.1, 0.12) + u_horizon * 0.08, w); albedo = mix(albedo, frame, gb); albedo = mix(albedo, vec3(0.06, 0.06, 0.065), bars); emit = w * step(r, u_litRatio) * u_night * vec3(1.0, 0.66, 0.36) * 0.6;
            }
        } else albedo *= 0.82 + 0.18 * smoothstep(-0.4, 1.8, gy);                              // (a side wall's foot: dirtier)
        return emit;
    }
    if (c.y > nf - 0.5) return emit;                                                            // the parapet
    vec2 lo = vec2(0.312, 0.274), hi = vec2(0.688, 0.774);
    lo.x -= 0.25 * wide; hi.x += 0.25 * wide;
    if (front < 0.5) {                                                                          // a side wall: some bays are blank, some a bathroom's small window
        if (r3 < 0.2) return emit;
        if (r3 < 0.36) { lo = vec2(0.42, 0.52); hi = vec2(0.58, 0.774); }
    }
    vec2 q = f; float rev = 0.0;
#ifdef NORMALMAP
    highp vec3 vw = v_view; highp float vd = length(vw);
    if (vd < 45.0) {                                                                            // the glass set in: where the eye's ray meets it
        float vn = max(dot(v_view, v_n), 0.03 * vd);
        q = f - vec2(dot(v_view.xz, vec2(-v_n.z, v_n.x)) / 3.6, v_view.y / 3.1) * (0.22 * (1.0 - smoothstep(30.0, 45.0, vd)) / vn);
    }
#endif
    vec2 a = clamp((f - lo) / pw + 0.5, 0.0, 1.0) * clamp((hi - f) / pw + 0.5, 0.0, 1.0); float open = mix(a.x * a.y, 0.19, away);                   // (windows smaller than a pixel: their share, no sparkle)
    float st = hash1(c.x * 5.3 + c.y * 29.0 + v_mat.z * 1.7), hw = (hi.x - lo.x) * 0.5, small = step(hw, 0.1);
    vec3 shut = si < 0.5 ? vec3(0.25, 0.45, 0.59) : si < 1.5 ? vec3(0.27, 0.47, 0.36) : si < 2.5 ? vec3(0.8, 0.79, 0.76) : si < 3.5 ? vec3(0.26, 0.165, 0.115) : vec3(0.2, 0.35, 0.47);
    float slat = 1.0 - near * 0.35 * step(0.62, fract(f.y * 38.0));
    // glass: a dark room, curtains, the sky; its frame and bars
    vec2 w = clamp((q - lo) / (hi - lo), 0.0, 1.0); vec2 e = step(lo, q) * step(q, hi); rev = 1.0 - e.x * e.y;
    float bar = clamp(step(w.x, 0.08) + step(0.92, w.x) + step(w.y, 0.07) + step(0.93, w.y) + (step(abs(w.x - 0.5), 0.028) + step(abs(w.y - 0.7), 0.018)) * (1.0 - small), 0.0, 1.0);
    float cur = step(0.5, r2) * (step(w.x, 0.26) + step(0.74, w.x));
    vec3 room = mix(vec3(0.07, 0.08, 0.1) + u_horizon * (0.08 + 0.1 * w.y), vec3(0.55, 0.52, 0.47), cur * 0.6);
    vec3 pane = mix(mix(room, frame, 0.24), mix(room, frame, bar), near);
    // closed (or half closed) shutters lie in the opening
    float closed = (1.0 - small) * (1.0 - wide) * (step(0.5, st) * step(st, 0.68) + step(0.68, st) * step(st, 0.8) * step(f.x, 0.5));
    vec3 hole = mix(mix(pane, albedo * (0.42 + 0.3 * step(q.y, lo.y)), rev), shut * slat * (1.0 - near * 0.6 * step(abs(f.x - 0.5), 0.006)), closed);
    // open shutters folded on the wall, the sill and its shade
    float dx = abs(f.x - 0.5) - hw, sidep = step(0.0, dx) * step(dx, hw) * a.y * (1.0 - small);
    sidep *= step(st, 0.5) + (step(0.68, st) * step(st, 0.8) * step(0.5, f.x)); sidep *= (1.0 - away) * (1.0 - wide);
    float sx = step(lo.x - 0.03, f.x) * step(f.x, hi.x + 0.03), sill = sx * step(lo.y - 0.035, f.y) * step(f.y, lo.y) * near, shade = sx * step(lo.y - 0.075, f.y) * step(f.y, lo.y - 0.035) * near;
    albedo *= 1.0 - 0.25 * shade;
    albedo = mix(albedo, vec3(0.86, 0.85, 0.82), sill * (1.0 - sidep));
    albedo = mix(albedo, shut * slat, sidep);
    albedo = mix(albedo, hole, open);
    float lit = step(r, u_litRatio) * u_night * open * (1.0 - rev) * (1.0 - closed) * (1.0 - bar * near);
    return lit * mix(vec3(1.0, 0.62, 0.3), vec3(0.6, 0.7, 0.95), step(0.88, r2)) * (0.45 + 0.6 * r2);
}
#endif
#ifdef GND
// (0.76.0) the sand that runs down into the sea (src/world/shore.js): v_col.r = the way down, 0.5 at the still water's edge. Waves run up
// and draw back; what they reached stays dark and wet. The sines' periods fit 64 m: nothing breaks from one piece of ground to the next
// thin water on the sand looks more and more like the sea (the same sum as SEA_FS, for a flat sea) and is it exactly where the sea's own surface begins
vec3 shoreSea = vec3(0.0); float shoreK = 0.0;
vec3 shoreSand(vec3 tex) {
    vec3 dry = vec3(0.933, 0.878, 0.769) * tex;
    float u = v_col.r; highp vec2 p = v_uv * 0.687223;
    float a = sin(p.x * 2.0 + 1.0) + sin(p.y * 3.0 + p.x), n = sin(p.x * 23.0 + sin(p.y * 17.0) * 1.6) * sin(p.y * 29.0 + sin(p.x * 13.0) * 1.4);
    highp float t = u_time * 0.62; float run = 0.432 - 0.045 * sin(t + a * 1.3) - 0.014 * sin(t * 1.7 + p.y * 5.0) + 0.005 * n;
    float wet = smoothstep(0.3, 0.385, u + 0.012 * n + 0.014 * a), film = step(run, u), d = u - run;
    vec3 c = dry * mix(1.0, 0.6, wet) + u_horizon * 0.05 * wet;
    highp vec3 vw = v_view; highp float dv = length(vw); float vy = clamp(vw.y / dv, 0.0, 1.0), q = 1.0 - vy, q2 = q * q, fr = 0.025 + 0.62 * q2 * q2 * q;
    float al = max(mix(0.5, 1.0, smoothstep(3.0, 45.0, dv)), min(1.0, fr * 1.6));
    vec3 sea = mix(vec3(0.02, 0.105, 0.17) * (u_skyCol * 1.6 + u_sunCol * 0.06 * max(u_sunDir.y, 0.0)), mix(u_horizon, u_zenith, sqrt(vy)) * vec3(0.8, 0.9, 1.0), fr) + vec3(0.0, 0.05, 0.045) * (u_skyCol + 0.2) * (1.0 - al);
    float k = film * (1.0 - smoothstep(0.4985, 0.501, u)) * al * smoothstep(0.0, 1.0, d / max(0.5 - run, 0.01));
    c *= mix(1.0, 0.9, film);
    float m = sin(p.x * 71.0 + n * 2.0) * sin(p.y * 67.0 + sin(p.x * 41.0) * 1.7), fz = n * 0.55 + m * 0.45;      // (cells of ~1 m torn by cells of ~30 cm)
    float foam = film * (smoothstep(0.016, 0.006, d + 0.007 * m) * 0.85 + smoothstep(0.1, 0.0, d) * smoothstep(0.1 + d * 6.0, 0.4 + d * 6.0, fz) * 0.55);
    foam = min(foam, 0.9); shoreSea = sea; shoreK = k * (1.0 - foam);
    return mix(c, vec3(0.9, 0.93, 0.93), foam);
}
#endif
void main() {
    float layer = v_mat.x;
    vec3 N = v_n;
    vec3 tx = texture(u_alb, vec3(v_uv, layer)).rgb * 1.15, albedo = v_col.rgb * tx;
    // the streets' asphalt (0.8.0, owner: "cuts every 2-4 m, reduce them a lot"): its photo has cracks across it every few
    // metres; the dark lines are lifted toward the surface's own mean (a blurred sample), a quarter of them left
    // (0.76.0) two versions: WALL has the windows, GND the asphalt and the shore, so neither pays for the other's code
#ifdef WALL
    const float asp = 0.0;
#else
    float asp = step(abs(layer - 6.0), 0.5);
#endif
#ifdef WALL
#elif defined(V74)
    if (asp > 0.5) { vec3 m = v_col.rgb * texture(u_alb, vec3(v_uv, layer), 5.0).rgb * 1.15; albedo = mix(albedo, max(albedo, m * 0.94), 0.75); }
#else
    if (asp > 0.5) { vec3 m = v_col.rgb * textureLod(u_alb, vec3(v_uv, layer), 6.0).rgb * 1.15; albedo = mix(albedo, max(albedo, m * 0.94), 0.75); }   // (0.75.0: its blurred copy straight: one small read, only on asphalt)
#endif
#ifdef NORMALMAP
    float dist = length(v_view);
#ifdef V74
    if (dist < 55.0) {
        vec4 nt = texture(u_nrm, vec3(v_uv, layer));
#else
    // (0.75.0) the surface detail only shows where the sun lies on it (in the shade it changed a pixel by 2 levels of 255 at most):
    // the shadow map is asked first, and in the shade the normal map is never read
#ifdef GRAD
    highp vec2 gx = dFdx(v_uv), gy = dFdy(v_uv);         // (Direct3D can only skip a read that is given its slopes)
#endif
    if (dist < 55.0 && dot(N, u_sunDir) > -0.4) shadeRead();
    if (sunLit > 0.0) {
#ifdef GRAD
        vec4 nt = textureGrad(u_nrm, vec3(v_uv, layer), gx, gy);
#else
        vec4 nt = texture(u_nrm, vec3(v_uv, layer));
#endif
#endif
        vec2 nxy = (vec2(nt.r, nt.a) * 2.0 - 1.0) * (0.9 - dist * 0.0164) * (1.0 - asp * 0.65);
        vec3 T = abs(N.y) < 0.9 ? normalize(vec3(N.z, 0.0, -N.x)) : vec3(1.0, 0.0, 0.0);
        N = normalize(N + T * nxy.x + cross(N, T) * nxy.y);
    }
#endif
    vec3 emit = vec3(0.0);
#ifdef GND
    float under = 0.0;
    if (v_mat.y > 4.5) { albedo = shoreSand(tx); under = smoothstep(0.52, 0.94, v_col.r); emit = seaDepth() * under; albedo *= sqrt(1.0 - under); }
#endif
#ifdef WALL
    if (v_mat.y > 6.5) emit = wallWindows(albedo);
#endif
#ifdef V74
    if (abs(v_mat.y - 5.0) < 0.5) albedo = vec3(0.933, 0.878, 0.769) * tx;     // (the shore's sand: its corner colours are not a colour)
    if (v_mat.y > 6.5) {                     // windows drawn on the wall: uv in metres / 2, bays 3.5 m, floors 3.1 m
        highp vec2 g = vec2(v_uv.x * 0.5714, v_uv.y * 0.6452); highp vec2 c = floor(g); vec2 f = fract(g);   // (0.47.0: highp cell: the hash's argument)
        float win = step(0.3, f.x) * step(f.x, 0.7) * step(0.3, f.y) * step(f.y, 0.92) * step(1.0, c.y) * step(0.5, v_mat.w);
        float r = hash1(c.x * 7.0 + c.y * 131.0 + v_mat.z * 0.38);
        albedo = mix(albedo, vec3(0.07, 0.08, 0.1) + u_horizon * 0.1, win);
        float r2 = hash1(c.x * 3.1 + c.y * 17.0 + v_mat.z);                      // warm lamps, a few TVs, each its own brightness
        emit = win * step(r, u_litRatio) * u_night * mix(vec3(1.0, 0.62, 0.3), vec3(0.6, 0.7, 0.95), step(0.88, r2)) * (0.45 + 0.6 * r2);
    }
#endif
    vec3 c = lightIt(albedo, N) + emit;
    finish(c);
#ifdef GND
    if (shoreK > 0.0) { vec3 fl = tonemap(mix(shoreSea, u_fogCol, v_fog * 0.8)); o = vec4(mix(o.rgb, fl, shoreK), 1.0); }     // (mixed as the screen mixes the sea over the sand: after the tone curve)
#endif
}`;

// glass: frames and bars drawn from the UVs, the room behind (curtains, shop displays, lamps at night), the sky reflected
export const GLASS_FS = FS_HEAD + `
in vec3 v_refl; in float v_fr;
float glassFrame(vec2 q, float shop) {       // thick on house windows, thin on shop windows
    float fw = mix(0.075, 0.02, shop), tr = mix(0.72, 0.84, shop);
    return step(q.x, fw) + step(1.0 - fw, q.x) + step(q.y, fw * 1.3) + step(1.0 - fw * 1.3, q.y) + step(abs(q.x - 0.5), fw * 0.32) * (1.0 - shop) + step(abs(q.y - tr), fw * 0.28);
}
void main() {
    float rnd = v_mat.z / 255.0, shop = step(0.5, v_mat.w);
    if (v_mat.w > 1.5) {                     // (0.82.0) a curtain wall: its uv counts the panes; the sky in them in the glass's own colour, thin joints (thinner than a pixel: their share), some rooms lit at night
        highp vec2 pn = floor(v_uv); vec2 pq = v_uv - pn, pw = max(fwidth(v_uv), vec2(0.04)), pl = step(pq, pw) * 0.04 / pw; highp float ph = fract(sin(dot(mod(pn, 61.0), vec2(12.99, 78.23)) + rnd * 40.0) * 437.5);
        float on = step(float(ph), u_litRatio * 0.7) * u_night, j = min(pl.x + pl.y, 1.0);
        vec3 deep = v_col.rgb * (0.10 + 0.05 * float(ph)) + on * vec3(0.95, 0.72, 0.45) * (0.35 + 0.4 * float(fract(ph * 17.0)));
        vec3 c = mix(deep, v_refl * (0.35 + 1.05 * v_col.rgb), (0.5 + 0.5 * v_fr) * (1.0 - 0.6 * on) * (0.93 + 0.07 * float(fract(ph * 7.0))));
        finish(mix(c, lightIt(v_col.rgb * 0.45 + 0.1, v_n), j)); return;
    }
    if (glassFrame(v_uv, shop) > 0.5) { finish(lightIt(v_col.rgb, v_n)); return; }
    float lit = step(rnd, u_litRatio) * u_night, fr;
    vec3 lamp = mix(vec3(1.0, 0.68, 0.36), vec3(0.85, 0.9, 1.0), step(0.75, fract(rnd * 7.0)));
    vec3 room;
    if (shop > 0.5) {                        // a shop: a dim room, displays, ceiling lights
        float on = step(0.25, rnd);
        vec3 tint = vec3(0.5 + 0.5 * fract(rnd * 5.7), 0.45 + 0.4 * fract(rnd * 9.1), 0.4 + 0.4 * fract(rnd * 3.3));
        float kd = fract(rnd * 11.3), up = v_uv.y;                                          // (0.80.0: what kind of shop: goods on shelves, clothes, a cafe, an office or bank)
        if (kd < 0.34) {
        // (0.76.0) three shelves of goods: every thing its own height, width and colour, darker at the shelf above; a lamp strip on the ceiling
        float sy = (v_uv.y - 0.06) * 3.9, row = floor(sy), ly = fract(sy), cx = v_uv.x * (7.0 + row * 2.0) + rnd * 3.0, col = floor(cx), lx = abs(fract(cx) - 0.5) * 2.0;
        float h1 = fract(sin(col * 7.1 + row * 3.7 + rnd * 13.0) * 43.7), h2 = fract(h1 * 17.3), in3 = step(0.0, row) * step(row, 2.5);
        float item = in3 * step(0.09, ly) * step(ly, (0.42 + 0.42 * h1) * (1.0 - 0.18 * lx * lx * lx)) * step(lx, 0.62 + 0.3 * h2) * step(0.1, h2);
        vec3 goods = mix(tint, h2 < 0.35 ? vec3(0.62, 0.3, 0.24) : h2 < 0.6 ? vec3(0.24, 0.36, 0.46) : h2 < 0.8 ? vec3(0.66, 0.58, 0.42) : vec3(0.28, 0.4, 0.3), 0.6);
        room = mix(vec3(0.13, 0.12, 0.11) * (0.6 + 0.6 * v_uv.y), vec3(0.3, 0.23, 0.17), in3 * step(ly, 0.09));
        room = mix(room, goods * (0.62 - 0.22 * ly) * (1.0 - 0.35 * lx * lx), item);
        } else if (kd < 0.6) {                                                                // clothes on figures before a pale wall, folded piles behind them
            float cx = v_uv.x * 3.0 + rnd * 5.0, c = floor(cx), px = fract(cx) - 0.5, h1 = fract(sin(c * 7.1 + rnd * 13.0) * 43.7), h2 = fract(h1 * 17.3), y = (up - 0.1) / 0.66;
            float w = 0.2 - 0.065 * smoothstep(0.3, 0.6, y) + 0.09 * smoothstep(0.62, 0.84, y) - 0.17 * smoothstep(0.88, 1.0, y), leg = step(0.5, h2) * step(y, 0.46);
            float body = step(abs(px), mix(w, 0.145, leg)) * step(0.0, y) * step(y, 1.0) * (1.0 - leg * step(abs(px), 0.014));
            float head = step(length(vec2(px * 1.1, y - 1.1)), 0.085);
            vec3 cloth = mix(vec3(0.15 + 0.6 * h1, 0.16 + 0.35 * fract(h1 * 5.3), 0.18 + 0.5 * h2), tint, 0.25);
            room = mix(vec3(0.42, 0.4, 0.37), tint * 0.55, 0.35) * (0.55 + 0.35 * up); room *= 1.0 - 0.28 * step(abs(up - 0.52), 0.012) - 0.25 * step(up, 0.09);
            room = mix(room, mix(cloth, cloth * 0.35, leg) * (1.0 - 0.45 * px * px / (w * w + 0.002)) * 0.75, body); room = mix(room, vec3(0.62, 0.58, 0.53) * 0.8, head);
        } else if (kd < 0.82) {                                                               // a cafe: dark wood, a counter with bottles at the back, round lamps, chairs
            float cx = v_uv.x * 4.0 + rnd * 3.0, px = abs(fract(cx) - 0.5), bt = fract(v_uv.x * 19.0);
            room = mix(vec3(0.16, 0.115, 0.08), vec3(0.26, 0.19, 0.13), smoothstep(0.35, 0.9, up));
            room = mix(room, vec3(0.2 + 0.25 * fract(floor(v_uv.x * 19.0) * 0.37), 0.26, 0.17) * 0.8, step(0.52, up) * step(up, 0.6 + 0.04 * fract(floor(v_uv.x * 19.0) * 0.61)) * step(0.3, bt) * step(bt, 0.75));
            room = mix(room, vec3(0.32, 0.22, 0.14), step(0.4, up) * step(up, 0.45)); 
            float chair = step(up, 0.33) * (step(abs(px - 0.24), 0.025) + step(abs(up - 0.31), 0.02) * step(px, 0.26) + step(abs(up - 0.17), 0.012) * step(px, 0.26));
            room = mix(room, vec3(0.05, 0.04, 0.035), min(chair, 1.0));
            float ld = length(vec2((fract(v_uv.x * 3.0) - 0.5) * 1.1, (up - 0.75) * 1.6)); room += vec3(1.0, 0.72, 0.4) * (step(ld, 0.055) * 0.75 + 0.12 * smoothstep(0.42, 0.0, ld)) * on;
        } else {                                                                              // an office or a bank: a pale blind with a coloured band, two posters
            room = vec3(0.46, 0.48, 0.49) * (0.65 + 0.35 * up) * (1.0 - 0.1 * step(0.5, fract(up * 26.0)));
            room = mix(room, tint * 0.6, step(0.34, up) * step(up, 0.44));
            float pa = step(abs(abs(v_uv.x - 0.5) - 0.24), 0.11) * step(0.5, up) * step(up, 0.8); room = mix(room, mix(vec3(0.7), tint * vec3(0.4, 0.7, 1.0), step(0.6, fract(up * 5.0 + v_uv.x * 2.0))), pa);
        }
        room += on * vec3(1.0, 0.88, 0.7) * smoothstep(0.03, 0.0, abs(v_uv.y - 0.92)) * step(abs(fract(v_uv.x * 2.0) - 0.5), 0.36) * 0.5;
        room *= 0.35 + on * (0.25 + 0.9 * u_night);
        fr = 0.05 + 0.08 * (1.0 - v_uv.y);
    } else {                                 // a home: dark, curtains drawn to the sides on some, a lamp at night
        room = mix(vec3(0.025, 0.028, 0.034), vec3(0.07, 0.055, 0.045), rnd);
        float cur = step(0.55, rnd) * (step(v_uv.x, 0.24) + step(0.76, v_uv.x));
        room = mix(room, mix(vec3(0.75, 0.72, 0.66), vec3(0.62, 0.55, 0.45), fract(rnd * 13.0)) * (0.18 + lit * 1.2), cur);
        room += lit * lamp * (0.55 + 0.45 * v_uv.y) * (1.0 - cur * 0.5);
        fr = 0.07;
    }
    finish(mix(room, v_refl, (fr + v_fr) * (1.0 - lit * 0.7)));
}`;

// no texture: paint and metal (2), lights and signs (3), awnings (4), palm trunks (8), road paint (9), far ground (11)
export const PLAIN_FS = FS_HEAD + `
in float v_spec;
void main() {
    float k = v_mat.y; vec3 albedo = v_col.rgb, emit = vec3(0.0);
    if (abs(k - 3.0) < 0.5) { emit = v_col.rgb * v_col.rgb * (0.2 + 1.15 * u_night); albedo *= 0.3; }
    else if (abs(k - 4.0) < 0.5) albedo = mix(v_col.rgb, vec3(0.86, 0.83, 0.76), step(0.5, fract(v_uv.x * 1.4)));
    else if (abs(k - 8.0) < 0.5) albedo *= (0.84 + 0.16 * smoothstep(0.15, 0.6, abs(fract(v_uv.y * 2.8 + 0.08 * sin(v_uv.x * 25.13)) - 0.5) * 2.0)) * (0.94 + 0.06 * sin(v_uv.x * 62.8));
    else if (k > 10.5) albedo *= 0.9 + 0.1 * sin(v_uv.x * 3.0) * sin(v_uv.y * 2.0);
    vec3 c = lightIt(albedo, v_n);
    finish(c + u_sunCol * sunLit * v_spec + emit);
}`;

// the sea: the sky reflected through small waves, the sun's glitter
export const SEA_FS = FS_HEAD + SKYFN + `
void main() {
    vec3 V = normalize(v_view);
    highp vec2 w = v_uv * 6.0 + vec2(u_time * 0.07, u_time * 0.05), w2 = v_uv * 23.0 + vec2(u_time * 0.21, -u_time * 0.17);   // the swell; a chop the wind raises (0.47.0: highp: grows with play time)
    float A = 1.0 + u_wind * 1.4, C = u_wind * 0.05;
    // (0.76.0) three swells across each other, each bent by the one before (two along the axes drew a chessboard from above), and small
    // ripples near the eye
    float s1 = sin(dot(w, vec2(0.86, 0.5))), s2a = sin(dot(w, vec2(-0.65, 1.5)) + s1 * 1.3), s3 = sin(dot(w, vec2(1.9, -2.1)) + s2a * 1.1 + s1);
    float rd = 1.0 - smoothstep(8.0, 60.0, length(v_view)); highp vec2 w3 = v_uv * 151.0 + vec2(u_time * 0.9, u_time * 0.7);
    float r1 = sin(w3.x + s3 * 2.0), r2 = sin(w3.y * 1.3 - w3.x * 0.6 + r1 * 1.4);
    vec2 nn = (vec2(0.86, 0.5) * s1 * 0.055 + vec2(-0.4, 0.92) * s2a * 0.045 + vec2(0.67, -0.74) * s3 * 0.025) * A + vec2(sin(w2.x + w2.y * 0.6), cos(w2.y - w2.x * 0.4)) * C + vec2(r1, r2) * 0.028 * rd;
    vec3 n2 = normalize(vec3(nn.x, 1.0, nn.y));
    vec3 R = reflect(-V, n2);
    // the Strait's own deep blue shows out to the horizon (a calmer reflection than glass), lit by the sky, darker at night
    float q = 1.0 - max(dot(n2, V), 0.0), q2 = q * q, fr = 0.025 + 0.62 * q2 * q2 * q;
    // the sun: a faint sheen and, near the eye, sparks on the ripples (0.76.0: one smooth blotch)
    vec3 Rs = normalize(R + vec3(r1 * r2, 0.0, r2 * sin(w3.y * 2.1 + r1 * 1.7)) * 0.2 * rd);
    float s = max(dot(Rs, u_sunDir), 0.0), s2 = s * s, s4 = s2 * s2, s8 = s4 * s4, s32 = s8 * s8; s32 *= s32; float s96 = s32 * s32 * s32, s384 = s96 * s96; s384 *= s384;
    vec3 deep = vec3(0.02, 0.105, 0.17) * (u_skyCol * 1.6 + u_sunCol * 0.06 * max(u_sunDir.y, 0.0));
    vec3 c = mix(deep, skyColor(R) * vec3(0.8, 0.9, 1.0), fr) + u_sunCol * (s96 * mix(3.0, 0.18, rd) + s384 * 2.2 * rd) * (1.0 - u_night);
    if (u_wind > 0.3) {                      // whitecaps where the swell and the chop crest together
        float cap = smoothstep(0.82, 1.0, sin(w.x * 1.1 + w.y * 0.7) * 0.6 + sin(w2.x * 0.9 - w2.y * 1.2) * 0.4) * (u_wind - 0.3) * 1.4;
        c += (u_skyCol + u_sunCol * 0.12) * cap * 0.5;
    }
    float dv = length(v_view), fog = 1.0 - exp(-dv * u_fogDen);        // per pixel: the sea is one quad 9 km out (its corners' fog is ~1)
    // (0.39.0, owner: "the water a little transparent, so swimming is not one full blue") near the eye the water lets what is
    // under it show (his body, the boat's hull, the sand of the shallows), greener as it gets clearer; opaque far off and at
    // grazing angles (drawn after the people with blending: main.js render)
    float al = max(mix(0.5, 1.0, smoothstep(3.0, 45.0, dv)), min(1.0, fr * 1.6));
    c = mix(c + vec3(0.0, 0.05, 0.045) * (u_skyCol + 0.2), c, al);
    o = vec4(tonemap(mix(c, u_fogCol, fog * 0.8)), al);
}`;

// cut-outs: iron railings (extra 1) and palm fronds (extra 2), shaped by the UVs
// leaf clusters (extra 3): leaves on a 6 x 6 grid, each cell's leaf moved, sized and tilted by a hash of the cell's
// index (whole numbers from the card's small UVs and its flat seed: no interpolated value is hashed), in a ragged round card
export const CUT_FS = FS_HEAD + `
#ifdef HDR
#define LEAVES 10.0
#else
#define LEAVES 6.0
#endif
float leafHash(highp vec2 c) { highp float s = sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453; return fract(s); }   // (0.47.0: highp: in 16-bit mediump the product's fract was 0)
bool leafCut(vec2 uv, float seed) {
    vec2 d = uv - 0.5; float r = length(d);
    vec2 g = uv * LEAVES, c = floor(g), f = fract(g) - 0.5;
    float h = leafHash(c + seed), h2 = leafHash(c.yx + seed * 1.7);
    if (r > 0.5 - 0.12 * h) return true;
    vec2 q = f - (vec2(h, h2) - 0.5) * 0.5;
    float a = h * 6.2832, ca = cos(a), sa = sin(a);
    q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
    return (q.x * q.x) / 0.16 + (q.y * q.y) / 0.045 > 1.0 && h2 > 0.18;
}
void main() {
    vec3 col = v_col.rgb;
    if (v_mat.w < 1.5) { if (step(0.78, fract(v_uv.x * 9.0)) + step(0.9, v_uv.y) + step(v_uv.y, 0.06) < 0.5) discard; }
    else if (v_mat.w < 2.5) { float side = abs(v_uv.y - 0.5) * 2.0, width = (1.0 - v_uv.x * 0.85) * (0.35 + 0.65 * smoothstep(0.0, 0.15, v_uv.x));
           if (side > width || (side > 0.12 && step(0.45, fract(v_uv.x * 26.0 + side * 3.0)) < 0.5)) discard; }
    else if (v_mat.w < 3.5) { if (leafCut(v_uv, v_mat.z)) discard; col *= 0.86 + 0.28 * leafHash(floor(v_uv * LEAVES) + v_mat.z); }
    else {                                   // (0.76.0) foam lying on the sea (4): uv.x metres along the shore, uv.y 0 at the shore .. 1 out; lines
        highp float x = v_uv.x, y = v_uv.y, s1 = sin(x * 0.31) + 0.6 * sin(x * 0.83 + 1.7), s2 = 0.5 + 0.5 * sin(x * 0.57 + s1);   // that roll in, torn to lace
        highp float w = y * 14.0;                                                                                            // (metres out; the cells lie askew: no rows)
        float lace = sin(x * 3.1 + w * 1.7 + 1.6 * sin(w * 1.3 - x * 0.9)) * sin(w * 3.7 - x * 1.9 + 1.6 * sin(x * 2.3 + w * 0.7)), fine = sin(x * 11.0 - w * 5.0 + lace * 2.5) * sin(w * 13.0 + x * 6.1 + 1.5 * sin(x * 7.7));
        lace = lace * 0.55 + fine * 0.45;
        if (v_mat.z < 0.5) {
            highp float ph = y * 2.6 + u_time * 0.16 + s1 * 0.13; float k = fract(ph), th = (0.3 - 0.26 * y) * (0.35 + 0.75 * s2), q = k / max(th, 0.01);   // (q 0 at the wave's front .. 1 where its foam ends)
            if (q > 1.0 || y > 0.9 || k < 0.012 + 0.012 * fine || lace > 0.62 - 0.95 * q - 1.7 * smoothstep(0.13, 0.0, y + 0.02 * s1)) discard;   // (torn apart over the last metre: the strip ends in a straight line)
            col = mix(col, vec3(0.45, 0.62, 0.66), 0.75 * smoothstep(0.1, 0.9, q));
        } else if (y > 0.3 + 0.25 * s2 + 0.1 * sin(u_time * 0.8 + x * 0.4) || (y > 0.12 && lace > 0.1)) discard;              // a quay's foot: a thin restless line
    }
    finish(lightIt(col, v_n));
}`;

// the shadow map's pass: depth only (cut-outs still cut)
export const DEPTH_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=2) in vec2 a_uv; layout(location=4) in vec4 a_mat;
uniform mat4 u_vp; out vec2 v_uv; flat out float v_extra;
void main() {
    v_uv = a_uv; v_extra = a_mat.w; gl_Position = u_vp * vec4(a_pos, 1.0);
    if (a_mat.y < 0.5 && a_mat.w > 8.5) gl_Position = u_vp * vec4(a_pos.x, a_pos.y - 1.15, a_pos.z, 1.0);   // (0.83.0) a simple house's roof: under the real one inside its parapet (facade.js roof), or every roof lay in its own shadow
    float k = floor(a_mat.y + 0.5);                                 // road paint (9) and lamp bulbs (3) cast nothing worth a pixel:
    if (k == 9.0 || k == 3.0 || (k == 6.0 && a_mat.w > 3.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // outside the map, so the chip never shades them (0.76.0: nor the foam)
}`;
// (0.78.0) people into the shadow map of what moves (Console)
export const FLAT_FS = `
precision mediump float; out vec4 o; void main() { o = vec4(1.0); }`;
export const DEPTH_FS = `
precision mediump float; in vec2 v_uv; flat in float v_extra; out vec4 o;
void main() {
#ifdef ALPHA
    if (v_extra < 1.5) { if (step(0.78, fract(v_uv.x * 9.0)) + step(0.9, v_uv.y) + step(v_uv.y, 0.06) < 0.5) discard; }
    else if (v_extra < 2.5) { float side = abs(v_uv.y - 0.5) * 2.0; float width = (1.0 - v_uv.x * 0.85) * (0.35 + 0.65 * smoothstep(0.0, 0.15, v_uv.x)); if (side > width) discard; }
    else if (length(v_uv - 0.5) > 0.42) discard;                    // leaf clusters cast a round shadow
#endif
    o = vec4(1.0);
}`;

// the sky: a full-screen triangle behind everything (drawn last, only where nothing else is)
export const SKY_VS = `
precision highp float; uniform mat4 u_invVP; out vec3 v_dir;
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
    vec4 a = u_invVP * vec4(p, -1.0, 1.0), b = u_invVP * vec4(p, 1.0, 1.0);
    v_dir = b.xyz / b.w - a.xyz / a.w;
    gl_Position = vec4(p, 1.0, 1.0);
}`;
export const SKY_FS = `
precision mediump float; uniform sampler2D u_clouds; uniform float u_cover, u_veil; uniform highp vec2 u_cloudOff; in highp vec3 v_dir; out vec4 o;   // (0.47.0: highp: the cloud offset and the stars' cells)
${LIGHT}
void main() {
    vec3 d = normalize(v_dir);
    vec3 c = skyColor(d) + u_sunCol * pow(max(dot(d, u_sunDir), 0.0), 600.0) * 4.0 * (1.0 - u_night);
    if (d.y > 0.01) {                       // clouds on a high layer, drifting with the wind; cloudy: they close up and grey
        highp vec2 cp = d.xz / (d.y + 0.08) * 0.22 + u_cloudOff;   // (0.47.0: highp: the offset grows to 10)
        float n = texture(u_clouds, cp).r, cl = smoothstep(0.45 - 0.38 * u_cover, 0.85 - 0.3 * u_cover, n) * smoothstep(0.01, 0.25 - 0.15 * u_cover, d.y);
        vec3 cc = mix(u_horizon * 1.15 + u_sunCol * 0.25, vec3(0.08, 0.09, 0.12), u_night * 0.85);
        float thick = n * 0.55 + texture(u_clouds, cp * 2.3 + 0.37).r * 0.45;                    // overcast: grey undersides, darker where thick
        cc = mix(cc, u_horizon * (1.2 - thick) + u_sunCol * 0.06, u_cover * 0.85);
        c = mix(c, cc, cl * (0.85 + 0.13 * u_cover));
    }
    c = mix(c, u_fogCol, u_veil * (1.0 - 0.45 * smoothstep(0.0, 0.7, d.y)));   // the sea fog: the sky goes white
    if (u_night > 0.5) {                    // a few stars
        highp vec3 dh = normalize(v_dir); highp vec2 g = floor(dh.xz / max(dh.y, 0.05) * 160.0);   // (0.47.0: highp: in 16-bit mediump the cell's dot overflowed to Inf)
        highp float s = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
        c += step(0.9985, s) * (u_night - 0.5) * 2.0 * smoothstep(0.1, 0.4, d.y) * 1.5 * (1.0 - u_cover) * (1.0 - u_veil);   // (none through clouds or fog)
    }
    o = vec4(tonemap(c), 1.0);
}`;

// cars: one instanced mesh per body style; per instance: position + heading, paint colour, lights
export const CAR_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv;
layout(location=3) in vec4 a_col; layout(location=4) in vec4 a_mat;
layout(location=5) in vec4 i_pos; layout(location=6) in vec4 i_col; layout(location=7) in vec4 i_rot;
uniform mat4 u_vp; uniform vec3 u_eye;
#ifdef SHADOW
uniform mat4 u_shadowVP; out vec3 v_sh;
#endif
out vec3 v_n; out vec2 v_uv; out vec4 v_col; flat out vec4 v_mat; out vec3 v_view; flat out vec4 v_paint; out vec2 v_loc; out float v_lz;
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }   // the instance's rotation (a quaternion)
void main() {
    vec3 lp = a_pos, ln = a_nrm;
    float dl = mod(floor(i_col.a / 256.0 + 0.01), 4.0);           // (0.14.0) the damage level 0-3 (0.16.30: the accent above it): the body dented, more at its ends
    if (dl > 0.5 && (a_mat.y < 1.5 || a_mat.y > 17.5)) {          // (paint and glass; moved toward the middle, the same for every
        float w = sin(a_pos.x * 7.3 + a_pos.z * 3.1 + i_pos.w) * sin(a_pos.z * 5.7 - a_pos.y * 4.3) * sin(a_pos.y * 6.1 + a_pos.x * 2.9);   // vertex at a point: no cracks)
        float ends = 0.35 + smoothstep(0.45, 1.0, abs(a_pos.z) / 2.4);
        vec3 inw = normalize(vec3(a_pos.x, (a_pos.y - 0.75) * 0.6, a_pos.z * 0.35) + 1e-4);
        float dent = max(w - 0.15, 0.0) * 1.2;                    // (pockets, not a ripple all over)
        lp -= inw * dl * 0.05 * ends * dent;
        ln = normalize(ln + dl * 0.4 * ends * dent * vec3(sin(a_pos.z * 9.0 + a_pos.y * 5.0), sin(a_pos.x * 7.0 + a_pos.z * 4.0) * 0.6, cos(a_pos.y * 8.0 + a_pos.x * 6.0)));
    }
    vec3 p = qrot(i_rot, lp) + i_pos.xyz;
    v_n = qrot(i_rot, ln);
    v_uv = a_uv; v_col = a_col; v_mat = a_mat; v_view = u_eye - p; v_paint = i_col; v_loc = a_pos.xy; v_lz = a_pos.z;
#ifdef SHADOW
    vec4 sp = u_shadowVP * vec4(p + v_n * 0.08, 1.0); v_sh = sp.xyz * 0.5 + 0.5;
#endif
    gl_Position = u_vp * vec4(p, 1.0);
}`;
// i_col.a packs flags: + 1 lights on (night), + 2 the police livery, + 4 its light bar flashing (u_flash: the bar's phase), + 8 the taxi's band,
// (0.9.3) + 16 braking, + 32 reversing, + 64 high beam, + 128 his own car (its LED tail lights: segments, a sweep, the start-up),
// (0.14.0) + 256 x the damage level 0-3 (src/sim/wreck.js dentOf): dents (CAR_VS), a duller coat, at 3 the glass shattered
// car parts (a_mat.y): 0 paint, 1 glass, 2 chrome, 3 rubber / plastic, 4 head lights, 5 tail lights, 6 interior, 7 plate
export const CAR_FS = `
precision highp float; precision mediump sampler2DShadow;   // (0.17.4: highp: the TV's 16-bit mediump left the body's lighting NaN = flat white)
#if defined(SHADOW) && defined(HDR)
${SUN_HDR}
#elif defined(SHADOW)
uniform sampler2DShadow u_shadow; in vec3 v_sh;
#endif
in vec3 v_n; in vec2 v_uv; in vec4 v_col; flat in vec4 v_mat; in vec3 v_view; flat in vec4 v_paint; in vec2 v_loc; in float v_lz;
uniform float u_flash, u_myT, u_fpv, u_dbg, u_heli; uniform sampler2D u_photo;
// (0.44.1, owner: "the helicopter: keep it, just the colours: white with green and yellow stripes like the police car") a police
// helicopter (flag 2 on a helicopter's draw, u_heli 1 the police's own, 2 the light one he flies): white, a green band and a
// yellow line under it along the cabin, rising along the tail boom
vec3 heliLivery() {
    float y = v_loc.y, z = v_lz, y0 = u_heli > 1.5 ? 1.02 : 1.52, zb = u_heli > 1.5 ? -1.6 : -1.5, k = u_heli > 1.5 ? 0.2 : 0.1;
    float d = y - (y0 + max(0.0, zb - z) * k);
    if (d > 0.0 && d < 0.17) return vec3(0.0, 0.2, 0.08);
    if (d > -0.075 && d <= 0.0) return vec3(0.85, 0.6, 0.02);
    return vec3(0.86);
}   // (u_dbg 0.17.9: what the TV gets wrong, Developer tools > Car shader view + the bug report's self-test)
// (0.44.0, the owner's photos) the Sûreté Nationale's livery on a police car (flag 2; v_loc: x across, y up; v_lz: along, front +):
// a red band with a green line over both bumpers, rising to the wheel arches; a red and a green stripe slanting down each side
// twice; the shield with the star on the front doors; the Arabic name over SURETE NATIONALE in red on the rear doors; POLICE on
// the bonnet. A white saloon: dark Arabic; a black SUV: white. Letters from 3x5 bitmaps, no texture
const vec3 LV_RED = vec3(0.5, 0.012, 0.02), LV_GRN = vec3(0.0, 0.2, 0.08);   // (linear: the paint is squared)
float star5c(vec2 p, float r) {
    float d = 1e3;
    for (int k = 0; k < 5; k++) { float a0 = float(k) * 2.5133, a1 = float(k + 2) * 2.5133; vec2 A = r * vec2(sin(a0), cos(a0)), B = r * vec2(sin(a1), cos(a1)), pa = p - A, ba = B - A; d = min(d, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0))); }
    return d;
}
#ifndef LITE
const int LV_NAT[16] = int[16](29671, 31597, 23470, 31207, 9367, 31207, 0, 23549, 23530, 9367, 29847, 31599, 23549, 23530, 31012, 31207);
const int LV_POL[6] = int[6](18927, 31599, 31012, 29847, 31015, 31207);
float lvText(vec2 q, int n, bool nat) {                              // q: 0..1 along the word, 0..1 top down
    if (q.x < 0.0 || q.x >= 1.0 || q.y < 0.0 || q.y >= 1.0) return 0.0;
    float lx = q.x * float(n); int li = min(int(lx), n - 1), m = nat ? LV_NAT[li] : LV_POL[li];
    vec2 g = vec2(fract(lx) * 1.33 - 0.08, q.y); if (g.x < 0.0 || g.x >= 1.0) return 0.0;
    return float((m >> (int(g.y * 5.0) * 3 + 2 - int(g.x * 3.0))) & 1);
}
float lvArabic(vec2 q) {                                              // a line of Arabic script, read from afar: a baseline, letters rising, dots
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 0.0;
    if (q.x > 0.46 && q.x < 0.54) return 0.0;                         // (between the two words)
    float k = q.x * 9.0, j = floor(k), f = fract(k);
    if (abs(q.y - 0.74) < 0.1) return 1.0;                            // the baseline
    if (f < 0.16 && q.y > 0.04 && mod(j, 3.0) != 1.0) return 1.0;     // alif, lam: tall strokes
    if (mod(j, 3.0) == 1.0 && length(vec2((f - 0.5) * 1.6, q.y - 0.62)) < 0.2 && q.y < 0.7) return 1.0;   // a rounded letter on the line
    if (mod(j, 4.0) == 2.0 && length(vec2(f - 0.62, (q.y - 0.3) * 0.7)) < 0.09) return 1.0;            // dots
    return 0.0;
}
#endif
vec3 lvShield(vec2 p, vec3 base) {                                    // p: -1..1 across, -1 top to +1 the point
    float w = p.y < 0.2 ? 1.0 : 1.0 - pow(clamp((p.y - 0.2) / 0.8, 0.0, 1.0), 1.7);
    if (p.y < -1.0 || abs(p.x) > w) return base;
    if (min(p.y + 1.0, (w - abs(p.x)) * 1.4) < 0.12) return vec3(0.8, 0.62, 0.22);
    return star5c(vec2(p.x, -(p.y - 0.05)), 0.42) < 0.06 ? LV_GRN : LV_RED;
}
vec3 copLivery(vec3 base) {
    float x = v_loc.x, ax = abs(x), y = v_loc.y, z = v_lz; bool dark = dot(base, vec3(0.33)) < 0.15, side = ax > 0.7;
    if (y < 0.74) {                                                   // the bumpers' band: across the front and the back, up to the wheel arches
        float t = z > 0.0 ? z - 1.45 : -1.6 - z;
        if (t > 0.0) { float hb = 0.36 + max(0.0, 0.42 - t) * 0.55, d = y - hb; if (abs(d) < 0.065) return LV_RED; if (d >= 0.065 && d < 0.1) return LV_GRN; }
    }
    if (side && y > 0.2 && y < 0.88) {
        for (int k = 0; k < 2; k++) {                                 // the slanting stripes: behind the front wheel, at the end of the rear door
            float s = (k == 0 ? 1.28 : -1.3) - z - (y - 0.25) * 0.42;
            if (s > 0.0 && s < 0.17) return LV_RED; if (s > 0.23 && s < 0.29) return LV_GRN;
        }
        vec2 e = vec2((z - 0.6) / 0.075, (0.72 - y) / 0.1);           // the shield on the front door
        if (abs(e.x) < 1.0 && e.y > -1.0 && e.y < 1.0) { vec3 r = lvShield(vec2(e.x, e.y), base); if (r != base) return r; }
#ifndef LITE
        float uu = (x > 0.0 ? 0.22 - z : z + 1.18) / 1.4;               // the name on the rear door, read from either side
        if (y > 0.62 && y < 0.74 && lvArabic(vec2(1.0 - uu, (0.74 - y) / 0.12)) > 0.5) return dark ? vec3(0.92) : vec3(0.04, 0.045, 0.05);
        if (y > 0.51 && y < 0.585 && lvText(vec2(uu, (0.585 - y) / 0.075), 16, true) > 0.5) return LV_RED;
#endif
    }
#ifndef LITE
    if (!side && y > 0.7 && z > 1.4 && z < 1.98 && ax < 0.5) {        // the bonnet: الشرطة over POLICE, read from in front
        float u = (x + 0.42) / 0.84;
        if (z > 1.72 && z < 1.88 && lvText(vec2(u, (1.88 - z) / 0.16), 6, false) > 0.5) return LV_RED;
        if (z > 1.5 && z < 1.66 && abs(x) < 0.3 && lvArabic(vec2((0.3 - x) / 0.6, (1.66 - z) / 0.16)) > 0.5) return LV_RED;
    }
#endif
    return base;
}
out vec4 o;
${LIGHT}
void main() {
    int part = int(v_mat.y + 0.5);
    float fl = v_paint.a, lit = mod(fl, 2.0), cop = mod(floor(fl * 0.5 + 0.01), 2.0), bar = mod(floor(fl * 0.25 + 0.01), 2.0), taxi = mod(floor(fl * 0.125 + 0.01), 2.0);
    float brk = mod(floor(fl * 0.0625 + 0.01), 2.0), rev = mod(floor(fl * 0.03125 + 0.01), 2.0), hi = mod(floor(fl * 0.015625 + 0.01), 2.0), me = mod(floor(fl * 0.0078125 + 0.01), 2.0), dl = mod(floor(fl * 0.00390625 + 0.01), 4.0);
    float ai = floor(fl * 0.0009765625 + 0.01);   // (0.16.30) the C3's accent colour (roof, mirrors, fog lamps' rings): red, black, cyan, white, orange, yellow, blue, grey
#ifdef LITE
    vec3 accent = vec3(0.77, 0.055, 0.08);
#else
    vec3 accent = ai < 0.5 ? vec3(0.77, 0.055, 0.08) : ai < 1.5 ? vec3(0.09, 0.09, 0.1) : ai < 2.5 ? vec3(0.08, 0.62, 0.74) : ai < 3.5 ? vec3(0.93, 0.93, 0.92) : ai < 4.5 ? vec3(0.92, 0.4, 0.06) : ai < 5.5 ? vec3(0.93, 0.76, 0.1) : ai < 6.5 ? vec3(0.1, 0.26, 0.66) : vec3(0.56, 0.57, 0.59);
#endif
    vec3 N = normalize(v_n), V = normalize(v_view); float dist = length(v_view);
    float sh = 1.0;
#if defined(SHADOW) && defined(HDR)
    sh = sunShadow();
#elif defined(SHADOW)
    if (v_sh.x > 0.0 && v_sh.x < 1.0 && v_sh.y > 0.0 && v_sh.y < 1.0) sh = textureLod(u_shadow, v_sh, 0.0);
#endif
    vec3 R = reflect(-V, N), env = skyColor(R);
    float nv = clamp(dot(N, V), 0.0, 1.0), nl = clamp(dot(N, u_sunDir), 0.0, 1.0);   // (never over 1: pow(1 - nv, k) of a negative is NaN on Mali)   // (skyColor has no sun disc: cheap)
    vec3 H = normalize(u_sunDir + V); float nh = clamp(dot(N, H), 0.0, 1.0);
    vec3 amb = mix(u_gndCol, u_skyCol, N.y * 0.5 + 0.5) * v_col.a;
    vec3 c, vcol = v_col.rgb; float chm = 0.0, shaped = 0.0;
    if (part >= 18) {                       // (0.19.0) a window in its own outline (src/world/car.js): d metres inside the glass
        float d, r = part == 18 ? 0.09 : 0.12;
        if (part == 18) { float e = min(v_uv.x, v_uv.y), z = (v_col.r - 0.5) * 0.5;
            if (v_uv.x < r && v_uv.y < r) e = r - length(r - v_uv);
            d = (e < r && z < r) ? r - length(vec2(r - e, r - z)) : min(e, z); }
        else d = (v_uv.x < r && v_uv.y < r) ? r - length(r - v_uv) : min(v_uv.x, v_uv.y);
        if (d > 0.0) { part = 1; shaped = 1.0; }
        else if (d > (part == 18 ? -0.017 : -0.032)) { part = 3; vcol = vec3(0.025); }   // (the windscreen's frame wider: a thin one flickers)
        else part = 0;
    }
#ifndef LITE
    if (part == 15) {                       // (0.16.28) his C3's cabin: the piece found here (src/world/c3.js); then drawn as that piece
        float a = v_col.r, z = v_lz, s = min(a, 1.0 - a);   // (s: 0 at the waist .. 0.5 over the middle of the roof)
        part = 3; vcol = vec3(0.07);
        if (v_col.g > 0.5) { s = -1.0; part = 14; vcol = accent; }   // (0.16.35: the spoiler's lip, in the roof's colour)
        if (v_col.b > 0.5) { s = -1.0; part = 3; vcol = vec3(0.35, 0.03, 0.03); chm = 1.0; }   // (the third brake light in it)
        if (s < -0.5) {}
        else if (s > 0.359) {                                     // the top: windscreen, roof, rear window
            float u = (0.5 - s) / 0.14;                      // 0 in the middle .. 1 at the roof's edge
            if (z > 0.43) { part = (z < 0.93 && u < 0.93) ? 1 : 3; }
            else if (z > -1.47) { part = 14; vcol = accent; }
            else {                                           // the rear window in the tailgate: black seal, then the white paint round it, the roof's spoiler over it
                // (0.16.35, owner's photos of the real one: the glass a wide rounded shape, broader at the top, the bottom corners
                // well rounded, a black seal round it, the spoiler in the roof's colour above it, the tailgate's paint below)
                float ym = (-1.47 - z) * 1.37;               // metres down the glass from the roof's end (0 .. ~0.44)
                float hw = mix(0.545, 0.48, clamp((ym - 0.04) / 0.36, 0.0, 1.0)), rr = ym > 0.22 ? 0.12 : 0.05;
                vec2 gq = abs(vec2(v_loc.x, ym - 0.225)) - vec2(hw - rr, 0.175 - rr);
                float gd = length(max(gq, 0.0)) + min(max(gq.x, gq.y), 0.0) - rr;   // (the rounded shape's distance: < 0 inside)
                if (gd < 0.0) part = 1;
                else if (gd < 0.022) part = 3;
                else if (ym < 0.07) { part = 14; vcol = accent; }
                else part = 0;
            }
        } else {                                             // the sides: t 0 at the waist .. 1 at the roof's edge
            float t = s / 0.36, m = 0.03;                    // (m: the seals' width, ~1.2 cm in t)
            float zA = mix(0.88, 0.47, t), zC = mix(-1.1, -0.93, t) + 0.5 * max(0.0, t - 0.45) * max(0.0, t - 0.45);
            float g1 = min(min(zA - z, z + 0.2) * 2.5, (0.9 - t)), g2 = min(min(-0.34 - z, z - zC) * 2.5, (0.9 - t));   // (in each glass: > 0)
            float g = max(g1, g2);
            if (z < -1.47 || (z < zC - m && t < 0.96)) part = 0;        // the C-pillar and the quarter: the body's paint
            else if (g > m) part = 1;
            else if (z > 0.43 && t > 0.96) { part = 14; vcol = accent; }
        }
    }
#else
    if (part == 15) { part = 3; vcol = vec3(0.07); }
    if (part == 13 || part == 16) part = 0;
    if (u_fpv > 0.5 && v_lz < u_fpv - 10.0) discard;
#endif
#ifndef LITE
    if (u_fpv > 0.5 && (part == 1 || part == 9 || part == 6 || v_lz < u_fpv - 10.0)) discard;   // (0.19.0: from inside, only what is ahead of the windscreen's foot is drawn; the cabin round him is its own model, src/world/cockpit.js)
#else
#endif
    if (part == 17) {                       // (0.19.0) the cabin's trim and cloth: soft light through the windows from every side
        vec3 base = vcol * vcol;
        c = base * (mix(u_gndCol, u_skyCol, 0.62 + 0.3 * N.y) * v_col.a * 1.2 + u_sunCol * (0.07 + 0.13 * nl) * v_col.a + 0.012);
    
#ifndef LITE
} else if (part == 16) {                // (0.16.33) a dial's face: black, a chrome ring, lit ticks, the red zone on the rev counter
        float r = length(v_uv), an = atan(v_uv.x, v_uv.y), fa = (an + 2.356) / 4.712;
        float tk = abs(fract(fa * 10.0 + 0.5) - 0.5), tk2 = abs(fract(fa * 20.0 + 0.5) - 0.5);
        float lit = (fa > 0.0 && fa < 1.0) ? max(step(tk, 0.06) * step(0.7, r) * step(r, 0.86), step(tk2, 0.05) * step(0.78, r) * step(r, 0.86)) : 0.0;
        float redz = v_col.r > 0.5 && fa > 0.78 && fa < 1.0 && r > 0.7 && r < 0.88 ? 1.0 : 0.0;
        vec3 face = vec3(0.012, 0.013, 0.016) + vec3(0.02) * smoothstep(0.6, 0.0, r);
        c = mix(face, vec3(0.95, 0.93, 0.88), lit * (1.0 - redz)) + vec3(0.85, 0.08, 0.04) * redz * (0.6 + lit);
        c = mix(c, vec3(0.55, 0.56, 0.6) * (amb + 0.3) + env * 0.25, smoothstep(0.9, 0.94, r));   // the chrome ring
    
#endif
} else if (part == 0) {                 // paint with a clear coat: colour + sharp reflection, brighter at grazing angles
        vec3 base = v_paint.rgb * v_paint.rgb;
        if (taxi > 0.5 && v_loc.y > 0.7 && v_loc.y < 0.79) base = vec3(0.92, 0.62, 0.04);       // the taxi's yellow band
        if (cop > 0.5) base = u_heli > 0.5 ? heliLivery() : copLivery(base);                                                   // (0.44.0: the Sûreté Nationale's livery)
        float fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0), coat = 1.0 - dl * 0.18;   // (damaged: the coat scuffed, duller)
        c = base * (u_sunCol * nl * sh + amb) * (1.0 - fr) + env * (0.08 + fr * 0.9) * mix(1.0, 0.55, 1.0 - N.y * 0.5 - 0.5) * coat
          + u_sunCol * sh * (pow(nh, 180.0) * 3.0 * coat + pow(nh, 16.0) * 0.12);
    } else if (part == 1) {                 // glass: dark, reflective
        float fr = 0.12 + 0.88 * pow(1.0 - nv, 4.0);
        c = mix(vec3(0.015, 0.02, 0.025), env, fr) + u_sunCol * sh * pow(nh, 220.0) * 3.0;
        if (shaped > 0.5) c = mix(vec3(0.012, 0.018, 0.024), env, 0.09 + 0.75 * pow(1.0 - nv, 3.0)) + env * 0.07 * smoothstep(0.25, 1.0, sin(v_lz * 3.4 + v_loc.y * 6.5)) + u_sunCol * sh * pow(nh, 220.0) * 2.0;   // (tinted, a soft band of reflection across the pane)
        if (v_mat.y > 14.5 && shaped < 0.5) c = mix(vec3(0.01, 0.012, 0.016), mix(vec3(0.015, 0.02, 0.025), env, fr), 0.26 + 0.6 * pow(1.0 - nv, 3.0)) + u_sunCol * sh * pow(nh, 900.0) * 0.9;   // (a flat pane: the sun only as a small glint, not the whole window)   // (his C3: tinted, the sky in it only at a slant)
        if (dl > 2.5) {                     // (0.14.0) shattered: a web of cracks catching the light, the panes clouded
            vec2 q = vec2(v_lz + v_loc.x, v_loc.y) * 1.6, f = fract(q) - 0.5;   // (a web round an impact in each 60 cm cell:
            float r = max(length(f), 0.02), an = atan(f.y, f.x), cell = floor(q.x) * 1.7 + floor(q.y) * 2.3;   // floor of a varying: constant per cell)
            float rad = 1.0 - smoothstep(0.0, 0.012 / r + 0.02, abs(sin(an * 4.5 + cell)));
            float ring = (1.0 - smoothstep(0.0, 0.12, abs(sin(r * 24.0 + cell)))) * step(r, 0.32);
            float web = max(rad * step(r, 0.5), ring * 0.7);
            c = mix(c * 0.6 + vec3(0.04), vec3(0.7, 0.72, 0.74) * (amb + u_sunCol * sh * 0.5), web * 0.85 + 0.25 * max(0.0, 1.0 - r * 4.0));
        }
    } else if (part == 2) {                 // chrome
        c = env * 0.85 + u_sunCol * sh * pow(nh, 120.0) * 2.0;
    } else if (part == 4) {                 // head lights: glass over a reflector; on at night (traffic), as he set them (his car)
        float on = lit * max(u_night, me), k = on * (hi > 0.5 ? 5.5 : 3.0);
        vec3 lc = hi > 0.5 ? vec3(0.9, 0.95, 1.0) : vec3(1.0, 0.95, 0.85);
        c = mix(env * 0.85 + lc * (0.12 + 0.2 * (amb.g + nl * 0.3)), lc * k, min(on, 1.0)) + u_sunCol * sh * pow(nh, 160.0) * 2.0;
    } else if (part == 5) {                 // tail lights: running (with the head lights), brighter braking; the inner third white reversing
        float ax = abs(v_loc.x), on = lit * max(u_night, me);
        vec3 lc = vec3(0.9, 0.05, 0.03);
        float k = max(on * 1.1, brk * 3.6);
        if (me > 0.5) {                     // his car: LED segments, a slow sweep across them, the start-up fill from the middle out
            float seg = step(0.28, fract(ax * 26.0)), sweep = 0.5 + 0.5 * sin(u_time * 2.6 - ax * 11.0);
            float boot = clamp(u_myT * 1.6 - (ax - 0.4) * 3.0, 0.0, 1.0);
            k = max(on * (1.0 + 0.6 * sweep) * (0.45 + 0.55 * seg), brk * (4.2 + 1.6 * seg)) * boot + (1.0 - boot) * 0.05;
            lc = mix(vec3(1.0, 0.05, 0.03), vec3(1.0, 0.42, 0.2), seg * brk * 0.5);   // (braking: white-hot cores)
        }
        if (rev > 0.5 && ax < 0.57) { lc = vec3(1.0, 0.98, 0.92); k = 3.2; }
        c = mix(vec3(0.2, 0.006, 0.004) * (amb + u_sunCol * nl * sh) + env * 0.07 + lc * 0.025, lc * k, min(k, 1.0)) + u_sunCol * sh * pow(nh, 160.0) * 1.4;
    } else if (part == 8) {                 // the light bar's lenses: red (left) and blue (right), flashing in turn
        bool left = v_loc.x > 0.0;
        vec3 lc = left ? vec3(1.0, 0.06, 0.04) : vec3(0.08, 0.25, 1.0);
        float on = bar > 0.5 ? step(0.5, fract(u_flash + (left ? 0.0 : 0.5))) : 0.0;
        c = lc * (0.12 + on * 5.0) + env * 0.15 + u_sunCol * sh * pow(nh, 120.0);
    } else if (part == 9) {                 // tinted glass (a bottle): its colour, the sky at grazing angles, a sharp glint
        float fr = 0.08 + 0.92 * pow(1.0 - nv, 4.0);
        c = mix(v_col.rgb * v_col.rgb * (u_sunCol * nl * sh * 0.6 + amb * 0.8), env, fr) + u_sunCol * sh * pow(nh, 200.0) * 2.5;
    } else if (part == 11) {                // (0.10.4) his phone's screen: lit, a soft gradient down it, the sky's sheen on the glass
        vec3 a = v_col.rgb * v_col.rgb; float g = clamp(v_loc.y * 12.0 + 0.5, 0.0, 1.0);
        c = mix(a * 1.9 + 0.05, a * 0.55, g) + env * (0.03 + 0.25 * pow(1.0 - nv, 4.0));
    } else if (part == 12) {                // (0.16.27) cloth in the instance's colour (a hat, a strap): matte, a faint sheen
        vec3 base = v_paint.rgb * v_paint.rgb;
        c = base * (u_sunCol * nl * sh + amb) + u_sunCol * sh * 0.025 * pow(nh, 10.0);
    
#ifndef LITE
} else if (part == 13) {                // (0.16.28) his C3's scanned body. The photo only says what each place is: its paint becomes one even
        vec3 ph = texture(u_photo, v_uv).rgb;   // colour (the instance's, white) lit by the sun with a clear coat, its black trim one black;
        float L = dot(ph, vec3(0.3, 0.59, 0.11)), sat = max(ph.r, max(ph.g, ph.b)) - min(ph.r, min(ph.g, ph.b));   // the lamps and the grille stay as photographed
        bool keep = (v_lz > 1.72 && v_loc.y > 0.5 && v_loc.y < 0.98) || (v_lz < -1.75 && sat > 0.2);
        float blk = keep ? 0.0 : (1.0 - smoothstep(0.16, 0.26, L)) * (1.0 - smoothstep(0.12, 0.24, sat));
        float paint = keep ? smoothstep(0.52, 0.68, L) * (1.0 - smoothstep(0.08, 0.16, sat)) : (1.0 - blk) * (1.0 - smoothstep(0.1, 0.22, sat));   // (0.16.30: no grey band left from the photo: a dark body is even too)
        if (v_lz > 0.9 && v_lz < 1.1 && v_loc.y > 0.93 && abs(v_loc.x) < 0.72) { paint = 0.0; blk = 1.0; }   // (the black cowl under the windscreen)
        float liner = v_col.r;                                       // (the arches' liners: black, src/world/c3.js)
        float acz = 0.0;                                             // (0.16.30) the accent: the mirrors' shells, the fog lamps' rings
        if (abs(v_loc.x) > 0.845 && v_lz > 0.28 && v_lz < 0.7 && v_loc.y > 0.86 && v_loc.y < 1.16) acz = 1.0;
        vec2 fq = abs(vec2(abs(v_loc.x) - 0.665, v_loc.y - 0.39)) - vec2(0.095, 0.03);   // (the fog lamp's surround: a rounded box round the lamp,
        float fd = length(max(fq, 0.0)) - 0.05;                                            //  its dark plastic in the accent, the lens as photographed)
        if (v_lz > 1.66 && fd < 0.0 && L < 0.42) acz = 1.0;
        if (acz > 0.5) { paint = 1.0; blk = 0.0; }
        float fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
        vec3 pb = (acz > 0.5 ? accent * accent : v_paint.rgb * v_paint.rgb) * (0.94 + 0.06 * smoothstep(0.45, 0.9, L));   // (a faint trace of the panel lines)
        vec3 cp = pb * (u_sunCol * nl * sh + amb) * (1.0 - fr) + env * (0.035 + fr * 0.6) * mix(1.0, 0.6, 0.5 - N.y * 0.5)
          + u_sunCol * sh * (pow(nh, 160.0) * 1.8 + pow(nh, 18.0) * 0.06);
        vec3 cb = vec3(0.022) * (u_sunCol * nl * sh + amb) + env * (0.015 + fr * 0.2) + u_sunCol * sh * pow(nh, 30.0) * 0.05;
        vec3 a = ph * ph, cf = a * (u_sunCol * nl * sh * 0.55 + amb * 0.75 + 0.18) + env * fr * 0.3 + u_sunCol * sh * pow(nh, 150.0) * 1.2;
        c = mix(mix(cf, cb, blk), cp, paint * (1.0 - blk));
        c = mix(vec3(0.012) * (amb + u_sunCol * nl * sh), c, liner);
        float on = lit * max(u_night, me);
        if (v_lz < -1.72 && ph.r > 0.35 && ph.r > ph.g * 1.6) c = mix(c, vec3(0.9, 0.05, 0.03) * max(on * 1.1, brk * 3.6), min(1.0, max(on, brk)));   // the tail lights (red in the photo)
    
#endif
} else if (part == 14) {                // (0.16.28) gloss paint in the vertex colour (his C3's roof, red)
        vec3 base = cop > 0.5 && u_heli > 1.5 ? heliLivery() : vcol * vcol;   // (0.44.1: his helicopter in the police's colours)
        float fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
        c = base * (u_sunCol * nl * sh + amb * 0.8) * (1.0 - fr) + env * (0.018 + fr * 0.55)
          + u_sunCol * sh * (pow(nh, 200.0) * 2.4 + pow(nh, 20.0) * 0.05);   // (little sky in it: deep red, not pink)
    } else if (part == 10) {                // blued gun metal: dark, a soft sheen of the sky, a tight highlight
        float fr = 0.05 + 0.5 * pow(1.0 - nv, 4.0);
        c = v_col.rgb * v_col.rgb * (u_sunCol * nl * sh + amb) + env * fr * 0.35 + u_sunCol * sh * (pow(nh, 60.0) * 0.5 + pow(nh, 8.0) * 0.04);
    } else {                                // rubber, plastic, interior, plate
        vec3 base = vcol * vcol;
        c = base * (u_sunCol * nl * sh + amb) + u_sunCol * sh * 0.05 * pow(nh, 20.0);
    }
    if (chm > 0.5) c += vec3(1.0, 0.04, 0.03) * (brk * 3.2 + lit * max(u_night, me) * 0.25);   // (the third brake light lit)
    o = vec4(tonemap(fogged(c, dist)), 1.0);
    if (u_dbg > 0.5) {                      // (0.17.9) one ingredient shown as a colour: 1 normal, 2 N.V / N.L / N.H, 3 the sky reflected, 4 the paint, 5 part / material / shade,
        int m = int(u_dbg + 0.5);           // 6 the view direction, 7 the colour before tone mapping, 8 NaN / Inf / the normal's length, 9 the normal's length / distance
        o = m == 1 ? vec4(N * 0.5 + 0.5, 1.0) : m == 2 ? vec4(nv, nl, nh, 1.0) : m == 3 ? vec4(clamp(env, 0.0, 1.0), 1.0) : m == 4 ? vec4(v_paint.rgb, 1.0)
          : m == 5 ? vec4(float(part) / 16.0, v_mat.y / 16.0, v_col.a, 1.0) : m == 6 ? vec4(V * 0.5 + 0.5, 1.0) : m == 7 ? vec4(clamp(c, 0.0, 1.0), 1.0)
          : m == 8 ? vec4(any(isnan(c)) ? 1.0 : 0.0, any(isinf(c)) ? 1.0 : 0.0, clamp(length(v_n), 0.0, 1.0), 1.0) : vec4(clamp(length(v_n) * 0.5, 0.0, 1.0), clamp(dist / 20.0, 0.0, 1.0), clamp(length(v_loc) / 3.0, 0.0, 1.0), 1.0);
    }
}`;
export const CAR_DEPTH_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=5) in vec4 i_pos; layout(location=7) in vec4 i_rot; uniform mat4 u_vp;
void main() { vec3 v = a_pos; gl_Position = u_vp * vec4(v + 2.0 * cross(i_rot.xyz, cross(i_rot.xyz, v) + i_rot.w * v) + i_pos.xyz, 1.0); }`;

// soft round shadows under cars and the glow of street lamps on the ground at night (additive)
export const GLOW_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=2) in vec2 a_uv; layout(location=3) in vec4 a_col;
uniform mat4 u_vp; uniform vec3 u_eye; out vec2 v_uv; out vec4 v_col; out float v_d;
void main() { v_uv = a_uv; v_col = a_col; v_d = length(u_eye - a_pos); gl_Position = u_vp * vec4(a_pos, 1.0); }`;
export const GLOW_FS = `
precision mediump float; uniform float u_night, u_fogDen; in vec2 v_uv; in vec4 v_col; in float v_d; out vec4 o;
void main() {                                    // soft: bright near the lamp, a long gentle fall-off to nothing (alpha: how strong)
    float r2 = dot(v_uv, v_uv), d = max(1.0 - r2, 0.0);
#ifdef HDR
    d *= mix(1.0, smoothstep(90.0, 130.0, v_d), step(0.39, v_col.a));    // (0.78.0 Console: a pool on the ground only where the lamp itself no longer lights it, main.js conLamps)
#endif
    o = vec4(v_col.rgb * (d * d / (1.0 + 4.0 * r2)) * (v_col.a * 1.35) * u_night * exp(-v_d * u_fogDen), 1.0);
}`;

// soft shadows under cars (the cached sun shadow map has buildings only): a dark oval multiplied on the ground
export const BLOB_VS = `
precision highp float;
layout(location=0) in vec2 a_q; layout(location=5) in vec4 i_pos;
#ifdef GROUND
layout(location=6) in float i_gy;                // (0.9.7, people: the ground under them; he jumps, his shadow stays down)
#endif
uniform mat4 u_vp; uniform vec2 u_blob; out vec2 v_q;
void main() {
    float c = cos(i_pos.w), s = sin(i_pos.w); vec2 p = a_q * u_blob;
#ifdef GROUND
    vec3 o = vec3(i_pos.x, i_gy, i_pos.z);
#else
    vec3 o = i_pos.xyz;
#endif
    v_q = a_q; gl_Position = u_vp * vec4(vec3(c * p.x + s * p.y, 0.04, -s * p.x + c * p.y) + o, 1.0);
}`;
export const BLOB_FS = `
precision mediump float; uniform float u_strength; in vec2 v_q; out vec4 o;
void main() { float d = clamp(1.0 - dot(v_q, v_q), 0.0, 1.0); o = vec4(vec3(1.0 - u_strength * smoothstep(0.0, 0.6, d)), 1.0); }`;

// People (the crowd): skinned on the GPU from the baked animation texture (RGBA16I, one row per frame, 3 texels per bone =
// the bone's 3x4 matrix), two bones per vertex, two frames blended. The outfit is chosen per person and drawn per pixel
// from the rest pose (T-pose, facing +Z): how far along the arm (sleeves), along the leg (trousers, shorts, shoes), the
// collar and the waist, the face oval (headscarf). Each is a distance (m, > 0 = covered), so hems are straight lines.
// Clothes also move the vertex out by its offset (a smoothed, larger body made by tools/people.mjs).
// Person (instance): i_pos (x, y, z, heading), i_anim (first row, frame, frames, loops), colours RGBA8: i_skin (a = size),
// i_top (a = flags: 1 long sleeves, 2 shorts, 4 headscarf, 8 beard, 16 robe), i_bot (a = hairstyle 0..3), i_shoe, i_hair, i_scarf.
// Body lines (uniforms per body): u_b0 shoulder x, wrist x, hip y, ankle y; u_b1 collar y, waist y, shoe (leg units), neck z;
// u_b2 face centre y, front z, radius x, radius y; u_b3 leg axis x, z, half arm length, half leg length.
export const PEOPLE_VS = `
precision highp float; precision highp isampler2D;
layout(location=0) in vec3 a_pos; layout(location=1) in vec4 a_nrm; layout(location=2) in vec4 a_off;
layout(location=3) in vec2 a_uv; layout(location=4) in vec4 a_bone;
layout(location=5) in vec4 i_pos; layout(location=6) in vec4 i_anim; layout(location=7) in vec4 i_skin; layout(location=8) in vec4 i_top;
layout(location=9) in vec4 i_bot; layout(location=10) in vec4 i_shoe; layout(location=11) in vec4 i_hair; layout(location=12) in vec4 i_scarf;
layout(location=13) in vec3 a_cnrm; layout(location=14) in vec4 i_anim2;
uniform mat4 u_vp; uniform vec3 u_eye; uniform isampler2D u_anim; uniform vec4 u_b0, u_b1, u_b2, u_b3;
${UNI}
#ifdef SHADOW
uniform mat4 u_shadowVP; out vec3 v_sh;
#endif
out vec3 v_n; out vec2 v_uv; out vec4 v_col; flat out vec4 v_mat; out float v_fog;
out vec4 v_cov; flat out vec3 v_top, v_bot, v_shoe, v_scarf; out vec3 v_rp; flat out float v_glit; out vec3 v_g; flat out vec2 v_pat;
const vec4 QS = vec4(1.0 / 32767.0, 1.0 / 32767.0, 1.0 / 32767.0, 4.0 / 32767.0);
vec4 m0, m1, m2;
int s0, s1; float sf, sw;                       // a second clip blended in (i_anim2: row, frame, frames (< 0: loops), weight)
void fetch3(int x, int r0, int r1, float f) {
    m0 = mix(vec4(texelFetch(u_anim, ivec2(x, r0), 0)), vec4(texelFetch(u_anim, ivec2(x, r1), 0)), f) * QS;
    m1 = mix(vec4(texelFetch(u_anim, ivec2(x + 1, r0), 0)), vec4(texelFetch(u_anim, ivec2(x + 1, r1), 0)), f) * QS;
    m2 = mix(vec4(texelFetch(u_anim, ivec2(x + 2, r0), 0)), vec4(texelFetch(u_anim, ivec2(x + 2, r1), 0)), f) * QS;
}
void bone(float b, int r0, int r1, float f) {
    int x = int(b + 0.5) * 3;
    fetch3(x, r0, r1, f);
    if (sw > 0.001) { vec4 a0 = m0, a1 = m1, a2 = m2; fetch3(x, s0, s1, sf); m0 = mix(a0, m0, sw); m1 = mix(a1, m1, sw); m2 = mix(a2, m2, sw); }
}
void main() {
    int reg = int(a_off.w + 0.5), fl = int(i_top.a * 255.0 + 0.5), hs = int(i_bot.a * 255.0 + 0.5);
    bool scarf = (fl & 4) != 0, robe = (fl & 16) != 0;
    bool djl = robe && (fl & 64) != 0, hood = djl && (fl & 32) != 0;     // (0.14.0) a djellaba: its hood up over the head, or down on the back
    // (0.14.8, 18+ only: src/world/people.js) a fashion look in the scarf's fourth byte: 1 a crop top + jeans, 2 a sleeveless top + a mini
    // skirt, 3 a short sleeveless dress, 4 a crop top + shorts
    int sty = robe ? 0 : int(i_scarf.a * 255.0 + 0.5);
    // (0.16.27, the clothes shops: src/sim/clothes.js) 16 + top + 8 x bottom = what the garments are (the scarf's colour: their second
    // colour): tops 0 a T-shirt, 1 a shirt, 2 a polo, 3 stripes, 4 a hoodie, 5 an open jacket, 6 a track top; bottoms 0 plain, 1 jeans,
    // 2 track pants, 3 cargo
    int pt = 0, pb = 0; if (sty >= 16) { pt = (sty - 16) - ((sty - 16) / 8) * 8; pb = (sty - 16) / 8; sty = 0; }
    // (0.42.0) bottoms 8 + u = police unit u's uniform (src/sim/uniforms.js): gloves, a balaclava (6), a vest's bulk, knee pads (6)
    int uni = pb >= 8 ? pb - 8 : -1; bool glove = uni == 2 || uni == 3 || uni == 6 || uni == 7, vest = uni >= 4 && uni != 5 || uni == 5;
    float glit = sty >= 5 ? 1.0 : 0.0; if (sty >= 5) sty -= 3;           // (0.15.0, a club night: 5-7 = 2-4 in sequins that catch the light)
    bool crop = sty == 1 || sty == 4, bare = sty == 2 || sty == 3, skirt = sty == 2 || sty == 3;
    if (hood) scarf = true;
    if (uni == 6) scarf = true;
    vec3 p0 = a_pos, col = i_skin.rgb, nr = a_nrm.xyz;
    float kind = 0.0;
    vec4 cov = vec4(-1.0);                  // scarf, shoes, bottom, top
    // (0.14.0) the build (i_shoe.a: 0 as modelled, 1..255 thin..heavy): the trunk and hips wider and deeper, a belly, the legs
    // thicker about their axes, the arms out with the shoulders; one smooth change down the body (no seam at the hips)
    float sa = i_shoe.a * 255.0, g = sa < 0.5 ? 0.0 : (sa - 128.0) / 127.0;
    if (reg >= 2 && reg <= 5 && abs(g) > 0.01) {
        if (reg <= 3) p0.x += sign(p0.x) * g * 0.028 * clamp(abs(p0.x) / u_b0.x, 0.0, 1.0);
        else {
            float kt = 1.0 + g * (g > 0.0 ? 0.22 : 0.12), cz = u_b1.w - 0.06;
            vec3 tr = vec3(p0.x * kt, p0.y, cz + (p0.z - cz) * kt);
            if (g > 0.0) tr.z += g * 0.1 * exp(-pow((p0.y - u_b1.y - 0.04) / 0.15, 2.0)) * smoothstep(-0.03, 0.06, p0.z - cz);   // the belly
            vec2 ax = vec2(sign(p0.x) * u_b3.x, u_b3.y), lg = ax + (p0.xz - ax) * (1.0 + g * 0.18);
            float t = reg == 4 ? 1.0 : smoothstep(u_b0.z - 0.34, u_b0.z - 0.06, p0.y);
            p0 = mix(vec3(lg.x, p0.y, lg.y), tr, t);
        }
    }
    float loose = 1.0 + i_hair.a * 1.6;     // (0.14.0) the cut: 0 fitted .. 1 loose (the cloth stands further off the body)
    if (reg <= 5) {
        float armT = (abs(p0.x) - u_b0.x) / (u_b0.y - u_b0.x) * 2.0;
        float legT = (u_b0.z - p0.y) / (u_b0.z - u_b0.w) * 2.0;
        if (reg <= 1) {                     // head and neck: a headscarf leaves the face
            vec2 q = vec2(p0.x / u_b2.z, (p0.y - u_b2.x) / u_b2.w);
            float fz = max(0.0, (u_b2.y - p0.z) / 0.03), e = reg == 1 ? 4.0 : dot(q, q) + fz * fz;
            if (scarf) cov.x = uni == 6 ? 1.0 : (e - 1.0) * 0.05;
            if (uni == 6) cov.w = 1.0;                                  // (0.42.0 the balaclava runs into the collar: no skin at the seam)
            if (hood && cov.x > 0.0) {      // the hood: off the head, a soft point at the top behind
                float up = clamp((p0.y - u_b2.x) / (u_b2.w * 1.6), 0.0, 1.0), bk = clamp((u_b2.y - 0.04 - p0.z) / 0.14, 0.0, 1.0), tp = up * bk;
                p0 += nr * 0.013 * smoothstep(0.0, 0.03, cov.x); p0.y += 0.055 * tp * tp; p0.z -= 0.075 * tp * tp;
            }
        } else if (reg <= 3) {              // hands and arms: short or long sleeves (none: sleeveless)
            cov.w = bare ? -1.0 : ((glove ? 2.7 : (fl & 1) != 0 ? 1.88 : 0.62) - armT) * u_b3.z;
        } else if (reg == 4) {              // trunk: the collar (higher under a scarf), the waist
            float r = length(vec2(p0.x, (p0.z - u_b1.w) * 0.8));          // the neck opening: round, a little lower in front
            cov.w = scarf ? u_b1.x + 0.08 - p0.y : max(u_b1.x - max(0.0, p0.z - u_b1.w) * 0.5 - p0.y, r - u_b2.z * 1.1);
            cov.z = u_b1.y - p0.y;
            if (vest) { float vy = u_b1.x - p0.y, vb = u_b1.x - u_b1.y, m = smoothstep(0.04, 0.08, vy) * (1.0 - smoothstep(vb - 0.04, vb, vy)); p0 += nr * (uni == 4 ? 0.006 : uni == 6 ? 0.02 : 0.013) * m; }
            if (crop) cov.w = min(cov.w, p0.y - (u_b1.y + 0.1));                   // (the midriff bare between the top and the waistband)
            if (bare && p0.y > u_b1.x - 0.16) cov.w = min(cov.w, u_b0.x * 0.78 - abs(p0.x));   // (the shoulders bare: only up there)
            if ((djl && !hood) || pt == 4) {   // the hood down: a fold of cloth across the shoulders behind (a hoodie's too)
                float yb = (u_b1.x + 0.02 - p0.y) / 0.34, bz = clamp((u_b1.w - 0.07 - p0.z) / 0.07, 0.0, 1.0), hw = 0.19 * (1.0 - yb * 0.75);
                if (yb > 0.0 && yb < 1.0) p0.z -= 0.065 * sin(yb * 3.14159) * bz * (1.0 - smoothstep(hw - 0.05, hw, abs(p0.x)));   // (a pouch narrowing to a point)
            }
        } else {                            // legs and feet: trousers or shorts, shoes
            cov.z = skirt ? -1.0 : (((fl & 2) != 0 ? 1.0 : 1.94) - legT) * u_b3.w;
            cov.y = (legT - u_b1.z) * u_b3.w;
            if (uni == 6) { float kn = (u_b0.z + u_b0.w) * 0.5; p0 += nr * 0.014 * exp(-(p0.y - kn) * (p0.y - kn) * 500.0) * smoothstep(0.0, 0.03, p0.z - u_b3.y); }
            if (robe && legT < u_b1.z - 0.1) { vec2 ax = vec2(sign(p0.x) * u_b3.x, u_b3.y); p0.xz = ax + (p0.xz - ax) * 0.55; }
        }
        float w = smoothstep(-0.004, 0.02, max(max(cov.x, cov.y), max(cov.z, cov.w)));
        p0 += a_off.xyz * (0.0005 * w * loose);
        nr = normalize(mix(nr, a_cnrm, w));             // fabric: the smoothed surface's normal
    } else if (reg == 6) {                  // the robe (or, squeezed into its top part, a short skirt following the thighs)
        if (!robe && !skirt) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        if (skirt) { float hem = u_b0.z - (sty == 3 ? 0.26 : 0.2); p0.y = u_b1.y - (u_b1.y - p0.y) * (u_b1.y - hem) / (u_b1.y - u_b0.w); }
        cov.z = 1.0;
    } else {                                // hair, beard, eyebrows (hair colour), eyes
        bool hide = (reg <= 14 && (hs != reg - 11 || scarf)) || (reg == 15 && ((fl & 8) == 0 || uni == 6));
        if (hide) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        col = reg == 17 ? vec3(1.0) : i_hair.rgb; kind = 1.0;
    }
    vec4 p = vec4(p0, 1.0);
    float f0 = floor(i_anim.y), ff = i_anim.y - f0, f1 = f0 + 1.0;
    if (f1 >= i_anim.z) f1 = mod(i_anim.w, 4.0) > 0.5 ? 0.0 : i_anim.z - 1.0;
    int r0 = int(i_anim.x + f0 + 0.5), r1 = int(i_anim.x + f1 + 0.5);
    sw = i_anim2.w;
    if (sw > 0.001) {
        float n2 = abs(i_anim2.z), g0 = floor(i_anim2.y), g1 = g0 + 1.0; sf = i_anim2.y - g0;
        if (g1 >= n2) g1 = i_anim2.z < 0.0 ? 0.0 : n2 - 1.0;
        s0 = int(i_anim2.x + g0 + 0.5); s1 = int(i_anim2.x + g1 + 0.5);
    }
    float w0 = a_bone.z / 255.0, bx = a_bone.x, by = a_bone.y;
    if (skirt && reg == 6) { if (bx > 14.5 && bx < 15.5) bx = 14.0; if (by > 18.5 && by < 19.5) by = 18.0; }   // (calf -> thigh: KI 15 / 19 -> 14 / 18)
    bone(bx, r0, r1, ff);
    vec3 sp = vec3(dot(m0, p), dot(m1, p), dot(m2, p)) * w0;
    vec3 sn = vec3(dot(m0.xyz, nr), dot(m1.xyz, nr), dot(m2.xyz, nr)) * w0;
    if (w0 < 0.996) {
        bone(by, r0, r1, ff);
        float w1 = 1.0 - w0;
        sp += vec3(dot(m0, p), dot(m1, p), dot(m2, p)) * w1;
        sn += vec3(dot(m0.xyz, nr), dot(m1.xyz, nr), dot(m2.xyz, nr)) * w1;
    }
    float lk = floor(i_anim.w * 0.25);                  // a rider's lean (i_anim.w = loop + 4 x code): a roll about his forward axis
    if (lk > 0.5) { float l = lk * 0.001 - 1.5, cl = cos(l), sl = sin(l); sp = vec3(cl * sp.x - sl * sp.y, sl * sp.x + cl * sp.y, sp.z); sn = vec3(cl * sn.x - sl * sn.y, sl * sn.x + cl * sn.y, sn.z); }
    float sc = 0.9 + i_skin.a * 0.2, c = cos(i_pos.w), s = sin(i_pos.w);
    vec3 wp = vec3(c * sp.x + s * sp.z, sp.y, -s * sp.x + c * sp.z) * sc + i_pos.xyz;
    v_n = normalize(vec3(c * sn.x + s * sn.z, sn.y, -s * sn.x + c * sn.z));
    v_uv = a_uv; v_col = vec4(col, a_nrm.w); v_mat = vec4(a_bone.w, kind, float(reg), loose); v_cov = cov; v_rp = p0; v_glit = glit;
    v_top = i_top.rgb; v_bot = i_bot.rgb; v_shoe = i_shoe.rgb; v_scarf = hood ? i_top.rgb : i_scarf.rgb; v_pat = vec2(float(pt), float(pb));
    // where on the garment (rest pose, metres, small numbers): trunk x across, y down from the collar, z out from the neck's line;
    // arms how far along, y above the arm's line; legs out from the leg's axis (outer side +), how far down, z to the front
    v_g = reg == 4 ? vec3(p0.x, u_b1.x - p0.y, p0.z - u_b1.w) : reg <= 3 ? vec3(abs(p0.x) - u_b0.x, p0.y - (u_b1.x - 0.075), p0.z - u_b1.w)
        : vec3(abs(p0.x) - u_b3.x, u_b0.z - p0.y, p0.z - u_b3.y);
    v_fog = 1.0 - exp(-length(u_eye - wp) * u_fogDen);
#ifdef SHADOW
    vec4 shp = u_shadowVP * vec4(wp + v_n * 0.06, 1.0); v_sh = shp.xyz * 0.5 + 0.5;
#endif
    gl_Position = u_vp * vec4(wp, 1.0);
}`;
export const PEOPLE_FS = FS_HEAD + `
in vec4 v_cov; flat in vec3 v_top, v_bot, v_shoe, v_scarf; in vec3 v_rp; flat in float v_glit; in vec3 v_g; flat in vec2 v_pat;
uniform highp vec4 u_b0, u_b1, u_b3;
// (0.14.0) cloth is not paint: soft folds down the trouser legs (more on a loose cut) and creases behind the knees, at the
// elbows and above the belt; from the rest pose (v_rp: metres round the body, small numbers), no texture, no hash
float folds(int reg) {
    float lz = v_mat.w, f = 1.0;
    if (reg == 5) {                                                   // a trouser leg: round its axis, the knee
        vec2 d = vec2(abs(v_rp.x) - u_b3.x, v_rp.z - u_b3.y); float an = atan(d.y, d.x);
        float kn = (u_b0.z + u_b0.w) * 0.5, k = exp(-(v_rp.y - kn) * (v_rp.y - kn) * 260.0);
        f = 1.0 - (0.05 + 0.04 * lz) * (0.5 + 0.5 * sin(an * 5.0 + v_rp.y * 7.0)) - 0.12 * k * (0.5 + 0.5 * sin(v_rp.y * 120.0 + an * 2.0));
        f -= 0.06 * smoothstep(0.08, 0.0, v_rp.y - u_b0.w) * (0.5 + 0.5 * sin(an * 7.0));   // (bunched over the shoes)
    } else if (reg == 2 || reg == 3) {                                // a sleeve: the elbow (the T-pose: along x)
        float el = (u_b0.x + u_b0.y) * 0.5, ax = abs(v_rp.x), k = exp(-(ax - el) * (ax - el) * 300.0);
        f = 1.0 - 0.11 * k * (0.5 + 0.5 * sin(ax * 140.0 + v_rp.y * 30.0)) - 0.035 * lz * (0.5 + 0.5 * sin(v_rp.z * 40.0 + ax * 9.0));
    } else if (reg == 4) {                                            // the shirt above the belt, its sides
        float k = exp(-(v_rp.y - u_b1.y - 0.06) * (v_rp.y - u_b1.y - 0.06) * 180.0);
        f = 1.0 - (0.07 + 0.05 * lz) * k * (0.5 + 0.5 * sin(v_rp.x * 60.0 + v_rp.y * 25.0)) - 0.03 * lz * (0.5 + 0.5 * sin(v_rp.x * 18.0));
    }
    return f;
}
#ifndef LITE
// (0.42.0) a police unit's uniform (v_pat.y = 8 + unit; src/sim/uniforms.js): the red shoulder patch, the chest's metal badge,
// epaulettes, pockets, a tie, belts, the motorcycle squad's strap, vests (POLICE in letters from 3x5 bitmaps, reflective bands,
// pouches), gloves, knee pads. v_g / v_rp: where on the body (rest pose, metres); colours as bytes / 255
int uniOf() { int b = int(v_pat.y + 0.5); return b >= 8 ? b - 8 : -1; }
float glyph(int l, vec2 q) {
    if (q.x < 0.0 || q.x >= 1.0 || q.y < 0.0 || q.y >= 1.0) return 0.0;
    int m = l == 0 ? 18927 : l == 1 ? 31599 : l == 2 ? 31012 : l == 3 ? 29847 : l == 4 ? 31015 : 31207;   // P O L I C E
    int cx = int(q.x * 3.0), cy = int(q.y * 5.0);
    return float((m >> (cy * 3 + 2 - cx)) & 1);
}
float word(vec2 p) {                                                  // "POLICE" across p (0..1, 0..1 top down)
    float lx = p.x * 6.0; int li = int(floor(lx)); if (li < 0 || li > 5 || p.y < 0.0 || p.y > 1.0) return 0.0;
    return glyph(li, vec2(fract(lx) * 1.33 - 0.08, p.y));
}
float star5(vec2 p, float r) {                                      // (0.44.0) the five lines of a pentagram of radius r, point up: distance
    float d = 1e3;
    for (int k = 0; k < 5; k++) {
        float a0 = float(k) * 2.5133, a1 = float(k + 2) * 2.5133;    // (each vertex to the one two further on)
        vec2 A = r * vec2(sin(a0), cos(a0)), B = r * vec2(sin(a1), cos(a1)), pa = p - A, ba = B - A;
        d = min(d, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)));
    }
    return d;
}
bool starIn(vec2 p, float r) {                                       // (0.44.1) inside a solid five-pointed star of radius r, point up (reads at a few pixels)
    float an = atan(p.x, p.y), k = abs(fract(an / 1.2566 + 0.5) - 0.5) * 2.0;   // 0 at a point, 1 between two
    return length(p) < r * mix(1.0, 0.4, smoothstep(0.0, 1.0, k));
}
float beltAt(vec3 c0) { return abs(v_rp.y - u_b1.y - 0.01) < 0.022 ? 1.0 : 0.0; }
const float PATCH_AT = -0.45, PATCH_X = 0.125;                      // (0.44.1) the patch: its angle round the arm (0 = the T-pose's top), its middle down the arm
vec3 uniTop(int reg, int u) {
    vec3 c = v_top, sc = v_scarf; float x = v_g.x, y = v_g.y, z = v_g.z; bool front = z > 0.0;
    float str = fwidth(x) + fwidth(z);                                // (0.44.1) how fast the rest pose runs across a pixel: large on the stretched seam at the shoulder
    vec3 RED = vec3(0.66, 0.1, 0.12), GOLD = vec3(0.86, 0.68, 0.26), SILV = vec3(0.8, 0.82, 0.85), NAVY = vec3(0.09, 0.11, 0.21), BLK = vec3(0.05, 0.055, 0.065), WHT = vec3(0.93);
    if (reg <= 1) return u == 6 ? sc : c;                            // (the neck: the balaclava's, or the collar)
    if (reg == 2 || reg == 3) {                                                   // the arms: gloves, the unit's patch high on the outside of each sleeve
        float at = (abs(v_rp.x) - u_b0.x) / (u_b0.y - u_b0.x) * 2.0;
        if (at > 1.86) return u == 2 || u == 3 ? WHT : BLK;
        float ph = atan(z + 0.02, y) - PATCH_AT;                      // (0.44.1) round the arm's own axis (2 cm behind the neck's line): the outside of a hanging arm
        if (u != 5 && abs(ph) < 0.9 && length(vec2(z + 0.02, y)) > 0.068 && str < 0.012) {   // (only the sleeve's outer surface: not the shoulder's fold above it)                                // (0.44.0, the owner's photo) the police's shield: red, a green edge, الشرطة in white,
            float a = (x - PATCH_X) / 0.05, b = -ph * 0.046 / 0.037 * sign(v_rp.x);  // the star's five green lines, POLICE in white; a: -1 at the top (shoulder) to the point
            float w = a < 0.2 ? 1.0 : 1.0 - pow(clamp((a - 0.2) / 0.8, 0.0, 1.0), 1.7);
            if (a > -1.0 && abs(b) < w) {
                vec3 PR = vec3(0.74, 0.08, 0.1), PG = vec3(0.16, 0.6, 0.44);
                if (min(a + 1.0, (w - abs(b)) * 1.4) < 0.13) return PG;
                if (a > -0.8 && a < -0.46 && abs(b) < 0.66) {        // the Arabic word: a baseline with its letters' strokes rising from it
                    float bl = abs(a + 0.54), up = abs(fract(b * 3.2 + 0.3) - 0.5);
                    if ((bl < 0.045 && abs(b + 0.08) > 0.05) || (up < 0.09 && a < -0.5 && a > -0.78 && fract(b * 1.6 + 0.15) < 0.5)) return WHT;
                }
                if (starIn(vec2(b, -(a + 0.08)), 0.36)) return PG;
                if (a > 0.3 && a < 0.52 && abs(b) < 0.6 && word(vec2((b + 0.6) / 1.2, (a - 0.3) / 0.22)) > 0.5) return WHT;
                return PR;
            }
        }
        if (u == 3 && x > 0.3 && x < 0.32) c *= 0.7;
        return c;
    }
    if (reg != 4) return c;
    float vb = u_b1.x - u_b1.y, ax = abs(x), sd = sign(x);
    if (beltAt(c) > 0.5) return front && ax < 0.022 ? SILV : (u == 2 || u == 3) ? WHT : BLK;
    if (u == 5 || u >= 4) {                                           // a vest over the top: chest and back, the straps over the shoulders
        bool on = y > 0.075 && y < vb - 0.02, strap = y <= 0.075 && ax > 0.055 && ax < 0.1;
        if (on || strap) {
            vec3 v = sc; float e = min(y - 0.075, vb - 0.02 - y);
            if (on && e < 0.006) v *= 0.7;
            if (u == 4) {                                             // reflective bands round it, POLICE on a navy panel front and back
                if (abs(y - vb * 0.58) < 0.016 || abs(y - vb * 0.8) < 0.016 || (strap && ax > 0.07 && ax < 0.085)) return SILV;
                if (abs(y - 0.16) < 0.036 && ax < 0.135) { vec2 p = vec2((x * (front ? 1.0 : -1.0) + 0.125) / 0.25, (y - 0.132) / 0.056); return word(p) > 0.5 ? WHT : NAVY; }
                return v;
            }
            float tx = front ? 0.105 : 0.145, ty = front ? 0.135 : 0.105, th = front ? 0.052 : 0.072;
            vec2 p = vec2((x * (front ? 1.0 : -1.0) + tx) / (tx * 2.0), (y - ty) / th);
            if (word(p) > 0.5) return WHT * (u == 5 ? 1.0 : 0.85);
            if (u == 6 && front && y > 0.27 && y < 0.36 && ax < 0.12) { float px = fract((x + 0.12) / 0.08); return px < 0.1 || y < 0.275 ? v * 0.55 : v * 1.25; }   // three pouches
            if ((u == 6 || u == 7) && fract(y / 0.024) < 0.18 && y > 0.22) v *= 0.75;   // webbing rows
            return v;
        }
        if (u == 5) return c;                                         // (the plain shirt under the judicial police's vest)
    }
    // the service shirt / jacket: epaulettes, the metal badge, pockets, a tie (summer, traffic), the zip (winter, motorcycle), the strap
    if (y < 0.035 && ax > 0.065 && abs(z) < 0.035) { vec3 ep = u == 1 || u == 2 ? NAVY : c * 0.62; return ax > 0.1 && ax < 0.112 ? SILV : ep; }
    if (front) {
        if (u == 3 && abs(x - (0.13 - y * 0.55)) < 0.012) return WHT;
        if (abs(x - 0.075 * sd) < 0.03 && y > 0.12 && y < 0.17 && x > 0.0) { float r = length(vec2((x - 0.075) / 0.022, (y - 0.145) / 0.024)); if (r < 1.0) return r > 0.7 ? GOLD : SILV * (0.8 + 0.2 * step(0.35, r)); }
        if (ax > 0.04 && ax < 0.12 && y > 0.175 && y < 0.28) { if (abs(y - 0.19) < 0.003 || ax < 0.044 || ax > 0.116 || y > 0.276) c *= 0.8; }
        if ((u == 1 || u == 2) && y > 0.02 && y < 0.36 && ax < 0.011 + (y - 0.02) * 0.035) return NAVY * (y < 0.045 ? 0.8 : 1.0);
        if ((u == 0 || u == 3) && ax < 0.003) c *= 0.55;
        if ((u == 1 || u == 2) && ax < 0.014 && fract(y / 0.075) < 0.1) c *= 0.85;
    } else if (u == 3 && abs(x - (0.13 - y * 0.55)) < 0.012) return WHT;
    return c;
}
vec3 uniBot(int reg, int u) {
    vec3 c = v_bot; float ox = v_g.x, y = v_g.y, z = v_g.z;
    if (beltAt(c) > 0.5) return z > 0.0 && reg == 4 && abs(v_rp.x) < 0.022 ? vec3(0.8, 0.82, 0.85) : (u == 2 || u == 3) ? vec3(0.93) : vec3(0.05, 0.055, 0.065);
    if (reg != 5) return c;
    if (u == 5) { if (abs(z) < 0.004 && ox > 0.0) c = mix(c, vec3(0.78, 0.6, 0.3), 0.55); return c; }   // jeans
    if (u == 6) { float kn = (u_b0.z + u_b0.w) * 0.5; if (z > 0.02 && abs(v_rp.y - kn) < 0.05) return vec3(0.09, 0.095, 0.11) * (abs(v_rp.y - kn) > 0.042 ? 0.6 : 1.0); }
    if (u >= 6 && ox > 0.02 && y > 0.3 && y < 0.48 && abs(z) < 0.06) c *= abs(z) > 0.052 || y < 0.31 || y > 0.47 ? 0.72 : 0.9;   // cargo pockets
    if (u < 5 && abs(z) < 0.003 && ox > 0.0) c *= 0.75;               // the trousers' side seam
    return c;
}
// (0.16.27) what a top is (v_pat.x): its collar, buttons, stripes, pocket, open front, track stripes; v_scarf: its second colour.
// v_g: where on it (see PEOPLE_VS). Lines from distances: no texture, no hash.
vec3 topOf(int reg) {
    int t = int(v_pat.x + 0.5); vec3 c = v_top, s = v_scarf; float x = v_g.x, y = v_g.y, z = v_g.z;
    int u = uniOf(); if (u >= 0) return uniTop(reg, u);
    if (t == 0) return c;
    if (reg == 4) {
        bool front = z > 0.0;
        if (t == 1 || t == 2) {                                       // a shirt / a polo: the collar's band, the placket, its buttons
            float col = smoothstep(0.0, 0.006, y) * (1.0 - smoothstep(0.03, 0.036, y));
            c *= 1.0 - 0.16 * col;
            float pl = t == 1 ? 1.0 : 1.0 - smoothstep(0.13, 0.14, y);
            if (front && abs(x) < 0.016 && y > 0.02) { c *= 1.0 - 0.14 * pl; float bt = length(vec2(x, (fract(y / 0.075) - 0.5) * 0.075)); if (bt < 0.0055 && pl > 0.5) c = mix(c, s, 0.85); }
        } else if (t == 3) {                                          // stripes across
            c = mix(c, s, step(0.5, fract(y * 13.0)));
        } else if (t == 4) {                                          // a hoodie: the front pocket, the two cords
            if (front && y > 0.36 && y < 0.5 && abs(x) < 0.13 - (0.5 - y) * 0.25) c *= 0.82;
            if (front && y > 0.01 && y < 0.15 && abs(abs(x) - 0.035) < 0.004) c = s;
        } else if (t == 5) {                                          // an open jacket: what is under it down the front, the lapels' edges
            float w = 0.05 + y * 0.05;
            if (front && abs(x) < w) c = s; else if (front && abs(x) < w + 0.008) c *= 0.7;
        } else if (t == 6) {                                          // a track top: the zip, two stripes down the sides
            if (front && abs(x) < 0.004) c = mix(c, vec3(0.75), 0.6);
            if (abs(abs(x) - (u_b0.x - 0.03)) < 0.012 && abs(z) < 0.05) c = s;
        }
    } else if (t == 6 || t == 3) {                                    // the sleeves: the track top's stripes along them, the stripes round them
        if (t == 6 && y > 0.035 && y < 0.055) c = s;
        if (t == 3) c = mix(c, s, step(0.5, fract(x * 13.0)));
    } else if (t == 1 && reg <= 3) {                                  // a long-sleeved shirt's cuff
        c *= 1.0 - 0.12 * step(0.42, x) * step(x, 0.47);
    }
    return c;
}
// what the trousers are (v_pat.y): jeans (the seams in a lighter thread, worn lighter at the thighs), track pants (two stripes down
// the outside, a cuff), cargo (a pocket on the side of each thigh)
vec3 botOf(int reg) {
    int t = int(v_pat.y + 0.5); vec3 c = v_bot; float ox = v_g.x, y = v_g.y, z = v_g.z;   // (0.17.3: ox, never o = the output: the TV's Mali compiler took it for that vec4)
    int u = uniOf(); if (u >= 0) return uniBot(reg, u);
    if (t == 0 || reg != 5) return c;
    if (t == 1) { c *= 1.0 + 0.12 * exp(-(y - 0.22) * (y - 0.22) * 40.0) * step(0.0, z); if (abs(z) < 0.004 && ox > 0.0) c = mix(c, vec3(0.78, 0.6, 0.3), 0.55); }
    else if (t == 2) { if (abs(z) < 0.018 && ox > 0.0 && abs(z) > 0.006) c = v_scarf; if (y > 0.86) c *= 0.8; }
    else if (t == 3) { if (ox > 0.02 && y > 0.3 && y < 0.48 && abs(z) < 0.06) c *= abs(z) > 0.052 || y < 0.31 || y > 0.47 ? 0.72 : 0.9; }
    return c;
}
#endif
void main() {
    vec3 a;
    int reg = int(v_mat.z + 0.5);
    if (v_mat.y > 0.5) a = v_col.rgb * texture(u_alb, vec3(v_uv, v_mat.x)).rgb;          // hair, eyes
    else if (v_cov.x > 0.0) a = v_scarf;
    else if (v_cov.y > 0.0) a = v_shoe;
#ifdef LITE
    else if (v_cov.z > 0.0) a = v_bot * folds(reg);
    else if (v_cov.w > 0.0) a = v_top * folds(reg);
#else
    else if (v_cov.z > 0.0) a = botOf(reg) * folds(reg);
    else if (v_cov.w > 0.0) a = topOf(reg) * folds(reg);
#endif
    else a = v_col.rgb * texture(u_alb, vec3(v_uv, v_mat.x)).rgb;                        // skin
    vec3 lit = lightIt(a, normalize(v_n));
    if (v_glit > 0.5 && (v_cov.z > 0.0 || v_cov.w > 0.0) && v_cov.y <= 0.0) {          // (0.15.0) sequins: tiny cells flashing as the light turns
        highp vec3 q = floor(v_rp * 90.0);                                                    // (rounded: no interpolated value in the hash)
        highp float h = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453), f = fract(h * 7.0 + u_time * (0.6 + h));   // (0.47.0: highp: in 16-bit mediump h was 0 and f stepped)
        lit += a * (0.35 + 1.6 * step(0.86, f) * (1.0 - f) * 7.0) * (0.4 + 0.6 * h);
    }
    finish(lit);
}`;

// the lettered face of a shop's sign (src/world/shopfront.js): its row of the sign atlas, lit like paint by day, lit from inside
// at night (a backlit board)
export const SIGN_FS = FS_HEAD + `
uniform sampler2D u_sign;
void main() {
    vec3 albedo = texture(u_sign, v_uv).rgb;
    vec3 c = lightIt(albedo, normalize(v_n));
    c = mix(c, albedo * albedo * 1.7, u_night * 0.85 * v_col.r);          // (step 8: a carved panel does not shine: its colour's red says how much)
    finish(c);
}`;
