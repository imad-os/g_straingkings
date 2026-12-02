// Talking with people (0.16.0, owner 2026-12-02: "interaction with NPCs with options like 'Hi', 'Let's eat'... for all NPCs of
// all places and streets; NPCs can interact with me and act smart"; the brief: docs/npc_ai_request.md). One engine for
// everyone he can walk up to: a passer-by, someone at a café terrace, a customer, the bartender or the doorman inside a place.
//
// A mind per person (src/world/people.js dress: soc sociable, warm, aggr quick to anger, cur curious, brave, mood today) and a
// short memory while that person exists (met: how often they talked, memV: how the last talk went, -1..1). Who he is to them
// comes from the world as it is now: a gun in his hand, the police after him (stars), his name in the city (Reputation), the
// hour, where they are (the street, a café, a club, a gun dealer's, a fight hall), how they feel about him (memory).
//
// Utility AI, no script: each answer is scored from those numbers, the best one plays (a line in their voice, the talk
// clip, turned to him) and does what it says: a tea shared (time passes, he heals, they like him more), a drink and a dance
// at a club, directions (the phone's waypoint), news of the city drawn from the game's real state (the nearest gun dealer,
// police near, a Ghost job, a race tonight), work (a job offer in a gig app), money given, a threat (they pay, run, call the
// police or fight back), an insult (they leave or swing at him). People also start talks: now and then someone passing close
// speaks first (the time, a light, "aren't you...?" once he is known, a warning that the police are near, a tourist lost).
// No allocation per frame: the panel is built when a talk opens, the per-frame work is a few numbers.
import { player } from './player.js';
import { arms, crime, WEAPONS } from './combat.js';
import { heat } from './police.js';
import { game } from './state.js';
import { clock } from './clock.js';
import { crowd, clipOf, alarm } from '../world/people.js';
import { why } from './bank.js';

export const talk = { on: false, P: null, opts: [], sel: 0, line: '', who: '', tone: '', cool: 0, ask: null, t: 0, near: null, nearT: 0, log: [], first: 0 };
let E = null, panel = null, elWho = null, elLine = null, elList = null;
export function talkInit(env) { E = env; talk.first = 40 + Math.random() * 40; }

// ---------------------------------------------------------------- who can be talked to
// the nearest person on foot within 2.4 m in front of him (the street's people, or the room's when inside), or null
const PEOPLE_OK = (P) => P.on && P.crs !== 2 && P.down <= 0 && P.fear <= 0 && P.free <= 0 && P.watch <= 0 && P.rag < 0 && P.stag <= 0 && !P.agent && !P.rider && !P.hero && P.hp > 0;
// (no closure per call: it runs every frame for the prompt)
let NB = null, ND = 0;
function scanNear(L, n, room, hx, hz) {
    for (let i = 0; i < n; i++) {
        const P = L[i]; if (!PEOPLE_OK(P) || (room && !P.inRoom) || (!room && P.inRoom)) continue;
        const dx = P.rx - player.x, dz = P.rz - player.z, d2 = dx * dx + dz * dz; if (d2 > ND || d2 < 0.04) continue;
        const d = Math.sqrt(d2); if ((dx * hx + dz * hz) / d < 0.25) continue;
        if (Math.abs(P.y - player.y) > 1.2) continue;
        ND = d2; NB = P;
    }
}
export function talkNear() {
    if (!player.on || talk.on || talk.cool > 4) return null;
    NB = null; ND = 2.4 * 2.4;
    const hx = Math.sin(player.h), hz = Math.cos(player.h);
    if (E.inRoom()) scanNear(crowd.extra, crowd.extra.length, true, hx, hz);
    else scanNear(crowd.list, crowd.active, false, hx, hz);
    return NB;
}

