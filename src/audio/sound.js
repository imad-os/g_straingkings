// Sound. Owner rule (2026-11-28): no generated audio. Every sound is a professionally made recording (CC0 or licensed,
// credited in assets/LICENSES); nothing is synthesised from noise or oscillators. One AudioContext, made in onStart and
// closed in onDestroy (the guide's rule), suspended while My PC pauses the app.
//  - one-shots (assets/audio/sfx): footsteps on concrete (5 takes), punches, bullet hits, car impacts, the menu's clicks
//    (Kenney, CC0)
//  - loops (assets/audio/loop: rain, the wind, the city's background, the siren, a car horn) and gunshots: played when their
//    recordings are in the game (LOOPS / SHOTS below list what is there; a missing one stays silent)
//  - the driven car's engine: the AudioWorklet of Tangier TAXI / Asphalt (to be confirmed with the owner)
const SFX = ['impactMetal_heavy_000', 'impactMetal_heavy_001', 'impactMetal_heavy_002', 'impactMetal_light_000', 'impactGlass_heavy_000',
    'impactPlate_heavy_000', 'select_001', 'confirmation_001', 'back_001', 'switch_001',
    'footstep_concrete_000', 'footstep_concrete_001', 'footstep_concrete_002', 'footstep_concrete_003', 'footstep_concrete_004',
    'impactPunch_medium_000', 'impactPunch_medium_001', 'impactPunch_medium_002', 'impactPunch_heavy_000', 'impactPunch_heavy_001',
    'impactGeneric_light_000', 'impactGeneric_light_001', 'impactGeneric_light_002'];
const LOOPS = ['rain', 'wind', 'city', 'siren', 'horn'];   // recorded loops (assets/audio/loop/<name>.ogg, credited in assets/LICENSES/freesound.txt)
const PISTOL = ['pistol_0', 'pistol_1', 'pistol_2'], SMG = ['smg_0', 'smg_1', 'smg_2'];
const SHOTS = PISTOL.concat(SMG);     // recorded gunshots (assets/audio/sfx/<name>.ogg)

export const snd = { ctx: null, master: null, buf: {}, ok: false, car: null, traffic: null, loop: {}, lastStep: 0, lastHit: 0, stepK: 0, V: '' };

