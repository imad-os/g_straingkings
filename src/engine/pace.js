// (0.87.1, owner on an Xbox: "60 fps but it feels delayed") How much time the 60 Hz steps get in a frame. The ordinary way adds the real time up; the part of
// a step left over stays between the clock and the world for good, and the picture is drawn between the last two steps: that much late (11 ms on average, up to 16).
// Where the screen has one frame a step (60 Hz; at 30 every second one is drawn) the frames run whole steps instead and the newest one is drawn.
//   into it: the leftover grows by 1 ms a frame until it is a whole step (a quarter of a second at most), so nothing jumps;
//   in it: a frame that came late gets the steps it needs (rounded, the rest kept for the next one); three uneven ones in a row end it.
// Returns the time to run (ms, main.js `acc`). Pure numbers, no allocation (tests/device.mjs).
export const PACE = { snap: false, even: 0, err: 0 };
export function pace(d, acc, step, ok, most, plain) {
    const P = PACE, n = Math.round(d / step), even = ok && n > 0 && n <= most && Math.abs(d - n * step) < 2.5;
    P.even = even ? Math.min(24, P.even + 1) : P.even >> 1;
    if (P.snap && (!ok || P.even < 3)) { P.snap = false; acc = Math.max(0, P.err); P.err = 0; }
    if (P.snap) {
        if (even) { P.err = 0; return n * step; }                       // (the screen's rate is never exactly 60: that drift is dropped here)
        const q = d + P.err, m = Math.max(0, Math.round(q / step));
        P.err = m > most ? 0 : q - m * step; return m * step;
    }
    if (!even || P.even < 7) return acc + plain;
    if (acc < 1e-3 || acc + 1 > step - 0.5) { P.snap = true; P.err = 0; return n * step; }
    return n * step + acc + 1;
}
