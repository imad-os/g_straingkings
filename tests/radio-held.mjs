// (0.70.2) The car radio keeps his pause (src/audio/radio.js), in node with a fake MyPC.music (API 27): paused in one car, the
// next car he gets into stays silent, Auto-play radio included; his own play is remembered as before (out pauses it, in plays it
// on); the wheel's Off and the phone's Pause count too; music playing again (any way) clears it; kept in the save (hd).
// Run: node tests/radio-held.mjs
let fail = 0, ok = 0;
const check = (c, msg) => { if (c) ok++; else { fail++; console.log('FAIL', msg); } };
const tick = () => new Promise((r) => setTimeout(r, 2));

const store = {};
let st = { has: false, playing: false, loading: false, live: false, from: null, pos: 0, ts: 0 };
const calls = [], fns = [];
function emit(why) { const s = Object.assign({}, st, { ts: Date.now() }); st = s; for (const f of fns) f(s, why); return Promise.resolve(s); }
const tune = (id) => { st = Object.assign({}, st, { has: true, playing: true, live: true, from: { kind: 'radio', id, name: id } }); return emit('track'); };
globalThis.MyPC = {
    apiLevel: 27, info: () => ({ bridges: { music: 1 } }),
    save: (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); }, load: (k, d) => (k in store ? JSON.parse(JSON.stringify(store[k])) : d),
    music: {
        onChange: (f) => { fns.push(f); return () => { fns.splice(fns.indexOf(f), 1); }; },
        state: () => Promise.resolve(st),
        playlists: () => Promise.resolve([{ id: 'p1', name: 'Night drive', kind: 'songs', count: 3 }]),
        stations: () => Promise.resolve([{ id: 's1', name: 'Medi Tanger FM' }, { id: 's2', name: 'Radio Detroit' }]),
        playStation: (id) => { calls.push('playStation'); return tune(id); },
        playList: (id) => { calls.push('playList'); return tune(id); },
        play: () => { calls.push('play'); st = Object.assign({}, st, { playing: true }); return emit('play'); },
        pause: () => { calls.push('pause'); st = Object.assign({}, st, { playing: false }); return emit('pause'); },
        toggle: () => { calls.push('toggle'); st = Object.assign({}, st, { playing: !st.playing }); return emit(st.playing ? 'play' : 'pause'); },
        next: () => { calls.push('next'); return emit('track'); }, prev: () => { calls.push('prev'); return emit('track'); }
    }
};
let n = 0;
async function fresh() { const m = await import('../src/audio/radio.js?' + (++n)); fns.length = 0; m.initRadio(); await tick(); return m; }
const starts = () => calls.filter(c => c === 'play' || c === 'playStation' || c === 'playList').length;

// 1. Auto-play off (the default): X plays, X pauses; out and into another car: nothing starts
let R = await fresh();
R.radioCarIn(); await tick();
check(starts() === 0, '1 getting in starts nothing');
R.radioAct('toggle'); await tick();
check(R.playing(), '1 X plays the last station');
R.radioAct('toggle'); await tick();
check(!R.playing() && R.radio.held, '1 X pauses: held');
R.radioCarOut(); let s0 = starts(); R.radioCarIn(); await tick();
check(starts() === s0 && !R.playing(), '1 next car stays paused');

// 2. Auto-play on: the pause still holds from car to car
R.setRadioOpt('auto', true);
R.radioCarOut(); s0 = starts(); R.radioCarIn(); await tick();
check(starts() === s0 && !R.playing(), '2 Auto-play: paused stays paused');
R.radioCarOut(); R.radioCarIn(); await tick();
check(starts() === s0 && !R.playing(), '2 Auto-play: and the car after');

// 3. playing when he leaves: out pauses it, the next car plays it on (the same track: play())
R.radioAct('toggle'); await tick();
check(R.playing() && !R.radio.held, '3 X plays again: not held');
R.radioCarOut(); await tick();
check(!R.playing() && R.radio.resume, '3 out: paused by the car, to go on');
calls.length = 0; R.radioCarIn(); await tick();
check(R.playing() && calls[0] === 'play', '3 next car plays it on');

// 4. kept in the save: a new start (the game reopened) keeps the pause
R.radioAct('toggle'); await tick(); R.radioCarOut();
check(MyPC.load('radio', {}).hd === 1, '4 saved as hd');
R = await fresh();
check(R.radio.held, '4 read back after a restart');
s0 = starts(); R.radioCarIn(); await tick();
check(starts() === s0 && !R.playing(), '4 first car after a restart stays paused (Auto-play on)');

// 5. the wheel's Off and the phone's Pause count; the phone's Play clears it
R.radioAct('toggle'); await tick();
R.radioAct('off'); await tick();
check(!R.playing() && R.radio.held, '5 wheel Off: held');
R.radioCarOut(); s0 = starts(); R.radioCarIn(); await tick();
check(starts() === s0, '5 after Off the next car stays paused');
R.radioCarOut();
R.musicAct('toggle'); await tick();
check(R.playing() && !R.radio.held, '5 phone Play: not held');
R.musicAct('toggle'); await tick();
check(!R.playing() && R.radio.held, '5 phone Pause: held');
s0 = starts(); R.radioCarIn(); await tick();
check(starts() === s0, '5 after the phone Pause the car stays paused');

// 6. music started some other way (My PC's menu, a media key) clears it; tuning a station clears it
R.radioCarOut();
MyPC.music.play(); await tick();
check(!R.radio.held, '6 playing again from outside: not held');
MyPC.music.pause(); await tick();
R.tuneStation('s2'); await tick();
check(R.playing() && !R.radio.held, '6 tuning: not held');

// 7. auto-play with nothing paused still starts (unchanged)
R.radioAct('toggle'); await tick(); R.radioAct('toggle'); await tick();   // pause then play: not held
MyPC.music.pause(); await tick();                                          // stopped from outside (not his pause in the game)
R.radio.held = false;
s0 = starts(); R.radioCarIn(); await tick();
check(starts() === s0 + 1 && R.playing(), '7 Auto-play starts when he did not pause it');

// 8. Play together: the radio is each device's own (nothing in src/net touches it)
const fs = await import('node:fs');
const net = fs.readdirSync(new URL('../src/net/', import.meta.url)).map(f => fs.readFileSync(new URL('../src/net/' + f, import.meta.url), 'utf8')).join('\n');
check(!/radio/.test(net), '8 co-op messages never carry the radio');

console.log(fail ? fail + ' failed, ' + ok + ' ok' : 'all passed (' + ok + ' ok)');
process.exit(fail ? 1 : 0);
