// Strait Kings: the look test (0.1.x). One real street of Tangier at final quality, to approve the look on the TV
// before the whole city is built (DESIGN.md 11b). My PC lifecycle, one rAF loop with a fixed 60 Hz update, nothing
// allocated per frame (pools and typed arrays made while loading).
import { gl, caps, createContext, program, loadArray, initBasis, canvasTexture, shadowTarget } from './engine/gl.js';
import { WORLD_VS, WORLD_FS, DEPTH_VS, DEPTH_FS, SKY_VS, SKY_FS, CAR_VS, CAR_FS, CAR_DEPTH_VS, GLOW_VS, GLOW_FS } from './engine/shaders.js';
import { mat4, perspective, ortho, lookAt, mul, invert, frustum, sphereVisible } from './engine/math.js';
import { world, loadArea, updateDetail, updateCars, tourAt } from './world/world.js';
import { TEXT } from './i18n.js';

const VERSION = __VERSION__;
const V = '?v=' + VERSION;
let t = TEXT.en, info = null, canvas = null, hud = null;

// ---------------------------------------------------------------- settings
// graphics: 0 Quality locked 30, 1 Quality 60, 2 Performance 60 (DESIGN.md 10, 18.2)
const GFX = [{ w: 1280, h: 720, fps: 30, shadow: true, nmap: true, lod: 125 }, { w: 1280, h: 720, fps: 60, shadow: true, nmap: true, lod: 105 }, { w: 960, h: 540, fps: 60, shadow: false, nmap: false, lod: 80 }];
let gfx = 0, camMode = 0, tod = 0, todNow = 0, showHud = true;
const TOD = [   // day (early afternoon), sunset, night: sun direction, colours (linear, before tone mapping)
    { sun: [-0.55, 0.62, 0.56], sunCol: [2.7, 2.55, 2.3], sky: [0.42, 0.52, 0.68], gnd: [0.34, 0.3, 0.26], hor: [0.78, 0.86, 0.95], zen: [0.22, 0.42, 0.85], fog: [0.66, 0.74, 0.86], den: 0.0011, night: 0, lit: 0.05 },
    { sun: [-0.86, 0.16, 0.48], sunCol: [2.5, 1.35, 0.62], sky: [0.36, 0.33, 0.42], gnd: [0.3, 0.2, 0.14], hor: [1.15, 0.66, 0.38], zen: [0.2, 0.26, 0.5], fog: [0.85, 0.6, 0.46], den: 0.0013, night: 0.25, lit: 0.3 },
    { sun: [0.35, 0.55, -0.45], sunCol: [0.1, 0.12, 0.18], sky: [0.06, 0.07, 0.12], gnd: [0.05, 0.045, 0.04], hor: [0.08, 0.09, 0.15], zen: [0.01, 0.015, 0.04], fog: [0.07, 0.08, 0.12], den: 0.0016, night: 1, lit: 0.55 }
];
const L = { sun: new Float32Array(3), sunCol: new Float32Array(3), sky: new Float32Array(3), gnd: new Float32Array(3), hor: new Float32Array(3), zen: new Float32Array(3), fog: new Float32Array(3), den: 0, night: 0, lit: 0 };
const LK = ['sun', 'sunCol', 'sky', 'gnd', 'hor', 'zen', 'fog'];
function blendLight() {
    const a = Math.floor(todNow), b = Math.min(2, a + 1), f = todNow - a, A = TOD[a], B = TOD[b];
    for (let k = 0; k < LK.length; k++) { const key = LK[k], o = L[key], x = A[key], y = B[key]; for (let i = 0; i < 3; i++) o[i] = x[i] + (y[i] - x[i]) * f; }
    const sl = Math.sqrt(L.sun[0] * L.sun[0] + L.sun[1] * L.sun[1] + L.sun[2] * L.sun[2]); L.sun[0] /= sl; L.sun[1] /= sl; L.sun[2] /= sl;
    L.den = A.den + (B.den - A.den) * f; L.night = A.night + (B.night - A.night) * f; L.lit = A.lit + (B.lit - A.lit) * f;
}

// ---------------------------------------------------------------- GPU state
let P = {}, albedo = null, normals = null, clouds = null, shadow = null;
const carVao = [], carInst = [], carData = [], carCount = new Int32Array(16);
const VP = mat4(), PROJ = mat4(), VIEW = mat4(), INV = mat4(), SVP = mat4(), SPROJ = mat4(), SVIEW = mat4(), PLANES = new Float32Array(24), SPLANES = new Float32Array(24);
const eye = new Float32Array(3), look = new Float32Array(3), tmp4 = new Float32Array(4), tmp4b = new Float32Array(4);
const CAR_MAX = 160;

