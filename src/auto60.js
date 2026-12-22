// (0.73.0) 60 frames a second by itself on an Xbox: they go from the slow first Xbox One to the Series X, and Edge does not say which.
// The game starts at a steady 30; after 8 seconds on time at 1280 x 720 or sharper it tries 60 for 25 seconds. On time: 60 stays (saved). Late
// in 4 of those seconds: back to 30, and never tried again (saved) unless the settings are reset. The player's own choice ends it.
// Called once a second by adapt() (src/main.js); pure numbers (tests/xbox.mjs).
export const A60 = { trying: false, good: 0, bad: 0, n: 0, res: 2 };   // (res: the picture's size when the try began)
export function auto60(late, resIdx) {
    if (!A60.trying) {
        if (late < 0.02 && resIdx <= 2) A60.good++; else A60.good = 0;
        if (A60.good < 8) return '';
        A60.trying = true; A60.bad = A60.n = 0; return 'try';
    }
    A60.n++; if (late > 0.1) A60.bad++;
    if (A60.bad >= 4) { A60.trying = false; A60.good = 0; return 'back'; }
    if (A60.n >= 25) { A60.trying = false; A60.good = 0; return 'keep'; }
    return '';
}
