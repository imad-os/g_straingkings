// Fighting together (0.68.0, docs/MULTIPLAYER_PLAN.md phase 4). Each device runs its own enemies (src/sim/agents.js: the police,
// the crews); the other device draws them (a "ghost": a person of the crowd's kind, P.ghost = his agent's id, posed from his
// messages, 10 a second). A hit on a ghost goes to his device as 'K' and his device hurts the real one; the shots each player
// fires are drawn and heard on the other's ('S'). Nothing here allocates per frame (the messages' arrays are kept and reused).
// (0.69.0, phase 5: careers together) the suspects of a police call or case are sent too, with where they stand (SUS: calm, hands up,
// in cuffs ...), so the teammate sees them and gives them orders (src/net/career.js); not a threat unless they fight.
import { newPerson, dress, clipOf, crowd } from '../world/people.js';
import { rng } from '../engine/math.js';
import { agents, ghostOutfit } from '../sim/agents.js';
import { WEAPONS } from '../sim/combat.js';
import { spawnFx } from '../world/fx.js';
import { gunshot } from '../audio/sound.js';
import { clipName } from './remote.js';

const NG = 8;
// (0.69.0) a suspect's state (src/sim/cop.js A.sus.st), as its index in the message; 0: not a suspect
export const SUS = ['', 'calm', 'stopped', 'hands', 'down', 'faint', 'wake', 'cuffed', 'cuffing', 'flee', 'hostile', 'custody', 'held', 'booked', 'free', 'board', 'drive', 'out', 'escaped', 'dead'];
// his enemies drawn here: P (in crowd.extra), id (his agent's index + 1, 0 free), where his last message put them (tx..th), eased
export const GH = [];
function ghost(i) {
    let G = GH[i];
    if (!G) {
        const P = newPerson(); dress(P, rng(7300 + i)); P.on = false; P.stand = true; P.hp = 100; P.down = 0;
        crowd.extra.push(P);
        G = { P, id: 0, t: 0, x: 0, y: 0, z: 0, h: 0, tx: 0, ty: 0, tz: 0, th: 0, clip: '', frame: 0, role: -1, uni: -2, body: -1, w: 0, dead: false, hat: -1, hatC: null, sus: 0 };   // (0.69.0 sus: SUS index)
        GH[i] = G;
    }
    return G;
}
function turn(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }
// ['E', ...]: every one he sends now; the ones not in it are gone (freed, or out of his range)
export function foesMsg(m, now, ex, ez) {
    for (let i = 0; i < NG; i++) { const G = GH[i]; if (G) G.seen = false; }
    for (let k = 1; k < m.length; k++) {
        const e = m[k], id = e[0] | 0;
        let G = null;
        for (let i = 0; i < NG; i++) { const Q = GH[i]; if (Q && Q.id === id) { G = Q; break; } }
        if (!G) for (let i = 0; i < NG; i++) { const Q = ghost(i); if (!Q.id || now - Q.t > 600) { G = Q; G.id = id; G.role = -1; G.x = e[1]; G.y = e[2]; G.z = e[3]; G.h = e[4]; break; } }
        if (!G) continue;
        G.seen = true; G.t = now;
        G.tx = e[1]; G.ty = e[2]; G.tz = e[3]; G.th = e[4]; G.clip = e[5]; G.frame = e[6]; G.w = e[9] | 0;
        if (Math.abs(G.x - G.tx) + Math.abs(G.z - G.tz) > 10) { G.x = G.tx; G.y = G.ty; G.z = G.tz; G.h = G.th; }
        const role = e[7] | 0, uni = e[10] | 0, body = e[11] | 0;
        if (role !== G.role || uni !== G.uni || body !== G.body) { G.role = role; G.uni = uni; G.body = body; const O = ghostOutfit(G.P, role, uni < 0 ? 0 : uni, body); G.hat = O.hat; G.hatC = O.hatC; }
        const st = e[8] | 0, P = G.P;
        G.dead = (st & 1) !== 0; P.hp = G.dead ? 0 : 100; P.down = G.dead ? 1 : 0; P.threat = !G.dead && !(st & 4); G.sus = e[12] | 0;   // (0.69.0: 4, a suspect who is not fighting)
        if (st & 2) {                                                  // he fired: the flash at his gun, the shot (quieter far from me)
            const W = WEAPONS[G.w] || WEAPONS[2], hx = Math.sin(G.th), hz = Math.cos(G.th), gx = G.tx + hx * 0.67 - hz * 0.18, gz = G.tz + hz * 0.67 + hx * 0.18;
            spawnFx(0, gx, G.ty + 1.38, gz, 0, 0, 0, 0.06, 0.2, 0.3, 2.4, 1.7, 0.7, 0);
            const att = 1 - Math.min(1, Math.hypot(G.tx - ex, G.tz - ez) / 110); if (att > 0.05) gunshot((W.loud || 1) * att * 0.85, W.id === 'smg' || W.id === 'rifle', 1, W.id === 'shotgun' || W.id === 'rifle' ? W.id : '');
        }
    }
    for (let i = 0; i < NG; i++) { const G = GH[i]; if (G && G.id && !G.seen) { G.id = 0; G.P.on = false; } }
}
// every step: eased toward his messages; hidden after 0.6 s with none, or when he is not in my town
export function foesStep(dt, sameTown, now) {
    const k = Math.min(1, dt * 12);
    for (let i = 0; i < NG; i++) {
        const G = GH[i]; if (!G) continue;
        const P = G.P;
        if (!G.id || !sameTown || now - G.t > 600) { P.on = false; continue; }
        G.x += (G.tx - G.x) * k; G.y += (G.ty - G.y) * k; G.z += (G.tz - G.z) * k; G.h = turn(G.h, G.th, k);
        const c = clipOf(G.clip) || clipOf('idle');
        P.on = true; P.ghost = G.id; P.x = P.rx = G.x; P.y = G.y; P.z = P.rz = G.z; P.h = P.rh = G.h; P.clip2 = null; P.w2 = 0;
        if (c) { P.clip = c; P.frame = Math.max(0, Math.min(c.n - 1, G.frame)); }
    }
}
export function foesOff() { for (let i = 0; i < NG; i++) { const G = GH[i]; if (G) { G.id = 0; G.sus = 0; G.P.on = false; } } }
// (src/main.js fillWeapons) his enemies' guns and caps: fn(P, weapon) and hat(P, hat, colour); (0.69.0) cuffs(P) on a suspect in cuffs
export function foesDraw(gun, hat, cuffs) {
    for (let i = 0; i < NG; i++) {
        const G = GH[i]; if (!G || !G.id || !G.P.on) continue;
        if (!G.dead && G.w > 0) gun(G.P, G.w);
        if (G.hat >= 0) hat(G.P, G.hat, G.hatC);
        if (cuffs && (G.sus === 7 || G.sus === 11 || G.sus === 13)) cuffs(G.P);
    }
}
// ---------------------------------------------------------------- mine, for his device
const EM = ['E'], ER = []; for (let i = 0; i < NG; i++) ER.push([0, 0, 0, 0, 0, '', 0, 0, 0, 0, 0, 0, 0]);
let had = false;
// ['E', ...] of my enemies within 90 m of him (alive and hostile, or lying dead; 0.69.0: and my call's suspects), or null when there is nothing new to say
export function foesOut(mx, mz) {
    const L = agents.list; let n = 0;
    for (let i = 0; i < L.length && n < NG; i++) {
        const A = L[i], P = A.P;
        if (!A.on || A.inCar || !P.on || P.ghost || !(A.hostile || A.sus || (P.hp <= 0 && P.down > 0))) continue;
        const dx = A.x - mx, dz = A.z - mz; if (dx * dx + dz * dz > 90 * 90 || !Number.isFinite(P.rx) || !Number.isFinite(P.y)) continue;
        const e = ER[n++];
        e[0] = i + 1; e[1] = P.rx; e[2] = P.y; e[3] = P.rz; e[4] = P.rh || 0; e[5] = clipName(P.clip); e[6] = Math.min(1e4, P.frame || 0);
        const si = A.sus ? SUS.indexOf(A.sus.st) : 0;
        e[7] = A.role | 0; e[8] = (P.hp <= 0 ? 1 : 0) | (A.fired ? 2 : 0) | (si > 0 && !A.hostile ? 4 : 0); e[9] = Math.max(0, Math.min(7, A.w | 0)); e[10] = A.role === 0 ? Math.max(0, Math.min(99, A.uniK | 0)) : -1; e[11] = P.body ? 1 : 0; e[12] = si > 0 ? si : 0;
        A.fired = false;
    }
    if (!n && !had) return null;
    had = n > 0;
    EM.length = 1; for (let i = 0; i < n; i++) EM.push(ER[i]);
    return EM;
}
// his hit on one of mine: the agent his message names (alive, on)
export function mateFoe(id) { const A = agents.list[id - 1]; return A && A.on && A.P.on ? A : null; }
