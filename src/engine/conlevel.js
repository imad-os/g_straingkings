// (0.78.0) the Console level's picture: its size and how smooth its edges are, chosen by itself while frames come late or on time (pure numbers:
// tests/console.mjs). A step: [width, height, samples a pixel, 1 = without reflections, light shafts and motion blur]. Size goes first, then the
// effects, and it never ends up below what Ultra shows
export const LADDER = [[3840, 2160, 0, 0], [3200, 1800, 0, 0], [2560, 1440, 4, 0], [2560, 1440, 0, 0], [1920, 1080, 4, 0], [1920, 1080, 0, 0], [1600, 900, 0, 0], [1600, 900, 0, 1], [1280, 720, 0, 1]];
export const CN = { i: 4, top: 2, cur: LADDER[4], fixed: false, good: 0, bad: -1, badT: -1e9, calm: 0 };
const at30 = 4, at60 = 5;                           // (where it starts on a device not known yet: 1080p, with the smoothest edges at 30)

// the step the speed bench (conbench.js) says it can hold: the whole frame in 25 ms at 30, in 12 at 60 (a busy street costs a quarter more than
// the bench's). -1: the bench says nothing
export function benchStep(o, fps) {
    if (!o || !o.sizes) return -1;
    const room = fps === 60 ? 12 : 25; let any = false;
    for (let i = 0; i < LADDER.length; i++) {
        const [w, h, ms, lite] = LADDER[i], Z = o.sizes[w + 'x' + h]; if (!Z || !Z.scene || Z.err || (ms && !Z.ms4)) continue;
        any = true;
        if ((ms ? Z.ms4 : Z.scene) * 1.25 + (Z.geo || 0) + (Z.ao || 0) + (Z.lit || 0) + (Z.glow || 0) + (Z.final || 0) + (lite ? 0 : ((Z.ssr || 0) + (Z.rays || 0)) * 0.5) <= room) return i;
    }
    return any ? 6 : -1;                            // (measured, and 1080p is too much)
}
// width: his own fixed size, 0 = automatic; kept: { a, b } the steps held at 30 and at 60 last time; bench: the saved bench of this same chip, or null
export function conStart(width, fps, kept, bench) {
    CN.good = CN.calm = 0; CN.bad = -1; CN.badT = -1e9; CN.fixed = width > 0;
    if (CN.fixed) { CN.cur = [width, Math.round(width * 9 / 16), width > 2560 ? 0 : 4, 0]; return CN.cur; }
    const b = benchStep(bench, fps), k = kept ? kept[fps === 60 ? 'b' : 'a'] : -1;
    CN.i = k >= 0 && k < LADDER.length ? k : b >= 0 ? b : fps === 60 ? at60 : at30;
    CN.top = b >= 0 ? Math.min(2, b) : 2;           // (above 1440p only where the bench held it: 4K needs 260 MB)
    CN.cur = LADDER[CN.i]; return CN.cur;
}
// once a second. late: the part of frames that came late; now: seconds; fresh: just after a loading. True: another picture from now on
export function conAdapt(late, now, fresh) {
    if (CN.fixed) return false;
    if (late > (fresh ? 0.6 : 0.1)) {              // (the first seconds after a loading are late by the streets still being built, whatever the size)
        CN.good = CN.calm = 0; if (CN.i >= LADDER.length - 1) return false;
        CN.bad = fresh ? -1 : CN.i; CN.badT = now; CN.cur = LADDER[++CN.i]; return true;
    }
    if (late >= 0.02) { if (!fresh) CN.good = 0; return false; }
    CN.calm++;
    if (++CN.good < (CN.bad < 0 ? 4 : 8) || CN.i <= CN.top || (CN.i - 1 === CN.bad && now - CN.badT < 300)) return false;
    CN.good = CN.calm = 0; CN.cur = LADDER[--CN.i]; return true;
}
