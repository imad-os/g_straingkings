// The car radio (0.8.3, owner 2026-11-30): the player's own music from My PC's MyMusic through MyPC.music (API level 27,
// GUIDE.md section 25). My PC plays it (on the TV with the TV's own player, at the TV's volume); the game only gets JSON and
// draws its own radio (src/ui/radio.js: the panel over the speed, the "now playing" card, the radio wheel). Two sources, as in
// a real car: Radio (the favourite stations: next / previous = the next / previous favourite) and Playlists. Never a player,
// a stream address or a station list of our own. Hidden completely without the bridge (standalone, an older My PC).
// 0.50.0 (owner: "it must remember my last ride"): ONE player (the phone's Music app and the car radio are the same MyPC.music).
// What he chose stays chosen (radio.src / lastList / lastStation follow the player, also when it is stopped); getting in a car
// never starts anything unless the music was playing when he left the last ride (radio.resume, saved as rs), and then it CONTINUES
// (MyPC.music.play(): same track) instead of tuning again. A stop (car or phone) clears the flag, so it can never go stale.
// Saved (MyPC.save('radio')): the last source, playlist and station, rs (play again on getting in), Auto-play radio (off), Stop the music when I quit (on).
// 0.70.2 (owner 2026-12-15: "when I enter a car and stop music and go out and ride another car it starts music ... if paused it
// must stay paused"): radio.held = he paused / turned it off himself (car X, the wheel's Off, the phone's Pause); saved as hd.
// While held, getting in starts nothing, Auto-play radio included; his own play / tune (or music playing again) clears it.
export const radio = {
    ok: false,                    // MyPC.music is there
    lists: [], favs: [],          // playlists [{ id, name, kind, count }], favourite stations [{ id, name, logo, genres }]
    read: false,                  // the lists have been read once
    state: null,                  // the player's last state (onChange)
    ver: 0,                       // bumped on every change (the UI redraws when it moves)
    src: 'radio',                 // 'radio' | 'list': the source the player last chose
    lastList: '', lastStation: '',
    auto: false, stopQuit: true,  // settings (Settings > Audio > Radio)
    note: '', noteArg: '', noteT: 0,   // a message on the radio's display: a key of the strings (or '' = state.error), for a while
    mine: false,                  // the game started it in this car (it stops when he gets out, and comes back when he gets in)
    resume: false,
    held: false,                  // (0.70.2) he paused it himself: no car starts it again until he plays it (saved as hd)
    phone: false,                 // (0.14.4) started from the phone's Music app: it plays on foot too and goes on when he gets out
    why: ''                       // the last change's reason (the "now playing" card shows on 'track' / 'play')
};
let off = null;
function save() { try { MyPC.save('radio', { v: 1, s: radio.src, l: radio.lastList, st: radio.lastStation, ap: radio.auto ? 1 : 0, sq: radio.stopQuit ? 1 : 0, rs: radio.resume ? 1 : 0, hd: radio.held ? 1 : 0 }); } catch (e) { /* no storage */ } }
function note(key, arg) { radio.note = key; radio.noteArg = arg || ''; radio.noteT = 5; radio.ver++; }
function follow(st) {      // the chosen one follows the player: a station / list picked in MyMusic or the phone is the one the car shows, stopped or not
    const f = st && st.has && st.from; if (!f || !f.id) return;
    const src = st.live || f.kind === 'radio' ? 'radio' : 'list';
    if (src === 'radio' ? radio.lastStation === f.id && radio.src === 'radio' : radio.lastList === f.id && radio.src === 'list') return;
    radio.src = src; if (src === 'radio') radio.lastStation = f.id; else radio.lastList = f.id; save();
}
function set(st, why) { if (!st) return; radio.state = st; follow(st); if (st.playing && radio.held) { radio.held = false; save(); } radio.why = why || ''; if (st.error) { radio.note = ''; radio.noteArg = st.error; radio.noteT = 5; } radio.ver++; }
// a call that failed: what it means for the player (GUIDE.md section 25, Errors)
function fail(e) {
    const c = e && e.code;
    if (c === 'unsupported') { radio.ok = false; radio.ver++; return; }
    if (c === 'not-found') { note('r_notFound'); readLists(); return; }
    note(c === 'empty' ? 'r_empty' : c === 'signed-out' ? 'r_signedOut' : c === 'gone' ? 'r_gone' : c === 'network' ? 'r_network' : 'r_error');
}
export function initRadio() {
    let ok = false;
    try { const I = MyPC.info(); ok = MyPC.apiLevel >= 27 && !!(I && I.bridges && I.bridges.music) && !!MyPC.music; } catch (e) { ok = false; }
    radio.ok = ok; if (!ok) return;
    let s = null; try { s = MyPC.load('radio', null); } catch (e) { s = null; }
    if (s && s.v === 1) { radio.src = s.s === 'list' ? 'list' : 'radio'; radio.lastList = s.l || ''; radio.lastStation = s.st || ''; radio.auto = !!s.ap; radio.stopQuit = s.sq !== 0; radio.resume = !!s.rs; radio.held = !!s.hd; }
    try { off = MyPC.music.onChange((st, why) => set(st, why)); } catch (e) { radio.ok = false; return; }
    MyPC.music.state().then((st) => set(st, 'init'), fail);
    readLists();
}
// the playlists and the favourite stations (again after onResume: he may have changed them in MyMusic meanwhile)
export function readLists() {
    if (!radio.ok) return;
    MyPC.music.playlists().then((l) => { radio.lists = Array.isArray(l) ? l : []; radio.read = true; radio.ver++; }, fail);
    MyPC.music.stations('favs').then((l) => { radio.favs = Array.isArray(l) ? l : []; radio.read = true; radio.ver++; }, fail);
}
export function closeRadio() {
    if (!radio.ok) return;
    if (radio.stopQuit) { if (playing()) { radio.resume = true; save(); } try { MyPC.music.pause().catch(() => {}); } catch (e) { /* closing */ } }
    if (off) { try { off(); } catch (e) { /* closing */ } off = null; }
}
export function playing() { const s = radio.state; return !!(s && s.has && s.playing); }
export function isLive() { const s = radio.state; return !!(s && s.live); }
// where the song is now (s), from the last state: no event every second (GUIDE.md section 25, Time)
export function songPos() { const s = radio.state; if (!s) return 0; return s.playing && !s.loading && !s.live ? s.pos + (Date.now() - s.ts) / 1000 : s.pos; }

