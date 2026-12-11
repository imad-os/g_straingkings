// Two mini-games on his phone (0.12.0, owner: "2 funny mini games, like slither.io or something interesting"), original
// games drawn on a 2D canvas inside the phone's screen while the world waits:
//  - Dood Arena (dood = worms in Darija): steer a worm round a round arena, eat the glowing pellets to grow, make the others
//    run their heads into your body (they burst into pellets), never touch theirs or the wall. ◀ ▶ (or the stick) steer,
//    OK / A held = a sprint that costs length
//  - Kasbah Stack: the storeys of a kasbah slide in; OK / A drops each on the last one; what hangs over falls off; a perfect
//    drop keeps the width (three in a row widen it); how high can it go before the sky turns to night
// Arrays made once; nothing allocated per frame but the score text when it changes.
const TAU = Math.PI * 2;
export const mg = { kind: '', st: 'ready', score: 0, best: { dood: 0, stack: 0 }, ver: 0 };
let cv = null, cx = null, W = 0, H = 0, dpr = 1, E = null, U = 1;   // (0.47.0 U: canvas px per text px, from the canvas's height)
const held = { left: false, right: false, boost: false };
export function mgInit(env) { E = env; }
export function mgOpen(kind, host) {
    mg.kind = kind; mg.st = 'ready'; mg.score = 0;
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'ph-cv'; cx = cv.getContext('2d'); }
    host.appendChild(cv); held.left = held.right = held.boost = false;
    size(); if (kind === 'dood') doodReset(); else stackReset();
    scoreV = -1; cardTexts();
}
export function mgClose() { mg.kind = ''; if (cv && cv.parentNode) cv.parentNode.removeChild(cv); }
function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = cv.parentNode.getBoundingClientRect(); W = Math.max(120, Math.round(r.width * dpr)); H = Math.max(160, Math.round(r.height * dpr));
    if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
    U = Math.max(dpr, H / 300);                                       // (0.47.0: the texts read from the couch: ~2.4 % of the screen's height on the TV; never smaller than before)
}
// input: a = 'left' / 'right' / 'confirm', down = pressed or let go
export function mgInput(a, down) {
    if (a === 'left') held.left = down; else if (a === 'right') held.right = down;
    else if (a === 'confirm') {
        held.boost = down;
        if (!down) return;
        if (mg.st !== 'play') { if (mg.kind === 'dood') doodReset(); else stackReset(); mg.st = 'play'; scoreV = -1; E.click(); return; }
        if (mg.kind === 'stack') stackDrop();
    }
}
export function mgTick(dt) {
    if (!mg.kind || !cv) return;
    if ((sizeT -= dt) <= 0) { sizeT = 1; size(); }
    dt = Math.min(dt, 0.05);
    if (mg.kind === 'dood') { if (mg.st === 'play') doodStep(dt); doodDraw(); } else { stackStep(dt); stackDraw(); }
}
let sizeT = 0;
const FONTS = {}; let fontDpr = 0;
function font(px, w) { if (fontDpr !== U) { fontDpr = U; for (const k in FONTS) delete FONTS[k]; } const k = w * 100 + px; return FONTS[k] || (FONTS[k] = w + ' ' + Math.round(px * U) + 'px system-ui, sans-serif'); }   // (0.47.0: by U, not dpr)
function txt(s, x, y, px, col, align, w) { cx.font = font(px, w || 700); cx.fillStyle = col; cx.textAlign = align || 'center'; cx.fillText(s, x, y); }
// the texts change only with the score / the state: made then, not each frame
let scoreS = '', scoreV = -1, lenS = '', killS = '', killV = -1, comboS = '', comboV = -1, cardT = '', cardL = '', cardB = '', cardGo = '';
function scoreText(v) { if (v !== scoreV) { scoreV = v; scoreS = '' + v; lenS = E.t().mg_length + '  ' + v; } return scoreS; }
function cardTexts() {
    const t = E.t(), d = mg.kind === 'dood';
    cardT = d ? t.mg_dood : t.mg_stack;
    cardL = mg.st === 'over' ? (d ? t.mg_overD : t.mg_overS).replace('%d', mg.score) : d ? t.mg_doodD : t.mg_stackD;
    cardB = t.mg_best.replace('%d', mg.best[mg.kind]); cardGo = mg.st === 'over' ? t.mg_again : t.mg_play;
    fitK = -1;                                                        // (0.47.0: new texts: fitted again)
}
function over(score) {
    mg.st = 'over'; mg.score = score;
    if (score > mg.best[mg.kind]) { mg.best[mg.kind] = score; mg.ver++; E.save(); }
    cardTexts(); E.over();
}
// ================================================================= Dood Arena
const AR = 900, NW = 8, TR = 512, SP = 6, NF = 420;                 // arena radius, worms, trail points each, their spacing, pellets
const WX = new Float32Array(NW), WY = new Float32Array(NW), WA = new Float32Array(NW), WL = new Float32Array(NW), WT = new Float32Array(NW), WDead = new Float32Array(NW);
const TX = new Float32Array(NW * TR), TY = new Float32Array(NW * TR), TH = new Int32Array(NW), TN = new Int32Array(NW);   // trails: ring buffers, head index, count
const AIT = new Float32Array(NW), AIX = new Float32Array(NW), AIY = new Float32Array(NW);
const FX = new Float32Array(NF), FY = new Float32Array(NF), FV = new Float32Array(NF), FC = new Uint8Array(NF);
const HUE = ['#ffcf3f', '#ff5f8f', '#4ee08a', '#4aa3ff', '#b26bff', '#ff8a3d', '#3fe0d0', '#f2f2f2'];
const HUE2 = ['#c78f00', '#b3264f', '#1f8f50', '#1b5fae', '#6b2fb3', '#b3521a', '#1a9a8c', '#9a9a9a'];
const FCOL = ['#ffe27a', '#ff9ab8', '#9bf5bf', '#a6d2ff', '#d9b3ff', '#ffc08a'];
export const DOOD_NAMES = ['Hamid', 'Zizou', 'Lalla', 'Boubou', 'Tarik', 'Wiwi', 'Sbaa'];
let seed = 99;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
let doodT = 0, killN = 0;
function doodReset() {
    for (let i = 0; i < NF; i++) newFood(i, -1, 0);
    for (let w = 0; w < NW; w++) spawnWorm(w, w === 0);
    doodT = 0; killN = 0;
}
function newFood(i, x, y) {
    if (x < 0) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (AR - 30); FX[i] = Math.cos(a) * r; FY[i] = Math.sin(a) * r; FV[i] = 1; }
    else { FX[i] = x; FY[i] = y; FV[i] = 2.2; }
    FC[i] = Math.floor(rnd() * FCOL.length);
}
function spawnWorm(w, me) {
    const a = rnd() * TAU, r = me ? 0 : 250 + rnd() * (AR - 350);
    WX[w] = Math.cos(a) * r; WY[w] = Math.sin(a) * r; WA[w] = rnd() * TAU; WL[w] = me ? 16 : 12 + rnd() * 30; WT[w] = 0; WDead[w] = 0;
    TH[w] = 0; TN[w] = 1; TX[w * TR] = WX[w]; TY[w * TR] = WY[w]; AIT[w] = 0;
}
function radius(w) { return 7 + Math.min(10, WL[w] * 0.06); }
function trail(w, k, out) { const i = ((TH[w] - k) % TR + TR) % TR; out[0] = TX[w * TR + i]; out[1] = TY[w * TR + i]; }
const Q = new Float32Array(2);
function kill(w) {
    const n = Math.min(TN[w], Math.ceil(WL[w])); let f = 0;
    for (let k = 0; k < n; k += 2) {                                 // the body becomes pellets (replacing the farthest plain ones)
        trail(w, k, Q);
        for (let tries = 0; tries < 6; tries++) { f = Math.floor(rnd() * NF); if (FV[f] < 2) break; }
        newFood(f, Q[0] + (rnd() - 0.5) * 8, Q[1] + (rnd() - 0.5) * 8);
    }
    WDead[w] = 2.2; TN[w] = 0;
}
function doodStep(dt) {
    doodT += dt;
    for (let w = 0; w < NW; w++) {
        if (WDead[w] > 0) { if (w > 0 && (WDead[w] -= dt) <= 0) spawnWorm(w, false); continue; }
        let turn = 0, boost = false;
        if (w === 0) { turn = (held.right ? 1 : 0) - (held.left ? 1 : 0); const sx = E.stickX(); if (Math.abs(sx) > 0.2) turn = sx; boost = held.boost && WL[0] > 12; }
        else turn = aiTurn(w, dt);
        if (w > 0 && AIT[w] < 0) boost = WL[w] > 14;
        WA[w] += turn * 3.3 * dt;
        const v = boost ? 210 : 115;
        if (boost) WL[w] -= dt * 2.4;
        WX[w] += Math.cos(WA[w]) * v * dt; WY[w] += Math.sin(WA[w]) * v * dt;
        trail(w, 0, Q);
        if (Math.hypot(WX[w] - Q[0], WY[w] - Q[1]) >= SP) { TH[w] = (TH[w] + 1) % TR; TX[w * TR + TH[w]] = WX[w]; TY[w * TR + TH[w]] = WY[w]; if (TN[w] < TR) TN[w]++; }
        if (WX[w] * WX[w] + WY[w] * WY[w] > AR * AR) { kill(w); if (w === 0) { over(Math.floor(WL[0])); return; } continue; }
        const r = radius(w);                                         // eat
        for (let i = 0; i < NF; i++) { const dx = FX[i] - WX[w], dy = FY[i] - WY[w]; if (dx * dx + dy * dy < (r + 6) * (r + 6)) { WL[w] += FV[i] * 0.5; newFood(i, -1, 0); } }
    }
    for (let w = 0; w < NW; w++) {                                   // a head against another's body
        if (WDead[w] > 0) continue;
        const r = radius(w) * 0.8;
        for (let o = 0; o < NW; o++) {
            if (o === w || WDead[o] > 0) continue;
            const ro = radius(o), n = Math.min(TN[o], Math.ceil(WL[o])), lim = (r + ro) * (r + ro);
            if (Math.abs(WX[w] - WX[o]) > n * SP + 40 && Math.abs(WY[w] - WY[o]) > n * SP + 40) continue;
            let hit = false;
            for (let k = 0; k < n; k++) { trail(o, k, Q); const dx = Q[0] - WX[w], dy = Q[1] - WY[w]; if (dx * dx + dy * dy < lim) { hit = true; break; } }
            if (hit) { kill(w); if (w === 0) { over(Math.floor(WL[0])); return; } if (o === 0) { killN++; E.tick(); } break; }
        }
    }
}
function aiTurn(w, dt) {                                             // to the nearest pellet; away from bodies ahead and the wall
    if ((AIT[w] -= dt) <= 0 || AIT[w] < -1.2) {
        AIT[w] = 0.25 + rnd() * 0.2; let best = 1e9;
        for (let i = 0; i < NF; i += 2) { const dx = FX[i] - WX[w], dy = FY[i] - WY[w], d = dx * dx + dy * dy - FV[i] * 4000; if (d < best) { best = d; AIX[w] = FX[i]; AIY[w] = FY[i]; } }
        if (WL[w] > 30 && rnd() < 0.15 && WDead[0] <= 0) { AIX[w] = WX[0] + Math.cos(WA[0]) * 60; AIY[w] = WY[0] + Math.sin(WA[0]) * 60; AIT[w] = -0.01; }   // (a cut in front of him, sprinting)
    }
    const ax = WX[w] + Math.cos(WA[w]) * 55, ay = WY[w] + Math.sin(WA[w]) * 55;
    if (ax * ax + ay * ay > (AR - 40) * (AR - 40)) return angTo(WA[w], Math.atan2(-WY[w], -WX[w]));
    for (let o = 0; o < NW; o++) {
        if (o === w || WDead[o] > 0) continue;
        const n = Math.min(TN[o], Math.ceil(WL[o])), lim = (radius(o) + 26) * (radius(o) + 26);
        for (let k = 0; k < n; k += 3) { trail(o, k, Q); const dx = Q[0] - ax, dy = Q[1] - ay; if (dx * dx + dy * dy < lim) return angTo(WA[w], Math.atan2(WY[w] - Q[1], WX[w] - Q[0])); }
    }
    return angTo(WA[w], Math.atan2(AIY[w] - WY[w], AIX[w] - WX[w])) * 0.8;
}
function angTo(a, b) { let d = b - a; d -= Math.round(d / TAU) * TAU; return d > 0.15 ? 1 : d < -0.15 ? -1 : d / 0.15; }
function doodDraw() {
    const c = cx, S = Math.min(W, H) / 560, camX = WDead[0] > 0 ? 0 : WX[0], camY = WDead[0] > 0 ? 0 : WY[0];
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0c0f1a'; c.fillRect(0, 0, W, H);
    c.setTransform(S, 0, 0, S, W / 2 - camX * S, H / 2 - camY * S);
    // the floor: hexes as rows of dots, the arena's rim
    c.fillStyle = '#18203a'; const x0 = camX - W / S / 2, x1 = camX + W / S / 2, y0 = camY - H / S / 2, y1 = camY + H / S / 2;
    for (let y = Math.floor(y0 / 46) * 46; y < y1; y += 46) for (let x = Math.floor(x0 / 46) * 46 + ((y / 46) & 1) * 23; x < x1; x += 46) c.fillRect(x - 2, y - 2, 4, 4);
    c.strokeStyle = '#e0242f'; c.lineWidth = 10; c.beginPath(); c.arc(0, 0, AR, 0, TAU); c.stroke();
    for (let i = 0; i < NF; i++) {                                   // pellets: a glow and a core
        if (FX[i] < x0 - 10 || FX[i] > x1 + 10 || FY[i] < y0 - 10 || FY[i] > y1 + 10) continue;
        const p = 0.6 + 0.4 * Math.sin(doodT * 4 + i), r = FV[i] > 1.5 ? 5.5 : 3.6;
        c.globalAlpha = 0.25 * p; c.fillStyle = FCOL[FC[i]]; c.beginPath(); c.arc(FX[i], FY[i], r * 2.2, 0, TAU); c.fill();
        c.globalAlpha = 1; c.beginPath(); c.arc(FX[i], FY[i], r, 0, TAU); c.fill();
    }
    for (let w = NW - 1; w >= 0; w--) {                              // worms: tail to head, two-tone stripes, eyes
        if (WDead[w] > 0) continue;
        const n = Math.min(TN[w], Math.ceil(WL[w])), r = radius(w);
        for (let k = n - 1; k >= 0; k--) { trail(w, k, Q); c.fillStyle = ((k >> 2) & 1) ? HUE2[w] : HUE[w]; c.beginPath(); c.arc(Q[0], Q[1], r, 0, TAU); c.fill(); }
        const ca = Math.cos(WA[w]), sa = Math.sin(WA[w]);
        for (let s = -1; s <= 1; s += 2) {
            const ex = WX[w] + ca * r * 0.35 - sa * r * 0.5 * s, ey = WY[w] + sa * r * 0.35 + ca * r * 0.5 * s;
            c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, r * 0.38, 0, TAU); c.fill();
            c.fillStyle = '#111'; c.beginPath(); c.arc(ex + ca * r * 0.14, ey + sa * r * 0.14, r * 0.2, 0, TAU); c.fill();
        }
        if (w > 0 && Math.abs(WX[w] - camX) < W / S && Math.abs(WY[w] - camY) < H / S) { c.setTransform(1, 0, 0, 1, 0, 0); txt(DOOD_NAMES[w - 1], (WX[w] - camX) * S + W / 2, (WY[w] - camY - r - 8) * S + H / 2, 10, 'rgba(255,255,255,0.7)', 'center', 600); c.setTransform(S, 0, 0, S, W / 2 - camX * S, H / 2 - camY * S); }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    scoreText(Math.floor(WL[0])); txt(lenS, 12 * U, 22 * U, 13, '#fff', 'left');   // (0.47.0: placed by U as the sizes)
    if (killN) { if (killN !== killV) { killV = killN; killS = '✕ ' + killN; } txt(killS, 12 * U, 40 * U, 12, '#ffcf3f', 'left'); }
    if (mg.st !== 'play') card();
}
function card() {
    const c = cx;
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, W, H);
    fitCard();                                                        // (0.47.0: larger texts, each shrunk to the width if it would not fit)
    txt(cardT, W / 2, H * 0.36, FIT[0], '#fff');
    const l2 = cardL2 ? FIT[1] * U * 1.25 : 0;                       // (0.47.0: a long line in two)
    txt(cardL1, W / 2, H * 0.36 + 30 * U, FIT[1], 'rgba(235,235,245,0.75)', 'center', 500);
    if (cardL2) txt(cardL2, W / 2, H * 0.36 + 30 * U + l2, FIT[1], 'rgba(235,235,245,0.75)', 'center', 500);
    txt(cardB, W / 2, H * 0.36 + 52 * U + l2, FIT[2], '#ffcf3f', 'center', 600);
    const p = 0.75 + 0.25 * Math.sin(performance.now() / 260);
    c.globalAlpha = p; txt(cardGo, W / 2, H * 0.7, FIT[3], '#4ee08a'); c.globalAlpha = 1;
}
// (0.47.0) the card's four text sizes (text px), measured again only when the texts or the canvas change
const FIT = [26, 12, 12, 15], FIT0 = [26, 12, 12, 15], FITW = [700, 500, 600, 700];
let fitK = -1, cardL1 = '', cardL2 = '';
function fitCard() {
    const k = W * 100000 + H; if (k === fitK) return; fitK = k;
    const room = W * 0.92;
    for (let i = 0; i < 4; i++) {
        const s = i === 0 ? cardT : i === 1 ? cardL : i === 2 ? cardB : cardGo;
        cx.font = font(FIT0[i], FITW[i]); let m = cx.measureText(s).width;
        if (i === 1) {                                                // the description: in two lines (cut at the space nearest the middle) before it shrinks
            cardL1 = s; cardL2 = '';
            if (m > room) { let cut = -1; for (let j = 0; j < s.length; j++) if (s[j] === ' ' && (cut < 0 || Math.abs(j - s.length / 2) < Math.abs(cut - s.length / 2))) cut = j; if (cut > 0) { cardL1 = s.slice(0, cut); cardL2 = s.slice(cut + 1); m = Math.max(cx.measureText(cardL1).width, cx.measureText(cardL2).width); } }
        }
        FIT[i] = m > room ? Math.max(6, Math.floor(FIT0[i] * room / m * 2) / 2) : FIT0[i];
    }
}
// ================================================================= Kasbah Stack
const NB = 64, BH = 26;                                              // storeys kept, storey height (world units, the screen 320 wide)
const BX = new Float32Array(NB), BW = new Float32Array(NB);         // each storey: left x, width (ring by index % NB)
let sky = null, skyK = -1;
let sN = 0, mX = 0, mW = 0, mV = 0, camY = 0, combo = 0, fallX = 0, fallW = 0, fallY = 0, fallV = 0, fallT = 0, flash = 0;
const SC = ['#e8c9a0', '#d9a066', '#c2774a', '#9fb7a8', '#3d8f7a', '#2f5f8f', '#c94f4f', '#e0b84f'];
const SC2 = ['#c9a77c', '#b9824c', '#9c5a34', '#7e9688', '#2c6f5e', '#22466b', '#a13b3b', '#b8952f'];
function stackReset() { sN = 1; BX[0] = 60; BW[0] = 200; mW = 200; newMover(); camY = 0; combo = 0; fallT = 0; flash = 0; }
function newMover() { mV = (90 + Math.min(220, sN * 7)) * (sN & 1 ? 1 : -1); mX = mV > 0 ? -mW : 320; }
function stackDrop() {
    const i = (sN - 1) % NB, lx = BX[i], lw = BW[i];
    let a = Math.max(lx, mX), b = Math.min(lx + lw, mX + mW);
    if (b - a <= 0) { fallX = mX; fallW = mW; fallY = sN * BH; fallV = 0; fallT = 2; over(sN - 1); E.tick(); return; }
    if (Math.abs(mX - lx) < 4) { a = lx; b = lx + lw; combo++; flash = 1; if (combo >= 3) { a = Math.max(0, a - 6); b = Math.min(320, b + 6); } E.click(); }   // perfect
    else { combo = 0; fallW = mW - (b - a); fallX = mX < lx ? mX : b; fallY = sN * BH; fallV = 0; fallT = 2; E.tick(); }
    const j = sN % NB; BX[j] = a; BW[j] = b - a; mW = b - a; sN++;
    mg.score = sN - 1; newMover();
}
function stackStep(dt) {
    if (mg.st === 'play') { mX += mV * dt; if (mX > 320) { mX = 320; mV = -Math.abs(mV); } else if (mX < -mW) { mX = -mW; mV = Math.abs(mV); } }
    camY += (Math.max(0, sN * BH - 260) - camY) * Math.min(1, dt * 4);
    if (fallT > 0) { fallT -= dt; fallV += 900 * dt; fallY -= fallV * dt; }
    if (flash > 0) flash -= dt * 2.5;
}
function storey(c, x, y, w, k) {                                     // a storey: the wall, its top edge, windows
    const ci = Math.floor(k / 4) % SC.length;
    c.fillStyle = SC[ci]; c.fillRect(x, y - BH, w, BH);
    c.fillStyle = SC2[ci]; c.fillRect(x, y - BH, w, 4);
    c.fillStyle = 'rgba(40,24,16,0.55)';
    for (let wx = x + 12; wx + 8 < x + w - 6; wx += 26) { c.fillRect(wx, y - BH + 9, 8, 11); }
}
function stackDraw() {
    const c = cx, s = W / 320, h = H / s, k = Math.min(1, camY / 2600);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const gk = (k < 0.35 ? 0 : k < 0.5 ? 1 : k < 0.7 ? 2 : 3) * 100000 + H;   // the sky darkening with height (a new gradient only when it changes)
    if (gk !== skyK) { skyK = gk; sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, k < 0.5 ? '#3a7bd5' : '#0b1430'); sky.addColorStop(1, k < 0.35 ? '#ffd9a0' : k < 0.7 ? '#e0705a' : '#1b2550'); }
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    if (k > 0.6) { c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect((i * 97 % 320) * s, (i * 53 % 400) * s * 0.6, 2, 2); }
    c.setTransform(s, 0, 0, s, 0, 0);
    const base = h - 30 + camY;                                       // world y 0 (the ground) on screen
    c.fillStyle = '#6b5a3f'; c.fillRect(0, base, 320, 60);
    const first = Math.max(0, sN - Math.ceil(h / BH) - 2);
    for (let n = first; n < sN; n++) { const i = n % NB; storey(c, BX[i], base - n * BH, BW[i], n); }
    if (mg.st === 'play') storey(c, mX, base - sN * BH, mW, sN);
    if (fallT > 0) { c.globalAlpha = Math.max(0, fallT / 2); storey(c, fallX, base - fallY, fallW, sN); c.globalAlpha = 1; }
    if (flash > 0) { c.globalAlpha = flash * 0.6; c.fillStyle = '#fff'; const i = (sN - 1) % NB; c.fillRect(BX[i] - 3, base - (sN - 1) * BH - BH - 3, BW[i] + 6, BH + 6); c.globalAlpha = 1; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    txt(scoreText(sN - 1), W / 2, 44 * U, 30, '#fff');   // (0.47.0: by U)
    if (combo >= 2 && mg.st === 'play') { if (combo !== comboV) { comboV = combo; comboS = E.t().mg_perfect.replace('%d', combo); } txt(comboS, W / 2, 64 * U, 12, '#ffcf3f'); }
    if (mg.st !== 'play') card();
}
// dev / the checks: where the sliding storey is against the last one
export function mgState() { const i = (sN - 1) % NB; return { mx: mX, mw: mW, lx: BX[i], lw: BW[i], st: mg.st, n: sN - 1 }; }
