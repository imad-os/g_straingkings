// The run's state (Phase 2): money, how hard the fights are, the player's fate (down / arrested) while its screen plays, and
// the counters a save keeps (src/sim/save.js). Plain numbers only: saved with MyPC.save.
export const game = {
    money: 2000,                // dirhams (DH) (0.39.0: 2000 to start, the prices are real now)
    rep: 0,                     // reputation (the score: MyPC.submitScore after a mission)
    deaths: 0, arrests: 0, kills: 0,
    dmgK: 1,                    // damage taken (Easy controls on the remote: less)
    over: '', overT: 0,         // 'dead' / 'busted' while its screen plays (src/main.js), '' in play
    wait: false, cardT: 0,      // (0.68.0 Play together) wait: the friend can still help him up / free him, no card yet; cardT: the card's time
    lost: 0,                    // what the last fate cost (shown on its screen)
    spar: false, ko: false,     // a fight in the ring (src/sim/jobs.js): hits cannot kill; ko: he went down
    scene: false,               // (0.87.0) a cut scene is on: nothing hurts him (main.js sets it)
    ending: '',                 // (0.88.0) how the story ended: 'leave' | 'stay'; '' before that
    msg: ''
};
// the player is down or arrested: the screen fades, then he is back at a hospital / outside a police station (main.js)
export function fate(kind) { if (game.over) return; game.over = kind; game.overT = 0; game.cardT = 0; game.wait = false; }