export function tuneStation(id) {
    if (!radio.ok || !id) return;
    radio.src = 'radio'; radio.lastStation = id; radio.mine = true; radio.phone = false; radio.held = false; save();
    MyPC.music.playStation(id, { which: 'favs' }).then((st) => set(st, 'track'), fail);
}
export function tuneList(id) {
    if (!radio.ok || !id) return;
    radio.src = 'list'; radio.lastList = id; radio.mine = true; radio.phone = false; radio.held = false; save();
    MyPC.music.playList(id, { shuffle: true }).then((st) => set(st, 'track'), fail);
}
// what he chose last, in the source he chose last (or the first of it)
export function playLast(src) {
    src = src || radio.src;
    if (src === 'radio') {
        const f = radio.favs; if (!f.length) { note('r_noFavs'); return; }
        tuneStation(f.some(s => s.id === radio.lastStation) ? radio.lastStation : f[0].id);
    } else {
        const l = radio.lists; if (!l.length) { note('r_noLists'); return; }
        tuneList(l.some(p => p.id === radio.lastList) ? radio.lastList : l[0].id);
    }
}
// the buttons in the car: play / pause, next, previous, the other source
export function radioAct(op) {
    if (!radio.ok) return;
    const s = radio.state;
    if (op === 'toggle') {
        if (!s || !s.has) { playLast(); return; }
        if (!s.playing) { radio.mine = true; radio.phone = false; } radio.resume = false; radio.held = !!s.playing; save();   // (0.70.2: a pause is his, kept)
        MyPC.music.toggle().then((st) => { if (st) { radio.held = !st.playing; save(); } set(st, st && st.playing ? 'play' : 'pause'); }, fail);
    } else if (op === 'off') {
        radio.resume = false; radio.held = true; save(); if (s && s.playing) MyPC.music.pause().then((st) => set(st, 'pause'), fail);
    } else if (op === 'next' || op === 'prev') {
        if (!s || !s.has) { playLast(); return; }
        MyPC.music[op]().then((st) => set(st, 'track'), fail);
    } else if (op === 'src') {
        playLast(radio.src === 'radio' ? 'list' : 'radio');
    }
}
// (0.14.4) the phone's Music app: the same player (one sound at a time), started from his phone
export function musicPlay(kind, id) { if (kind === 'list') tuneList(id); else tuneStation(id); radio.phone = true; radio.mine = false; }
export function musicAct(op) {
    if (!radio.ok) return;
    radio.phone = true; if (op === 'toggle' || op === 'off') radio.resume = false;
    if (op === 'shuffle') { const s = radio.state; MyPC.music.setShuffle(!(s && s.shuffle)).then((st) => set(st, 'mode'), fail); return; }
    if (op === 'repeat') { const s = radio.state, r = s && s.repeat, n = r === 'off' || !r ? 'all' : r === 'all' ? 'one' : 'off'; MyPC.music.setRepeat(n).then((st) => set(st, 'mode'), fail); return; }
    radioAct(op); radio.mine = false;
}
export function setRadioOpt(k, v) { radio[k] = v; save(); radio.ver++; }
// getting in: it never starts by itself; only if it was playing when he left the last ride (or Auto-play radio), and then the same
// track goes on (play()); a stopped player stays stopped on the same station / track, the offer names it, X plays it on
export function radioCarIn() {
    if (!radio.ok) return false;
    const was = radio.resume; radio.resume = false;
    if (playing()) { if (was) save(); return false; }
    if (radio.held) { if (was) save(); return !!(radio.favs.length || radio.lists.length || (radio.state && radio.state.has)); }   // (0.70.2: he paused it: it stays paused, Auto-play too; X plays it on)
    if (was || radio.auto) {
        const s = radio.state;
        if (s && s.has) { radio.mine = true; radio.phone = false; MyPC.music.play().then((st) => set(st, 'play'), fail); } else playLast();
        save(); return false;
    }
    return !!(radio.favs.length || radio.lists.length || (radio.state && radio.state.has));       // (the UI offers it: "X: play ...")
}
// getting out: off if the game turned it on here (and the next ride continues it); the phone's music goes on with him; a stopped one stays stopped
export function radioCarOut() {
    if (!radio.ok) return;
    const was = radio.resume;
    radio.resume = false;
    if (playing() && radio.mine && !radio.phone && !radio.held) { radio.resume = true; MyPC.music.pause().then((st) => set(st, 'pause'), fail); }
    if (radio.resume !== was) save();
    radio.mine = false;
}
