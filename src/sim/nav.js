// The phone's GPS (0.10.0, owner 2026-12-01, docs/phone_funcs.md 2): one destination at a time, anywhere in the city, on foot
// or driving. The route is the real A* way along the streets (src/sim/route.js findRoute): driving keeps one-way streets,
// walking goes both ways. It is found again when he strays from it (more than 22 m from the line), when he gets in or out of a
// vehicle, and every 6 s while moving; between those, only cheap checks (a third of a second). Kept: the distance left along
// the route, the arrival time, the next turn (left / right, how far, onto which street). Arrived within 14 m on foot, 22 m in
// a vehicle. Saved and recent destinations go into the phone's save (src/ui/phone.js). Nothing allocated per step.
import { findRoute, carRoute, routeInfo } from './route.js';
import { streetAt, driveRoadAt } from '../world/world.js';

export const nav = {
    on: false, kind: '', id: '', name: '', tx: 0, tz: 0,
    route: new Float32Array(4096), rn: 0, mode: 0,           // mode: 0 auto (walking on foot, driving in a vehicle), 1 walking, 2 driving
    walk: true, left: 0, eta: 0, turn: 0, turnD: 0, turnSt: null, lane: 0, reach: 1,   // lane: -1 keep left / +1 keep right before a turn on a wide street (driving); reach < 1: only near it (0.13.1)
    seg: 0, off: 0, base: 0,   // base: how far off the line he was when it was found (off the streets)
    routeT: 0, checkT: 0, lastX: 0, lastZ: 0, lastDrive: false, ver: 0, arrived: '', hide: false,   // arrived: the name, for the phone's notice
    saved: [], recent: []                                      // [{ k, id, n, x, z }] (kind, id, name, place)
};
const W = new Float32Array(2);
// the point dist metres along the route from point i (dir -1 back, +1 ahead), into W
function reach(i, dir, dist) {
    const R = nav.route, n = nav.rn; let j = i, x = R[i * 2], z = R[i * 2 + 1], d = 0;
    while (j + dir >= 0 && j + dir < n) {
        const nx = R[(j + dir) * 2], nz = R[(j + dir) * 2 + 1], l = Math.sqrt((nx - x) * (nx - x) + (nz - z) * (nz - z));
        if (d + l >= dist) { const f = (dist - d) / (l || 1); W[0] = x + (nx - x) * f; W[1] = z + (nz - z) * f; return; }
        d += l; x = nx; z = nz; j += dir;
    }
    W[0] = x; W[1] = z;
}
export const SPEED_WALK = 3.4, SPEED_DRIVE = 10.5;             // m/s for the arrival time (a jog; the city's average in a car)

export function navSet(kind, id, name, x, z) {
    nav.on = true; nav.kind = kind; nav.id = id; nav.name = name; nav.tx = x; nav.tz = z;
    nav.rn = 0; nav.routeT = 0; nav.checkT = 0; nav.arrived = ''; nav.ver++;
    const R = nav.recent; for (let i = R.length - 1; i >= 0; i--) if (R[i].k === kind && R[i].id === id) R.splice(i, 1);
    R.unshift({ k: kind, id, n: name, x: Math.round(x), z: Math.round(z) }); if (R.length > 8) R.length = 8;
}
export function navClear() { nav.on = false; nav.rn = 0; nav.ver++; }
export function navSave() {                                    // keep the current destination (at most 10)
    if (!nav.on) return false;
    const S = nav.saved; for (let i = 0; i < S.length; i++) if (S[i].k === nav.kind && S[i].id === nav.id) return false;
    S.unshift({ k: nav.kind, id: nav.id, n: nav.name, x: Math.round(nav.tx), z: Math.round(nav.tz) }); if (S.length > 10) S.length = 10;
    nav.ver++; return true;
}
export function navUnsave(i) { nav.saved.splice(i, 1); nav.ver++; }
export function navIsSaved() { const S = nav.saved; for (let i = 0; i < S.length; i++) if (S[i].k === nav.kind && S[i].id === nav.id) return true; return false; }

