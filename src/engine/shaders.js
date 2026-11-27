// GLSL for the game. Rules from the TV tests (DESIGN.md 19): mediump is 16-bit on TVs, so UVs stay small (local to a
// facade or a 16 m ground cell), ids reach the fragment shader as `flat` values, and nothing interpolated feeds a hash.
// Material kinds (a_mat.y): 0 photo material, 1 glass, 2 flat paint, 3 light, 4 awning, 6 cut-out (railing, palm frond),
// 7 wall with windows drawn by the shader (far / simplified buildings), 8 palm trunk, 9 road paint, 10 sea, 11 far ground.

const LIGHT = `
uniform vec3 u_sunDir, u_sunCol, u_skyCol, u_gndCol, u_fogCol, u_horizon, u_zenith;
uniform float u_night, u_fogDen, u_litRatio, u_time;
vec3 skyColor(vec3 r) {                      // the sky seen in a direction (also what glass and paint reflect)
    float h = clamp(r.y, -0.2, 1.0);
    vec3 c = mix(u_horizon, u_zenith, pow(max(h, 0.0), 0.55));
    float s = max(dot(r, u_sunDir), 0.0);
    c += u_sunCol * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.18) * (1.0 - u_night);
    if (h < 0.0) c = mix(c, u_gndCol * 0.8, clamp(-h * 6.0, 0.0, 1.0));   // below the horizon: the city and the sea
    return c;
}
vec3 tonemap(vec3 x) {                       // ACES fit, then to the screen's gamma (about sqrt)
    x = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    return sqrt(x);
}
vec3 fogged(vec3 c, float d) { return mix(c, u_fogCol, 1.0 - exp(-d * u_fogDen)); }
`;

