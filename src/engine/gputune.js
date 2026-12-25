// (0.87.1) How many frames may wait on the graphics chip (gl.js gpuBehind). Fewer = the controller's press is on the screen sooner; too few for a
// chip that answers late (nobody has measured the Xbox's) = frames left out for nothing. On the owner's PC, its chip far behind (tests/latency.mjs PART=limits):
// 2 = 39 frames a second, 46 ms; 3 = 46, 55 ms; 4 = 46, 78 ms; 6 (as before) = 35, 114 ms. So: start with three, and where frames are held back try one
// more for two seconds; it stays only if more frames a second came of it, else back, and not tried again for 20 seconds.
// Pure numbers, no allocation (tests/device.mjs).
export const TUNE = { on: false, limit: 6, least: 3, most: 5, at: 0, drawn: 0, held: 0, trial: 0, ref: 0, retry: 0 };
export function tuneStart(least) { const T = TUNE; T.on = least > 0; T.limit = T.on ? least : 6; T.least = least; T.at = T.drawn = T.held = T.trial = T.ref = T.retry = 0; }
export function tuneFrame(now, held) {
    const T = TUNE; if (!T.on) return;
    if (!T.at) T.at = now;
    if (held) T.held++; else T.drawn++;
    const d = now - T.at; if (d < 1000) return;
    const fps = T.drawn * 1000 / d, h = T.held * 1000 / d; T.at = now; T.drawn = T.held = 0;
    if (d > 1500) { if (T.trial) { T.trial = 0; T.limit--; } return; }          // (a pause, a loading screen: this second says nothing)
    if (T.trial === 2) { T.trial = 1; return; }                                  // (the first second of a try: the change itself)
    if (T.trial === 1) { T.trial = 0; if (fps < T.ref * 1.08) { T.limit--; T.retry = now + 20000; } return; }
    if (h >= 6 && T.limit < T.most && now >= T.retry) { T.ref = fps; T.trial = 2; T.limit++; }
}