// ---------------------------------------------------------------- the mind
// how they take him now: -1 (afraid / hostile) .. 1 (glad to see him); and two parts the answers read
const VIEW = { like: 0, fear: 0, known: false, fan: false };
function view(P) {
    const w = WEAPONS[arms.cur], gun = arms.cur > 0 && w && !w.melee;
    const rep = game.rep || 0, known = rep > 350 && P.cur > 0.35 && (P.nm * 7 + 3) % 10 < Math.min(9, rep / 160);   // (more people know him as his name grows)
    let fear = (gun ? 0.75 : arms.cur > 0 ? 0.35 : 0) * (1.1 - P.brave) + heat.level * 0.07 + (known ? 0.15 * (1 - P.brave) : 0);
    let like = P.warm * 0.55 + P.mood * 0.35 + P.soc * 0.2 - 0.45 + P.memV * 0.45 + Math.min(P.met, 3) * 0.04;
    if (E.night() && !E.inRoom()) like -= 0.08 * (1 - P.soc);                         // (a stranger at night: more careful)
    if (known) like += (P.aggr > 0.6 ? -0.2 : 0.15);
    VIEW.like = like - fear * 0.5; VIEW.fear = Math.min(1, fear); VIEW.known = known; VIEW.fan = known && P.aggr < 0.5 && P.warm > 0.5;
    return VIEW;
}
// what can be said here: [id, available]; the order is the list's
function options(P) {
    const pl = E.placeKind(), L = [];
    const w = WEAPONS[arms.cur], armed = arms.cur > 0 && w && !w.melee;
    if (P.wit > 0) { L.push('hush'); if (game.money >= 200) L.push('bribe'); }   // (0.16.11 a witness on the phone to the police)
    L.push(P.met ? 'again' : 'hi');
    L.push('chat');
    if (pl === 'street') L.push('way');
    L.push('news');
    if (pl === 'cafe' || (pl === 'street' && !E.night())) L.push('eat');
    if (pl === 'club') { L.push('drink'); if (P.memV > 0.2) L.push('dance'); }
    if (pl === 'cafe' || pl === 'club' || pl === 'fight' || pl === 'guns' || P.cur > 0.6) L.push('work');
    L.push('nice');
    if (game.money >= 50) L.push('give');
    if (pl === 'street' || armed) L.push('rob');
    L.push('insult');
    L.push('bye');
    return L;
}

