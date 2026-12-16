// (0.16.36) Voices: the police radio's dispatch lines and the GPS's spoken directions, in the game's language, made by
// tools/voices.py (Piper's voices, GitHub Action .github/workflows/voices.yml). assets/audio/voice/index.json lists them:
// radio lines have several takes (other voices, a second officer), one picked at random and never the same take twice running.
import { snd, playVoice } from './sound.js';
import { packCache } from '../engine/pack.js';

const V = { idx: null, lang: 'en', ver: '', buf: {}, busy: {}, last: {}, radioAt: -100, gpsAt: -100, src: null, gsrc: null, gkey: '', tsrc: null, tkey: '' };
export const voice = V;

export function voiceInit(lang, ver) {
    V.lang = lang === 'fr' || lang === 'es' || lang === 'ar' ? lang : 'en'; V.ver = ver || '';
    if (V.idx) return;
    fetch('assets/audio/voice/index.json' + V.ver).then((r) => r.ok ? r.json() : null).then((j) => { V.idx = j; }).catch(() => { /* no voices: silent */ });
}
function load(path, then, get) {
    const b = V.buf[path]; if (b) { keep(path); then(b); return; }
    if (V.busy[path] || !snd.ctx) return; V.busy[path] = true;
    (get ? get() : fetch('assets/audio/voice/' + path + '.ogg' + V.ver).then((r) => r.ok ? r.arrayBuffer() : null))
        .then((a) => a && snd.ctx ? snd.ctx.decodeAudioData(a) : null)
        .then((d) => { V.busy[path] = false; if (d) { V.buf[path] = d; keep(path); then(d); } }).catch(() => { V.busy[path] = false; });
}
// (0.71.0) the people's and Salma's lines come in packs of index.json's "tpack" lines (tools/lib/pack.mjs: My PC's USB copy takes
// 4000 files at most): talk/p/<lang>_<who>_<n>.bin, n = the line's place in talk[lang][who] / tpack; the last 4 packs kept
const TPK = packCache(4);
function talkGet(who, k) {
    const N = V.idx && V.idx.tpack; if (!N) return null;
    const lang = V.lang, i = V.idx.talk[lang][who].indexOf(k);
    return () => TPK.get('assets/audio/voice/talk/p/' + lang + '_' + who + '_' + ((i / N) | 0) + '.bin' + V.ver, k);
}
// (0.47.0) every decoded line (radio, GPS, talk, cries) in one list, the most recently used last: at most 48 kept (the radio's and
// the GPS's lines were kept for good, a session's worth of takes in every language played)
function keep(path) { const i = TK.indexOf(path); if (i >= 0) TK.splice(i, 1); TK.push(path); if (TK.length > 48) delete V.buf[TK.shift()]; }
// a dispatch line (police.js): at most one every 5 s, never over another
export function radioLine(line, now) {
    const I = V.idx && V.idx.radio && V.idx.radio[V.lang]; if (!I || !I[line]) return;
    if (now - V.radioAt < 5) return;
    const n = I[line]; let k = (Math.random() * n) | 0; if (n > 1 && k === V.last[line]) k = (k + 1) % n;
    V.last[line] = k; V.radioAt = now;
    load('radio/' + V.lang + '_' + line + '_' + k, (b) => { V.src = playVoice(b, 0.85, 'radio'); });
}
// a GPS line (nav.js): the newest one replaces one still speaking
export function gpsLine(line, now) {
    const I = V.idx && V.idx.gps && V.idx.gps[V.lang]; if (!I || I.indexOf(line) < 0) return;
    if (line === V.gkey && now - V.gpsAt < 4) return;
    V.gkey = line; V.gpsAt = now;
    load('gps/' + V.lang + '_' + line, (b) => { if (V.gsrc) { try { V.gsrc.stop(); } catch (e) { /* ended */ } } V.gsrc = playVoice(b, 1, 'gps'); });
}
// the GPS's spoken turns, called each frame while a route is on (nav: turn -1/1, turnD metres, lane, arrived)
const G = { turnD: 1e9, said: 0, lastTurn: 0, ver: -1, arr: '' };
export function gpsVoiceStep(nav, driving, now) {
    if (!nav.on) { G.ver = -1; if (nav.arrived && nav.arrived !== G.arr) { G.arr = nav.arrived; gpsLine('arrived', now); } return; }
    G.arr = '';
    if (nav.ver !== G.ver && G.ver < 0) { G.ver = nav.ver; G.said = 0; gpsLine('start', now); return; }
    G.ver = nav.ver;
    if (!nav.turn) { G.said = 0; G.lastTurn = 0; return; }
    const d = nav.turnD, L = nav.turn < 0 ? 'l' : 'r';
    if (nav.turn !== G.lastTurn || d > G.turnD + 60) G.said = 0;   // a new turn
    G.lastTurn = nav.turn; G.turnD = d;
    const far = driving ? 300 : 120, mid = driving ? 100 : 40, now0 = driving ? 30 : 12;
    if (G.said < 1 && d < far + 30 && d > mid + 40 && driving) { G.said = 1; gpsLine(L + '300', now); }
    else if (G.said < 2 && d < mid + 15 && d > now0 + 10) { G.said = 2; gpsLine(nav.lane ? (nav.lane < 0 ? 'keepl' : 'keepr') : L + '100', now); }
    else if (G.said < 3 && d <= now0) { G.said = 3; gpsLine(L + '0', now); }
}
export function gpsReroute(now) { gpsLine('reroute', now); }
// (0.17.16, owner: "produce TTS for NPCs and for Salma too, with variants") a person's line, face to face: key = the line's name
// (tk 'chat_warm_1', hers 'hi_0'); who = 'salma', or one of four voices of strangers (m0 m1 f0 f1, the same person always the
// same). A new line cuts the one before. At most 48 decoded lines are kept.
const TK = [];
export function talkVoice(P, a, her) {
    talkHush();
    if (!a || !a.k) return;
    const who = her ? 'salma' : (P && P.body ? 'f' : 'm') + (P ? P.nm % 2 : 0);
    const I = V.idx && V.idx.talk && V.idx.talk[V.lang]; if (!I || !I[who] || I[who].indexOf(a.k) < 0) return;
    const path = 'talk/' + V.lang + '_' + who + '_' + a.k, want = V.tkey = path;
    load(path, (b) => {
        if (V.tkey === want) V.tsrc = playVoice(b, 1, 'fx');          // (0.47.0: kept by load's list, keep())
    }, talkGet(who, a.k));
}
export function talkHush() { V.tkey = ''; if (V.tsrc) { try { V.tsrc.stop(); } catch (e) { /* ended */ } V.tsrc = null; } }
// (0.17.16) a passer-by's cry when struck or setting on him ('hurt' | 'scared' | 'angry', 3 takes), louder the nearer; at most
// one every 1.2 s, never the same take twice running
const BARK = { at: -10, last: -1 };
export function bark(P, kind, dist, now) {
    if (now - BARK.at < 1.2 || dist > 28 || !P) return;
    const who = (P.body ? 'f' : 'm') + ((P.nm | 0) % 2);
    let i = (Math.random() * 3) | 0; if (i === BARK.last) i = (i + 1) % 3;
    const k = 'bark_' + kind + '_' + i;
    const I = V.idx && V.idx.talk && V.idx.talk[V.lang]; if (!I || !I[who] || I[who].indexOf(k) < 0) return;
    BARK.at = now; BARK.last = i;
    load('talk/' + V.lang + '_' + who + '_' + k, (b) => { playVoice(b, Math.max(0.15, 1 - dist / 30), 'fx'); }, talkGet(who, k));
}
