// The street-fighting moves as DATA (COMBAT.md sections 3 and 4.1). Tuning = editing the numbers here, never the code.
// Everything is for an orthodox stance (left foot and left hand forward); the code mirrors nothing in Stage 1.
//
// Units: cm and degrees here (turned into metres / radians once, at load). Model frame of a person: +z forward, +y up, +x his LEFT.
//   yaw   + = turns to his left (counter-clockwise seen from above)
//   pitch + = bends forward
//   roll  + = leans to his right (the right shoulder goes down)
//
// A POSE is a list of named parts (any part left out = the guard's value):
//   hip:   [x, y, z, yaw, pitch, roll]        the pelvis moved (cm) and turned (deg); the legs follow by IK, the feet stay planted
//   chest: [yaw, pitch, roll]                 spread over the three spine bones (30 / 35 / 35 %)
//   head:  [yaw, pitch, roll]                 spread over neck (40 %) and head (60 %); counter-turns to keep the eyes on him
//   L, R:  [angle, radius, height,            the fist, in a cylinder round his vertical axis: angle (deg, + = to his left,
//           poleOut, poleUp, poleFwd,           0 = straight ahead), radius (cm from his axis), height (cm above the ground).
//           backOut, backUp, backFwd,           Interpolated in this cylinder, so a hook travels on an arc and a straight on a line.
//           clavFwd, clavUp]                    pole: where the elbow points; back: where the back of the hand faces (out = away
//                                               from his middle, up, forward, in the fist's own direction); clav: the shoulder
//                                               pushed forward / shrugged up (deg)
//   feet:  [leadYaw, leadLift, rearYaw, rearLift]   each foot turned on its ball (deg, + = toes to his left) and its heel lifted
//
// A MOVE: phases (anticipation, strike, contact, recovery: ms, easing, the pose reached at the end), lags (ms: hips, chest + head,
// arms: the kinetic chain, hips first), reach (where it may be chosen, m centre to centre), step (m it may step in), damage,
// stamina, the reaction it causes, hitstop (ms), the combo routes from it.

export const TUNE = {
    buffer: 180,          // ms an early press is kept
    chainGrace: 250,      // ms after a move's recovery in which the chain still continues
    maxChain: 3,          // hits in one chain (Stage 1)
    blendIn: 80,          // ms the fight layer takes to come in
    blendOut: 170,        // ms to go back to normal movement
    legBlend: 130,        // ms the legs take between walking and the planted stance
    guardHold: 2.5,       // s the guard stays up after the last strike
    guardRun: 3.4,        // m/s: faster than this the guard drops (a run)
    missRecovery: 120,    // ms added to the recovery of a miss (off balance)
    fitMax: 0.15,         // m the fist may be pulled toward the real target (IK)
    fistR: 0.05,          // m: the fist's radius for the hit test
    headR: 0.10, chestR: 0.17,   // m: the target volumes (head sphere, chest)
    refDmg: 14,           // the damage of a 'normal' blow: reactions scale by dmg / refDmg
    reactMin: 0.45, reactMax: 1.5,
    stance: [10, 17, -14, -24],    // cm: lead ankle (x, z), rear ankle (x, z) from his axis
    hitPick: 2.4,         // m: who can be hit is looked for within this
    faceRange: 4.5,       // (0.17.12, owner: "auto aim as long as the npc is in front of me") m: a press looks for him this far; out of
                          // every blow's reach he is turned to, no blow into the air
    hitSlack: 0.35,       // m past the distance a blow meets him at where it still lands (in front: hitCone)
    hitCone: 0.5,         // cos: in front of him (60 degrees each side)
    turnRate: 9,          // rad/s: he turns onto him until the contact
    slide: 0.45, slideV: 3,   // m (per blow), m/s: slid in after him when he stepped back
    clips: true,
    chain3Knock: true,    // (Stage 2) the third blow of a chain may knock him down (the library's Hit_Knockback, then LayToIdle), as the lunge
    knockBal: 70,         // (0.17.11, owner: "a fist fight is long") ...but only once he has taken this much damage lately (his balance:
    balDecay: 4,          // it drains this much a second): about two full combos, never one or two blows
    knockBack: 1.6,       // m he slides back as he falls
    knockLie: 1.1,        // s on the ground before he gets up          // (0.17.6, owner: "use the animation library") his body plays the library's Punch_Jab / Punch_Cross clips
                          // (anim below) instead of the built pose; false = the built pose (moves without anim: never chosen in clips)
    fade: 110             // ms: the crossfade into a punch clip (from walking, or from the punch before in a chain)
};