export const WORLD_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv;
layout(location=3) in vec4 a_col; layout(location=4) in vec4 a_mat;
uniform mat4 u_vp; uniform vec3 u_eye;
#ifdef SHADOW
uniform mat4 u_shadowVP; out vec3 v_sh;
#endif
out vec3 v_n; out vec2 v_uv; out vec4 v_col; flat out vec4 v_mat; out vec3 v_view;
void main() {
    v_n = a_nrm; v_uv = a_uv; v_col = a_col; v_mat = a_mat; v_view = u_eye - a_pos;
#ifdef SHADOW
    vec4 s = u_shadowVP * vec4(a_pos + a_nrm * 0.12, 1.0); v_sh = s.xyz * 0.5 + 0.5;
#endif
    gl_Position = u_vp * vec4(a_pos, 1.0);
}`;

export const WORLD_FS = `
precision mediump float; precision mediump sampler2DArray; precision mediump sampler2DShadow;
uniform sampler2DArray u_alb, u_nrm;
#ifdef SHADOW
uniform sampler2DShadow u_shadow; in vec3 v_sh;
#endif
in vec3 v_n; in vec2 v_uv; in vec4 v_col; flat in vec4 v_mat; in vec3 v_view;
out vec4 o;
${LIGHT}
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float glassFrame(vec2 q, float extra) {     // frames and bars: thick on house windows, thin on shop windows
    float shop = step(0.5, extra), fw = mix(0.075, 0.02, shop), tr = mix(0.72, 0.84, shop);
    return step(q.x, fw) + step(1.0 - fw, q.x) + step(q.y, fw * 1.3) + step(1.0 - fw * 1.3, q.y) + step(abs(q.x - 0.5), fw * 0.32) * (1.0 - shop) + step(abs(q.y - tr), fw * 0.28);
}
void main() {
    int kind = int(v_mat.y + 0.5);
    float layer = v_mat.x, rnd = v_mat.z / 255.0, extra = v_mat.w;
    vec3 N = normalize(v_n), V = normalize(v_view);
    float dist = length(v_view);
#ifdef ALPHA
    // cut-outs: iron railings (extra 1) and palm fronds (extra 2), shaped by the UVs
    if (extra < 1.5) { float bar = step(0.78, fract(v_uv.x * 9.0)) + step(0.9, v_uv.y) + step(v_uv.y, 0.06) + step(0.45, abs(v_uv.y - 0.5)) * 0.0; if (bar < 0.5) discard; }
    else { float side = abs(v_uv.y - 0.5) * 2.0; float width = (1.0 - v_uv.x * 0.85) * (0.35 + 0.65 * smoothstep(0.0, 0.15, v_uv.x));
           float leaf = step(0.45, fract(v_uv.x * 26.0 + side * 3.0)); if (side > width || (side > 0.12 && leaf < 0.5)) discard; }
#endif
    vec3 albedo = v_col.rgb; float ao = v_col.a; float spec = 0.08, gloss = 24.0; vec3 emit = vec3(0.0);
    if (kind == 0 || kind == 7) {
        vec4 t = texture(u_alb, vec3(v_uv, layer));
        albedo *= t.rgb * 1.15;
#ifdef NORMALMAP
        if (dist < 70.0) {
            vec4 nt = texture(u_nrm, vec3(v_uv, layer));
            vec2 nxy = (vec2(nt.r, nt.a) * 2.0 - 1.0) * 0.9 * (1.0 - dist / 70.0);
            vec3 T = abs(N.y) < 0.9 ? normalize(vec3(N.z, 0.0, -N.x)) : vec3(1.0, 0.0, 0.0);
            vec3 B = cross(N, T);
            N = normalize(N + T * nxy.x + B * nxy.y);
        }
#endif
        if (kind == 7) {                    // windows drawn on the wall: uv in metres, bays 3.5 m, floors 3.1 m
            vec2 g = vec2(v_uv.x * 2.0 / 3.5, v_uv.y * 2.0 / 3.1); vec2 c = floor(g); vec2 f = fract(g);
            float win = step(0.3, f.x) * step(f.x, 0.7) * step(0.3, f.y) * step(f.y, 0.92) * step(1.0, c.y) * extra;
            float r = hash1(c.x * 7.0 + c.y * 131.0 + rnd * 97.0);
            vec3 glass = mix(vec3(0.05, 0.06, 0.08), skyColor(reflect(-V, N)) * 0.5, 0.35);
            albedo = mix(albedo, glass, win);
            emit += win * step(r, u_litRatio) * u_night * mix(vec3(1.0, 0.72, 0.4), vec3(0.85, 0.9, 1.0), step(0.7, r)) * 1.6;
        }
    } else if (kind == 1 && glassFrame(v_uv, extra) > 0.5) {
        spec = 0.15; gloss = 30.0;          // the window's frame and bars (drawn, not modelled): painted wood or metal
    } else if (kind == 1) {                 // glass: a little sky, the room behind (curtains, shelves), lamps at night
        vec3 R = reflect(-V, N);
        float nv = max(dot(N, V), 0.0), shop = step(0.5, extra);
        float fr = mix(0.07, 0.05, shop) + 0.75 * pow(1.0 - nv, 4.0);
        vec3 room;
        float lit = step(rnd, u_litRatio) * u_night;
        vec3 lamp = mix(vec3(1.0, 0.68, 0.36), vec3(0.85, 0.9, 1.0), step(0.75, fract(rnd * 7.0)));
        if (shop > 0.5) {                   // a shop through its glass: a dim room, displays, ceiling lights; the street reflected
            float on = step(0.25, rnd);
            vec3 tint = vec3(0.5 + 0.5 * fract(rnd * 5.7), 0.45 + 0.4 * fract(rnd * 9.1), 0.4 + 0.4 * fract(rnd * 3.3));
            float col = floor(v_uv.x * 5.0 + rnd * 3.0);
            float disp = step(0.18, fract(v_uv.x * 5.0 + rnd * 3.0)) * step(0.12, v_uv.y) * step(v_uv.y, 0.78);
            float hgt = 0.35 + 0.4 * fract(sin(col * 7.1 + rnd * 13.0) * 43.7);
            vec3 shelf = tint * (0.35 + 0.25 * step(0.5, fract(v_uv.y * 6.0)));
            room = mix(vec3(0.07, 0.065, 0.06), shelf, disp * step(v_uv.y, hgt) * 0.8);
            vec2 lp = vec2(fract(v_uv.x * 3.0) - 0.5, (v_uv.y - 0.9) * 3.0);
            room += on * vec3(1.0, 0.85, 0.65) * exp(-dot(lp, lp) * 18.0) * 0.6;              // ceiling lights
            room *= 0.35 + on * (0.25 + 0.9 * u_night);
            fr += 0.08 * (1.0 - v_uv.y);    // the street darkens the lower reflection
        } else {
            room = mix(vec3(0.025, 0.028, 0.034), vec3(0.07, 0.055, 0.045), rnd);
            float cur = step(0.55, rnd) * (step(v_uv.x, 0.24) + step(0.76, v_uv.x));        // curtains drawn to the sides
            vec3 cloth = mix(vec3(0.75, 0.72, 0.66), vec3(0.62, 0.55, 0.45), fract(rnd * 13.0));
            room = mix(room, cloth * (0.18 + lit * 1.2), cur);
            room += lit * lamp * (0.55 + 0.45 * v_uv.y) * (1.0 - cur * 0.5);
        }
        vec3 c = mix(room, skyColor(R) * 0.55, fr * (1.0 - lit * 0.7));
        c += u_sunCol * pow(max(dot(R, u_sunDir), 0.0), 300.0) * 2.0 * (1.0 - u_night);
        o = vec4(tonemap(fogged(c, dist)), 1.0); return;
    } else if (kind == 3) {                 // lamps and signs: lit at night, faint by day
        emit = v_col.rgb * v_col.rgb * (0.2 + 1.15 * u_night); albedo = v_col.rgb * 0.3;
    } else if (kind == 4) {                 // awning stripes
        float s = step(0.5, fract(v_uv.x * 1.4));
        albedo = mix(v_col.rgb, vec3(0.86, 0.83, 0.76), s);
    } else if (kind == 8) {                 // palm trunk rings
        float ring = 0.84 + 0.16 * smoothstep(0.15, 0.6, abs(fract(v_uv.y * 2.8 + 0.08 * sin(v_uv.x * 25.13)) - 0.5) * 2.0);
        albedo = v_col.rgb * ring * (0.94 + 0.06 * sin(v_uv.x * 62.8));
    } else if (kind == 9) { spec = 0.18; gloss = 40.0; }
    else if (kind == 10) {                  // the sea: sky reflection, waves, the sun's glitter
        vec2 w = v_uv * 6.0 + vec2(u_time * 0.07, u_time * 0.05);
        vec3 n2 = normalize(vec3(sin(w.x) * 0.06 + sin(w.y * 1.7 + 1.3) * 0.04, 1.0, cos(w.y) * 0.06 + sin(w.x * 1.3) * 0.04));
        vec3 R = reflect(-V, n2);
        float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n2, V), 0.0), 5.0);
        vec3 c = mix(vec3(0.02, 0.09, 0.13), skyColor(R), fr) + u_sunCol * pow(max(dot(R, u_sunDir), 0.0), 220.0) * 3.0 * (1.0 - u_night);
        o = vec4(tonemap(fogged(c, dist)), 1.0); return;
    } else if (kind == 11) { albedo *= 0.9 + 0.1 * sin(v_uv.x * 3.0) * sin(v_uv.y * 2.0); }
    else if (kind == 2) { spec = 0.25; gloss = 60.0; }
    // light: the sun (with its shadow), the sky and the ground's bounce, a highlight
    vec3 lin = albedo * albedo;            // colours are stored in screen gamma: about squared to light them
    float sh = 1.0;