function programs() {
    P.wQ = program(WORLD_VS, WORLD_FS, ['SHADOW', 'NORMALMAP']); P.wQA = program(WORLD_VS, WORLD_FS, ['SHADOW', 'NORMALMAP', 'ALPHA']);
    P.wP = program(WORLD_VS, WORLD_FS, []); P.wPA = program(WORLD_VS, WORLD_FS, ['ALPHA']);
    P.d = program(DEPTH_VS, DEPTH_FS, []); P.dA = program(DEPTH_VS, DEPTH_FS, ['ALPHA']);
    P.cQ = program(CAR_VS, CAR_FS, ['SHADOW']); P.cP = program(CAR_VS, CAR_FS, []); P.cD = program(CAR_DEPTH_VS, DEPTH_FS, []);
    P.sky = program(SKY_VS, SKY_FS, []); P.glow = program(GLOW_VS, GLOW_FS, []);
}
function cloudTexture() {      // tileable value noise, 4 octaves, drawn once
    const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
    const g = new Float32Array(16 * 16 * 4);
    let s = 12345; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let v = 0, amp = 0.5;
        for (let o = 0, f = 4; o < 4; o++, f *= 2, amp *= 0.5) {
            const fx = x / N * f, fy = y / N * f, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
            const at = (a, b) => g[((b % f) * 16 + (a % f)) % g.length + o * 0];
            const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
            v += amp * ((at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy);
        }
        const o = (y * N + x) * 4, c = Math.max(0, Math.min(255, v * 255)) | 0;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = c; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvasTexture(cv, true);
}
// one instanced mesh per car style and detail level (near / far); key = style * 2 + lod
function carBuffers() {
    const C = world.cars;
    for (let si = 0; si < C.styles.length; si++) for (let lod = 0; lod < 2; lod++) {
        const b = C.meshes[C.styles[si]][lod], key = si * 2 + lod;
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b.f.subarray(0, b.n * 8), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 32, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 16);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, 24);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, 32, 28);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.idx.subarray(0, b.ni), gl.STATIC_DRAW);
        const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, CAR_MAX * 32, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(5, 1);
        gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(6, 1);
        gl.bindVertexArray(null);
        carVao[key] = { vao, count: b.ni, tris: b.ni / 3 }; carInst[key] = inst; carData[key] = new Float32Array(CAR_MAX * 8); carCount[key] = 0;
    }
    carKeys = C.styles.length * 2;
}
let carKeys = 0;

