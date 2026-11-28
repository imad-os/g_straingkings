// Sound (DESIGN.md 3: mostly synthesised). One AudioContext, made in onStart and closed in onDestroy (the guide's rule),
// suspended while My PC pauses the app. Voices made once at the start, then only their parameters move (no node is made
// per frame): the driven car's engine (the AudioWorklet from Tangier TAXI / Asphalt: firing pulses through an exhaust
// model), its tyres and the wind; the nearest traffic car's engine; horns (two detuned square waves, the nearest car
// that honks); footsteps (short filtered noise on each step); the city's hum (filtered noise, quieter at night and in the
// medina's lanes); gunshots (P2.4: a noise crack and a low thump); impacts and the menu's clicks (Kenney CC0 samples).
const SFX = ['impactMetal_heavy_000', 'impactMetal_heavy_001', 'impactMetal_heavy_002', 'impactMetal_light_000', 'impactGlass_heavy_000',
    'impactPlate_heavy_000', 'select_001', 'confirmation_001', 'back_001', 'switch_001'];

export const snd = { ctx: null, master: null, buf: {}, noise: null, ok: false, car: null, traffic: null, horn: null, hum: null, steps: null, siren: null, sirenTone: -1, rain: null, lastStep: 0, lastHit: 0, V: '' };