// an answer: tone ('warm' | 'ok' | 'cold' | 'scared' | 'angry'), and what it does
const R = Math.random;
function answer(id, P) {
    const V = view(P), t = E.t();
    let tone = 'ok', fx = null, dv = 0;
    const like = V.like + (R() - 0.5) * 0.2;
    const scared = V.fear > 0.55 && P.brave < 0.6;
    switch (id) {
        case 'hi': case 'again':
            tone = scared ? 'scared' : like > 0.25 ? 'warm' : like > -0.15 ? 'ok' : 'cold'; dv = 0.08;
            if (V.fan && tone !== 'scared') tone = 'fan';
            break;
        case 'chat':
            tone = scared ? 'scared' : like + P.soc * 0.25 > 0.3 ? 'warm' : like > -0.1 ? 'ok' : 'cold'; dv = tone === 'warm' ? 0.12 : 0.03;
            break;
        case 'way': {
            tone = scared ? 'scared' : like > -0.3 ? 'warm' : 'cold';
            if (tone !== 'cold') fx = () => E.direct(P);
            break;
        }
        case 'news':
            tone = scared ? 'scared' : like > -0.2 || P.cur > 0.7 ? 'ok' : 'cold';
            if (tone === 'ok') fx = () => E.news(P);
            break;
        case 'eat': {
            const yes = !scared && like + P.soc * 0.3 > 0.25 && game.money >= 40;
            tone = scared ? 'scared' : yes ? 'warm' : 'cold'; dv = yes ? 0.3 : -0.05;
            if (yes) fx = () => E.share(P, 'eat');
            break;
        }
        case 'drink': {
            const yes = !scared && like + P.soc * 0.3 > 0.1 && game.money >= 60;
            tone = yes ? 'warm' : scared ? 'scared' : 'cold'; dv = yes ? 0.35 : -0.05;
            if (yes) fx = () => E.share(P, 'drink');
            break;
        }
        case 'dance': {
            const yes = !scared && like + P.soc * 0.4 > 0.2;
            tone = yes ? 'warm' : 'cold'; dv = yes ? 0.2 : -0.1;
            if (yes) fx = () => E.dance(P);
            break;
        }
        case 'work': {
            const yes = !scared && like > -0.1 && R() < 0.75;
            tone = yes ? 'ok' : scared ? 'scared' : 'cold';
            if (yes) fx = () => E.work(P);
            break;
        }
        case 'nice':
            tone = scared ? 'scared' : like > 0.1 ? 'warm' : P.aggr > 0.65 ? 'angry' : 'cold'; dv = tone === 'warm' ? 0.15 : -0.1;
            break;
        case 'give':
            tone = 'warm'; dv = 0.4; fx = () => E.give(P, 50);
            break;
        case 'rob': {
            const w = WEAPONS[arms.cur], armed = arms.cur > 0 && w && !w.melee;
            const fight = P.brave + P.aggr * 0.5 - (armed ? 0.9 : 0.25) > 0.45;
            tone = fight ? 'angry' : 'scared'; dv = -1;
            fx = fight ? () => E.fightBack(P) : () => E.robbed(P);
            break;
        }
        case 'insult': {
            const fight = !scared && P.aggr + P.brave * 0.4 > 0.85;
            tone = fight ? 'angry' : scared ? 'scared' : 'cold'; dv = -0.6;
            fx = fight ? () => E.fightBack(P) : () => E.leave(P, tone === 'scared');
            break;
        }
        case 'hush': {                                                    // (0.16.11) a witness told to forget it: fear does it
            const w = WEAPONS[arms.cur], armed = arms.cur > 0 && w && !w.melee;
            const quiet = V.fear + (armed ? 0.3 : 0) + (1 - P.brave) * 0.35 + R() * 0.2 > 0.6;
            tone = quiet ? 'scared' : P.aggr > 0.6 ? 'angry' : 'cold'; dv = -0.4;
            if (quiet) fx = () => E.silence(P, 0);
            break;
        }
        case 'bribe': {                                                   // money does it for most
            const yes = like + (1 - P.brave) * 0.3 + (1 - P.warm) * 0.25 + R() * 0.3 > 0.15;
            tone = yes ? 'warm' : 'cold'; dv = yes ? 0.1 : -0.2;
            if (yes) fx = () => E.silence(P, 200);
            break;
        }
        case 'bye': tone = like > 0.2 ? 'warm' : 'ok'; break;
    }
    P.memV = Math.max(-1, Math.min(1, P.memV * 0.6 + dv)); P.mood = Math.max(0, Math.min(1, P.mood + dv * 0.3));
    return { tone, fx, line: lineOf(t, id, tone, P) };
}
// their line: tk[id][tone] (a list: one picked by who they are, so the same person says the same thing)
function lineOf(t, id, tone, P) {
    const T = t.tk[id] || t.tk.chat, L = T[tone] || T.ok || T.warm || [''];
    return L[(P.nm + P.said++) % L.length];
}

