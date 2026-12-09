// (0.39.0, owner 2026-12-09: "racers need to be with other cars, not just time racing: at each race place 3 or 4 cars
// waiting") Three rivals wait at every street race's start (lined up ahead of the marker, lights on) whenever he comes within
// 180 m; the race is against them: they drive the real route to the finish (the story's driven-car code: slower before
// corners, behind traffic), each at its own pace, a little slower when far ahead of him and a little quicker when far behind
// (so a race stays a race). His place = how many have less of the way left; the prize goes by the place he finishes in
// (1st 18 000, 2nd 7 000, 3rd 3 000 DH). Afterwards they stay where they stopped until he is far away. Nothing allocated per
// step (the routes and their lengths are typed arrays made when the rivals are).
import { npcMake, npcRoute, npcDrive, npcFree } from './missions.js';
import { findRoute } from './route.js';
import { C3_VARS } from '../world/car.js';

export const PRIZE = [18000, 7000, 3000, 0];
const LOOK = [['sedan', [0.75, 0.06, 0.05]], ['suv', [0.05, 0.05, 0.06]], ['c3', null]];
const PACE = [21.5, 23, 24.5];                                    // m/s on the straights (77 - 88 km/h)
export const racers = { R: null, N: [], fin: 0, place: 1, pRem: 0, seg: 0 };
const ROUTE = new Float32Array(1024), CUM = new Float32Array(512);
let rn = 0;

function cumOf(R, n, out) { out[0] = 0; for (let i = 1; i < n; i++) out[i] = out[i - 1] + Math.hypot(R[i * 2] - R[i * 2 - 2], R[i * 2 + 1] - R[i * 2 - 1]); }
// the three rivals lined up ahead of the start along the race's first street
function makeAt(R) {
    rn = findRoute(R.px, R.pz, R.fx, R.fz, ROUTE, 512, true); if (rn < 2) return false;
    cumOf(ROUTE, rn, CUM);
    racers.R = R; racers.N.length = 0;
    for (let k = 0; k < 3; k++) {
        const d = 10 + k * 9; let i = 1; while (i < rn - 1 && CUM[i] < d) i++;
        const f = (d - CUM[i - 1]) / Math.max(0.01, CUM[i] - CUM[i - 1]), x = ROUTE[i * 2 - 2] + (ROUTE[i * 2] - ROUTE[i * 2 - 2]) * Math.min(1, f), z = ROUTE[i * 2 - 1] + (ROUTE[i * 2 + 1] - ROUTE[i * 2 - 1]) * Math.min(1, f);
        const L = LOOK[k], N = npcMake(L[0], x, z, L[1] || C3_VARS[(R.id.length + k) % C3_VARS.length]);
        N.c.h = Math.atan2(ROUTE[i * 2] - ROUTE[i * 2 - 2], ROUTE[i * 2 + 1] - ROUTE[i * 2 - 1]); N.c.lights = 1; N.c.racer = true;
        N.cum = new Float32Array(512); N.pace = PACE[k]; N.fin = 0; N.go = false;
        racers.N.push(N);
    }
    return true;
}
function freeAll() { for (const N of racers.N) npcFree(N); racers.N.length = 0; racers.R = null; }
// twice a second, out of a race: the rivals at the nearest race start within 180 m (made out of his sight), gone past 320 m
export function racersIdle(list, px, pz, seen, covered, racing) {
    if (racing) return;
    if (racers.N.length) {
        const c = racers.N[0].c; if ((c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz) > 320 * 320) freeAll();
        return;
    }
    let best = null, bd = 180 * 180;
    for (let i = 0; i < list.length; i++) { const S = list[i]; if (S.kind !== 'race' || S.px === undefined) continue; const d = (S.px - px) * (S.px - px) + (S.pz - pz) * (S.pz - pz); if (d < bd) { bd = d; best = S; } }
    if (!best) return;
    if (!covered && bd < 70 * 70 && seen(best.px, 0, best.pz)) return;
    makeAt(best);
}
// the race begins: each rival's own way to the finish
export function racersStart(R, JR, jn) {
    if (racers.R !== R || !racers.N.length) { freeAll(); makeAt(R); }
    rn = jn; for (let i = 0; i < jn * 2; i++) ROUTE[i] = JR[i]; cumOf(ROUTE, rn, CUM);
    for (const N of racers.N) { npcRoute(N, R.fx, R.fz); cumOf(N.R, N.n, N.cum); N.fin = 0; N.v = 0; N.go = true; }
    racers.fin = 0; racers.place = racers.N.length + 1; racers.seg = 0;
}
function wayLeftOf(N) { const i = Math.min(N.i, N.n - 1); return Math.max(0, N.cum[N.n - 1] - (N.cum[i] + (i < N.n - 1 ? N.s : 0))); }
// his way left: the nearest point of the race's route from the last one on
function myWayLeft(px, pz) {
    let best = 1e18, bi = racers.seg, bk = 0;
    for (let i = Math.max(0, racers.seg - 2); i < Math.min(rn - 1, racers.seg + 16); i++) {
        const ax = ROUTE[i * 2], az = ROUTE[i * 2 + 1], bx = ROUTE[i * 2 + 2] - ax, bz = ROUTE[i * 2 + 3] - az, l2 = bx * bx + bz * bz || 1;
        let k = ((px - ax) * bx + (pz - az) * bz) / l2; k = k < 0 ? 0 : k > 1 ? 1 : k;
        const qx = ax + bx * k - px, qz = az + bz * k - pz, d = qx * qx + qz * qz;
        if (d < best) { best = d; bi = i; bk = k; }
    }
    racers.seg = bi;
    return CUM[rn - 1] - (CUM[bi] + (CUM[bi + 1] - CUM[bi]) * bk);
}
// each step of the race (after the countdown): the rivals drive, his place is counted
export function racersStep(dt, t, px, pz) {
    const me = myWayLeft(px, pz); racers.pRem = me;
    let place = 1;
    for (const N of racers.N) {
        if (!N.go) continue;
        const left = wayLeftOf(N);
        if (!N.fin) {
            const gap = me - left, band = gap > 0 ? 1 - Math.min(0.14, gap / 1400) : 1 + Math.min(0.12, -gap / 1200);   // (ahead of him: easing off)
            if (npcDrive(N, dt, N.pace * band) || N.i >= N.n - 1) { N.fin = t; racers.fin++; }
        } else npcDrive(N, dt, 0);
        if (N.fin || left < me) place++;
    }
    racers.place = place;
    return place;
}
// he crossed the line: his place (the rivals already in + 1)
export function racersFinish() { for (const N of racers.N) N.go = false; return racers.fin + 1; }
export function racersStop() { for (const N of racers.N) N.go = false; }
