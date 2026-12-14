// Sound. Owner rule (2026-11-28): no generated audio (lifted 2026-12-03 for the voices and the helicopter: "generate them",
// assets/LICENSES/voices.txt). Every sound is a professionally made recording (CC0 or licensed,
// credited in assets/LICENSES); nothing is synthesised from noise or oscillators. One AudioContext, made in onStart and
// closed in onDestroy (the guide's rule), suspended while My PC pauses the app.
//  - one-shots (assets/audio/sfx): footsteps on concrete (5 takes), punches, bullet hits, car impacts, the menu's clicks
//    (Kenney, CC0)
//  - loops (assets/audio/loop: rain, the wind, the places' backgrounds (amb_*), the siren, a car horn) and gunshots: played when their
//    recordings are in the game (LOOPS / SHOTS below list what is there; a missing one stays silent)
//  - the engines: a recording per kind of vehicle (car, diesel van / pickup / SUV, bus, scooter, motorbike), looped, its speed
//    following the revs (owner 2026-11-29: one synthesised engine for every vehicle was not good enough)
const SFX = ['impactMetal_heavy_000', 'impactMetal_heavy_001', 'impactMetal_heavy_002', 'impactMetal_light_000', 'impactGlass_heavy_000',
    'impactPlate_heavy_000', 'select_001', 'confirmation_001', 'back_001', 'switch_001',
    'footstep_concrete_000', 'footstep_concrete_001', 'footstep_concrete_002', 'footstep_concrete_003', 'footstep_concrete_004',
    'impactPunch_medium_000', 'impactPunch_medium_001', 'impactPunch_medium_002', 'impactPunch_heavy_000', 'impactPunch_heavy_001',
    'impactGeneric_light_000', 'impactGeneric_light_001', 'impactGeneric_light_002', 'siren_yelp',
    'crash_0', 'crash_1', 'crash_light', 'hit_wall', 'scrape', 'glass', 'hit_body', 'hit_bike', 'skid',   // (0.20.0 real crashes: tools/audio-street.mjs)
    'knife', 'rifle', 'shotgun', 'blast', 'bt_on', 'bt_off', 'ring_1', 'ring_2', 'note_1', 'note_2', 'car_alarm'];   // (0.16.4 the owner's ringtones, notification sounds, a car alarm)   // (0.14.4 bt_on / bt_off: the phone connecting to a vehicle and leaving it, Kenney CC0)   // (0.10.11: the owner's recordings, levelled by tools/audio-level.mjs: knife -14, guns -10..-6, the blast loudest)
const ENG = ['eng_car', 'eng_diesel', 'eng_bus', 'eng_scooter', 'eng_moto'];     // one recorded engine per kind of vehicle, its pitch follows the revs
const ENG_OF = { hatch: 0, sedan: 0, police: 0, van: 1, pickup: 1, suv: 1, bus: 2, scooter: 3, moto: 4, taxi: 0, c3: 0, truck: 2, tipper: 2, tesla: -1, pmoto: 4 };   // (0.39.0: the Tesla is electric: no engine recording, silent but its tyres)
const ENG_RATE = [0.8, 0.75, 0.7, 0.8, 0.75];                                       // playback speed at idle (x1.0 = as recorded)
const AIRL = ['air_plane', 'air_quad', 'air_rcplane', 'air_rccar'];
const HELI_LOOP = 'heli_' + ((Math.random() * 3) | 0);   // (0.16.36: the helicopter, one of three takes a session, made by tools/heli-sound.py at the owner's word)
const HORN_A = 0.14839, HORN_B = 0.26045;   // the steady part of loop/horn.ogg (seconds), a seamless loop
const LOOPS = ['rain', 'wind', 'siren', 'horn', 'fire', 'fly_idle', 'fly_run', 'air_plane', 'air_quad', 'air_rcplane', 'air_rccar', HELI_LOOP].concat(ENG);   // recorded loops (assets/audio/loop/<name>.ogg, credited in assets/LICENSES/freesound.txt)
const PISTOL = ['pistol_0', 'pistol_1', 'pistol_2'], SMG = ['smg_0', 'smg_1', 'smg_2'];
const SHOTS = PISTOL.concat(SMG);     // recorded gunshots (assets/audio/sfx/<name>.ogg)

