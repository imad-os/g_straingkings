# COMBAT.md: the street-fighting plan (hand-to-hand)

The master plan for the hand-to-hand combat of Tanger City (Strait Kings): grounded, weighty, GTA-like street fighting with
short natural combos and contextual attacks. No flashy moves. A future session must be able to continue from this file alone.
Read the **STATUS** section (the end of this file) first, then the stage being worked on.

**Workflow (owner, 2026-12-03):** one stage at a time, only on the owner's word. Start each stage with 1-2 attacks, get them
looking right, then add the rest. The owner tests on his TV and sends feedback. After every work session, update STATUS. A stage
is done only when all its attacks, combos, transitions and hit reactions work, and every existing animation still works, with no
stuck states and no FPS drop. Every stage must be complete and playable on its own: nothing may depend on a later stage.

The repo's own rules still apply (CLAUDE.md, docs/DESIGN.md): My PC guide first, Chromium 108, esbuild IIFE, one rAF loop with a
fixed 60 Hz update, **zero allocation per frame**, strings in en / fr / es / ar, A = OK / B = Back, version bump + `?v=` on
release, a real browser run with a screenshot before saying anything works, push to `main`.

---------------------------------------------------------------------------------------------------------------------------------

## 1. What exists in the codebase (inspection, 2026-12-03, version 0.17.0)

### 1.1 Engine and loop
- Own WebGL2 renderer (no engine). Source `src/`, built by `node tools/build.mjs` (esbuild IIFE, chrome108) into `dist/game.js`.
- `src/main.js` (2650 lines): one rAF loop, fixed 60 Hz update (`acc += dt * focus.scale`), render at 30 (Quality) or 60
  (Performance). On foot: `footInput(dt)` → `combatStep(...)` (`src/sim/combat.js`) → `stepPlayer` → `syncPlayer`.
- Slow motion already exists: **Focus** (`src/sim/focus.js`, `focus.scale` scales the fixed step; camera stays real-time,
  `focusLook`). The fight lab's slow motion and pause reuse this clock instead of adding a second one.
- Camera shake: `src/sim/shake.js` (`shakeAdd(trauma)`, `shakeKick(rad, trauma)`). Used by guns. Reuse it for hits (Stage 4).
- Sounds: `src/audio/sound.js` `punch(heavy)` (recordings only, owner rule: **no generated audio**). A kick or body thud needs a
  real CC0 recording (Freesound) credited in `assets/LICENSES/`. Until one exists, kicks use `punch()`.

### 1.2 The character rig and animation system (the most important part)
- People = two Quaternius CC0 bodies (male, female), **22 bones**, built by `tools/people.mjs` into `assets/people/`:
  `0 pelvis, 1 spine_01, 2 spine_02, 3 spine_03, 4 neck_01, 5 Head, 6 clavicle_l, 7 upperarm_l, 8 lowerarm_l, 9 hand_l,
  10 clavicle_r, 11 upperarm_r, 12 lowerarm_r, 13 hand_r, 14 thigh_l, 15 calf_l, 16 foot_l, 17 ball_l, 18 thigh_r, 19 calf_r,
  20 foot_r, 21 ball_r`. Model space: **+z = forward, +y = up, his right = −x**.
- Clips are **baked** at 30 fps into an RGBA16I texture: one row per frame, per bone a 3x4 skinning matrix (rotation / 32767,
  translation × 4 / 32767). GPU skinning in `PEOPLE_VS` (`src/engine/shaders.js`). Every person draws `clip`/`frame`, optionally
  blended with `clip2`/`frame2` by `w2` (two clips, on the GPU). Instanced: one draw per body and level of detail.
- Baked clips (people.json): `idle talk walk walk2 jog run sit sitTalk cower die hit jab cross pistol shoot interact dance drive
  crouchWalk hitHead jumpStart jumpLoop jumpLand aim aimUp aimDown reload roll swing swingIdle push pickup sitEnter sitExit strut`.
  **Combat-relevant:** `jab` (27 f), `cross` (31 f), `hit` (chest, 11 f), `hitHead` (14 f), `die` (73 f, also played backwards to
  get up), `roll`, `swing` (bat/knife), `push`, `cower`. **No hook, uppercut, elbow, knee or kick clips exist**, and the jab and
  cross are generic, arm-only, not tied to a stance, with no hip drive and nothing to fit them to a target.
- **LIVE rows** (`src/world/people.js` `LIVE = 12`, `crowd.live`, `uploadLive(n)`): poses built on the CPU each frame and drawn as
  a one-frame clip (`P.live = slot`). `main.js livePoses()` fills them each drawn frame in this order: ragdolls (up to 8,
  `ragdollPoses`), his phone or two-handed gun (`phonePose` / `holdPose`), then gunmen near the camera. Only the rows written are
  uploaded.