#ifdef SHADOW
    if (v_sh.x > 0.0 && v_sh.x < 1.0 && v_sh.y > 0.0 && v_sh.y < 1.0) sh = texture(u_shadow, v_sh);
#endif
    float nl = max(dot(N, u_sunDir), 0.0);
    vec3 amb = mix(u_gndCol, u_skyCol, N.y * 0.5 + 0.5) * ao;
    vec3 H = normalize(u_sunDir + V);
    vec3 c = lin * (u_sunCol * nl * sh + amb) + u_sunCol * sh * spec * pow(max(dot(N, H), 0.0), gloss) * nl + emit;
    o = vec4(tonemap(fogged(c, dist)), 1.0);
}`;

// the shadow map's pass: depth only (cut-outs still cut)
export const DEPTH_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=2) in vec2 a_uv; layout(location=4) in vec4 a_mat;
uniform mat4 u_vp; out vec2 v_uv; flat out float v_extra;
void main() { v_uv = a_uv; v_extra = a_mat.w; gl_Position = u_vp * vec4(a_pos, 1.0); }`;
export const DEPTH_FS = `
precision mediump float; in vec2 v_uv; flat in float v_extra; out vec4 o;
void main() {
#ifdef ALPHA
    if (v_extra < 1.5) { if (step(0.78, fract(v_uv.x * 9.0)) + step(0.9, v_uv.y) + step(v_uv.y, 0.06) < 0.5) discard; }
    else { float side = abs(v_uv.y - 0.5) * 2.0; float width = (1.0 - v_uv.x * 0.85) * (0.35 + 0.65 * smoothstep(0.0, 0.15, v_uv.x)); if (side > width) discard; }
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
precision mediump float; uniform sampler2D u_clouds; in vec3 v_dir; out vec4 o;
${LIGHT}
void main() {
    vec3 d = normalize(v_dir);
    vec3 c = skyColor(d);
    if (d.y > 0.01) {                       // clouds on a high layer, drifting
        vec2 cp = d.xz / (d.y + 0.08) * 0.22 + vec2(u_time * 0.004, u_time * 0.0015);
        float cl = texture(u_clouds, cp).r; cl = smoothstep(0.45, 0.85, cl) * smoothstep(0.01, 0.25, d.y);
        vec3 cc = mix(u_horizon * 1.15 + u_sunCol * 0.25, vec3(0.08, 0.09, 0.12), u_night * 0.85);
        c = mix(c, cc, cl * 0.85);
    }
    if (u_night > 0.5) {                    // a few stars
        vec2 g = floor(d.xz / max(d.y, 0.05) * 160.0);
        float s = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
        c += step(0.9985, s) * (u_night - 0.5) * 2.0 * smoothstep(0.1, 0.4, d.y) * 1.5;
    }
    o = vec4(tonemap(c), 1.0);
}`;