const GUARD = {
    hip: [1, -4, -2, -20, 2, 0],
    chest: [-4, 4, 0],
    head: [24, 4, 0],
    L: [20, 38, 150, 0.8, -1, -0.1, 0.8, 0.1, 0.5, 3, 0],
    R: [-27, 30, 146, 0.8, -1, 0, 0.8, 0.1, 0.5, 0, 0],
    feet: [-15, 0, -45, 12]
};

export const POSES = {
    guard: GUARD,
    // the jab: a short push off the rear foot, the lead shoulder turned in and up to cover the chin, the arm out straight, the fist
    // turned palm down at the end; the rear hand never leaves the chin
    jab_load: { hip: [1, -5, -1, -22, 2, 0], chest: [-6, 5, 0], head: [26, 5, 0], L: [16, 36, 149, 0.8, -1, -0.1, 0.7, 0.2, 0.5, 2, 0] },
    jab_ext: {
        hip: [2, -5, 4, -26, 3, 0], chest: [-12, 4, 5], head: [32, 5, 0],
        L: [8, 76, 156, 1, -0.5, -0.2, 0, 1, 0, 14, 6],
        R: [-27, 30, 147, 0.8, -1, 0, 0.8, 0.1, 0.5, 0, 0],
        feet: [-15, 0, -45, 20]
    },
    // the cross: the rear heel turns out, the hips then the shoulders turn through (~60 degrees), the weight goes onto the lead leg,
    // the rear shoulder ends over the lead knee, the head moves off the centre line; the lead hand comes back to the face
    cross_load: { hip: [-1, -6, -3, -23, 2, 0], chest: [-7, 5, 0], head: [29, 5, 0], R: [-30, 28, 146, 0.8, -1, 0, 0.8, 0.1, 0.5, -2, 0], feet: [-15, 0, -48, 16] },
    cross_ext: {
        hip: [3, -7, 7, 12, 5, 0], chest: [14, 6, -5], head: [-22, 5, 4],
        L: [26, 30, 149, 0.8, -1, 0, 0.8, 0.1, 0.5, 0, 0],
        R: [-6, 80, 156, 1, -0.5, -0.2, 0, 1, 0, 16, 4],
        feet: [-15, 0, 3, 32]
    },
    // the lead hook: the weight onto the lead leg, the arm bent at about 90 degrees with the elbow up level with the fist, and the
    // body throws it: the lead heel turns out and the hips and shoulders swing round to his right; the arm's shape stays fixed
    hook_load: { hip: [4, -7, 0, -20, 2, 0], chest: [0, 5, 3], head: [22, 5, 0], L: [34, 40, 152, 1, 0.3, -0.3, 0.4, 0.9, 0, 0, 6], feet: [-15, 0, -45, 10] },
    hook_ext: {
        hip: [4, -7, 2, -52, 3, 0], chest: [-20, 5, -6], head: [58, 5, 0],
        L: [-6, 50, 158, 1, 0.35, -0.2, 0, 1, 0, 14, 8],
        R: [-27, 30, 147, 0.8, -1, 0, 0.8, 0.1, 0.5, 0, 0],
        feet: [-55, 16, -40, 10]
    }
};
// aimed at the body instead of the head: the knees bend and the chest leans in (added at the strike, by its weight)
export const LOW = { hip: [0, -9, 2, 0, 6, 0], chest: [0, 10, 0], fistY: -32 };