// ---------------------------------------------------------------- camera
let tourS = 0, freeYaw = 0, freePitch = -0.05, viewIdx = 0;
const camPos = new Float32Array(3), camYaw = new Float32Array(1), tp = new Float32Array(4), tq = new Float32Array(4);
const VIEWS = [];     // set after loading: [eye x, y, z, target x, y, z]
function roadHeight(x, z) {
    let best = 1e9, y = 0; const R = world.area.roads;
    for (let r = 0; r < R.length; r++) { const p = R[r].p; for (let i = 0; i < p.length; i += 9) { const d = (p[i] - x) * (p[i] - x) + (p[i + 2] - z) * (p[i + 2] - z); if (d < best) { best = d; y = p[i + 1]; } } }
    return y;
}
function updateCamera(dt) {
    const T = world.tour;
    if (camMode === 0 && T) {
        tourS += dt * 7.5;
        tourAt(T, tourS, tp); tourAt(T, tourS + 22 * tp[3], tq);
        const dx = tq[0] - tp[0], dz = tq[2] - tp[2], l = Math.sqrt(dx * dx + dz * dz) || 1;
        const off = 0.4;                         // Boulevard Pasteur is one-way here: near the middle
        eye[0] = tp[0] - dz / l * off; eye[1] = tp[1] + 1.75; eye[2] = tp[2] + dx / l * off;
        look[0] = tq[0] - dz / l * off; look[1] = tq[1] + 1.6; look[2] = tq[2] + dx / l * off;
    } else if (camMode === 1) {
        const ax = pad(0), ay = pad(1), rx = pad(2), ry = pad(3);
        freeYaw -= (rx + (held.right ? 1 : 0) - (held.left ? 1 : 0)) * dt * 1.6;
        freePitch = Math.max(-1.2, Math.min(0.9, freePitch - ry * dt * 1.2));
        const fwd = -ay + (held.up ? 1 : 0) - (held.down ? 1 : 0), str = ax;
        const sp = 9 * dt, cy = Math.cos(freeYaw), sy = Math.sin(freeYaw);
        camPos[0] += (sy * fwd + cy * str) * sp; camPos[2] += (cy * fwd - sy * str) * sp;
        const lim = world.half + 300; camPos[0] = Math.max(-lim, Math.min(lim, camPos[0])); camPos[2] = Math.max(-lim, Math.min(lim, camPos[2]));
        camPos[1] = Math.max(camPos[1] - 0.4 * dt, roadHeight(camPos[0], camPos[2]) + 1.7);
        if (MyPC.gamepad && MyPC.gamepad.pressed(5)) camPos[1] += 6 * dt;            // R: up, L: down
        if (MyPC.gamepad && MyPC.gamepad.pressed(4)) camPos[1] -= 6 * dt;
        eye[0] = camPos[0]; eye[1] = camPos[1]; eye[2] = camPos[2];
        look[0] = eye[0] + Math.sin(freeYaw) * Math.cos(freePitch); look[1] = eye[1] + Math.sin(freePitch); look[2] = eye[2] + Math.cos(freeYaw) * Math.cos(freePitch);
    } else {
        const v = VIEWS[viewIdx % VIEWS.length]; const sway = Math.sin(time * 0.15) * 3;
        eye[0] = v[0] + sway; eye[1] = v[1]; eye[2] = v[2]; look[0] = v[3]; look[1] = v[4]; look[2] = v[5];
    }
}
function pad(i) { if (!MyPC.gamepad) return 0; const v = MyPC.gamepad.axis(i); return Math.abs(v) < 0.15 ? 0 : v; }

// ---------------------------------------------------------------- frame
let time = 0, raf = 0, last = 0, acc = 0, lastDraw = 0;
const STEP = 1000 / 60;
const held = { up: false, down: false, left: false, right: false };
const stats = { frames: 0, t0: 0, fps: 0, late: 0, lateN: 0, draws: 0, tris: 0, shown: '' };

function update(dt) {
    time += dt;
    todNow += Math.max(-dt * 0.6, Math.min(dt * 0.6, tod - todNow));
    blendLight();
    updateCamera(dt);
    updateCars(dt);
}
function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (!last) last = ts;
    acc += Math.min(250, ts - last); last = ts;
    while (acc >= STEP) { update(STEP / 1000); acc -= STEP; }
    const G = GFX[gfx];
    if (G.fps === 30 && lastDraw && ts - lastDraw < 29) return;       // locked 30: every other screen refresh
    if (lastDraw) { const d = ts - lastDraw; stats.lateN++; if (d > (G.fps === 30 ? 40 : 22)) stats.late++; }
    lastDraw = ts;
    updateDetail(eye[0], eye[2], G.lod + 50, G.lod + 110, G.fps === 30 ? 5 : 2.5);
    render(G);
    stats.frames++;
    if (ts - stats.t0 > 1000) { stats.fps = stats.frames * 1000 / (ts - stats.t0); stats.frames = 0; stats.t0 = ts; hudStats(); }
}

function setLight(p) {
    gl.uniform3fv(p.u.u_sunDir, L.sun); gl.uniform3fv(p.u.u_sunCol, L.sunCol); gl.uniform3fv(p.u.u_skyCol, L.sky);
    gl.uniform3fv(p.u.u_gndCol, L.gnd); gl.uniform3fv(p.u.u_fogCol, L.fog); gl.uniform3fv(p.u.u_horizon, L.hor); gl.uniform3fv(p.u.u_zenith, L.zen);
    gl.uniform1f(p.u.u_night, L.night); gl.uniform1f(p.u.u_fogDen, L.den); if (p.u.u_litRatio) gl.uniform1f(p.u.u_litRatio, L.lit); if (p.u.u_time) gl.uniform1f(p.u.u_time, time);
}
function drawMesh(m) { if (!m) return; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); stats.draws++; stats.tris += m.tris; }