// ---------------------------------------------------------------- the conversation
const KEEP = 1e9;
export function talkOpen(P, first) {
    if (!P) return false;
    const t = E.t();
    talk.on = true; talk.P = P; talk.sel = 0; talk.t = 0; talk.ask = first || null;
    P.met++; P.chat = KEEP; P.chatH = Math.atan2(player.x - P.rx, player.z - P.rz);
    if (!P.seatArr) { P.clip = clipOf('talk'); P.frame = 0; }
    player.h = Math.atan2(P.rx - player.x, P.rz - player.z);
    talk.who = (P.body ? t.tk_nf : t.tk_nm)[P.nm % 12];
    if (first) talk.line = first.line;
    else if (P.wit > 0) { talk.line = lineOf(t, 'wit', 'cold', P); talk.tone = 'cold'; }   // (0.16.11 a witness, interrupted on the phone)
    else { const a = answer(P.met > 1 ? 'again' : 'hi', P); talk.line = a.line; talk.tone = a.tone; }
    talk.opts = first ? first.opts : options(P).filter(o => o !== 'hi' && o !== 'again');
    paint(); E.sound('open'); document.body.classList.add('talkOn');
    return true;
}
export function talkClose() {
    const P = talk.P; talk.on = false; talk.P = null; talk.cool = 6;
    if (P) { P.chat = P.seatArr || P.stand ? 0.01 : 0.6; if (!P.seatArr && P.clip === clipOf('talk') && !P.stand) P.chat = 0.6; }
    if (panel) panel.classList.remove('on');
    document.body.classList.remove('talkOn');
}
export function talkInput(action) {
    if (!talk.on) return false;
    const n = talk.opts.length;
    if (action === 'up') talk.sel = (talk.sel + n - 1) % n;
    else if (action === 'down') talk.sel = (talk.sel + 1) % n;
    else if (action === 'cancel') { talkClose(); return true; }
    else if (action === 'confirm') { pick(talk.opts[talk.sel]); return true; }
    else return true;
    E.sound('move'); paintSel(); return true;
}
function pick(id) {
    const P = talk.P; if (!P) return;
    if (talk.ask) { const A = talk.ask; talk.ask = null; A.pick(id, P); return; }   // (they spoke first: his answer to that)
    const a = answer(id, P);
    talk.line = a.line; talk.tone = a.tone; talk.log.push(id + ':' + a.tone); if (talk.log.length > 20) talk.log.shift();
    E.sound('ok');
    if (id === 'bye') { paintLine(); talk.t = 0; talk.ending = 1.4; return; }
    const ends = a.fx && (id === 'eat' || id === 'drink' || id === 'rob' || id === 'insult' || id === 'dance' || id === 'give' || id === 'hush' || id === 'bribe');
    if (a.fx) { const more = a.fx(); if (typeof more === 'string' && more) talk.line += ' ' + more; }
    if (ends || a.tone === 'angry' || a.tone === 'scared' && (id === 'rob' || id === 'insult')) { paintLine(); talk.ending = 2.2; return; }
    if (a.tone === 'scared') { paintLine(); talk.ending = 2; E.leave(P, true); return; }
    if (id === 'hush' || id === 'bribe') talk.opts = talk.opts.filter(o => o !== 'hush' && o !== 'bribe');   // (refused: once is enough)
    talk.opts = talk.opts.filter(o => o !== id || id === 'news' || id === 'chat');
    if (talk.sel >= talk.opts.length) talk.sel = talk.opts.length - 1;
    paint();
}
// each step: the talk holds (they stay turned to him); someone may speak first; dt = real seconds
export function talkStep(dt) {
    if (talk.cool > 0) talk.cool -= dt;
    if (talk.on) {
        const P = talk.P;
        talk.t += dt;
        if (!P || !P.on || P.down > 0 || P.fear > 0 || P.free > 0 || P.watch > 0 || P.rag >= 0 || !player.on || Math.hypot(P.rx - player.x, P.rz - player.z) > 4.5) { talkClose(); return; }
        P.chatH = Math.atan2(player.x - P.rx, player.z - P.rz);
        if (P.inRoom || P.seatArr) { let dh = P.chatH - P.rh; dh -= Math.round(dh / 6.283185) * 6.283185; if (!P.seatArr) { P.rh += dh * Math.min(1, dt * 6); P.h = P.rh; } }
        if (talk.ending > 0 && (talk.ending -= dt) <= 0) { talk.ending = 0; talkClose(); }
        return;
    }
    // (0.16.0) someone speaks first: now and then, a person passing close who is in the mood (or knows him, or has news)
    talk.first -= dt;
    if (talk.first > 0 || !player.on || heat.level > 2 || E.busy() || talk.cool > 0) return;
    talk.first = 35 + Math.random() * 55;
    let best = null, bs = 0.55;
    for (let i = 0; i < crowd.active; i++) {
        const P = crowd.list[i]; if (!PEOPLE_OK(P) || P.inRoom || P.seatArr) continue;
        const dx = P.rx - player.x, dz = P.rz - player.z, d2 = dx * dx + dz * dz; if (d2 > 16 || d2 < 1) continue;   // (within 4 m: the talk holds to 4.5)
        const V = view(P); const s = P.soc * 0.5 + P.cur * 0.3 + (V.fan ? 0.4 : 0) - V.fear + R() * 0.25;
        if (s > bs) { bs = s; best = P; }
    }
    if (best) speakFirst(best);
}
// what they open with: [kind, his answers]
function speakFirst(P) {
    const t = E.t(), V = view(P);
    let kind = 'time';
    if (heat.level > 0 && E.copsNear()) kind = 'warn';
    else if (V.fan) kind = 'fan';
    else { const u = (P.nm * 13 + Math.floor(clock.min)) % 5; kind = ['time', 'light', 'lost', 'time', 'ask'][u]; if (kind === 'ask' && P.warm < 0.4) kind = 'light'; }
    const line = t.tk_first[kind][(P.nm + P.said++) % t.tk_first[kind].length];
    const opts = kind === 'lost' ? ['f_help', 'f_no'] : kind === 'fan' ? ['f_thanks', 'f_photo', 'f_no'] : kind === 'warn' ? ['f_thanks', 'f_no'] : kind === 'ask' ? ['f_give', 'f_no'] : ['f_yes', 'f_no'];
    talkOpen(P, {
        line, opts, pick: (id, Q) => {
            const tt = E.t();
            let k = id === 'f_no' ? 'no' : 'yes', dv = id === 'f_no' ? -0.15 : 0.25;
            if (kind === 'time' && id === 'f_yes') talk.line = tt.tk_firstR.time.replace('%s', E.clockText());
            else if (kind === 'lost' && id === 'f_help') { E.helpLost(Q); talk.line = tt.tk_firstR.lost; }
            else if (kind === 'ask' && id === 'f_give') { E.give(Q, 20); talk.line = tt.tk_firstR.ask; dv = 0.4; }
            else if (kind === 'fan' && id === 'f_photo') { E.selfie(Q); talk.line = tt.tk_firstR.photo; dv = 0.4; }
            else talk.line = tt.tk_firstR[k];
            Q.memV = Math.max(-1, Math.min(1, Q.memV + dv));
            talk.opts = options(Q).filter(o => o !== 'hi' && o !== 'again'); talk.sel = talk.opts.length - 1;   // (then he can go on, or Goodbye)
            paint();
        }
    });
    E.sound('first');
}