export const MOVES = {
    jab: {
        side: 0, phases: [[40, 'in', 'jab_load'], [90, 'outC', 'jab_ext'], [45, 'hold', 'jab_ext'], [150, 'inOut', 'guard']],
        lag: [0, 15, 30], reach: [0.55, 1.05], step: 0.25, stepT: [20, 140], dragT: [150, 300],
        dmg: 8, stam: 4, react: 'headLight', bodyChance: 0.15, hitstop: 40, push: [0, 0, 1], heavy: false,
        next: { cross: 3, jab: 1.2, hook: 1, lunge: 1 }, cancelAt: 0.35,
        // the clip (TUNE.clips): its name, play rate, and frames (30 / s of the clip): contact, the next blow may start, back in guard
        anim: { clip: 'jab', rate: 1.3, hit: 6, chain: 14, end: 24 }
    },
    cross: {
        side: 1, phases: [[70, 'in', 'cross_load'], [110, 'outC', 'cross_ext'], [50, 'hold', 'cross_ext'], [220, 'inOut', 'guard']],
        lag: [0, 30, 55], reach: [0.55, 0.95], step: 0.22, stepT: [40, 190], dragT: [200, 380],
        dmg: 14, stam: 7, react: 'headHeavy', bodyChance: 0.25, hitstop: 60, push: [0.15, 0, 1], heavy: false,
        next: { power: 3, mma: 2.8, jab: 1, lunge: 1 }, cancelAt: 0.4,
        anim: { clip: 'cross', rate: 1.25, hit: 8, chain: 18, end: 29 }
    },
    hook: {
        side: 0, phases: [[80, 'in', 'hook_load'], [120, 'outC', 'hook_ext'], [50, 'hold', 'hook_ext'], [250, 'inOut', 'guard']],
        lag: [0, 35, 60], reach: [0.35, 0.8], step: 0.1, stepT: [30, 160], dragT: [250, 420],
        dmg: 18, stam: 9, react: 'headHeavy', bodyChance: 0.35, hitstop: 75, push: [-1, 0, 0.35], heavy: true,
        next: { cross: 3, jab: 1 }, cancelAt: 0.4
    },
    // (Stage 2, owner 2026-12-04: "a punch for a man 2 m away") the lunge: Universal Animation Library 2's Melee_Hook + its
    // recovery: a dive forward, the lead fist at body height ~1.4 m ahead; the chain goes on with the jab / cross (its recovery
    // ends in their guard). Clips only (its built pose below is the jab's, never shown). step: up to 0.9 m during the dive;
    // anim.back: the clip's own pelvis travel (m) that its recovery takes back, kept by moving him forward as it does
    lunge: {
        side: 0, phases: [[80, 'in', 'jab_load'], [160, 'outC', 'jab_ext'], [60, 'hold', 'jab_ext'], [400, 'inOut', 'guard']],
        lag: [0, 15, 30], reach: [1.2, 1.45], step: 0.9, stepT: [40, 240], dragT: [40, 240],
        dmg: 16, stam: 10, react: 'headHeavy', bodyChance: 1, hitstop: 70, push: [0, 0, 1], heavy: true, knock: true,
        next: { cross: 3, jab: 2, power: 1 }, cancelAt: 0.5,
        anim: { clip: 'lunge', rate: 1.1, hit: 8, chain: 22, end: 32, fist: [0, 1.38, 0.72], back: 0.33, backF: [14, 32] }
    },
    // (Stage 2, the owner's Mixamo "Punching", 2026-12-04) the power right hand: the fist dips, drives straight (frame 12, ~0.65 m
    // out at chest height), sweeps across; the combo's heavy third blow (jab -> cross -> power, lunge -> cross -> power)
    power: {
        side: 1, phases: [[70, 'in', 'cross_load'], [110, 'outC', 'cross_ext'], [50, 'hold', 'cross_ext'], [220, 'inOut', 'guard']],
        lag: [0, 30, 55], reach: [0.5, 1.0], step: 0.25, stepT: [40, 220], dragT: [200, 400],
        dmg: 18, stam: 9, react: 'headHeavy', bodyChance: 0.3, hitstop: 80, push: [-0.4, 0, 1], heavy: true,
        next: { jab: 2, cross: 1 }, cancelAt: 0.5,
        anim: { clip: 'power', rate: 1.2, hit: 12, chain: 22, end: 30 }
    },
    // (Stage 2, the owner's Mixamo "Standing Melee Kick") a high front kick with the right leg: the knee up, the foot out ~1.25 m at
    // head height (frame 19), back into the stance. Its own button (fight.js kickTry: X with the fists and him in range, else jump)
    kick: {
        side: 1, phases: [[80, 'in', 'jab_load'], [160, 'outC', 'jab_ext'], [60, 'hold', 'jab_ext'], [400, 'inOut', 'guard']],
        lag: [0, 15, 30], reach: [0.9, 1.45], step: 0.3, stepT: [40, 300], dragT: [40, 300],
        dmg: 20, stam: 12, react: 'headHeavy', bodyChance: 1, hitstop: 85, push: [0, 0, 1], heavy: true, kicked: true,   // (0.17.15: knocks down only as a third blow)
        next: { jab: 2, cross: 2 }, cancelAt: 0.5,
        anim: { clip: 'kick', rate: 1.15, hit: 19, chain: 32, end: 43, fist: [-0.08, 1.25, 1.35] }
    },
    // (0.17.15, owner: "best 3 kicks, one that hits from 2 m, and combos") the owner's Mixamo kicks, all with the right leg, picked by
    // the kick button (fight.js kickMove). kicked: true = not a punch (it doesn't count for the punches' reach, shortMax).
    // "Roundhouse Kick": the long one, the hips driving in ~0.55 m, the foot out ~1.45 m: with its step it meets a man 2 m away
    round: {
        side: 1, phases: [[80, 'in', 'jab_load'], [160, 'outC', 'jab_ext'], [60, 'hold', 'jab_ext'], [400, 'inOut', 'guard']],
        lag: [0, 15, 30], reach: [1.5, 2.0], step: 0.5, stepT: [60, 420], dragT: [60, 420],
        dmg: 22, stam: 14, react: 'headHeavy', bodyChance: 1, hitstop: 95, push: [0.8, 0, 0.6], heavy: true, kicked: true,
        next: { jab: 2, cross: 2 }, cancelAt: 0.5,
        anim: { clip: 'round', rate: 1.35, hit: 17, chain: 31, end: 48, fist: [-0.12, 1.44, 1.35] }
    },
    // "Mma Kick": a high round kick swinging across, the combo's finisher
    mma: {
        side: 1, phases: [[80, 'in', 'jab_load'], [160, 'outC', 'jab_ext'], [60, 'hold', 'jab_ext'], [400, 'inOut', 'guard']],
        lag: [0, 15, 30], reach: [0.8, 1.3], step: 0.35, stepT: [40, 300], dragT: [40, 300],
        dmg: 21, stam: 12, react: 'headHeavy', bodyChance: 1, hitstop: 90, push: [1, 0, 0.4], heavy: true, knock: true, kicked: true,
        next: { jab: 2, cross: 1 }, cancelAt: 0.5,
        anim: { clip: 'mma', rate: 1.2, hit: 12, chain: 21, end: 30, fist: [0, 1.15, 1.4] }
    },
    // "Kicking": the quick one at body height, a combo's opener
    snap: {
        side: 1, phases: [[60, 'in', 'jab_load'], [120, 'outC', 'jab_ext'], [50, 'hold', 'jab_ext'], [300, 'inOut', 'guard']],
        lag: [0, 15, 30], reach: [0.7, 1.15], step: 0.35, stepT: [20, 260], dragT: [20, 260],
        dmg: 12, stam: 7, react: 'headLight', bodyChance: 1, hitstop: 55, push: [0, 0, 1], heavy: false, kicked: true,
        next: { jab: 3, cross: 2 }, cancelAt: 0.5,
        anim: { clip: 'snap', rate: 1.3, hit: 12, chain: 20, end: 32, fist: [-0.02, 1.04, 0.97] }
    }
};
// the opener (no chain running): by distance (m centre to centre); a target farther than all: the jab
export const OPEN = [[0.72, 'hook'], [0.95, 'cross'], [1.3, 'jab'], [99, 'lunge']];   // (Stage 2: farther than 1.3 m, the lunge)