export function startSound(V) {
    if (snd.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = snd.ctx = new AC(); snd.V = V;
    snd.master = c.createGain(); snd.master.gain.value = 0.85; snd.master.connect(c.destination);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    snd.noise = nb;
    // the city's hum: low traffic rumble + a little air
    const h = noiseSrc(), hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 380;
    const hg = c.createGain(); hg.gain.value = 0; h.connect(hf); hf.connect(hg); hg.connect(snd.master); h.start();
    snd.hum = { g: hg, f: hf };
    // horn: two detuned square waves through a band pass (a small car's horn)
    const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = o2.type = 'square'; o1.frequency.value = 415; o2.frequency.value = 523;
    const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 900; bf.Q.value = 1.2;
    const og = c.createGain(); og.gain.value = 0; o1.connect(bf); o2.connect(bf); bf.connect(og); og.connect(snd.master); o1.start(); o2.start();
    snd.horn = { g: og };
    // the police siren: a two-tone (hi-lo) square through a band pass, the nearest chasing car
    const so = c.createOscillator(); so.type = 'square'; so.frequency.value = 440;
    const sb = c.createBiquadFilter(); sb.type = 'bandpass'; sb.frequency.value = 1100; sb.Q.value = 0.8;
    const sgn = c.createGain(); sgn.gain.value = 0; so.connect(sb); sb.connect(sgn); sgn.connect(snd.master); so.start();
    snd.siren = { o: so, g: sgn };
    // rain (owner 2026-11-28: plain noise sounded like a TV with no signal): three layers. A soft wash (the noise band-passed
    // low, no hiss), thousands of separate drops (short ticks and a few deeper plops, made once into an 8 s loop) and a low
    // rumble for heavy rain. In a car the drops are muffled (rain on the roof).
    const wash = noiseSrc(), w1 = c.createBiquadFilter(), w2 = c.createBiquadFilter();
    w1.type = 'lowpass'; w1.frequency.value = 1600; w1.Q.value = 0.5; w2.type = 'highpass'; w2.frequency.value = 220;
    const wg = c.createGain(); wg.gain.value = 0; wash.connect(w1); w1.connect(w2); w2.connect(wg); wg.connect(snd.master); wash.start();
    const rum = noiseSrc(), rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 160;
    const rumg = c.createGain(); rumg.gain.value = 0; rum.connect(rf); rf.connect(rumg); rumg.connect(snd.master); rum.start();
    const drops = c.createBufferSource(); drops.buffer = rainDrops(c, 8); drops.loop = true;
    const df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 7000; df.Q.value = 0.4;
    const dg = c.createGain(); dg.gain.value = 0; drops.connect(df); df.connect(dg); dg.connect(snd.master); drops.start();
    snd.rain = { wash: wg, wf: w1, rum: rumg, drops: dg, df, car: -1 };
    // footsteps: a noise burst shaped per step
    const s = noiseSrc(), sf = c.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1400; sf.Q.value = 0.9;
    const sg = c.createGain(); sg.gain.value = 0; s.connect(sf); sf.connect(sg); sg.connect(snd.master); s.start();
    snd.steps = { g: sg, f: sf };
    // the engines: the worklet if the TV has it (else a filtered saw)
    const ready = c.audioWorklet ? c.audioWorklet.addModule('assets/audio/engine-worklet.js' + V).then(() => true).catch(() => false) : Promise.resolve(false);
    ready.then(ok => { snd.ok = ok; if (!snd.ctx) return; snd.car = engineVoice(1, { cyl: 4, turbo: 1, diesel: 1, rpm: 4600 }, true); snd.traffic = engineVoice(2, { cyl: 4, turbo: 0, diesel: 0, rpm: 6000 }, false); });
    (async () => {
        for (const n of SFX) {
            try { const r = await fetch('assets/audio/sfx/' + n + '.ogg' + V); if (!r.ok || !snd.ctx) continue; snd.buf[n] = await c.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* a missing sample only stays silent */ }
        }
    })();
}
// the drops: an s-second loop of separate raindrops, each a short decaying tone (most high and light, some deep and soft),
// their loudness spread so that many are faint and a few are near; made once (about 30 ms of work)
function rainDrops(c, sec) {
    const sr = c.sampleRate, n = Math.floor(sr * sec), b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
    let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const count = Math.floor(sec * 520);
    for (let i = 0; i < count; i++) {
        const deep = rnd() < 0.12, f = deep ? 280 + rnd() * 520 : 1400 + rnd() * 3600, tau = (deep ? 0.012 + rnd() * 0.018 : 0.0025 + rnd() * 0.005) * sr;
        const a = Math.pow(rnd(), 3) * (deep ? 0.5 : 0.35) + 0.01, start = Math.floor(rnd() * n), len = Math.floor(tau * 5), w = 2 * Math.PI * f / sr, ph = rnd() * 6.28;
        for (let k = 0; k < len; k++) { const j = (start + k) % n; d[j] += a * Math.sin(ph + w * k * (1 - k / len * 0.25)) * Math.exp(-k / tau) * (k < 24 ? k / 24 : 1); }
    }
    let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i]));
    const g = m > 0 ? 0.9 / m : 1; for (let i = 0; i < n; i++) d[i] *= g;
    return b;
}
function noiseSrc() { const s = snd.ctx.createBufferSource(); s.buffer = snd.noise; s.loop = true; return s; }
function engineVoice(seed, spec, tyres) {
    const c = snd.ctx, out = c.createGain(); out.gain.value = 1; out.connect(snd.master);
    const v = { wk: null, o: null, f: null, g: null, tg: null, wg: null };
    if (snd.ok) {
        const node = new AudioWorkletNode(c, 'engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { cyl: spec.cyl, turbo: !!spec.turbo, ev: false, diesel: !!spec.diesel, rpmMax: spec.rpm, seed } });
        const P = node.parameters; v.wk = { rpm: P.get('rpm'), load: P.get('load'), speed: P.get('speed'), gain: P.get('gain') }; node.connect(out);
    } else {
        const o = c.createOscillator(); o.type = 'sawtooth'; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; const g = c.createGain(); g.gain.value = 0;
        o.connect(f); f.connect(g); g.connect(out); o.start(); v.o = o; v.f = f; v.g = g;
    }
    if (tyres) {
        const t = noiseSrc(), tf = c.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 1700; tf.Q.value = 4; const tg = c.createGain(); tg.gain.value = 0;
        t.connect(tf); tf.connect(tg); tg.connect(out); t.start();
        const w = noiseSrc(), wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 500; const wg = c.createGain(); wg.gain.value = 0;
        w.connect(wf); wf.connect(wg); wg.connect(out); w.start();
        v.tg = tg; v.wg = wg;
    }
    return v;
}
function setEngine(v, rpm, load, speed, gain, t) {
    if (!v) return;
    if (v.wk) { v.wk.rpm.setValueAtTime(rpm, t); v.wk.load.setValueAtTime(load, t); v.wk.speed.setValueAtTime(speed, t); v.wk.gain.setTargetAtTime(gain, t, 0.05); }
    else { v.o.frequency.setTargetAtTime(28 + rpm / 60 * 1.6, t, 0.03); v.f.frequency.setTargetAtTime(300 + rpm * 0.3, t, 0.05); v.g.gain.setTargetAtTime(gain * 0.25, t, 0.05); }
}

// every frame (cheap: a few parameter changes). S: { car (Vehicle or null), traffic: nearest moving car {d, v} or null,
// honk: distance to the nearest honking car (1e9: none), siren: to the nearest chasing police car, foot: { speed, phase } or null, night (0..1), lane (in the medina) }
export function updateSound(S) {
    const c = snd.ctx; if (!c || c.state !== 'running' && c.state !== 'suspended') return;
    const t = c.currentTime;
    const v = S.car;
    if (v) {
        const thr = v.input.throttle, load = v.shiftT > 0 ? 0.04 : thr;
        setEngine(snd.car, v.rpm, load, v.speed, 0.55 + 0.25 * load, t);
        if (snd.car && snd.car.tg) {
            let slide = 0; for (let i = 0; i < 4; i++) { const w = v.wheels[i]; if (w.contact) slide = Math.max(slide, w.slipLat, w.slipLong); }
            snd.car.tg.gain.setTargetAtTime(slide > 0.3 && v.speed > 5 ? Math.min(0.22, (slide - 0.3) * 0.4) : 0, t, 0.04);
            snd.car.wg.gain.setTargetAtTime(Math.min(0.18, v.speed * v.speed * 0.00002), t, 0.1);
        }
    } else if (snd.car) { setEngine(snd.car, 800, 0, 0, 0, t); if (snd.car.tg) { snd.car.tg.gain.setTargetAtTime(0, t, 0.05); snd.car.wg.gain.setTargetAtTime(0, t, 0.1); } }
    const T = S.traffic;                                             // the nearest traffic car: its revs from its speed
    if (T && T.d < 45) setEngine(snd.traffic, 900 + T.v * 180, Math.min(1, T.v / 8), 0, 0.32 * (1 - T.d / 45), t);
    else setEngine(snd.traffic, 800, 0, 0, 0, t);
    snd.horn.g.gain.setTargetAtTime(S.honk < 50 ? 0.09 * (1 - S.honk / 50) : 0, t, 0.02);
    if (S.siren < 130) {                                             // hi-lo, 0.55 s each
        const tone = Math.floor(t / 0.55) % 2;
        if (tone !== snd.sirenTone) { snd.sirenTone = tone; snd.siren.o.frequency.setValueAtTime(tone ? 590 : 440, t); }
        snd.siren.g.gain.setTargetAtTime(0.07 * (1 - S.siren / 130), t, 0.05);
    } else snd.siren.g.gain.setTargetAtTime(0, t, 0.1);
    const R = snd.rain, inCar = S.car ? 1 : 0, r = S.rain;
    R.wash.gain.setTargetAtTime(0.022 * r, t, 0.6); R.rum.gain.setTargetAtTime(0.05 * Math.max(0, r - 0.5), t, 0.8);
    R.drops.gain.setTargetAtTime((inCar ? 0.5 : 0.32) * r, t, 0.6);
    if (inCar !== R.car) { R.car = inCar; R.df.frequency.setTargetAtTime(inCar ? 1300 : 7000, t, 0.2); R.wf.frequency.setTargetAtTime(inCar ? 700 : 1600, t, 0.2); }
    const hum = (0.05 + 0.05 * (1 - S.night)) * (S.lane ? 0.45 : 1);
    snd.hum.g.gain.setTargetAtTime(hum, t, 0.5);
    // a step each time a foot lands (twice per walk cycle)
    const F = S.foot;
    if (F && F.speed > 0.3) {
        const ph = F.phase * 2 % 1;
        if (ph < snd.lastStep) {
            const g = Math.min(0.12, 0.04 + F.speed * 0.018);
            snd.steps.f.frequency.setValueAtTime(F.lane ? 1900 : 1300 + Math.random() * 300, t);
            snd.steps.g.gain.setValueAtTime(g, t); snd.steps.g.gain.setTargetAtTime(0, t + 0.01, 0.025);
        }
        snd.lastStep = ph;
    }
}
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
// a gunshot: a sharp noise crack (band passed) and a low thump, made from the shared noise and one oscillator each time
// (short-lived nodes: a shot is not every frame)
export function gunshot(size) {
    const c = snd.ctx; if (!c) return;
    const t = c.currentTime, n = c.createBufferSource(); n.buffer = snd.noise; n.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 400; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.setValueAtTime(0.9 * size, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22 + 0.15 * size);
    n.connect(f); f.connect(g); g.connect(snd.master); n.start(t, Math.random() * 0.5); n.stop(t + 0.45);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const og = c.createGain(); og.gain.setValueAtTime(0.7 * size, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(og); og.connect(snd.master); o.start(t); o.stop(t + 0.2);
}
export function uiSound(kind) { playSfx(kind === 'ok' ? 'confirmation_001' : kind === 'back' ? 'back_001' : kind === 'switch' ? 'switch_001' : 'select_001', 0.45); }
export function pauseSound() { if (snd.ctx) snd.ctx.suspend(); }
export function resumeSound() { if (snd.ctx) snd.ctx.resume(); }
export function closeSound() { if (snd.ctx) { snd.ctx.close(); snd.ctx = null; } }