export function startSound(V) {
    if (snd.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = snd.ctx = new AC(); snd.V = V;
    snd.master = c.createGain(); snd.master.gain.value = 0.85; snd.master.connect(c.destination);
    // the engines: the worklet if the TV has it
    const ready = c.audioWorklet ? c.audioWorklet.addModule('assets/audio/engine-worklet.js' + V).then(() => true).catch(() => false) : Promise.resolve(false);
    ready.then(ok => { snd.ok = ok; if (!snd.ctx || !ok) return; snd.car = engineVoice(1, { cyl: 4, turbo: 1, diesel: 1, rpm: 4600 }); snd.traffic = engineVoice(2, { cyl: 4, turbo: 0, diesel: 0, rpm: 6000 }); });
    (async () => {
        for (const n of SFX.concat(SHOTS)) {
            try { const r = await fetch('assets/audio/sfx/' + n + '.ogg' + V); if (!r.ok || !snd.ctx) continue; snd.buf[n] = await c.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* a missing sample only stays silent */ }
        }
        for (const n of LOOPS) {                                     // each loop: a source that always plays, its gain moved
            try {
                const r = await fetch('assets/audio/loop/' + n + '.ogg' + V); if (!r.ok || !snd.ctx) continue;
                const b = await c.decodeAudioData(await r.arrayBuffer()), src = c.createBufferSource(), g = c.createGain();
                src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(snd.master); src.start(0, Math.random() * b.duration);
                snd.loop[n] = g;
            } catch (e) { /* stays silent */ }
        }
    })();
}
function engineVoice(seed, spec) {
    const c = snd.ctx, out = c.createGain(); out.gain.value = 1; out.connect(snd.master);
    const node = new AudioWorkletNode(c, 'engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { cyl: spec.cyl, turbo: !!spec.turbo, ev: false, diesel: !!spec.diesel, rpmMax: spec.rpm, seed } });
    const P = node.parameters; node.connect(out);
    return { wk: { rpm: P.get('rpm'), load: P.get('load'), speed: P.get('speed'), gain: P.get('gain') } };
}
function setEngine(v, rpm, load, speed, gain, t) {
    if (!v) return;
    v.wk.rpm.setValueAtTime(rpm, t); v.wk.load.setValueAtTime(load, t); v.wk.speed.setValueAtTime(speed, t); v.wk.gain.setTargetAtTime(gain, t, 0.05);
}
function loopGain(n, g, t, tc) { const L = snd.loop[n]; if (L) L.gain.setTargetAtTime(g, t, tc); }
// every frame (cheap: a few parameter changes). S: { car (Vehicle or null), traffic: nearest moving car {d, v}, honk: distance to
// the nearest honking car (1e9: none), siren: to the nearest chasing police car, rain (0..1), foot: { speed, phase }, night (0..1),
// lane (in the medina) }
export function updateSound(S) {
    const c = snd.ctx; if (!c || c.state !== 'running' && c.state !== 'suspended') return;
    const t = c.currentTime;
    const v = S.car;
    if (v) { const load = v.shiftT > 0 ? 0.04 : v.input.throttle; setEngine(snd.car, v.bike ? v.rpm * 0.5 : v.rpm, load, v.speed, (v.bike ? 0.4 : 0.55) + 0.25 * load, t); }   // (a two-wheeler's revs into the engine's range)
    else setEngine(snd.car, 800, 0, 0, 0, t);
    const T = S.traffic;                                             // the nearest traffic car: its revs from its speed
    if (T && T.d < 45) setEngine(snd.traffic, 900 + T.v * 180, Math.min(1, T.v / 8), 0, 0.32 * (1 - T.d / 45), t);
    else setEngine(snd.traffic, 800, 0, 0, 0, t);
    // the recorded loops (silent until their files are in the game)
    loopGain('horn', S.honk < 50 ? 0.5 * (1 - S.honk / 50) : 0, t, 0.02);
    loopGain('siren', S.siren < 130 ? 0.45 * (1 - S.siren / 130) : 0, t, 0.1);
    loopGain('rain', 0.7 * S.rain, t, 0.6);
    loopGain('wind', 0.6 * Math.max(0, S.wind - 0.2) / 0.8, t, 1.2);
    loopGain('city', (0.25 + 0.25 * (1 - S.night)) * (S.lane ? 0.45 : 1) * (1 - 0.4 * S.rain), t, 0.5);
    // a recorded footstep each time a foot lands (twice per walk cycle), one of five takes, a little varied
    const F = S.foot;
    if (F && F.speed > 0.3) {
        const ph = F.phase * 2 % 1;
        if (ph < snd.lastStep) { snd.stepK = (snd.stepK + 1 + ((Math.random() * 3) | 0)) % 5; playSfx(STEP[snd.stepK], Math.min(0.75, 0.3 + F.speed * 0.08), 0.93 + Math.random() * 0.14); }
        snd.lastStep = ph;
    }
}
const STEP = ['footstep_concrete_000', 'footstep_concrete_001', 'footstep_concrete_002', 'footstep_concrete_003', 'footstep_concrete_004'];
export function playSfx(name, gain, rate) {
    const b = snd.buf[name]; if (!b || !snd.ctx) return;
    const s = snd.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate || 1;
    const g = snd.ctx.createGain(); g.gain.value = gain === undefined ? 1 : gain;
    s.connect(g); g.connect(snd.master); s.start();
}
export function impact(strength) {                                  // a car hitting a wall, a car or a person (0..1)
    if (!snd.ctx || strength < 0.1) return;
    const now = snd.ctx.currentTime; if (now - snd.lastHit < 0.15) return; snd.lastHit = now;
    playSfx(strength > 0.5 ? 'impactMetal_heavy_00' + ((Math.random() * 3) | 0) : 'impactMetal_light_000', 0.4 + strength * 0.6, 0.9 + Math.random() * 0.2);
    if (strength > 0.8) playSfx('impactGlass_heavy_000', 0.5);
}
// a gunshot: a recorded one when the game has them (SHOTS), else nothing (no synthesised stand-in)
let shotK = 0;
export function gunshot(size, smg) {
    shotK = (shotK + 1) % 3; playSfx(smg ? SMG[shotK] : PISTOL[shotK], 0.9 * size, 0.96 + Math.random() * 0.08);
}
// a punch or a bat landing (recorded), a bullet striking a wall
export function punch(heavy) { playSfx(heavy ? 'impactPunch_heavy_00' + ((Math.random() * 2) | 0) : 'impactPunch_medium_00' + ((Math.random() * 3) | 0), heavy ? 0.9 : 0.75, 0.95 + Math.random() * 0.1); }
export function ricochet(gain) { playSfx('impactGeneric_light_00' + ((Math.random() * 3) | 0), gain, 1.1 + Math.random() * 0.3); }
export function uiSound(kind) { playSfx(kind === 'ok' ? 'confirmation_001' : kind === 'back' ? 'back_001' : kind === 'switch' ? 'switch_001' : 'select_001', 0.45); }
export function pauseSound() { if (snd.ctx) snd.ctx.suspend(); }
export function resumeSound() { if (snd.ctx) snd.ctx.resume(); }
export function closeSound() { if (snd.ctx) { snd.ctx.close(); snd.ctx = null; } }