// each game step: hx, hz where he is; driving: in a vehicle
export function navStep(dt, hx, hz, driving) {
    if (!nav.on) return;
    const walk = nav.mode === 1 || (nav.mode === 0 && !driving);
    const dT = Math.hypot(nav.tx - hx, nav.tz - hz);
    if (dT < (driving ? 22 : 14)) { nav.arrived = nav.name; navClear(); return; }
    nav.routeT -= dt; nav.checkT -= dt;
    let again = (nav.rn < 2 && nav.routeT <= 0) || walk !== nav.walk || driving !== nav.lastDrive;   // (0.47.0: no route: tried again every 2 s, not every step)
    if (!again && nav.rn < 2) { nav.left = dT; nav.eta = dT / (walk ? SPEED_WALK : SPEED_DRIVE); return; }
    if (!again && nav.checkT <= 0) {                           // 3 times a second: how far along, how far off the line
        nav.checkT = 0.33; along(hx, hz);
        if (nav.off > nav.base + 22) again = true;
        else if (nav.routeT <= 0 && Math.abs(hx - nav.lastX) + Math.abs(hz - nav.lastZ) > 40) again = true;
    }
    if (!again) { nav.eta = nav.left / (walk ? SPEED_WALK : SPEED_DRIVE); return; }
    nav.walk = walk; nav.lastDrive = driving; nav.routeT = 6; nav.lastX = hx; nav.lastZ = hz;
    nav.rn = dT < 30 ? 0 : walk ? findRoute(hx, hz, nav.tx, nav.tz, nav.route, 2048, false, true) : carRoute(hx, hz, nav.tx, nav.tz, nav.route, 2048); nav.reach = nav.rn ? routeInfo.reach : 1;   // (0.13.1: walking on every street, lane and flight of steps)
    if (nav.rn < 2) { nav.left = dT; nav.turn = 0; nav.eta = dT / (walk ? SPEED_WALK : SPEED_DRIVE); nav.ver++; nav.routeT = 2; return; }   // (0.47.0: the next try in 2 s)
    along(hx, hz); nav.base = nav.off; nav.eta = nav.left / (walk ? SPEED_WALK : SPEED_DRIVE); nav.ver++;
}
// where he is along the route: the nearest segment, the distance off it, the distance left, the next turn
export function navAlong(hx, hz) { along(hx, hz); }
function along(hx, hz) {
    const R = nav.route, n = nav.rn; let best = 1e18, bi = 0, bt = 0;
    for (let i = 0; i < n - 1; i++) {
        const ax = R[i * 2], az = R[i * 2 + 1], dx = R[i * 2 + 2] - ax, dz = R[i * 2 + 3] - az, l2 = dx * dx + dz * dz || 1e-6;
        const t = Math.max(0, Math.min(1, ((hx - ax) * dx + (hz - az) * dz) / l2)), ex = ax + dx * t - hx, ez = az + dz * t - hz, d = ex * ex + ez * ez;
        if (d < best) { best = d; bi = i; bt = t; }
    }
    nav.seg = bi; nav.off = Math.sqrt(best);
    let left = 0;
    { const dx = R[bi * 2 + 2] - R[bi * 2], dz = R[bi * 2 + 3] - R[bi * 2 + 1]; left += Math.sqrt(dx * dx + dz * dz) * (1 - bt); }
    // the next turn: at each point, the way in over the last 9 m against the way out over the next 9 m (the route's points are
    // close together on bends: one point's own angle says little); the first that turns more than ~40 degrees
    let turnFound = false; nav.turn = 0;
    for (let i = bi + 1; i < n - 1; i++) {
        const bx = R[i * 2 + 2] - R[i * 2], bz = R[i * 2 + 3] - R[i * 2 + 1], lb = Math.sqrt(bx * bx + bz * bz);
        if (!turnFound && left > 6) {
            reach(i, -1, 9); const ax = R[i * 2] - W[0], az = R[i * 2 + 1] - W[1];
            reach(i, 1, 9); const cx = W[0] - R[i * 2], cz = W[1] - R[i * 2 + 1];
            const la = Math.sqrt(ax * ax + az * az), lc = Math.sqrt(cx * cx + cz * cz);
            if (la > 4 && lc > 4) {
                const dot = (ax * cx + az * cz) / (la * lc), side = (cz * ax - cx * az) / (la * lc);   // (the screen's right of a way f is (-fz, fx): math.js lookAt)
                if (dot < 0.76) {
                    turnFound = true; nav.turn = side > 0 ? 1 : -1; nav.turnD = left;
                    nav.turnSt = streetAt(R[i * 2] + cx / lc * 6, R[i * 2 + 1] + cz / lc * 6, 12);
                }
            }
        }
        left += lb;
    }
    nav.left = left;
    nav.lane = 0;                                                       // (0.13.1) the lane to be in for the next turn: a wide street, the turn near
    if (!nav.walk && nav.turn && nav.turnD < 220) { const r = driveRoadAt(hx, hz, LW); if (r && r.hw >= 4.5 && LW[1] < 12) nav.lane = nav.turn; }
}
const LW = new Float32Array(2);
export function navLoad(o) {
    if (!o || typeof o !== 'object') return;
    const ok = (a) => Array.isArray(a) ? a.filter(d => d && typeof d.n === 'string' && isFinite(d.x) && isFinite(d.z)).slice(0, 10).map(d => ({ k: String(d.k || 'pin'), id: String(d.id || ''), n: d.n.slice(0, 60), x: +d.x, z: +d.z })) : [];
    nav.saved = ok(o.s); nav.recent = ok(o.r).slice(0, 8); nav.mode = o.m === 1 || o.m === 2 ? o.m : 0;
}
export function navSaveData() { return { s: nav.saved, r: nav.recent, m: nav.mode }; }
