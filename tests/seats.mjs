// (0.65.0) the car seats, logic only (no browser): docs/MULTIPLAYER_PLAN.md phase 1, owner 2026-12-15: "riding a car will use the
// nearest seat: if I'm at the top right door it should go to that seat". src/sim/seats.js: every style's seats and doors, the seat
// picked from where he stands, the next free seat.   node tests/seats.mjs
import { STYLES, layout, seatCount, seatAt, doorOfSeat, doorOf, doorStand, pickSeat, nextSeat, toLocal, toWorld, MAX_SEATS } from '../src/sim/seats.js';
import fs from 'node:fs';
let fails = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) fails++; };
const BIKES = ['scooter', 'moto', 'pmoto'], FOUR = ['hatch', 'sedan', 'police', 'taxi', 'suv', 'pickup', 'c3'], TWO = ['van', 'truck', 'tipper', 'tesla'];
const listIn = (f) => { const m = /STYLES = \[([^\]]+)\]/.exec(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')); return m ? m[1].replace(/[' ]/g, '') : ''; };
ok(STYLES.join() === listIn('sim/enter.js'), 'the styles in the same order as src/sim/enter.js');
const O = new Float32Array(3);
for (let si = 0; si < STYLES.length; si++) {
    const st = STYLES[si], L = layout(si), n = seatCount(si);
    ok(n >= 2 && n <= MAX_SEATS, st + ': ' + n + ' seats');
    ok(layout(si) === L, st + ': built once');
    const want = BIKES.includes(st) ? 2 : FOUR.includes(st) ? 4 : TWO.includes(st) ? 2 : st === 'bus' ? 5 : -1;
    ok(n === want, st + ': ' + want + ' seats expected');
    seatAt(si, 0, O); ok(BIKES.includes(st) ? O[0] === 0 : O[0] > 0, st + ': the driver sits on the driver\'s side');
    for (let s = 0; s < n; s++) {
        const d = doorOfSeat(si, s);
        if (BIKES.includes(st)) { ok(d === -1, st + ' seat ' + s + ': no door'); continue; }
        const D = doorOf(si, d); ok(!!D, st + ' seat ' + s + ': reached by door ' + d);
        if (!D) continue;
        ok(D.hz > D.bz, st + ' door ' + d + ': has a length');
        seatAt(si, s, O);
        if (st !== 'bus') ok(Math.sign(O[0]) === D.side, st + ' seat ' + s + ': on its door\'s side');
        doorStand(si, d, O); ok(Math.sign(O[0]) === D.side && Math.abs(O[0]) > 1, st + ' door ' + d + ': he stands outside it');
        // standing by that door, he gets that seat (the bus: its one door gives the driver's seat)
        const got = pickSeat(si, O[0], O[2], 0, -1);
        ok(got === (st === 'bus' ? 0 : s), st + ': by door ' + d + ' -> seat ' + got);
    }
    if (FOUR.includes(st)) {
        const D0 = doorOf(si, 0), D2 = doorOf(si, 2);
        ok(D2.hz < D0.bz, st + ': the back door behind the front one');
        seatAt(si, 2, O); const z2 = O[2]; seatAt(si, 0, O); ok(z2 < O[2], st + ': the back seat behind the front one');
    }
}
// the nearest seat from where he stands, and taken seats skipped
const si = STYLES.indexOf('sedan');
doorStand(si, 1, O);
ok(pickSeat(si, O[0], O[2], 0, -1) === 1, 'sedan: at the front right door -> the front passenger seat');
ok(pickSeat(si, O[0], O[2], 1 << 1, -1) === 3, 'sedan: that seat taken -> the back seat on the same side');
ok(pickSeat(si, O[0], O[2], 0b1111, -1) === -1, 'sedan: all taken -> none');
ok(pickSeat(si, O[0], O[2], 0, 0) === 0 && pickSeat(si, O[0], O[2], 1, 0) === -1, 'sedan: only the driver\'s seat when asked');
ok(pickSeat(si, 0, 5, 0, -1) === 0 || pickSeat(si, 0, 5, 0, -1) === 1, 'sedan: in front of the car -> a front seat');
ok(pickSeat(si, 0, -5, 0, -1) >= 2, 'sedan: behind the car -> a back seat');
// the next free seat round the car
ok(nextSeat(si, 0, 1) === 1, 'next after the driver: the front passenger');
ok(nextSeat(si, 1, 0b0110 | 1 << 1) === 3, 'next with 2 taken: 3');
ok(nextSeat(si, 3, 1 << 3) === 0, 'next after the last: round to the driver\'s');
ok(nextSeat(si, 0, 0b1111) === -1, 'nothing free: -1');
// the car's frame and back
const W = new Float32Array(3), Q = new Float32Array(3);
for (const h of [0, 0.7, 2.5, -1.9]) { toWorld(10, -4, h, 1.25, 0.4, W); toLocal(10, -4, h, W[0], W[2], Q); ok(Math.abs(Q[0] - 1.25) < 1e-5 && Math.abs(Q[2] - 0.4) < 1e-5, 'frame round trip, h ' + h); }
// x toward the driver's side: facing +z (h 0) the driver's side is +x in the world
toWorld(0, 0, 0, 1, 0, W); ok(W[0] === 1 && W[2] === 0, 'h 0: the driver\'s side is world +x');
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