// ---------------------------------------------------------------- the panel (AAA style: their name, their line, his answers)
function make() {
    panel = document.createElement('div'); panel.className = 'talkp';
    const head = document.createElement('div'); head.className = 'tk-head'; panel.appendChild(head);
    elWho = document.createElement('b'); head.appendChild(elWho);
    elLine = document.createElement('div'); elLine.className = 'tk-line'; panel.appendChild(elLine);
    elList = document.createElement('div'); elList.className = 'tk-list'; panel.appendChild(elList);
    const hint = document.createElement('div'); hint.className = 'tk-hint'; panel.appendChild(hint);
    E.hud().appendChild(panel);
}
function paintLine() { if (!panel) make(); elWho.textContent = talk.who; elLine.textContent = '“' + talk.line + '”'; elLine.className = 'tk-line ' + talk.tone; }
function paint() {
    if (!panel) make();
    const t = E.t();
    paintLine();
    elList.textContent = '';
    talk.opts.forEach((o, i) => { const r = document.createElement('div'); r.className = 'tk-o' + (i === talk.sel ? ' f' : '') + (o === 'rob' || o === 'insult' ? ' bad' : ''); r.textContent = t.tk_o[o] || o; elList.appendChild(r); });
    panel.querySelector('.tk-hint').innerHTML = '<span class="k a">A</span> ' + t.tk_say + '   <span class="k b">B</span> ' + t.tk_leave;
    panel.classList.add('on');
}
function paintSel() { const L = elList.children; for (let i = 0; i < L.length; i++) L[i].classList.toggle('f', i === talk.sel); }