// cars: one instanced mesh per body style; per instance: position + heading, paint colour, lights
export const CAR_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv;
layout(location=3) in vec4 a_col; layout(location=4) in vec4 a_mat;
layout(location=5) in vec4 i_pos; layout(location=6) in vec4 i_col;
uniform mat4 u_vp; uniform vec3 u_eye;
#ifdef SHADOW
uniform mat4 u_shadowVP; out vec3 v_sh;
#endif
out vec3 v_n; out vec2 v_uv; out vec4 v_col; flat out vec4 v_mat; out vec3 v_view; flat out vec4 v_paint;
void main() {
    float c = cos(i_pos.w), s = sin(i_pos.w);
    vec3 p = vec3(c * a_pos.x + s * a_pos.z, a_pos.y, -s * a_pos.x + c * a_pos.z) + i_pos.xyz;
    v_n = vec3(c * a_nrm.x + s * a_nrm.z, a_nrm.y, -s * a_nrm.x + c * a_nrm.z);
    v_uv = a_uv; v_col = a_col; v_mat = a_mat; v_view = u_eye - p; v_paint = i_col;
#ifdef SHADOW
    vec4 sp = u_shadowVP * vec4(p + v_n * 0.08, 1.0); v_sh = sp.xyz * 0.5 + 0.5;
#endif
    gl_Position = u_vp * vec4(p, 1.0);
}`;
// car parts (a_mat.y): 0 paint, 1 glass, 2 chrome, 3 rubber / plastic, 4 head lights, 5 tail lights, 6 interior, 7 plate
export const CAR_FS = `
precision mediump float; precision mediump sampler2DShadow;
#ifdef SHADOW
uniform sampler2DShadow u_shadow; in vec3 v_sh;
#endif
in vec3 v_n; in vec2 v_uv; in vec4 v_col; flat in vec4 v_mat; in vec3 v_view; flat in vec4 v_paint;
out vec4 o;
${LIGHT}
void main() {
    int part = int(v_mat.y + 0.5);
    vec3 N = normalize(v_n), V = normalize(v_view); float dist = length(v_view);
    float sh = 1.0;
#ifdef SHADOW
    if (v_sh.x > 0.0 && v_sh.x < 1.0 && v_sh.y > 0.0 && v_sh.y < 1.0) sh = texture(u_shadow, v_sh);
#endif
    vec3 R = reflect(-V, N), env = skyColor(R);
    float nv = max(dot(N, V), 0.0), nl = max(dot(N, u_sunDir), 0.0);
    vec3 H = normalize(u_sunDir + V); float nh = max(dot(N, H), 0.0);
    vec3 amb = mix(u_gndCol, u_skyCol, N.y * 0.5 + 0.5) * v_col.a;
    vec3 c;
    if (part == 0) {                        // paint with a clear coat: colour + sharp reflection, brighter at grazing angles
        vec3 base = v_paint.rgb * v_paint.rgb;
        float fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
        c = base * (u_sunCol * nl * sh + amb) * (1.0 - fr) + env * (0.08 + fr * 0.9) * mix(1.0, 0.55, 1.0 - N.y * 0.5 - 0.5)
          + u_sunCol * sh * (pow(nh, 180.0) * 3.0 + pow(nh, 16.0) * 0.12);
    } else if (part == 1) {                 // glass: dark, reflective
        float fr = 0.12 + 0.88 * pow(1.0 - nv, 4.0);
        c = mix(vec3(0.015, 0.02, 0.025), env, fr) + u_sunCol * sh * pow(nh, 220.0) * 3.0;
    } else if (part == 2) {                 // chrome
        c = env * 0.85 + u_sunCol * sh * pow(nh, 120.0) * 2.0;
    } else if (part == 4 || part == 5) {    // lights: glass over a reflector, on at night
        vec3 lc = part == 4 ? vec3(1.0, 0.95, 0.85) : vec3(0.9, 0.05, 0.03);
        c = mix(env * 0.6 + lc * 0.08, lc * 3.0, u_night * v_paint.a) + u_sunCol * sh * pow(nh, 160.0) * 2.0;
    } else {                                // rubber, plastic, interior, plate
        vec3 base = v_col.rgb * v_col.rgb;
        c = base * (u_sunCol * nl * sh + amb) + u_sunCol * sh * 0.05 * pow(nh, 20.0);
    }
    o = vec4(tonemap(fogged(c, dist)), 1.0);
}`;
export const CAR_DEPTH_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=5) in vec4 i_pos; uniform mat4 u_vp;
void main() { float c = cos(i_pos.w), s = sin(i_pos.w); gl_Position = u_vp * vec4(vec3(c * a_pos.x + s * a_pos.z, a_pos.y, -s * a_pos.x + c * a_pos.z) + i_pos.xyz, 1.0); }`;

// soft round shadows under cars and the glow of street lamps on the ground at night (additive)
export const GLOW_VS = `
precision highp float;
layout(location=0) in vec3 a_pos; layout(location=2) in vec2 a_uv; layout(location=3) in vec4 a_col;
uniform mat4 u_vp; uniform vec3 u_eye; out vec2 v_uv; out vec4 v_col; out float v_d;
void main() { v_uv = a_uv; v_col = a_col; v_d = length(u_eye - a_pos); gl_Position = u_vp * vec4(a_pos, 1.0); }`;
export const GLOW_FS = `
precision mediump float; uniform float u_night, u_fogDen; in vec2 v_uv; in vec4 v_col; in float v_d; out vec4 o;
void main() { float d = max(1.0 - dot(v_uv, v_uv), 0.0); o = vec4(v_col.rgb * d * d * d * 0.32 * u_night * exp(-v_d * u_fogDen), 1.0); }`;