- CPU pose toolkit in `src/world/weapons.js` (private today): `boneAt(clip, frame, body, bone, out, oo)` samples a baked bone,
  `jointPos`, `applyR` (turn a bone about a point), `rotBetween`, `armIK` (two-bone IK with a pole), `twist` (chest turn),
  `LF` (the live poses' float matrices), integer write-out. `src/sim/ragdoll.js` has quaternion bone turning and the get-up
  blend (from a lying pose into the reversed `die` clip).
- **Reuse:** the LIVE rows are exactly the mechanism procedural attacks need. The shader, texture format and draw path need no
  change at all.

### 1.3 Combat today (`src/sim/combat.js`, 270 lines)
- `WEAPONS[0]` fists: `reach 1.35, dmg 18, rate 0.5, clips ['jab','cross'], hitAt 0.38`. `combatStep` alternates jab/cross on each
  press (`A.combo++`), plays the baked clip with `player.act = 'fight'`, and at `hitAt` calls `melee(W)`, which hits **everyone
  within reach in a 60° cone** (a loop over `crowd.extra` + `crowd.list`).
- `player.strike` / `strikeV` (`src/sim/player.js`) plant him during a strike, with a 1.2 m/s step toward a target just out of
  reach. A strike with no lock turns him to the person in front (`pickTarget`).
- Lock-on: ZL (`F.aim`) locks the best target (`pickTarget`). The TV remote's OK is "Easy controls" (attacks the nearest threat).
- Buttons (`src/controls.js`): **Y = `attack`** on foot (`F.attack`, default button 3). ZR = fire, which also strikes with a
  melee weapon. Rebindable, saved in `MyPC.save('pad')`.
- `hurt(P, dmg, fx, fz, shot, push, burn)`: hp, blood, `P.block` (a boxer's chance to block, used in the fight club), death
  (`die` clip, the body slides), `P.onHurt` (police and gangs), `hooks.fightBack` (a bold civilian becomes a fighter,
  `main.js fightBack`), otherwise `hitStagger` (`src/sim/ragdoll.js`: a pool of 10, the `hit` clip, a pushed slide, then run,
  cower or walk off) or `flee`.
- NPC fighters (`src/sim/agents.js`, pool of 20): `AWP[0]` fists use the `jab` clip, `dmg 7, rate 0.95`; boxers in the ring circle
  him (`A.ring`). Their flinch: `A.hitT` with the `hit` clip. They hurt him through `hurtPlayer` (no reaction pose on him beyond
  `p.hurtT`).
- His knockdowns: `player.js knockDown/stepKnock` (the `die` clip down, a hold, then backwards up). The ring knockout:
  `jobs.js koStep`.
- **Health:** `P.hp` (people), `player.hp` + `armour`. **Stamina:** `focus.js stam` (sprint only, `sprintStep`), with a HUD bar.
  **Blocking:** only `P.block` (a probability, ring boxers). **Dodge:** the `roll` clip exists and is unused by the player.
- **Test arena:** the fight clubs: Le Hangar + 20 indoor halls (`src/sim/jobs.js` `startFight`, `FIGHTERS` tiers, `foeOf`,
  `fightStep`, `koStep`; check `tests/ring.mjs`). Fists only, no police, nobody runs.
- Other melee weapons (bat, knife, bottle) use the `swing` / `cross` clips. **They stay on the old path**, out of scope.

### 1.4 Tools to measure and check
- FPS on screen: Settings > Graphics > numbers (`S.numbers`, `hudStats`). Debug overlay (frame-time graph, 1 % low, hitches,
  JS ms): Developer tools > Debug, or both sticks. **"Measure and send to developer"** (pause menu) for TV numbers
  (`node tools/results.mjs 1 <code>`). `SK.cpu()` = [ms a frame, update ms] with `?dev`.
- `?dev` exposes `window.SK` (combatStep, arms, player, crowd, focus, clearAgents, hurtPlayer, rag, ...). Developer tools menu:
  `DEV = ['camera','time','goto','car','spawn','bench','measure','debug','weather']` in `src/ui/menu.js`.
- Browser checks: `SDK=... node tests/<name>.mjs <out>` (Playwright + SwiftShader, screenshots, "all passed").
  Relevant: `tests/ring.mjs`, `tests/ragdoll.mjs`, `tests/play.mjs`, `tests/gc.mjs`, `tests/aim.mjs`, `tests/grip.mjs`.

### 1.5 Risks found
1. **LIVE row budget:** 12 rows, with up to 8 taken by ragdolls. Fight poses need their own rows. Plan: `LIVE` 12 → 20 with a
   fixed reservation of `FIGHT_ROWS = 6` before the ragdolls. Cost: texture height + 8 rows, upload only of rows written
   (≈ 66 texels × 8 B per row; ~3 KB a frame for 6 fighters).
2. **A LIVE pose has no GPU blend:** a person drawn from a live row shows exactly that pose. The fight pose builder must sample
   the base locomotion itself (clip + clip2 + w2, as `holdPose` does) and blend in and out on the CPU, or the switch snaps.
3. **Model-space matrices:** a bone turned must carry its children. Turns are applied as forward kinematics down the hierarchy
   (section 4.3), never per bone in isolation (that distorts the mesh).
4. **30 FPS Quality mode:** a 90 ms strike is only ~3 drawn frames. Key poses must read clearly at 30 FPS: a held contact pose
   (40-60 ms), anticipation that is visible, and motion arcs that are not lost between frames.
5. **Two code paths during transition:** fists move to the new system. Bat, knife, bottle and guns stay on the old one.
   `WEAPONS[0]` keeps its fields so nothing else breaks. A dev switch (`FIGHT.on`) falls back to the old fists for comparison.
6. **Stuck states:** an attack, reaction or knockdown must end on every interruption (car hit → ragdoll, death, arrest, phone,
   entering a car, cutscene, menu, weapon change, Focus, leaving the ring, teleport). One `fightReset(P)` for all, and a watchdog
   (any state longer than its data's total + 0.5 s ends).
7. **The owner's rules:** recordings-only audio (no new kick sound until a real recording), 4 languages for every new string
   (the dev menu too), AAA quality bar, TV performance first.

---------------------------------------------------------------------------------------------------------------------------------

## 2. Research summary: body mechanics and timing

Sources: punch kinematics studies (Piorkowski et al. 2011; Dinu & Louis 2020, Frontiers; Frontiers in Sports 2024), Taekwondo /
kickboxing kick studies (ISBS proceedings; 2023 systematic review of front and roundhouse kicks), Capcom's Street Fighter V
frame-data column, Sakurai's hitstop column, and the fighting-game glossary. Links are in section 9.

### 2.1 General principles (all strikes)
- **The kinetic chain:** force starts at the ground and travels up the body: feet push, hips turn, then the torso, then the
  shoulder, then the arm. Each segment peaks just after the one below it (whip-like). In animation terms, the **hips lead the
  shoulders by ~30-60 ms**, and the arm extends last. Elite boxers use **more hip rotation**; novices punch with the shoulder.
- **Stance (orthodox, the game's default):** left foot forward, feet about shoulder width apart, rear heel slightly up, knees
  soft, weight ~55 % rear / 45 % front, chin down, both hands up (left at eye height in front, right by the cheek), elbows in.
  Southpaw = the mirror (data mirrored, no new poses).
- **Translation vs rotation:** the **cross** is mostly forward translation of the body plus rotation. **Hooks** are mostly
  rotation about the front leg. The **jab** is mostly arm, plus a small weight shift and a short step.
- **Feet:** the planted foot never slides. Rotation happens by **pivoting on the ball of the foot** (the heel turns out). A step
  moves the foot, then it re-plants. The rear foot follows a lead-foot step (step-drag), keeping the stance width.
- **Balance:** the head stays inside the base, never past the front knee. A miss or a heavy strike leaves the body further from
  balance: a longer recovery.
- **Recovery:** the hand comes back along the same line to the guard. The opposite hand stays at the chin the whole time
  (a "dropped guard" reads as amateur).
- **Speed:** a real jab takes ~0.15-0.4 s from start to return (one study: 405 ms average for the full delivery); hooks reach the
  highest fist speed (~12 m/s). Games slow these down slightly so they read, especially at 30 FPS.

### 2.2 Per attack (orthodox; times are the game's targets, ms)

| Attack | Mechanics | Feet | Anticip. | Strike | Contact | Recovery | Total |
|---|---|---|---|---|---|---|---|
| **Jab** (lead straight) | Lead shoulder turns in ~15°, hips ~10°. Arm straightens with the fist turning palm down at the end. Small push off the rear foot; chin behind the lead shoulder. | Lead foot may step 0-15 cm, rear follows | 40 | 90 | 40 | 150 | 320 |
| **Cross** (rear straight) | The rear heel pivots out, hips turn ~45°, shoulders ~70°. Weight goes to the front leg (55 → 70 %), the rear shoulder ends over the lead knee, the head moves off the centre line. | Rear foot pivots on its ball | 70 | 110 | 50 | 220 | 450 |
| **Lead hook** | Weight to the lead leg; the lead elbow rises level with the fist, arm in an L (~90°). The lead heel turns out and the hips and shoulders swing ~60° to his right; the arm angle stays fixed (the body throws it). | Lead foot pivots | 80 | 120 | 50 | 250 | 500 |
| **Rear hook** (S2) | Mirror of the lead hook, thrown from the rear side: bigger rotation, slower, more power, more exposed. | Rear pivots, weight forward | 110 | 140 | 60 | 300 | 610 |
| **Uppercut** (S2, lead or rear) | Knees dip 5-8 cm and the shoulder drops on its side, then legs and hips drive up and turn; forearm vertical, palm toward him. Only close (< 0.9 m). | Both planted, knees flex | 100 | 120 | 50 | 260 | 530 |
| **Heavy / overhand right** (S2) | A long anticipation: weight loads on the rear leg, the right hand drops and loops over the top while the body rolls forward and down; the head drops under the line. Big commitment, long recovery. | Rear foot pivots, may step through | 180 | 150 | 70 | 380 | 780 |
| **Elbow** (S2, close) | The lead (or rear) elbow sweeps horizontally at head height like a short hook, the hand by the own ear. Only < 0.7 m. | Pivot like a hook | 60 | 90 | 50 | 220 | 420 |
| **Front kick / teep** (S3) | The knee comes up first (chamber), the hips push forward, and the ball / sole drives straight out to the belly. The support knee stays soft; the arms stay up. | Support foot planted (rear leg kicks) | 120 | 130 | 60 | 300 | 610 |
| **Low kick** (S3) | A step out at 45° with the lead foot, the support foot pivots ~90°, the hips turn over, and the rear shin swings down into the thigh. The same-side arm swings back as a counterweight. | Step then pivot | 120 | 140 | 60 | 300 | 620 |
| **Body roundhouse** (S3) | As the low kick, but the knee comes up to the hip and the shin lands on the ribs, the hips fully over. Pivot ~120-180°. | Big pivot on the support ball | 150 | 160 | 60 | 360 | 730 |
| **Knee** (S3, clinch range) | The hands pull down (frame or collar tie), the hips drive forward, the knee goes up to the belly; the support foot rises to its toes. | Support on its ball | 100 | 110 | 60 | 260 | 530 |
| **Push kick** (S3, defensive) | The lead knee comes up, then the foot pushes the chest away (more push, less damage); the body leans back slightly. Makes space. | Lead kicks, rear plants | 90 | 120 | 70 | 260 | 540 |
| **High roundhouse** (S4) | Body roundhouse to the head: the support heel turns fully to the target, the torso leans back to counterweight, long recovery. Needs space and stamina. | Full pivot | 200 | 180 | 60 | 450 | 890 |
| **Side kick** (S4) | Chamber with the knee across the body, the hips turn side-on, and the heel drives out in a line; the torso leans away. | Support foot turns 180° | 170 | 150 | 60 | 380 | 760 |
| **Running kick** (S4) | From a run: the last step plants and a front-kick push (or a jumping front kick, no flips) carries the body's speed; a long landing recovery. | Plant, kick, land | 120 | 160 | 70 | 450 | 800 |

Kick research notes: the speed of a swinging kick comes from the support hip's forward drive plus the pelvis turning around
it, so the **support (pivot) leg animation matters as much as the kicking leg**. More weight on the front foot gives faster kicks.
A target that is too far changes the whole body (a step), not just the leg.

### 2.3 What good games do (hit feel, combos, selection)
- **Startup → active → recovery:** every move has these phases; cancels skip recovery. Our phases map to them: anticipation +
  strike = startup, contact = active, recovery = recovery.
- **Hitstop** (both fighters freeze briefly on a hit) is mainly a visual effect, scaled by strength (SFV: 8/12/16 frames for
  light/medium/heavy). For a grounded game, a **much shorter** hitstop: 30-90 ms, and only the two fighters (the world runs on).
- **Hitstun:** the victim cannot act while reacting. The attacker recovers before the victim does for a light hit, which is what
  makes a short chain flow naturally (the next strike lands while he is still reacting).
- **Combo limits:** chains are short and fixed by data (2-4 hits). Damage scaling and pushback keep them from looping.
- **Contextual attack choice** (GTA, Sleeping Dogs, Arkham, The Last of Us, Red Dead 2): the game picks the animation from
  distance, relative angle, the target's state and the previous attack. The player chooses *when*; the game chooses *which
  one*, out of the moves that make physical sense right now.
- **Reactions:** directional (from where the hit came), scaled (a jab snaps the head, a hook turns the whole body, a heavy blow
  staggers several steps), additive over the current pose so they never pop. A knockdown only after a heavy hit, low health or
  several hits in a short time.

---------------------------------------------------------------------------------------------------------------------------------

## 3. Animation approach (ANIMATION RULES)

- **Attacks are procedural and data-driven,** built from key poses in code, because no suitable clips exist (only an arm-only
  jab and cross). The baked `jab` / `cross` clips stay in the texture: the bat, knife and old NPC paths still use them, and
  `FIGHT.on = false` falls back to them.
- **Every attack is DATA** (`src/sim/fight/moves.js`): its phases (guard → anticipation → strike → contact → recovery) with ms,
  easing and a key pose at the end of each; reach, damage, stamina cost, hit zone, reaction type, foot plan (which foot is
  planted, pivots or steps, and by how much), root motion (cm forward), and the combo routes from it. Tuning = editing numbers.
- **Key poses** (`POSES` in `moves.js`): named per-bone rotations (degrees, yaw / pitch / roll in the parent's frame) plus a pelvis
  offset (cm). Poses are shared building blocks (`guard`, `jab_ext`, `cross_load`, ...), but **every attack has its own strike and
  contact poses** (no motion is reused between attacks). Mirrored by data for the other side / southpaw.
- **Hips first:** the pelvis offset and turn come from the data; the spine, shoulder and arm follow with **per-bone delays**
  (`lag` ms per bone group: hips 0, chest +30, shoulder +50, arm +60), which produces the kinetic-chain whip with no extra poses.
- **Feet planted:** at the start of a move each planted foot's world position is stored; leg two-bone IK
  (thigh → calf → foot, same math as `armIK`) keeps it there while the pelvis moves and turns. A pivoting foot turns about its
  ball (`ball_l/r`). A stepping foot moves along an arc (lifted 4-8 cm) to its new planted spot. No sliding.
- **Contextual reach:** at contact, the striking hand / foot is pulled by IK toward the target's real point (head or body height
  of that person) by up to `fit` cm (8-15), so a hit looks like a hit at every height and distance in range. Out of `fit`, it misses.
- **Smooth in and out:** the base pose is always the current locomotion (idle / walk / jog, clip + clip2 blended as drawn). The
  fight layer blends in over 60-100 ms (`blendIn`) and out over 120-200 ms (`blendOut`), slerp-based on the bone rotations
  (no matrix lerp → no shrinking). The guard stance stays on for `guardHold` s after the last attack, then blends back to
  normal movement. Walking during the guard: the legs keep the walk clip, the upper body keeps the guard (a per-bone mask).
- **No distortion:** rotations only (bone lengths never change), per-joint limits in data (elbow 0-150° one way, knee 0-150°,
  spine twist ≤ 35° per segment), quaternion interpolation, easing per phase (`easeIn` anticipation, `easeOutCubic` strike,
  hold at contact, `easeInOut` recovery).
- **Follow-through and anticipation** (refined in Stage 4): small overshoot at the end of the strike, settling back in recovery.

---------------------------------------------------------------------------------------------------------------------------------

## 4. Architecture

New folder `src/sim/fight/` (pure logic, no DOM), all arrays made once:

| File | What |
|---|---|
| `moves.js` | `POSES`, `MOVES` (the attack table), `ROUTES` (combo chains), `REACT` (reaction table), `TUNE` (global tuning: windows, hitstop, blend times). Data only. |
| `fighter.js` | The fighter pool (`FIGHT_MAX = 6`: him + up to 5 NPCs actively fighting). Per fighter: state, move, phase, time, planted feet, chain, stun, stamina, row slot. `fighterOf(P)`, `fightReset(P)`. |
| `combo.js` | The combo engine: input buffer (1 press, `buffer` ms), chain window, route lookup, cancels, reset. |
| `select.js` | Contextual choice of the next move (scores, section 4.4). |
| `pose.js` | The pose builder: base sample → key-pose interpolation → hip-first lags → FK down the hierarchy → foot lock IK → reach IK → blend in / out → write into the fighter's LIVE row. |
| `hit.js` | Hit detection at contact (section 4.5). |
| `react.js` | Hit reactions on the victim (additive poses, pushback, stagger, knockdown, get-up), hitstop. |
| `src/ui/fightlab.js` | Debug tools: training dummy, slow motion, pause / step, overlay, numbers. |

Changes to existing files (small, each stage lists its own): `src/sim/combat.js` (fists route to the fight engine; `hurt` gets a
hit zone and strength), `src/world/people.js` (`LIVE` 12 → 20), `src/world/weapons.js` (export the pose helpers, no behaviour
change), `src/main.js` (`livePoses` gives fighters their rows first; `fightStep` in the update; dev hooks), `src/sim/player.js`
(root motion and planting from move data instead of `strikeV`), `src/sim/agents.js` (Stage 2+: NPC fists use the engine),
`src/ui/menu.js` + strings (Developer tools > Fight lab), `mypc-app.json` + `index.html` (version), `docs/DESIGN.md` 5 and
CLAUDE.md (one line per release).

### 4.1 Attack data table (shape)

```js
// moves.js (example: the jab; numbers are the tuning surface)
jab: {
  side: 'L', kind: 'punch', zone: 'head',            // the striking limb, its kind, where it aims (head / body / leg)
  range: [0.55, 1.25], fit: 0.10,                     // m centre to centre where it may be chosen; IK reach correction (m)
  step: 0.10,                                         // root motion forward (m, used only when the target is past range[1] - step)
  dmg: 8, stam: 4, react: 'headLight', push: 0.15,    // damage, stamina cost, reaction id, pushback (m)
  hitstop: 30,                                        // ms (both fighters)
  feet: { L: 'step', R: 'drag' },                     // plant / pivot / step / drag / lift
  phases: [                                           // ms, easing, the key pose reached at the end
    { ms: 40,  ease: 'in',    pose: 'jab_load' },     // anticipation
    { ms: 90,  ease: 'outC',  pose: 'jab_ext' },      // strike
    { ms: 40,  ease: 'hold',  pose: 'jab_ext', active: true },   // contact (the hit can land in this window)
    { ms: 150, ease: 'inOut', pose: 'guard' }         // recovery
  ],
  lag: [0, 15, 30, 40],                               // ms: hips, chest, shoulder, arm (kinetic chain)
  next: ['cross', 'hook_l'], cancelAt: 0.4            // combo routes; from 40 % of recovery the next move may start
}
```

### 4.2 Combo engine (`combo.js`)
- One attack button (Y / ZR with fists; the remote's OK in Easy controls). A press is **buffered** (default 180 ms) and used at
  the first moment the current move allows: from `cancelAt` of its recovery (a chain) or after it ends.
- **Chain window:** from `cancelAt` to the end of recovery + `chainGrace` (250 ms). A press inside it continues the route
  (`next` of the current move, filtered by `select.js`). After it, the chain resets to an opener.
- **Routes** are data (`ROUTES` / `next`), never a fixed sequence: from a jab, cross or lead hook; from a cross, lead hook or
  (S2) uppercut; etc. The chain length is capped (`maxChain` 3 in S1, 4 in S2+). The finisher's recovery is longer.
- **Hold** (Stage 2): holding the button ≥ `holdMs` (220 ms) starts the heavy punch. The button stays one button.
- A miss (no hit in the contact window) adds `missRecovery` ms (balance lost) and ends the chain.

### 4.3 Pose building (`pose.js`), per fighter, per drawn frame
1. Sample the base (current clip + clip2 × w2) into `LF` rows, like `holdPose` (reuse exported `boneAt`).
2. Interpolate this phase's key pose: per bone, slerp(previous key pose, next key pose, ease(t − lag of the bone group)).
3. Forward kinematics, root to leaves: `Acc_b = Acc_parent · R_local_b`; the joint `p_b' = p_parent' + Acc_parent·(p_b − p_parent)`;
   the bone matrix `M_b' = Acc_b · M_b`. One pass, 22 bones, no allocation.
4. Pelvis offset (weight shift, drop) and the whole-body turn.
5. Foot lock / pivot / step by two-bone leg IK to the stored world points (converted into his model space).
6. Reach IK of the striking hand / foot toward the target point by up to `fit`.
7. Blend with the base by the layer weight (in / out), per-bone mask (guard while walking).
8. Write the integers into the fighter's LIVE row; `P.live = slot`.
Cost target: ≤ 0.05 ms per fighter on the PC (≤ 0.25 ms on the TV), only for fighters drawn within 40 m (others keep the
baked clips: `jab`/`cross`/`hit`, so nothing is lost far away).

### 4.4 Attack selection (`select.js`)
Inputs read each press (all cheap scalars): distance to the target (centre to centre), the angle of the target from his facing,
the target's facing to him (front / side / back), the target's height state (standing / staggered / bent / down), his own
movement (stick direction relative to the target, speed), the previous move and which hand / foot threw it, his stamina (S4),
the target's state (attacking / blocking / recovering, S4), space around him (a wall within 1 m behind or beside: no wide kick).

Selection = **filter** (impossible moves are never chosen: out of `range`, a wall in the way of the limb's arc, a kick when he
stands on a slope > 15° or in a crowd, a move from the hand that is still recovering), then **score** = data weights:
`w.range` (how well the distance fits the move's sweet spot) + `w.route` (is it a `next` of the previous move) + `w.alt`
(alternate hands) + `w.context` (stick toward him → straights / step-in; stick back → push kick / jab; to the side → hook from
that side; target staggered / bent → uppercut / knee; target turned away → body shots) + a small seeded random term (no two
fights the same). The best score wins. Weights are in `TUNE.select`.

### 4.5 Hit detection (`hit.js`), lightweight
- Only during a move's **contact** window, only against **candidates** gathered once at the move's start: the locked target plus
  up to 3 people within `range[1] + 0.6` m in a 100° cone (one pass over `crowd.extra` + `crowd.active`, squared distances, no
  `Math.hypot`). No raycasts (people are never behind walls at 1.5 m; the existing `sightBlocked` stays off for melee).
- The strike point (fist / elbow / knee / foot) comes from the pose already built that frame (or from the data's reach line when
  the fighter is not drawn). It is tested against the victim's **3 volumes**: head sphere (r 0.12 m at y 1.60), torso capsule
  (y 0.95-1.45, r 0.20), legs capsule (y 0.15-0.90, r 0.14), scaled by the body's height and lowered when he is bent / down.
- The volume hit gives the zone (head / body / leg) → the reaction. One hit per move per victim. The direction (attacker →
  victim, and which side the limb came from) goes to `react.js`.

### 4.6 Hit reactions (`react.js`)
- `REACT` table: `headLight, headHeavy, bodyLight, bodyHeavy, legLight, legHeavy, pushBack, stagger, knockdown`, each: an
  additive pose (head snaps back / to the side 8-30°, chest folds 10-35°, a knee buckles), ms in / hold / out, pushback (m),
  stun (ms: the victim cannot attack), and when it escalates (stagger after `n` hits within `t` s or heavy + hp < x; knockdown
  only from heavy strikes, low hp, or an off-balance victim).
- **Directional:** the hit direction in the victim's frame (front / left / right / back, from the limb's swing) picks the mirror
  and axis: a jab snaps the head straight back, a lead hook turns his head and shoulders to his left, a body hook folds him to the
  side of the hit.
- **Scaled:** the reaction's angle and pushback are multiplied by `strength = move.dmg × his melee stat / TUNE.refDmg`, clamped:
  a jab never knocks anyone over.
- **Additive:** applied over whatever the victim is doing (walking, guarding, attacking): a victim drawn near the camera gets a
  fight row for the reaction (`pose.js` with the reaction layer); far away, the old `hit` / `hitHead` clips.
- **Stagger:** a few short planted steps back along the hit direction (root motion + foot IK), arms loose, then guard again.
- **Knockdown and get-up:** heavy hits and finishers. Stages 1-2 reuse the existing fall (the `die` clip / `knockDown`), Stage 3
  starts a light ragdoll push (`devThrow` with low speed) for a natural fall, then the existing get-up (`ragdoll.js`).
- The existing behaviour after a hit (flee, cower, fight back, police / gang `onHurt`, ring blocks) stays and runs after the
  reaction ends.

### 4.7 States (per fighter, no stuck states)
`idle → guard ⇄ attack(move, phase) → guard`, `guard/attack → react(type) → guard`, `react → stagger → guard`,
`any → down → getUp → guard`, `guard → (guardHold s) → idle`. Any outside event calls `fightReset(P)` (section 1.5 item 6).
A watchdog ends any state older than its data's total + 0.5 s.

---------------------------------------------------------------------------------------------------------------------------------

## 5. Performance rules (applied in every stage)
- No physics simulation for fights (the ragdoll only for knockdowns from Stage 3, through its existing budget).
- Zero allocation per frame: fixed pools (`FIGHT_MAX` 6, reaction slots 8), typed arrays, no closures in the step, no strings.
- Minimal checks: candidates gathered once per move; volume tests only in the contact window; squared distances.
- **Only active fighters run fight logic** (in a fight, attacking or reacting, within 40 m); everyone else is untouched.
  Pose building only for fighters on screen within 40 m.
- No new shaders, textures or draw calls; no rendering changes beyond the LIVE row count.
- **Measure before and after each stage:** baseline "Measure and send" on the TV + `SK.cpu()` and the debug overlay in the
  fight lab (him vs 1 dummy, him vs 3 fighters in Le Hangar). Budget: the update grows by ≤ 0.3 ms on the TV; FPS and "% late"
  unchanged in Quality 30 and Performance; `tests/gc.mjs` flat while fighting.

---------------------------------------------------------------------------------------------------------------------------------

## 6. The four stages

### Stage 1: ROOKIE (basic)
**Goals:** the player's fists feel weighty and grounded: jab, cross, lead hook from one button with combo memory; opponents
visibly react to the head and the body; seamless in and out of walking and running; the tools to tune it.

**Features**
- Jab, cross, lead hook as data (section 2.2 numbers), each with its own key poses; orthodox stance; hips-first; feet planted
  (step-drag on the jab, rear pivot on the cross, lead pivot on the hook).
- Combo memory: buffer, chain window, routes jab → cross → hook, jab → jab → cross, cross → hook, hook → cross, resets after the
  grace. The opener: the jab at long range, the hook when close (< 0.75 m), the cross in between with the rear hand free.
- Guard stance after the first strike (`guardHold` 2.5 s), walking with the guard up (legs walk, arms guard), blend out when he
  runs, jumps, aims a gun, takes the phone or gets in a car.
- Hit detection (section 4.5) for him; head / body reactions on the victim (`headLight`, `headHeavy`, `bodyLight`, `bodyHeavy`),
  pushback; then the existing behaviours (flee, cower, fight back, ring guard).
- Ring boxers and fight-back civilians keep their baked jab for their own attacks (Stage 2 moves them over) but show the new
  reactions.
- Debug tools (Developer tools > **Fight lab**, `?dev&fightlab`): training dummy (spawned 2 m ahead: stands in guard, takes hits,
  never dies, resets its hp; modes: still / walks / turns), slow motion (1, 0.5, 0.25, 0.1 through the fixed step), pause and
  step one 60 Hz frame (a button in the lab), hitbox / reach overlay (strike point, victim volumes, range ring, drawn with the
  existing fx markers or lines; off by default), on-screen numbers (FPS from the existing counter + move, phase, ms, chain,
  last zone hit, update ms).

**Files:** new `src/sim/fight/{moves,fighter,combo,select,pose,hit,react}.js`, `src/ui/fightlab.js`; changed `src/sim/combat.js`,
`src/world/people.js` (LIVE 20), `src/world/weapons.js` (exports), `src/main.js`, `src/sim/player.js`, `src/ui/menu.js`,
strings (`src/i18n-more.js`: the lab's labels in en/fr/es/ar), `mypc-app.json`, `index.html`, CLAUDE.md, docs/DESIGN.md 5;
new check `tests/fight.mjs`.

**Test checklist**
- [ ] Each attack alone, in slow motion 0.25 and frame steps: hips lead, feet do not slide, no bone distortion, contact pose
      readable at 30 FPS. Screenshots of each phase.
- [ ] Chains: jab-cross-hook, jab-jab-cross, cross-hook, hook-cross; a late press starts a new chain; mashing does not skip phases.
- [ ] Reactions: a jab to the head snaps it back (small), a hook turns it, a body shot folds; a miss looks like a miss.
- [ ] Transitions: idle → attack → idle, walk → attack → walk, run → attack (he slows into it), attack → jump / sprint / aim /
      phone / car door / menu / cutscene: no pop, no stuck pose.
- [ ] Interruptions: hit by a car mid-punch (ragdoll takes over), killed mid-punch, arrested, Focus on and off, weapon change.
- [ ] The fight club: a full fight in Le Hangar and one indoor hall (`tests/ring.mjs` still passes); street fights; police.
- [ ] Existing animations unchanged: walk, jog, run, sprint, jump, fall, get-up, swim, idle, talk, sit, driving, guns, bat, knife.
- [ ] Performance: TV "Measure and send" before and after; `SK.cpu()` with 1 and 3 fighters; `tests/gc.mjs` flat.

**Done when** all three attacks look distinct and convincing to the owner on his TV, every chain and reaction works, nothing
in the checklist fails, and the FPS is unchanged.

### Stage 2: CONTENDER (better)

> **Owner's scope for Stage 2 (2026-12-04), replacing the list below where they differ:** only **one new punch, a long-reach
> one for a man ~2 m away** (a step / lunge punch), and **one kick**; with someone ~2 m away a 3-blow combo **opens with the
> reach punch, then two others** (jab / cross / hook); **smart choice** (distance, angle, the blow before) and **better
> reactions** (direction and strength, the library's knockback for heavy blows); **all NPC fighters use the same moves**. All
> movement from **real clips** (the owner rejected the built pose): the free Quaternius UAL2 Standard (CC0, our skeleton:
> `Melee_Hook` (+`_Rec`) as a bonus punch, `Knockback` for heavy reactions) and Mixamo (free; the reach punch and the kick,
> retargeted to our skeleton by a tool; Mixamo's raw files stay out of the public repo, only the baked clips go in).
**Goals:** a fuller boxing and street set chosen by context; varied routes; reactions that tell how hard and from where.

**Features**
- New moves: rear (right) hook, lead and rear uppercuts, heavy overhand (hold the button), close elbow (lead and rear).
  Lead hook stays from Stage 1 (left hook).
- Contextual selection (section 4.4): distance, target angle and facing, stick direction, previous move and hand, the current
  animation (from a walk / jog: a step-in straight; turning: a hook from that side).
- Routes: jab → uppercut, hook → cross, cross → hook → uppercut, jab → cross → rear hook, uppercut → hook, elbow from any close
  chain; the heavy overhand as a finisher or opener; `maxChain` 4.
- Reactions: directional (front / left / right / back) and scaled by strength; stagger (several steps) for heavy hits or a run
  of hits; weak hits never over-react (`TUNE.react.min`).
- NPC fighters with fists (ring boxers, gang fists, fight-back civilians) use the same engine and data (the choice by
  `select.js` with their own weights and rate), so they move and react like him. Their old `AWP[0]` path remains the far fallback.

**Files:** `moves.js` (data), `select.js`, `react.js`, `combo.js` (hold), `src/sim/agents.js` (NPC fists → engine),
`src/sim/jobs.js` (ring boxers' weights by tier), `tests/fight.mjs` (more cases), docs.

**Test checklist:** every new move alone and in each route; selection: at each distance band and angle the right family is
chosen, never an impossible one (an elbow at 1.2 m, an uppercut on a man on the ground); reactions per direction and strength
(screenshots); NPC vs him and him vs NPC in the ring and the street; all Stage 1 checks again; performance with 5 fighters.

**Done when** the owner sees varied, natural fights where the move fits the situation, reactions match the hit, and Stage 1's
checks and FPS still hold.

### Stage 3: FIGHTER (medium-advanced)
**Goals:** kicks and knees join the same combo engine; choices always physically possible; real loss of balance and knockdowns.

**Features**
- New moves: front kick (teep), low kick, body roundhouse, knee (clinch range), defensive push kick.
- Mixed routes in the one engine: jab → low kick, cross → knee, jab → cross → body roundhouse, hook → low kick, push kick to make
  space then jab.
- Kick choice by distance (kicks own the 1.3-1.9 m band where no punch reaches), height (low / body), space (no roundhouse with
  a wall or a car within its arc, no kicks on stairs / slopes > 15° / in a tight crowd), movement (stick back + attack = push
  kick; moving in = front kick or knee).
- The kicking pose: support foot pivot on its ball (data angle), counterweight arm, torso lean, a lifted heel; landing re-plants.
- Reactions: leg (a buckle, a hop), body (fold, a step back), push-back (several steps, arms out), balance loss (a stumble),
  justified knockdowns (heavy kick to an off-balance or low-hp target, the third heavy hit in 2 s) through a light ragdoll push
  (existing `ragdoll.js`, its budget) and the existing smooth get-up.
- **Decision for the owner:** kicks stay contextual on the one button (default). Option: an extra `kick` action in
  Settings > Controls, unbound by default.

**Files:** `moves.js`, `select.js` (space checks: walls via the existing lot boxes / `insideBuilding` at 2-3 points, cars via
`world.cars` near list, once per press), `pose.js` (support-leg pivot, leg IK lift), `react.js` (leg, push, balance, knockdown
via ragdoll), `src/sim/ragdoll.js` (a low-energy push start), possibly `src/controls.js` (the optional binding), docs, tests.

**Test checklist:** each kick and knee alone (pivot foot turns, no slide, balance believable); every mixed route; selection near
walls, cars, crowds, slopes (never through a wall); leg / body / push reactions; knockdowns only when justified, get-up smooth,
no stuck lying state; all earlier checks; performance with kicks and a ragdoll fall.

**Done when** kicks look grounded and are chosen only when possible, knockdowns feel earned, and every earlier check and the
FPS hold.

### Stage 4: CHAMPION (advanced)
**Goals:** the full set, smart choices, premium feel, and a performance pass.

**Features**
- New moves: high roundhouse, side kick, running kick (from a run above 4 m/s).
- Stamina for fighting (the existing `focus.js` stamina bar): costs per move, slower and lower moves when tired, heavy moves
  filtered out below a threshold, a short gasp recovery; NPCs have stamina too.
- Reacting to the opponent's state: interrupting an attacker with a fast straight, going to the body against a high guard,
  punishing a recovering opponent with a heavy move; NPCs read his state the same way (and block with a real guard pose, a
  data-driven `P.block`).
- Polish: hitstop by strength (30-90 ms, both fighters only), subtle camera shake on heavy hits (`shake.js`), foot IK refined
  (ground height under each foot, `groundAt`), anticipation and follow-through tuned per move, sounds per strength (recordings).
- Performance pass: only actively fighting NPCs run fight logic (others sleep), pose building only on screen within 40 m, fewer
  candidate scans, a profile on the TV with 5 fighters + a crowd + police.

**Files:** `moves.js`, `select.js`, `combo.js`, `react.js`, `pose.js`, `fighter.js` (sleep / wake), `src/sim/focus.js`
(fight stamina), `src/sim/shake.js` (use only), `src/sim/agents.js`, `src/audio/sound.js` (new recordings if found), docs, tests.

**Test checklist:** each new move and its routes; tired vs fresh fights; reading the opponent's state (forced in the lab);
hitstop and shake never felt during normal movement; all earlier checks; the full performance pass on the TV.

**Done when** fights feel premium and smart to the owner on his TV, every earlier check passes, and the measured FPS is
unchanged or better than the Stage 1 baseline.

---------------------------------------------------------------------------------------------------------------------------------

## 7. Tuning values (starting points; the live values are in `src/sim/fight/moves.js` `TUNE` once built)

| Name | Value | Meaning |
|---|---|---|
| `buffer` | 180 ms | an early press is kept this long |
| `chainGrace` | 250 ms | after a move's recovery, the chain still continues |
| `maxChain` | 3 (S1), 4 (S2+) | hits in one chain |
| `holdMs` | 220 ms | hold for the heavy (S2) |
| `blendIn` / `blendOut` | 80 / 160 ms | fight layer in / out |
| `guardHold` | 2.5 s | guard stays up after the last strike |
| `missRecovery` | 120 ms | added to the recovery of a miss |
| `hitstop` | jab 30, cross 50, hook 70, heavy 90 ms | S1 values are used from S4 polish; S1 keeps 0 unless the owner likes it |
| `refDmg` | 14 | the strength scale of reactions |
| `fitMax` | 0.15 m | IK correction toward the target |
| damage | jab 8, cross 14, hook 18 (× `stats.melee`) | today's fists do 18 per hit |
| stamina | jab 4, cross 7, hook 9 | used from S4 |

---------------------------------------------------------------------------------------------------------------------------------

## 8. Open questions for the owner
1. Stance: orthodox (left foot forward) for him and everyone, with a few NPC southpaws? (assumed: yes)
2. Kicks on the one attack button (contextual), or also an optional `kick` binding? (assumed: contextual only, optional binding
   unbound by default)
3. Hitstop in Stage 1 already, or only from Stage 4? (assumed: off in Stage 1, switchable in the lab)
4. Release flow: the repo rule is push to `main` after each finished task. During this work: push only after the owner approves
   a stage's look? (assumed: push each working build so he can test it on the TV, as usual)

---------------------------------------------------------------------------------------------------------------------------------

## 9. References
- [Piorkowski et al. 2011, punch kinematics](https://clok.uclan.ac.uk/3757/1/piorkowski-et-al-2011-punch-kinematics.pdf)
- [Dinu & Louis 2020, boxing punches with IMUs (Frontiers)](https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2020.598861/pdf)
- [Frontiers in Sports 2024, punch kinematic chain](https://www.frontiersin.org/articles/10.3389/fspor.2024.1441470/full)
- [Punch kinematics review (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7739747)
- [Biomechanics in the Wild: punching form](https://sites.nd.edu/biomechanics-in-the-wild/2021/04/06/punch-like-a-nerd-utilizing-biomechanics-in-boxing-form/)
- [Systematic review: front and roundhouse kicks](https://research.stmarys.ac.uk/id/eprint/6037/1/A%20Systematic%20Review%20of%20Dynamic%20Forces%20and%20Kinematic%20Indicators%20of%20Front%20and%20Roundhouse%20Kicks%20across%20Varied%20Conditions%20and%20Participant%20Experience.pdf)
- [ISBS: front, side and turning kicks](https://ojs.ub.uni-konstanz.de/cpa/article/view/3801/3521), [roundhouse pivot leg](https://ojs.ub.uni-konstanz.de/cpa/article/view/4833/4473), [stance and kick speed](https://ojs.ub.uni-konstanz.de/cpa/article/view/4811/4451)
- [Roundhouse kick kinematics (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5571909)
- [Capcom SF Seminar: hitstop, hitstun, frame data](https://game.capcom.com/cfn/sfv/column/131545?lang=en)
- [Sakurai on hitstop](https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/)
- [Fighting game glossary](https://en.wiktionary.org/wiki/Appendix:Glossary_of_fighting_games), [Frame data in fighting games](https://dev.to/wtschmidt/frame-data-in-fighting-games-40ie)

---------------------------------------------------------------------------------------------------------------------------------

## 10. STATUS

- **0.47.0 (2026-12-11), the code as it stands (after the code review; read this before the older notes below):**
  - **Files:** the split of section 4 was never made. There is no `combo.js`, `select.js`, `hit.js` or `react.js`: the combo engine,
    the move choice, the hit test, the reactions and the knockdowns are all in `src/sim/fight/fight.js`, with the data in
    `moves.js` and the built pose in `pose.js`.
  - **Clips vs pose.js:** `TUNE.clips` is true, so every blow plays a library / Mixamo clip and the fight layer's weight `F.w` stays
    0. `pose.js` `buildFighter` / `buildReact` never run then: the built pose of Stage 1 is kept only for `TUNE.clips: false`. The
    fight lab says "clips" in place of the layer and draws the aimed point (large in the contact window) in place of the fists.
  - **Stage 2:** done as listed below. Two fixes in 0.47.0: `knockDown` now turns the one hit to face the blow and stops him (that
    code was inside a comment, so he fell the wrong way and slid); **a miss now ends the chain** (section 4.2): the miss recovery
    plays and the next press opens a new chain.
  - **Stage 3:** partly there through Stage 2's kicks (X, `kickTry`: front, snap, round, MMA kicks and their combos,
    0.17.14-0.17.15). Not made: the low kick, the knee, the push kick, the space checks (walls, cars, slopes) before a kick, the
    leg / push / balance reactions.
  - **Stage 4 (hold for the heavy punch, 4-hit chains, stamina): not started.** `maxChain` is still 3; `stam` in the moves is unused.
  - **`fightReset`:** now called from `src/main.js` (0.47.0): on entering a car, when a cutscene starts, after death or a bust, on a
    new game and on a career switch.
  - **The watchdog:** it could never fire (its test sat behind the normal end's). Now it counts the move's real time, hitstops
    included, and ends any move still running 1.5 s past its length (or with a broken length).
  - **Police career:** an officer's blow is excused only when it lands on a suspect of his call (`crime(x, z, type, victim)`).
- **Current stage: Stage 2 (owner's scope, 2026-12-04), part 1 released in 0.17.10 (reach punch, knockdowns, NPCs), knockdowns
  made rare in 0.17.11 (owner: "a fist fight is long"), auto aim in 0.17.12; the owner's Mixamo power hand + kick in 0.17.14 (Stage 2's scope done), three more kicks and kick combos in 0.17.15; No other punch in UAL1 / UAL2
  (checked 2026-12-04: only Punch_Jab, Punch_Cross, Melee_Hook; OverhandThrow offered as a haymaker, not taken yet).** Stage 1 started 2026-12-03 on the owner's word ("Pls start now").
- **Owner's answers (2026-12-03):** punches and all their combo routes on **one button** (attack, Y by default); **X = kicks**
  (Stage 3; X is `jump` on foot today in `src/controls.js`, that clash is settled when Stage 3 starts); **hitstop is part of
  Stage 1**.
- **0.21.1 (owner 2026-12-04):** `kick` is its own foot action, X by default; `jump` moved to B.
- **Done (Stage 1):**
  - `src/sim/fight/moves.js`: all the data. `TUNE` (every tuning number), `POSES` (guard, jab / cross / hook load + extended:
    hips, chest, head, each hand as a target on a cylinder round him + the elbow's pole, the feet), `MOVES` (phase ms, the kinetic
    chain's lags, reach, step in, damage, stamina cost (kept for Stage 4), reaction, hitstop, push, the routes to the next blow,
    the chain window), `OPEN` (the first blow by distance), `REACT` (head / body, light / heavy), `LOW` (a body shot).
  - `src/sim/fight/pose.js`: the pose built each drawn frame into a LIVE row: the hips lead (the stance yaw / drop / pitch), the
    spine split 30 / 35 / 35, the head counter-turned to keep the eyes on the target, each fist by two-bone IK to its target
    (pulled toward the aimed head / chest by at most 15 cm), **both feet locked** on their ground spots and the legs solved by IK
    (the ball pivots, the heel lifts), blended in / out over the walk by quaternions (no snap). Reactions are added onto the hit
    one's own animation (head / chest snap away from the blow, the knees give).
  - `src/sim/fight/fight.js`: the fighter (him): one button with a 180 ms buffer; **a press during a blow waits for its chain
    window** (mashing chains, at most 3); the route chosen from the last blow + distance + a little chance (never the same three
    times); a step in when just out of reach (lead foot, then the rear dragged); the hit tested at the contact moment against the
    head / chest of anyone in front (analytic, no allocation); hitstop on the attacker and the hit one; a watchdog (never stuck).
    `src/sim/combat.js`: the fists go here (`fistInput`) when `fighter.on`; every other weapon is unchanged.
  - **The fight lab** (`src/ui/fightlab.js`; Developer tools > Fight lab, or `?dev&fightlab`): a training dummy that never falls
    and never calls the police, slow motion ×1 / 0.5 / 0.25 / 0.1, pause, one 60 Hz step, the overlay (fists, the aimed point,
    the reach rings, the feet's spots, the dummy's head / chest, the hit), the numbers (FPS, update ms, move, phase, ms, chain,
    hitstop, layer, last hit, hits / misses). Controller: D-pad ▲ speed, ▼ pause, ▶ step, ◀ overlay. Keyboard: 1-4, P, N, H,
    R new dummy, **C the lab camera** (game / his left / his right / front three-quarter / above).
  - `tests/fight.mjs` (all passed): the jab, cross and hook landing with hitstop, the reaction, the out-of-reach miss, three
    blows chained from one button (jab → cross → hook), released afterwards, the strings, no page / GL errors. Also passed:
    `tests/ring.mjs`, `tests/grip.mjs`, `tests/ragdoll.mjs`.
- **Changed elsewhere:** `LIVE` 12 → 20 (8 ragdolls + 6 fighters + guns / the phone); **a fix**: `uploadLive` bound the pose
  texture on whatever texture unit was active, which broke every draw sampling that unit once a fighter's row was written
  (now unit 4, where the people read it); dev: `?nodesync` (an ordinary canvas, for whole-frame screenshots in checks),
  `SK.fistInput`, `SK.fightDev.force` (every press this blow), `SK.reactsOf(P)`, `SK.labDummy(distance)`.
- **Measured (PC, real GPU, 960x540):** CPU 2.04-2.21 ms a frame standing, 2.09-2.31 ms fighting non-stop (~23 hits in 12 s);
  update 0.64-0.68 ms in both; 57 FPS in both. TV numbers: owner's "Measure and send" with a fight running.
- **Known issues / for the owner's eye:** the hook's arm is a little straight at contact (`hook_ext` L radius 50: try 44); the
  guard is a high "peek-a-boo" guard (both fists at the cheeks); body shots come by chance (`bodyChance`) for now; NPC fighters
  in the fight clubs still use the old baked jab / cross (Stage 2+); no stamina yet (Stage 4).
- **Tuning values now:** `src/sim/fight/moves.js` (`TUNE`, `POSES`, `MOVES`). Changed while looking at the pictures: the forward
  lean halved in every pose (hip / chest / head pitch), the cross's reach 0.6-1.1 → 0.55-0.95 m with a 0.22 m step (it fell
  15 cm short at 1 m).
- **0.17.5 (2026-12-04), the arms (owner: "from top down they look bad, arms are too close to body"):** seen from above the
  fists sat on his centre line with the elbows on his ribs. Now: the guard wider (fists ~ shoulder width, elbows out), the
  clavicles less forward, less blading (hip yaw -28 → -20 in the guard, the head counter-turn to match); the jab / cross rear
  hand stays out at the guard. **The wrist:** the curled fist sits ~22° below the forearm line (people.json `grip`), so the
  hand is now turned to put the fist's centre on the forearm's line (a straight wrist) and the IK solves the wrist at the real
  fist length (`fistRest` / `FRS` in `pose.js`). Lab camera 4 "above" (behind and over him, as the game's camera) and
  `lab.zoom`. Ready-made arm clips (Mixamo, or MoCap Online + GameDevHero) are still an option: waiting on the owner's choice.
- **0.17.7 (2026-12-04), the library's clips (owner: "the animation you made is very bad … use them"):** his punches now play
  the Universal Animation Library's `Punch_Jab` / `Punch_Cross` (already baked as `jab` / `cross`) instead of the built pose
  (`TUNE.clips: true`; false brings the built pose back). Each move's `anim` gives the clip, its play rate and its frames
  (contact, the chain window, back in guard); everything else is kept: one button, combo memory (jab → cross → jab: **the library
  has no hook**, so the hook is never chosen with clips), the step in, the hit at the contact frame, hitstop (the clip's frame
  held), the guard held 2.5 s after a blow (the clips' first / last frame is a boxing guard), a 110 ms crossfade into each
  punch and out of the guard (`P.clip2` / `w2`). The hit one plays the library's `Hit_Chest` (`Hit_Head` for a head blow:
  `P.hitHead`, read by agents.js and ragdoll.js); the clips' punches land at chest height, so with clips every blow is a body
  blow. The built reactions are not drawn with clips. A hook, kicks, blocks, knockdowns need more clips (Mixamo / MoCap Online /
  UAL2): the owner's choice.
- **0.17.15 (2026-12-04), three more kicks and combos** (owner: "best 3, one that hits from 2 m, and make combos"):
  - From the owner's four files: "Roundhouse Kick" = `round`, "Mma Kick" = `mma`, "Kicking" = `snap` (idle lead-ins cut).
    Not used: "Roundhouse Kick (1)" (ends 0.6 m forward on the other leg: needs root motion).
  - **Kick button:** farther than ~1.55 m (up to ~2.3 m): the long roundhouse. Closer, by place in the chain: quick body kick ->
    front kick -> high round kick. After a roundhouse: front kick -> high round kick.
  - **Attack button:** jab -> cross -> power hand or the high round kick. Kick presses mix with punches.
  - **Knockdown:** the front kick no longer knocks down as a first or second blow (nor the roundhouse): only a third blow, the
    high round kick or the lunge, and only once the balance is gone. A kick pressed at someone just knocked down is dropped.
  - **NPCs:** the long roundhouse from 1.5-2.15 m, short kicks close, snap / high round kick inside their chains.
  - Tests: 'kick round / mma / snap', 'kick combo 2 m'; the fight test now waits for its steps to run (the old timing flakes).
- **0.17.14 (2026-12-04), the owner's Mixamo clips: the power hand and the kick** (Stage 2's kick):
  - `tools/lib/fbx.mjs` reads binary FBX (Mixamo: T-pose rest, cm, Y up, +Z forward); `tools/people.mjs` retargets `mx:<name>`
    (`raw/mixamo/<name>.fbx`, not committed: Punching.fbx, Kick.fbx) bone by bone: each kept bone turns in the world as its
    Mixamo bone turns from the T-pose, after a fixed turn laying our rest bone along Mixamo's (`MX`, `AIM`, `arc`); the pelvis as
    the hips, scaled by the pelvis heights. Clips `power` (31 frames) and `kick` (44).
  - **`MOVES.power`** (the power right hand: dips, drives straight ~0.65 m at chest height at frame 12, sweeps across; 18 dmg,
    heavy): the combo's third blow (cross -> power 3, lunge -> power 1): jab -> cross -> power.
  - **`MOVES.kick`** (a high front kick, right leg, the foot ~1.25 m out at head height at frame 19; 20 dmg, heavy, can knock
    down past the balance): **X** with the fists when someone is within its reach in front (`kickTry`), else X jumps as before
    (in a room X only kicks).
  - **NPCs:** per approach 3 in 10 lunge (1.3-2.3 m), 3 in 10 kick (1.0-1.65 m) (`reachMove`, was `lungeRoll`); a chain's third
    blow is the power hand 6 in 10.
  - Tests: 'power hand', 'kick', 'X kicks / jumps'; the combo now ends with the power hand.
- **0.17.12 (2026-12-04), auto aim** (owner: "the punches miss a lot, I don't have to aim perfectly, it needs to auto aim as long as
  the npc is in front of me; it also throws normal punches when the enemy isn't in my reach"):
  - **Target:** anyone within a blow's reach first (the lunge's meeting point + its step + `hitSlack`, ~2.8 m), then out to
    `TUNE.faceRange` 4.5 m; within 60 degrees of his facing (`pickTarget`, an enemy preferred).
  - **Too far for any blow:** the press turns him to face the enemy; no blow into the air. No one there at all: a jab in the air.
  - **Past the short blows' reach** (jab 1.3 m with its step): the lunge, in a chain too (`choose`, `shortMax`).
  - **Until the contact:** he turns onto the target (`turnRate` 9 rad/s) and slides in after him if he stepped back (up to
    `slide` 0.45 m a blow, `slideV` 3 m/s).
  - **The hit:** lands when the target is in front (`hitCone` cos 0.5) and within the blow's meeting distance + `hitSlack`
    0.35 m, exact aim or not.
  - Tests: 'auto aim' (the dummy 35 degrees off: a jab lands, he turned) and 'too far: faced' (3.5 m: no blow, faced); 'out of
    reach' is now a hook at 2.2 m.
- **0.17.11 (2026-12-04), knockdowns made rare** (owner: "they can't be knocked with only one or two hits, with no weapon a fight
  is supposed to be long"): a heavy blow (the lunge, the 3rd of a chain; an NPC's lunge) knocks down only once the one hit has lost
  his balance: `staggers()` in `fight.js` keeps `bal` (the damage taken lately, draining `TUNE.balDecay` 4 a second; knocked
  down at `TUNE.knockBal` 70, then back to 0), on people and on the player. About two full combos; never one or two blows. The
  under-30-hp rule is gone. Tests: 'one blow: up' (a fresh dummy), 'knocked, up' (a worn-down one).
- **0.17.10 (2026-12-04), Stage 2 part 1 (owner: "only 1 new punch type, the one for a person 2 m away, and one kick; combo can
  be 3 if the person is 2 m away, start with the reach one; smart choice, better reactions; add them to all NPCs"):** clips from
  the owner's **Universal Animation Library 2** (CC0, `tools/people.mjs` reads it as `2:` names; the zip must be in the `Cld`
  release as `Universal.Animation.Library.2.Standard.zip` for a fresh clone): `lunge` = `Melee_Hook` + `Melee_Hook_Rec` (a long,
  low lunging punch, the fist ~1.4 m out), `knockback` = `Hit_Knockback`, `getUp` = `LayToIdle`.
  - **The reach punch** (`MOVES.lunge`): opens when the target is 1.3 m away or more (`OPEN`), steps in by what the fist lacks
    (`anim.fist`), the body carried forward while the clip's recovery pulls back (`anim.back`, `backF`); heavy, 16 dmg, always
    knocks down. Routes: lunge → cross → jab (a 3-blow combo from 2 m), and jab / cross can go to the lunge.
  - **Knockdowns** (`fight.js` `knockDown` / `stepKnocks`, 8 at once): the lunge, the 3rd blow of a chain (`TUNE.chain3Knock`) or a
    blow under 30 hp knocks the one hit back 1.6 m (walls checked), down ~1.1 s, then up with `getUp`. A person down is not
    targeted. The player knocked down plays the same two clips (`player.js` `stepKnock`).
  - **Smart choice:** the target picked in front by distance and angle, a person down skipped; no one in reach = a jab in the air.
  - **All NPCs** (`agents.js`, fist fighters, hostile and allies, the fight clubs): the same moves and clips: from 1.3-2.3 m a lunge
    (half the approaches), then jab / cross chains of up to 3, a pause after; the lunge can knock him (or the ally's target) down.
    Damage kept near the old pace (~8 hp/s).
  - Checks: `tests/fight.mjs` (+ lunge at 2 m, knocked and up, opens with lunge, npc moves), `tests/ring.mjs`.
  - **Waiting:** the kick (UAL1/2 have none we like: the owner sends Mixamo files, Collada / FBX, without skin, 30 fps, not "In
    Place"); the lunge is a low, dramatic dive: the owner's eye.
- **Next steps:** the owner tests Stage 1 on the TV (Developer tools > Fight lab; a fight club; street fights) and sends
  feedback; tune from it. Stage 2 only on the owner's word.