// ---------------------------------------------------------------- (0.16.7) people with each other
// One passer-by a step (round the crowd, so ~100 people take ~2 s): one who comes within 2.2 m of another may stop for them. Two
// who know each other (a pair from their names, about one in four) and feel like it (sociable) greet and chat a few seconds,
// face to face; two short-tempered ones who bump (quick to anger, a bad mood) argue: a shove, raised voices, a few seconds,
// and the people near stop to watch; then each goes on their way. Each has a while before the next (socT). No allocation.
let SOC_I = 0;
export function socialStep(dt) {
    const L = crowd.list, n = crowd.active; if (!n) return;
    for (let i = 0; i < n; i++) { const P = L[i]; if (P.on && P.socT > 0) P.socT -= dt; }
    SOC_I = (SOC_I + 1) % n;
    const P = L[SOC_I];
    if (!P.on || P.stand || P.seatArr || P.chat > 0 || P.socT > 0 || !PEOPLE_OK(P) || P === talk.P) return;
    for (let j = 0; j < n; j++) {
        const Q = L[j]; if (Q === P || !Q.on || Q.seatArr || Q.chat > 0 || Q.socT > 0 || !PEOPLE_OK(Q) || Q === talk.P) continue;
        const dx = Q.rx - P.rx, dz = Q.rz - P.rz, d2 = dx * dx + dz * dz; if (d2 > 2.2 * 2.2 || d2 < 0.09) continue;
        const know = ((P.nm * 7 + Q.nm * 7) % 4) === 0, h = Math.atan2(dx, dz);
        if (P.aggr + Q.aggr > 1.35 && P.mood + Q.mood < 0.9 && R() < 0.5) {            // an argument
            const t = 4 + R() * 3; P.chat = Q.chat = t; P.chatH = h; Q.chatH = h + Math.PI; P.argue = Q.argue = true;
            P.clip = clipOf('push'); P.frame = 0; P.rate = 1.2; Q.clip = clipOf('talk'); Q.frame = 0; Q.rate = 1.45;
            P.mood = Math.max(0, P.mood - 0.2); Q.mood = Math.max(0, Q.mood - 0.2);
            for (let k = 0; k < n; k++) { const W = L[k]; if (W === P || W === Q || !W.on || W.seatArr || W.chat > 0 || W.stand || !PEOPLE_OK(W)) continue;   // (the people near stop and look)
                const ex = W.rx - P.rx, ez = W.rz - P.rz; if (ex * ex + ez * ez < 144 && R() < 0.6) { W.chat = t * 0.8; W.chatH = Math.atan2(-ex, -ez); W.clip = clipOf('idle'); W.frame = R() * W.clip.n; W.rate = 1; } }
            crowd.social.argue++;
        } else if (know && P.soc + Q.soc > 0.9) {                                       // friends: hello, a few words
            const t = 2.5 + R() * 4; P.chat = Q.chat = t; P.chatH = h; Q.chatH = h + Math.PI; P.argue = Q.argue = false;
            P.clip = clipOf('talk'); P.frame = R() * P.clip.n; P.rate = 1; Q.clip = clipOf('talk'); Q.frame = R() * Q.clip.n; Q.rate = 1;
            P.mood = Math.min(1, P.mood + 0.1); Q.mood = Math.min(1, Q.mood + 0.1);
            crowd.social.greet++;
        } else continue;
        P.socT = Q.socT = 25 + R() * 30;
        return;
    }
    P.socT = 2 + R() * 3;                                               // (nobody near: look again a little later)
}