function render(G) {
    stats.draws = 0; stats.tris = 0;
    const W = G.w, H = G.h;
    if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
    perspective(PROJ, 1.0, W / H, 0.8, 3500);
    lookAt(VIEW, eye[0], eye[1], eye[2], look[0], look[1], look[2], 0, 1, 0);
    mul(VP, PROJ, VIEW); invert(INV, VP); frustum(PLANES, VP);
    const fx = look[0] - eye[0], fz = look[2] - eye[2], fl = Math.sqrt(fx * fx + fz * fz) || 1;
    // the sun's shadow map around the camera's focus (Quality)
    if (G.shadow && shadow && L.night < 0.9) {
        const cx = eye[0] + fx / fl * 45, cz = eye[2] + fz / fl * 45, cy = eye[1], E = 75;
        lookAt(SVIEW, cx + L.sun[0] * 200, cy + L.sun[1] * 200, cz + L.sun[2] * 200, cx, cy, cz, 0, 1, 0);
        ortho(SPROJ, -E, E, -E, E, 20, 420); mul(SVP, SPROJ, SVIEW); frustum(SPLANES, SVP);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb); gl.viewport(0, 0, shadow.size, shadow.size);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
        gl.useProgram(P.d.p); gl.uniformMatrix4fv(P.d.u.u_vp, false, SVP);
        const ch = world.chunks;
        for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (!sphereVisible(SPLANES, c.cx, eye[1], c.cz, 70)) continue; drawMesh(c.mBase); drawMesh(c.m0 || c.lod1); }
        gl.useProgram(P.dA.p); gl.uniformMatrix4fv(P.dA.u.u_vp, false, SVP);
        for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (!sphereVisible(SPLANES, c.cx, eye[1], c.cz, 70)) continue; drawMesh(c.mBaseA); drawMesh(c.m0a); }
        gl.useProgram(P.cD.p); gl.uniformMatrix4fv(P.cD.u.u_vp, false, SVP);
        drawCars(true);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clearColor(L.fog[0], L.fog[1], L.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, albedo.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, normals.tex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shadow ? shadow.tex : null);
    const useShadow = G.shadow && shadow && L.night < 0.9;
    const pw = useShadow ? P.wQ : P.wP, pa = useShadow ? P.wQA : P.wPA;
    worldProgram(pw);
    // near chunks first (the chip skips hidden pixels when the front is drawn first)
    const ch = world.chunks, far = G.shadow ? 1300 : 750;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < ch.length; i++) {
        const c = ch[i], dx = c.cx - eye[0], dz = c.cz - eye[2], d = Math.sqrt(dx * dx + dz * dz);
        if ((pass === 0) !== (d < 160)) continue;
        if (d > far || !sphereVisible(PLANES, c.cx, eye[1], c.cz, 80)) continue;
        drawMesh(c.mBase); drawMesh(d < G.lod && c.m0 ? c.m0 : c.lod1);
    }
    for (let i = 0; i < world.far.length; i++) { const m = world.far[i]; if (m && sphereVisible(PLANES, m.x, m.y, m.z, m.r)) drawMesh(m); }
    // cars
    const pc = useShadow ? P.cQ : P.cP;
    gl.useProgram(pc.p); gl.uniformMatrix4fv(pc.u.u_vp, false, VP); gl.uniform3fv(pc.u.u_eye, eye); setLight(pc);
    if (useShadow) { gl.uniformMatrix4fv(pc.u.u_shadowVP, false, SVP); gl.uniform1i(pc.u.u_shadow, 2); }
    drawCars(false);
    // cut-outs: palm fronds, railings
    worldProgram(pa);
    for (let i = 0; i < ch.length; i++) {
        const c = ch[i], dx = c.cx - eye[0], dz = c.cz - eye[2];
        if (dx * dx + dz * dz > far * far || !sphereVisible(PLANES, c.cx, eye[1], c.cz, 80)) continue;
        drawMesh(c.mBaseA); if (dx * dx + dz * dz < G.lod * G.lod) drawMesh(c.m0a);
    }
    // the sky where nothing was drawn
    gl.useProgram(P.sky.p); gl.uniformMatrix4fv(P.sky.u.u_invVP, false, INV); setLight(P.sky);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, clouds); gl.uniform1i(P.sky.u.u_clouds, 3);
    gl.depthMask(false); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws++;
    // light pools at night
    if (L.night > 0.2 && world.glow) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.u_vp, false, VP); gl.uniform3fv(P.glow.u.u_eye, eye);
        gl.uniform1f(P.glow.u.u_night, L.night); gl.uniform1f(P.glow.u.u_fogDen, L.den);
        drawMesh(world.glow);
        gl.disable(gl.BLEND);
    }
    gl.depthMask(true);
}
let emptyVao = null;
function worldProgram(p) {
    gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.u_vp, false, VP); gl.uniform3fv(p.u.u_eye, eye); setLight(p);
    gl.uniform1i(p.u.u_alb, 0); if (p.u.u_nrm) gl.uniform1i(p.u.u_nrm, 1);
    if (p.u.u_shadowVP) { gl.uniformMatrix4fv(p.u.u_shadowVP, false, SVP); gl.uniform1i(p.u.u_shadow, 2); }
}
// cars within 200 m: parked + moving, sorted into each style's instance buffer, the near ones in full detail
function drawCars(depthOnly) {
    const C = world.cars; if (!C) return;
    if (!depthOnly) {
        for (let k = 0; k < carKeys; k++) carCount[k] = 0;
        fillCars(C.parked); fillCars(C.moving);
        for (let k = 0; k < carKeys; k++) { if (!carCount[k]) continue; gl.bindBuffer(gl.ARRAY_BUFFER, carInst[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, carData[k], 0, carCount[k] * 8); }
    }
    for (let k = 0; k < carKeys; k++) {
        const n = carCount[k]; if (!n) continue;
        gl.bindVertexArray(carVao[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, carVao[k].count, gl.UNSIGNED_INT, 0, n);
        stats.draws++; stats.tris += carVao[k].tris * n;
    }
}
function fillCars(list) {
    for (let i = 0; i < list.length; i++) {
        const c = list[i], dx = c.x - eye[0], dz = c.z - eye[2], d2 = dx * dx + dz * dz;
        if (d2 > 200 * 200 || !sphereVisible(PLANES, c.x, c.y + 0.7, c.z, 3)) continue;
        const k = c.si * 2 + (d2 < 55 * 55 ? 0 : 1), n = carCount[k]; if (n >= CAR_MAX) continue;
        const d = carData[k], o = n * 8;
        d[o] = c.x; d[o + 1] = c.y; d[o + 2] = c.z; d[o + 3] = c.h; d[o + 4] = c.c[0]; d[o + 5] = c.c[1]; d[o + 6] = c.c[2]; d[o + 7] = c.lights;
        carCount[k] = n + 1;
    }
}

// ---------------------------------------------------------------- HUD (DOM, written only when something changes)
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
let hudMode = null, hudStat = null, hudHint = null;
function buildHud() {
    hud.innerHTML = '';
    const top = el('div', 'top', null, hud);
    el('div', 'title', 'STRAIT KINGS', top);
    el('div', 'place', t.place, top);
    hudMode = el('div', 'mode', '', top);
    hudStat = el('div', 'stat', '', hud);
    hudHint = el('div', 'hint', '', hud);
    hudText();
}
function hudText() {
    if (!hudMode) return;
    hud.style.display = showHud ? 'block' : 'none';
    hudMode.textContent = t.cams[camMode] + (camMode === 2 ? ' ' + (viewIdx % VIEWS.length + 1) : '') + '  ·  ' + t.tods[tod] + '  ·  ' + t.gfx[gfx];
    const pads = MyPC.gamepad && MyPC.gamepad.pads ? MyPC.gamepad.pads().length : 0;
    hudHint.textContent = pads ? t.hintPad : t.hintRemote;
}
function hudStats() {
    if (!hudStat || !showHud) return;
    const G = GFX[gfx], late = stats.lateN ? Math.round(stats.late / stats.lateN * 100) : 0;
    const s = Math.round(stats.fps) + ' FPS  ·  ' + late + '% ' + t.late + '  ·  ' + G.w + '×' + G.h + '  ·  ' + stats.draws + ' draws  ·  ' + Math.round(stats.tris / 1000) + 'k ▲' + (caps.desync ? '' : '  ·  !LL');
    if (s !== stats.shown) { hudStat.textContent = s; stats.shown = s; }
    stats.late = 0; stats.lateN = 0;
}

// ---------------------------------------------------------------- input (onInput: remote, keyboard, touch pad; MyPC.gamepad: every button)
function nextCam() {
    if (camMode === 2 && viewIdx % VIEWS.length < VIEWS.length - 1) viewIdx++;
    else { camMode = (camMode + 1) % 3; if (camMode === 2) viewIdx = 0; }
    if (camMode === 1) { camPos[0] = eye[0]; camPos[1] = eye[1]; camPos[2] = eye[2]; freeYaw = Math.atan2(look[0] - eye[0], look[2] - eye[2]); freePitch = -0.05; }
    hudText();
}
function onInput(action, pressed) {
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') held[action] = pressed;
    if (!pressed) return action !== 'cancel';
    if (action === 'confirm') nextCam();
    else if (action === 'menu') { showHud = !showHud; hudText(); }
    else if (camMode !== 1 && (action === 'up' || action === 'down')) { tod = (tod + (action === 'up' ? 1 : 2)) % 3; hudText(); }
    else if (camMode !== 1 && (action === 'left' || action === 'right')) { gfx = (gfx + (action === 'right' ? 1 : 2)) % 3; hudText(); }
    else if (action === 'cancel') return false;           // nothing of ours to close: My PC's menu
    return true;
}
function onButton(i, pressed) {
    if (!pressed) return;
    if (i === 2) { tod = (tod + 1) % 3; hudText(); }              // X: day / sunset / night
    else if (i === 3) { gfx = (gfx + 1) % 3; hudText(); }         // Y: Quality 30 / Quality 60 / Performance
    else if (i === 8) { showHud = !showHud; hudText(); }          // -: hide the text
}

// ---------------------------------------------------------------- lifecycle
function startLoop() { if (!raf) { last = 0; acc = 0; lastDraw = 0; raf = requestAnimationFrame(frame); } }
function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

MyPC.init({
    ownMenu: true,
    onInit: async function (inf) {
        info = inf; t = TEXT[inf.lang] || TEXT.en;
        document.documentElement.lang = TEXT[inf.lang] ? inf.lang : 'en';
        if (inf.rtl) document.documentElement.setAttribute('dir', 'rtl');
        canvas = document.getElementById('c'); hud = document.getElementById('hud');
        gfx = inf.quality && inf.quality.tier === 'high' ? 1 : 0;
        if (/[?&]gfx=(\d)/.test(location.search)) gfx = +RegExp.$1;
        if (/[?&]tod=(\d)/.test(location.search)) tod = todNow = +RegExp.$1;
        if (/[?&]cam=(\d)/.test(location.search)) camMode = +RegExp.$1;
        canvas.width = GFX[gfx].w; canvas.height = GFX[gfx].h;
        try {
            if (!createContext(canvas, true)) { MyPC.fail(t.nogl); return; }
            MyPC.progress(0.05);
            programs(); MyPC.progress(0.15);
            await initBasis('assets/tex/basis_transcoder.js' + V, 'assets/tex/basis_transcoder.wasm' + V);
            albedo = await loadArray('assets/tex/albedo.ktx2' + V, false); MyPC.progress(0.25);
            normals = await loadArray('assets/tex/normal.ktx2' + V, true); MyPC.progress(0.3);
            clouds = cloudTexture(); shadow = shadowTarget(1024); emptyVao = gl.createVertexArray();
            await loadArea('assets/area/pasteur.json' + V, p => MyPC.progress(0.3 + p * 0.6));
            carBuffers();
            // viewpoints: down the boulevard from Place de France, over the bay, above the boulevard
            const T = world.tour;
            if (T) {
                const a = T.path[0], b = T.path[Math.min(T.path.length - 1, 6)], z = T.path[T.path.length - 1];
                VIEWS.push([a[0] - 6, a[1] + 3, a[2] + 4, b[0], b[1] + 2, b[2]]);
                VIEWS.push([a[0] - 20, a[1] + 14, a[2] - 30, a[0] + 600, a[1] - 40, a[2] - 900]);
                VIEWS.push([z[0] + 60, z[1] + 55, z[2] + 70, (a[0] + z[0]) / 2, a[1], (a[2] + z[2]) / 2]);
            }
            updateCamera(0); blendLight();
            updateDetail(eye[0], eye[2], GFX[gfx].lod + 50, GFX[gfx].lod + 110, 1e9);
            MyPC.progress(1);
        } catch (e) { MyPC.report(e, { where: 'load' }); MyPC.fail(String(e && e.message || e).slice(0, 200)); return; }
        buildHud();
        if (/[?&]dev\b/.test(location.search)) window.SK = { world, GFX, stats };      // for the browser checks
        if (MyPC.gamepad && MyPC.gamepad.on) MyPC.gamepad.on('button', onButton);
        MyPC.ready();
    },
    onStart: function () { startLoop(); MyPC.announce('Strait Kings. ' + t.place); },
    onPause: stopLoop,
    onResume: startLoop,
    onDestroy: function () {
        stopLoop();
        const lose = gl && gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    },
    onInput
});