// reactions (on the one hit): head [pitch back, roll, yaw] and chest [pitch back, roll, yaw] in degrees per unit of push (from
// the front: pitch; from the side: roll and yaw), fold (deg: the chest bending forward over a body blow), back (cm the whole
// body goes back), ms in / hold / out
export const REACT = {
    headLight: { head: [12, 9, 16], chest: [3, 3, 4], fold: 0, back: 2, inMs: 45, hold: 40, out: 230 },
    headHeavy: { head: [22, 14, 30], chest: [7, 6, 10], fold: 0, back: 5, inMs: 55, hold: 70, out: 380 },
    bodyLight: { head: [-5, 4, 4], chest: [-2, 4, 5], fold: 13, back: 3, inMs: 50, hold: 50, out: 280 },
    bodyHeavy: { head: [-9, 6, 6], chest: [-3, 8, 8], fold: 26, back: 6, inMs: 60, hold: 90, out: 430 }
};

// ---------------------------------------------------------------- built once: poses as flat number arrays (m, rad)
// layout of a pose vector (NP numbers)
export const PI_HIP = 0, PI_CHEST = 6, PI_HEAD = 9, PI_L = 12, PI_R = 23, PI_FEET = 34, NP = 38;
const D2R = Math.PI / 180;
function packPart(out, o, v, n, kind) {
    for (let i = 0; i < n; i++) {
        let x = v[i];
        if (kind === 'hip') x = i < 3 ? x / 100 : x * D2R;
        else if (kind === 'hand') x = i === 0 || i >= 9 ? x * D2R : i <= 2 ? x / 100 : x;
        else x = x * D2R;
        out[o + i] = x;
    }
}
function pack(p) {
    const v = new Float32Array(NP), g = GUARD;
    packPart(v, PI_HIP, p.hip || g.hip, 6, 'hip');
    packPart(v, PI_CHEST, p.chest || g.chest, 3, 'ang');
    packPart(v, PI_HEAD, p.head || g.head, 3, 'ang');
    packPart(v, PI_L, p.L || g.L, 11, 'hand');
    packPart(v, PI_R, p.R || g.R, 11, 'hand');
    packPart(v, PI_FEET, p.feet || g.feet, 4, 'ang');
    return v;
}
export const PV = {};
for (const k in POSES) PV[k] = pack(POSES[k]);
export const LOWV = { hipY: LOW.hip[1] / 100, hipZ: LOW.hip[2] / 100, hipP: LOW.hip[4] * D2R, chestP: LOW.chest[1] * D2R, fistY: LOW.fistY / 100 };
export const STANCE = new Float32Array(TUNE.stance.map(x => x / 100));
// each move: its phases' end times (ms) and pose vectors, the contact window, its total
const EASE = { in: 1, outC: 2, hold: 3, inOut: 4, lin: 0 };
export const MOVE_LIST = [];
for (const id in MOVES) {
    const M = MOVES[id]; M.id = id; M.idx = MOVE_LIST.length; MOVE_LIST.push(M);
    M.ends = new Float32Array(M.phases.length); M.ease = new Int8Array(M.phases.length); M.pv = [];
    M.wts = new Float32Array(M.phases.length);              // the strike's weight at the end of each phase (fit, low aim)
    let t = 0;
    M.phases.forEach((ph, i) => { t += ph[0]; M.ends[i] = t; M.ease[i] = EASE[ph[1]]; M.pv.push(PV[ph[2]]); M.wts[i] = i === 0 ? 0.25 : i <= 2 ? 1 : 0; });
    M.total = t; M.c0 = M.ends[1]; M.c1 = M.ends[2]; M.rec0 = M.ends[2];
    M.reactI = M.react;
    M.nextIds = Object.keys(M.next); M.nextW = M.nextIds.map(k => M.next[k]);
}
for (const M of MOVE_LIST) M.nextM = M.nextIds.map(k => MOVES[k]);
// the clip timings (ms) when TUNE.clips: contact window, the chain window's start, the total (back in guard)
for (const M of MOVE_LIST) if (M.anim) {
    const a = M.anim, f = 1000 / 30 / a.rate;
    M.ct = { c0: a.hit * f - 20, c1: a.hit * f + 70, rec0: a.chain * f, total: a.end * f, b0: (a.backF ? a.backF[0] : 0) * f, b1: (a.backF ? a.backF[1] : 1) * f };
}
