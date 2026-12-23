// (step 8 of docs/XBOX_TV_PLAN.md, group 4) Cafe Hafa's terraces, read by the builder (tools/lib/real-marchan.mjs) and by the game (marchan.js): from the door in the street the stairs
// (x S0 to S1) go down along N terraces (x X0 to S0), each DEEP metres deep and DROP metres under the one before; the first begins at z = TOP, the ground above it lies at H0.
export const TOP = -1203, DEEP = 4.3, N = 7, X0 = -952, S0 = -914, S1 = -911, H0 = -12.9, DROP = 2.6;
export const floorY = k => H0 - DROP * (k + 1), zAt = k => TOP - DEEP * k;