// the player's mix (0.8.0, owner: "an audio settings menu: a volume for each type: effects, ambience, music..."):
// 0 (off) .. 10 each, 8 = as the game was made; saved with MyPC.save('audio'). Every sound goes through its kind's bus
export const MIX_KEYS = ['master', 'fx', 'veh', 'amb', 'music', 'ui', 'radio', 'gps'];   // (0.16.36 the police radio's voices, the GPS voice)
export const mix = { master: 8, fx: 8, veh: 8, amb: 8, music: 8, ui: 8, radio: 8, gps: 8 };
const BUS = { fx: null, veh: null, amb: null, music: null, ui: null, radio: null, gps: null };
const KIND = { rain: 'amb', wind: 'amb', fire: 'fx' };              // (loops not named here: vehicles)
function level(v) { return v <= 0 ? 0 : Math.pow(v / 8, 1.7); }
export function applyMix() {
    if (!snd.ctx || !snd.master) return;
    const t = snd.ctx.currentTime;
    snd.master.gain.setTargetAtTime(0.85 * level(mix.master), t, 0.04);
    for (const k in BUS) if (BUS[k]) BUS[k].gain.setTargetAtTime(level(mix[k]), t, 0.04);
}
export function loadMix(v) {
    if (v && typeof v === 'object') for (const k of MIX_KEYS) if (Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 10) mix[k] = v[k];
    applyMix();
}
// a short sample of one kind, heard while its level changes (Settings > Audio)
export function mixSample(k) {
    if (k === 'ui') uiSound('switch');
    else if (k === 'fx' || k === 'master') playSfx('impactPunch_medium_001', 0.7, 1);
    else if (k === 'veh') playSfx('impactMetal_light_000', 0.6, 1, 'veh');
}
export const snd = { mus: { name: '', want: '', src: null, g: null, lp: null, buf: {}, busy: {}, fail: {} }, ctx: null, master: null, buf: {}, loop: {}, src: {}, tsrc: null, tg: null, lastStep: 0, lastHit: 0, stepK: 0, V: '', yelpAt: -100, sirenFar: true };

export function startSound(V) {
    if (snd.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = snd.ctx = new AC(); snd.V = V;
    snd.master = c.createGain(); snd.master.gain.value = 0.85; snd.master.connect(c.destination);
    for (const k in BUS) { BUS[k] = c.createGain(); BUS[k].connect(snd.master); }
    applyMix();
    (async () => {
        for (const n of SFX.concat(SHOTS)) {
            try { const r = await fetch('assets/audio/sfx/' + n + '.ogg' + V); if (!r.ok || !snd.ctx) continue; snd.buf[n] = await c.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* a missing sample only stays silent */ }
        }
        for (const n of LOOPS) {                                     // each loop: a source that always plays, its gain moved
            try {
                const r = await fetch('assets/audio/loop/' + n + '.ogg' + V); if (!r.ok || !snd.ctx) continue;
                const b = await c.decodeAudioData(await r.arrayBuffer()), src = c.createBufferSource(), g = c.createGain();
                src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(BUS[KIND[n] || 'veh']);
                if (n === 'horn') { src.loopStart = HORN_A; src.loopEnd = HORN_B; src.start(0, HORN_A); } else src.start(0, Math.random() * b.duration);   // (0.51.1: the horn recording is 0.3 s of honk and 0.7 s of silence: looped from a random place it only sounded when held at the right moment; now only its steady part (a seamless loop point pair, found on the samples) loops)
                snd.loop[n] = g; snd.src[n] = src; if (n === 'eng_car') { const t2 = c.createBufferSource(), g2 = c.createGain(); t2.buffer = b; t2.loop = true; g2.gain.value = 0; t2.connect(g2); g2.connect(BUS.veh); t2.start(0, Math.random() * b.duration); snd.tsrc = t2; snd.tg = g2; }
            } catch (e) { /* stays silent */ }
        }
    })();
}
// (0.47.0) an automation only when its target moves by more than 0.5 %: about 30 setTargetAtTime a frame, nearly all the same, kept
// the audio thread's event lists busy on the TV (the last target is kept on the AudioParam itself: no allocation)
function aim(p, v, t, tc) { const o = p._aim; if (o !== undefined && Math.abs(v - o) <= 0.005 * Math.abs(o)) return; p._aim = v; p.setTargetAtTime(v, t, tc); }
function loopGain(n, g, t, tc) { const L = snd.loop[n]; if (L) aim(L.gain, g, t, tc); }   // (0.47.0: through aim)
// every frame (cheap: a few parameter changes). S: { car (Vehicle or null), traffic: nearest moving car {d, v}, honk: distance to
// the nearest honking car (1e9: none), siren: to the nearest chasing police car, rain (0..1), foot: { speed, phase }, night (0..1),
// lane (in the medina) }
export function updateSound(S) {
    const c = snd.ctx; if (!c || c.state !== 'running' && c.state !== 'suspended') return;
    const t = c.currentTime;
    const v = S.car;
    // the driven vehicle's engine: the recording of its kind, pitched by its revs, louder under load; off when stalled / dead
    const k = v ? ENG_OF[S.style] | 0 : -1;
    for (let i = 0; i < 5; i++) {
        const L = snd.loop[ENG[i]]; if (!L) continue;
        if (i !== k) { aim(L.gain, 0, t, 0.08); continue; }
        const rpm = v.rpm > 0 ? v.rpm : 0, mx = (v.spec && v.spec.rpm) || 7000, r = Math.max(0, Math.min(1.2, (rpm - 800) / (mx - 800))) || 0, load = v.shiftT > 0 ? 0.04 : (v.input && v.input.throttle) || 0;   // (0.13.1: never a NaN into the audio graph)
        aim(snd.src[ENG[i]].playbackRate, ENG_RATE[i] * (1 + 1.5 * r), t, 0.06);
        aim(L.gain, v.stalled || rpm < 150 ? 0 : (i >= 3 ? 0.55 : 0.5) + 0.3 * load, t, 0.05);
    }
    const T = S.traffic;                                             // the nearest traffic car: its revs from its speed
    if (snd.tsrc) {
        if (T && T.d < 45 && T.v === T.v) { aim(snd.tsrc.playbackRate, 0.8 * (1 + 0.09 * T.v), t, 0.1); aim(snd.tg.gain, 0.3 * (1 - T.d / 45), t, 0.1); }
        else aim(snd.tg.gain, 0, t, 0.1);
    }
    // the recorded loops (silent until their files are in the game)
    loopGain('horn', S.honk < 50 ? 0.5 * (1 - S.honk / 50) : 0, t, 0.02);
    // the police (0.9.0, the owner's recordings of a Moroccan police car): a short yelp when a unit first closes in on him
    // (once per approach, at most every 20 s), then the long wail while it chases, starting as the yelp ends
    if (S.siren < 110 && snd.sirenFar && t - snd.yelpAt > 20) { snd.yelpAt = t; playSfx('siren_yelp', 0.25 + 0.55 * (1 - S.siren / 110), 1, 'veh'); }
    snd.sirenFar = S.siren >= 130;
    loopGain('siren', S.siren < 130 && t - snd.yelpAt > 2.2 ? 0.45 * (1 - S.siren / 130) : 0, t, t - snd.yelpAt < 3 ? 0.4 : 0.1);
    loopGain(HELI_LOOP, S.heli < 260 ? 0.8 * Math.pow(1 - S.heli / 260, 1.3) : 0, t, 0.4);   // (0.16.36: the police helicopter overhead)
    // (0.21.0) his own helicopter (recordings of a Robinson R44: tools/audio-heli.mjs): on the ground and in flight, the pitch
    // rising with the rotor as it spools up; left standing, it fades with the distance as it runs down
    const fr = S.fly, fd = S.flyD < 4 ? 1 : S.flyD < 220 ? Math.pow(1 - S.flyD / 220, 1.5) : 0, fp = S.flyP;
    if (snd.src.fly_idle) aim(snd.src.fly_idle.playbackRate, 0.5 + 0.5 * fr, t, 0.15);
    if (snd.src.fly_run) aim(snd.src.fly_run.playbackRate, 0.7 + 0.3 * fr, t, 0.15);
    loopGain('fly_idle', 0.75 * Math.min(1, fr * 1.6) * (1 - fp) * fd, t, 0.15);
    loopGain('fly_run', 0.9 * fr * fp * fd, t, 0.15);
    // (0.28.0) the airplane / an RC vehicle (S.air: its motor 0..1, S.airK: which, S.airD: how far from the listener)
    for (let i = 0; i < AIRL.length; i++) {
        const on = S.airK === i && S.air > 0.02, far = i ? 70 : 260, k = on ? (S.airD < 4 ? 1 : S.airD < far ? Math.pow(1 - S.airD / far, 1.5) : 0) : 0;
        if (on && snd.src[AIRL[i]]) aim(snd.src[AIRL[i]].playbackRate, 0.65 + 0.6 * S.air, t, 0.12);
        loopGain(AIRL[i], on ? 0.8 * k * Math.min(1, 0.25 + S.air) : 0, t, 0.15);
    }
    loopGain('fire', S.fire < 40 ? 0.9 * Math.pow(1 - S.fire / 40, 1.6) : 0, t, 0.3);   // (0.10.11: the nearest fire's crackle)
    musicFrame(S.music || '', S.musicGain || 0, S.musicMuffle || 0, t);
    loopGain('rain', 0.7 * S.rain, t, 0.6);
    loopGain('wind', 0.6 * Math.max(0, S.wind - 0.2) / 0.8, t, 1.2);
    ambience(S.amb, (0.3 + 0.25 * (1 - S.night)) * (S.lane ? 0.45 : 1) * (1 - 0.4 * S.rain), t);
    // a recorded footstep each time a foot lands (twice per walk cycle), one of five takes, a little varied
    const F = S.foot;
    if (F && F.speed > 0.3) {
        const ph = F.phase * 2 % 1;
        if (ph < snd.lastStep) { snd.stepK = (snd.stepK + 1 + ((Math.random() * 3) | 0)) % 5; playSfx(STEP[snd.stepK], Math.min(0.75, 0.3 + F.speed * 0.08), 0.93 + Math.random() * 0.14); }
        snd.lastStep = ph;
    }
}
const STEP = ['footstep_concrete_000', 'footstep_concrete_001', 'footstep_concrete_002', 'footstep_concrete_003', 'footstep_concrete_004'];
// a place's music (0.11.0: src/sim/places.js S.music, CC0 tracks in assets/audio/music, credited in assets/LICENSES/music.txt):
// fetched the first time it is wanted, then kept; one track at a time, through a low-pass filter (muffle 1: heard through the
// walls of a club from the street) on the music bus (Settings > Audio). A new track fades in as the old one fades out.
function musicFrame(name, gain, muffle, t) {
    const M = snd.mus, c = snd.ctx;
    if (name && !M.buf[name] && !M.busy[name] && !(M.fail[name] > performance.now())) {   // (0.47.0: after a failure, tried again 30 s later)
        M.busy[name] = true;
        fetch('assets/audio/music/' + name + '.ogg' + snd.V).then(r => r.ok ? r.arrayBuffer() : null).then(a => a && snd.ctx ? snd.ctx.decodeAudioData(a) : null).then(b => { M.busy[name] = false; if (b) M.buf[name] = b; else M.fail[name] = performance.now() + 30000; }).catch(() => { M.busy[name] = false; M.fail[name] = performance.now() + 30000; });   // (0.47.0: busy cleared: a track dropped below can be fetched again, a failed one is not blocked for good)
    }
    if (name !== M.name && (!name || M.buf[name])) {                 // switch: the old one fades out and stops, the new one starts
        if (M.src) { const os = M.src, og = M.g; og.gain.setTargetAtTime(0, t, 0.25); os.stop(t + 1.5); M.src = null; }
        for (const k in M.buf) if (k !== name && k !== M.name) delete M.buf[k];   // (0.47.0: only the new track and the one fading out stay decoded (a 3 min track is ~70 MB); the rest is fetched again when wanted)
        M.name = name;
        if (name) {
            const s = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter();
            s.buffer = M.buf[name]; s.loop = true; lp.type = 'lowpass'; lp.frequency.value = 18000; g.gain.value = 0;
            s.connect(lp); lp.connect(g); g.connect(BUS.music || snd.master); s.start(0, Math.random() * M.buf[name].duration);
            M.src = s; M.g = g; M.lp = lp;
        }
    }
    if (M.src) { aim(M.g.gain, gain, t, 0.3); aim(M.lp.frequency, muffle > 0 ? 18000 - 17600 * muffle : 18000, t, 0.2); }   // (0.47.0: through aim)
}
// (0.20.0, owner: "the ambient sound is just noises, get some real made sound") the place's background, a recording each: 'city'
// (a street in Tangier), 'medina' (an old town alley), 'harbour' (by the water). Fetched when first near; only the one heard
// and the one fading out stay decoded (a minute of sound is ~7 MB in memory)
const AMB = { name: '', g: null, src: null, buf: {}, busy: {}, old: '', fail: {} };
function ambience(name, gain, t) {
    const c = snd.ctx; name = name || 'city';
    if (!AMB.buf[name] && !AMB.busy[name] && !(AMB.fail[name] > performance.now())) {   // (0.47.0: a missing / failed recording was fetched again every frame: now 30 s later)
        AMB.busy[name] = true;
        fetch('assets/audio/loop/amb_' + name + '.ogg' + snd.V).then(r => r.ok ? r.arrayBuffer() : null).then(a => a && snd.ctx ? snd.ctx.decodeAudioData(a) : null).then(b => { if (b) AMB.buf[name] = b; else AMB.fail[name] = performance.now() + 30000; AMB.busy[name] = false; }).catch(() => { AMB.busy[name] = false; AMB.fail[name] = performance.now() + 30000; });
    }
    if (name !== AMB.name && AMB.buf[name]) {
        if (AMB.src) { AMB.g.gain.setTargetAtTime(0, t, 0.8); AMB.src.stop(t + 4); }
        if (AMB.old && AMB.old !== name) delete AMB.buf[AMB.old];
        AMB.old = AMB.name;
        const s = c.createBufferSource(), g = c.createGain(); s.buffer = AMB.buf[name]; s.loop = true; g.gain.value = 0;
        s.connect(g); g.connect(BUS.amb || snd.master); s.start(0, Math.random() * AMB.buf[name].duration); AMB.src = s; AMB.g = g; AMB.name = name;
    }
    if (AMB.g) aim(AMB.g.gain, gain, t, 0.7);                         // (0.47.0: through aim)
}
export function ambienceNow() { return AMB.name; }
export function playSfx(name, gain, rate, bus) {               // bus: the kind (Settings > Audio), effects by default
    const b = snd.buf[name]; if (!b || !snd.ctx) return;
    if (snd.log) { snd.log.push(name); if (snd.log.length > 40) snd.log.shift(); }   // (dev checks: what played)
    const s = snd.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate || 1;
    const g = snd.ctx.createGain(); g.gain.value = gain === undefined ? 1 : gain;
    s.connect(g); g.connect(BUS[bus || 'fx'] || snd.master); s.start();
}
let shotK = 0;
export function impact(strength, kind) {                            // (0.20.0) by what was hit: 1 a wall, 2 a car, 3 a two-wheeler, 4 a bus / truck, 5 a person
    if (!snd.ctx || strength < 0.1) return;
    const now = snd.ctx.currentTime; if (now - snd.lastHit < 0.18) return; snd.lastHit = now;
    const k = strength > 1 ? 1 : strength, r = 0.93 + Math.random() * 0.14, hard = k > 0.65;   // (above ~19 km/h into it)
    if (kind === 5) { playSfx('hit_body', 0.55 + 0.45 * k, r, 'veh'); return; }
    if (kind === 3) { playSfx('hit_bike', 0.4 + 0.6 * k, r, 'veh'); if (hard) playSfx('crash_light', 0.5 * k, r, 'veh'); return; }
    if (kind === 1) {                                                // masonry: a dull blow, the body folding on a hard one
        playSfx('hit_wall', 0.35 + 0.65 * k, hard ? 0.85 * r : 1.1 * r, 'veh');
        if (hard) playSfx('crash_0', 0.3 + 0.6 * k, 0.95 * r, 'veh');
    } else if (hard) playSfx((shotK++ & 1) ? 'crash_1' : 'crash_0', 0.4 + 0.6 * k, (kind === 4 ? 0.8 : 1) * r, 'veh');   // metal on metal
    else playSfx('crash_light', 0.25 + 1.1 * k, (kind === 4 ? 0.75 : 1) * r, 'veh');
    if (k > 0.8) playSfx('glass', 0.65, r, 'veh');
}
let scrapeAt = -9, skidAt = -9;
export function scrapeSound(speed) {                                // metal dragged along a wall or a car (m/s along it)
    if (!snd.ctx) return; const now = snd.ctx.currentTime; if (now - scrapeAt < 1.1) return; scrapeAt = now;
    playSfx('scrape', Math.min(0.8, 0.2 + speed / 22), 0.85 + Math.random() * 0.3, 'veh');
}
export function skidSound(k) {                                      // his tyres sliding (0..1)
    if (!snd.ctx) return; const now = snd.ctx.currentTime; if (now - skidAt < 1.15) return; skidAt = now;
    playSfx('skid', 0.2 + 0.4 * k, 0.9 + Math.random() * 0.2, 'veh');
}
// a gunshot: a recorded one when the game has them (SHOTS), else nothing (no synthesised stand-in)
export function gunshot(size, smg, pitch, id) {    // id 'shotgun' / 'rifle': their own recordings (0.10.11); else the pistol's / SMG's
    const r = 0.96 + Math.random() * 0.08;
    if (id === 'shotgun' && snd.buf.shotgun) { playSfx('shotgun', 0.8 * size, r); return; }
    if (id === 'rifle' && snd.buf.rifle) { playSfx('rifle', 0.8 * size, r); return; }
    shotK = (shotK + 1) % 3; playSfx(smg ? SMG[shotK] : PISTOL[shotK], 0.9 * size, (pitch || 1) * r);
}
// the knife's slash; an explosion (a car's tank: big, low) or a petrol bomb catching (smaller, quicker), quieter far away
export function knifeSound() { playSfx('knife', 0.9, 0.92 + Math.random() * 0.16); }
export function blastSound(gain, rate) { playSfx('blast', gain, rate); }
// a punch or a bat landing (recorded), a bullet striking a wall
export function punch(heavy, g) { playSfx(heavy ? 'impactPunch_heavy_00' + ((Math.random() * 2) | 0) : 'impactPunch_medium_00' + ((Math.random() * 3) | 0), (heavy ? 0.9 : 0.75) * (g === undefined ? 1 : g), 0.95 + Math.random() * 0.1); }
export function ricochet(gain) { playSfx('impactGeneric_light_00' + ((Math.random() * 3) | 0), gain, 1.1 + Math.random() * 0.3); }
// (0.16.4) the phone ringing: the chosen ringtone looped while a call rings, stopped when it is answered / declined / missed
const RING = { src: null, which: 0 };
export function ringStep(on, which) {
    if (on && (!RING.src || RING.which !== which)) {
        ringStop(); const b = snd.buf[which ? 'ring_2' : 'ring_1']; if (!b || !snd.ctx) return;
        if (snd.log) snd.log.push(which ? 'ring_2' : 'ring_1');
        const s = snd.ctx.createBufferSource(); s.buffer = b; s.loop = true; const g = snd.ctx.createGain(); g.gain.value = 0.9;
        s.connect(g); g.connect(BUS.ui || snd.master); s.start(); RING.src = s; RING.which = which;
    } else if (!on && RING.src) ringStop();
}
function ringStop() { if (RING.src) { try { RING.src.stop(); } catch (e) { /* already stopped */ } RING.src = null; } }
// a message / a notification on the phone: the chosen sound
export function noteSound(which) { playSfx(which ? 'note_2' : 'note_1', 0.8, 1, 'ui'); }
// (0.16.4) a car alarm at (x, z): looped for 20 s, as loud as the distance from him allows (full within 8 m, gone at 90 m)
const ALARM = { src: null, g: null, x: 0, z: 0, t: 0 };
export function carAlarm(x, z) {
    if (!snd.ctx || !snd.buf.car_alarm || !isFinite(x) || !isFinite(z)) return;
    ALARM.x = x; ALARM.z = z; ALARM.t = 20;
    if (ALARM.src) return;
    if (snd.log) snd.log.push('car_alarm');
    const s = snd.ctx.createBufferSource(); s.buffer = snd.buf.car_alarm; s.loop = true; const g = snd.ctx.createGain(); g.gain.value = 0;
    s.connect(g); g.connect(BUS.fx || snd.master); s.start(); ALARM.src = s; ALARM.g = g;
}
export function alarmStep(dt, lx, lz) {
    if (!ALARM.src || !isFinite(lx) || !isFinite(lz)) return;
    ALARM.t -= dt;
    if (ALARM.t <= 0) { try { ALARM.src.stop(); } catch (e) { /* stopped */ } ALARM.src = null; ALARM.g = null; return; }
    const d = Math.sqrt((ALARM.x - lx) * (ALARM.x - lx) + (ALARM.z - lz) * (ALARM.z - lz)), k = d < 8 ? 1 : d > 90 ? 0 : 1 - (d - 8) / 82;
    aim(ALARM.g.gain, 0.85 * k * k * Math.min(1, ALARM.t), snd.ctx.currentTime, 0.05);   // (0.47.0: through aim)
}
export function alarmOn() { return !!ALARM.src; }
export function ringOn() { return !!RING.src; }
export function uiSound(kind) { playSfx(kind === 'ok' ? 'confirmation_001' : kind === 'back' ? 'back_001' : kind === 'switch' ? 'switch_001' : 'select_001', 0.45, 1, 'ui'); }
export function pauseSound() { if (snd.ctx) snd.ctx.suspend().catch(() => { /* closed */ }); }   // (0.47.0: no unhandled rejection)
export function resumeSound() { if (snd.ctx) snd.ctx.resume().catch(() => { /* not allowed yet: the next resume tries again */ }); }   // (0.47.0: a refused resume was an unhandled rejection)
export function closeSound() { if (snd.ctx) { snd.ctx.close(); snd.ctx = null; } }

// (0.16.36) a voice line: decoded on first use, played on its bus (Settings > Audio: Police radio / GPS voice; 0 = off)
export function playVoice(buf, gain, bus) {
    if (!snd.ctx || !buf || !(mix[bus] > 0)) return null;
    if (snd.log) { snd.log.push('voice:' + bus); if (snd.log.length > 40) snd.log.shift(); }
    const s = snd.ctx.createBufferSource(); s.buffer = buf; const g = snd.ctx.createGain(); g.gain.value = gain;
    s.connect(g); g.connect(BUS[bus] || snd.master); s.start(); return s;
}
