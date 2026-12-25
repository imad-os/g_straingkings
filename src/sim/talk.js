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
import { isPolice } from './career.js';

export const talk = { on: false, P: null, opts: [], slot: {}, sel: 0, line: '', who: '', tone: '', cool: 0, ask: null, t: 0, near: null, nearT: 0, log: [], first: 0, her: false, used: {}, guard: 0, line_k: null, heat: false };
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
    // (0.17.16, owner: "why can I interact with strangers and not with her?") Salma first: near him and not behind him
    const S = E.salma && E.salma();
    if (S) { const dx = S.rx - player.x, dz = S.rz - player.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 2.8 && (d < 0.3 || (dx * hx + dz * hz) / d > 0.1)) return S; }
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
    if (isPolice()) { fear += 0.28 * (1 - P.brave) * (P.aggr > 0.6 ? 1.4 : 1); like += P.warm > 0.5 ? 0.18 : -0.05; }   // (0.40.0: the uniform: respect, or nerves)
    if (E.night() && !E.inRoom()) like -= 0.08 * (1 - P.soc);                         // (a stranger at night: more careful)
    if (known) like += (P.aggr > 0.6 ? -0.2 : 0.15);
    VIEW.like = like - fear * 0.5; VIEW.fear = Math.min(1, fear); VIEW.known = known; VIEW.fan = known && P.aggr < 0.5 && P.warm > 0.5;
    return VIEW;
}
// (0.17.16, owner: "a smart algorithm that picks fewer lines, depending on the situation, the NPC's state and what is going on";
// his notes on how GTA 6 does it: greet or taunt; a heated moment: calm down or provoke; a gun out: threaten or rob)
// A moment first (a witness, a gun in his hand, someone squaring up, someone frightened): its two lines. Else every line that
// fits is scored and the best two are offered, a taunt beside them; each line once a talk, the next best come up after.
const risky = (id) => id === 'rob' || id === 'insult' || id === 'provoke' || id === 'threat';
const gunOut = () => { const w = WEAPONS[arms.cur]; return arms.cur > 0 && w && !w.melee; };
// squaring up to him: after a taunt or an angry word, or a hot head who cannot stand him
const squaring = (P, V) => talk.heat || (P.aggr > 0.7 && V.like < -0.2 && P.brave > 0.45);
function options(P) {
    const pl = E.placeKind(), V = view(P), used = talk.used;
    if (isPolice()) {                                                // (0.40.0) an officer: commands, papers, a search; no robbery, no bribes, no taunts
        if (gunOut()) return [used.frisk ? '' : 'frisk', used.order ? '' : 'order', 'bye'].filter(Boolean);
        const L = [used.order ? '' : 'order', used.papers ? '' : 'papers', used.chat ? '' : 'chat', 'bye'].filter(Boolean);
        return L.length > 1 ? L : ['bye'];
    }
    if (P.wit > 0 && !used.hush && !used.bribe) return game.money >= 200 ? ['hush', 'bribe', 'bye'] : ['hush', 'bye'];
    if (gunOut()) return [used.rob ? '' : 'rob', used.threat ? '' : 'threat', 'bye'].filter(Boolean);
    const scared = V.fear > 0.55 && P.brave < 0.6;
    if (!scared && squaring(P, V)) return ['defuse', 'provoke', 'bye'];
    if (scared) return used.nice ? ['bye'] : ['nice', 'bye'];
    const cold = V.like < -0.15, warm = V.like > 0.2;
    const L = [], add = (id, s) => { if (!used[id] && s > 0) L.push([id, s + (((P.nm * 31 + id.length * 7) % 10) / 25)]); };
    if (cold) { add('nice', 3.4); add('chat', 3); add('give', game.money >= 50 && P.warm < 0.5 ? 1.5 : 0); }
    else {
        add('chat', 4);
        add('way', pl === 'street' && !E.hasRoute() ? 3.4 + (heat.level > 0 ? -2 : 0) : 0);
        add('news', 3 + P.cur * 0.8 + (heat.level > 0 ? 1.2 : 0));
        add('eat', (pl === 'cafe' || (pl === 'street' && !E.night())) && game.money >= 40 && heat.level === 0 ? (warm ? 5 : 2.4) + (player.hp < 70 ? 1 : 0) : 0);
        add('drink', pl === 'club' && game.money >= 60 ? 5 : 0);
        add('dance', pl === 'club' && P.memV > 0.2 ? 5.5 : 0);
        add('work', pl === 'cafe' || pl === 'club' || pl === 'fight' || pl === 'guns' ? 3.8 + (game.money < 300 ? 2 : 0) : P.cur > 0.6 ? 2.5 + (game.money < 300 ? 1.5 : 0) : 0);
        add('nice', warm ? 2.8 : 2);
        add('give', game.money >= 500 && P.warm > 0.6 ? 1.2 : 0);
    }
    L.sort((a, b) => b[1] - a[1]);
    const out = L.slice(0, 2).map(x => x[0]);
    if (!used.insult) out.push('insult'); else if (L[2]) out.push(L[2][0]);
    out.push('bye');
    return out;
}
// the choices as a pad's face buttons lie (and the remote's arrows): the best line below (A, and OK), leaving to the right (B),
// a risky one to the left (X), the next on top (Y)
function layout() {
    const s = talk.slot = { down: '', up: '', left: '', right: '' }, rest = [];
    for (const o of talk.opts) { if (o === 'bye' || o === 'f_no') s.right = o; else if (risky(o) && !s.left) s.left = o; else rest.push(o); }
    for (const o of rest) { if (!s.down) s.down = o; else if (!s.up) s.up = o; else if (!s.left) s.left = o; }
    talk.opts = ['down', 'up', 'left', 'right'].map(k => s[k]).filter(Boolean);
    if (talk.sel >= talk.opts.length) talk.sel = 0;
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
        case 'insult': {                                                  // a taunt: a hot head squares up (calm him or push on)
            const angry = !scared && P.aggr + P.brave * 0.4 > 0.85;
            tone = angry ? 'angry' : scared ? 'scared' : 'cold'; dv = -0.6;
            if (angry) fx = () => { talk.heat = true; };
            else fx = () => E.leave(P, tone === 'scared');
            break;
        }
        case 'defuse': {                                                  // calming him down: once it may fail, twice and he swings
            const yes = like + P.warm * 0.4 - P.aggr * 0.35 + R() * 0.5 > -0.1;
            tone = yes ? 'ok' : 'angry'; dv = yes ? 0.35 : -0.2;
            fx = yes ? () => { talk.heat = false; talk.used.insult = 1; P.aggr = Math.min(P.aggr, 0.65); } : talk.used.defused ? () => E.fightBack(P) : () => { talk.used.defused = 1; };
            break;
        }
        case 'provoke': {
            const fight = P.brave + P.aggr * 0.5 - 0.25 > 0.45;
            tone = fight ? 'angry' : 'scared'; dv = -0.8;
            fx = fight ? () => E.fightBack(P) : () => E.leave(P, true);
            break;
        }
        case 'threat': {                                                  // a gun in his hand: they run, or the rare brave one goes for him
            const fight = P.brave + P.aggr * 0.5 > 1.3;
            tone = fight ? 'angry' : 'scared'; dv = -0.9;
            fx = fight ? () => E.fightBack(P) : () => E.threaten(P);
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
        case 'order': tone = scared ? 'scared' : like > -0.2 ? 'ok' : 'cold'; dv = -0.05; fx = () => E.obey && E.obey(P); break;   // (0.40.0) they stop for a command
        case 'papers': tone = scared ? 'scared' : like > -0.15 ? 'ok' : 'cold'; dv = -0.05; break;
        case 'frisk': tone = scared || V.fear > 0.35 ? 'scared' : 'ok'; dv = -0.15; fx = () => E.obey && E.obey(P); break;
    }
    P.memV = Math.max(-1, Math.min(1, P.memV * 0.6 + dv)); P.mood = Math.max(0, Math.min(1, P.mood + dv * 0.3));
    const a = lineOf(t, id, tone, P); a.tone = tone; a.fx = fx; return a;
}
// their line: tk[id][tone] (a list: one picked by who they are, so the same person says the same thing)
function lineOf(t, id, tone, P) {
    if (isPolice() && (id === 'hi' || id === 'again') && t.tk.ohi) id = 'ohi';   // (0.40.0: greeting an officer)
    const key = t.tk[id] ? id : 'chat', T = t.tk[key], tn = T[tone] ? tone : T.ok ? 'ok' : 'warm', L = T[tn] || [''], i = (P.nm + P.said++) % L.length;
    return { line: L[i], tone, k: id === 'news' && tone === 'ok' ? null : key + '_' + tn + '_' + i };
}

// ---------------------------------------------------------------- the conversation
const KEEP = 1e9;
export function talkOpen(P, first) {
    if (!P) return false;
    const t = E.t(), her = !!(E.salma && E.salma() === P);
    talk.on = true; talk.P = P; talk.sel = 0; talk.t = 0; talk.ending = 0; talk.ask = first || null; talk.her = her; talk.used = {}; talk.heat = false; talk.guard = 0.3;
    talk.camT = 0; talk.dist0 = player.camDist;
    player.h = Math.atan2(P.rx - player.x, P.rz - player.z);
    if (her) { E.salmaHold(true); talk.who = t.rl_name; const a = E.salmaGreet(); say(a); talk.opts = E.salmaOpts(talk.used); }
    else {
        P.met++; P.chat = KEEP; P.chatH = Math.atan2(player.x - P.rx, player.z - P.rz);
        if (!P.seatArr) { P.clip = clipOf('talk'); P.frame = 0; }
        talk.who = (P.body ? t.tk_nf : t.tk_nm)[P.nm % 12];
        if (first) say(first);
        else if (P.wit > 0) { say(lineOf(t, 'wit', 'cold', P)); }   // (0.16.11 a witness, interrupted on the phone)
        else say(answer(P.met > 1 ? 'again' : 'hi', P));
        talk.opts = first ? first.opts.slice() : options(P);
    }
    layout(); paint(); E.sound('open'); document.body.classList.add('talkOn'); E.hud().classList.add('talking');
    return true;
}
// their line a = { line, tone, k (the recording's name) }: shown, and spoken
function say(a) { talk.line = a.line; talk.tone = a.tone || 'ok'; talk.line_k = a.k || null; E.speak(talk.P, a, talk.her); }
export function talkClose() {
    const P = talk.P, was = talk.on; talk.on = false; talk.P = null; talk.cool = 6;
    if (was) player.camDist = talk.dist0;
    if (talk.her) { E.salmaHold(false); talk.cool = 1; }
    else if (P) { P.chat = P.seatArr || P.stand ? 0.01 : 0.6; if (!P.seatArr && P.clip === clipOf('talk') && !P.stand) P.chat = 0.6; }
    if (P && P.obey > 0) { P.chat = P.obey; P.obey = 0; }                // (0.40.0: stopped by an officer: they stay where they are a while)
    talk.her = false;
    if (panel) panel.classList.remove('on');
    document.body.classList.remove('talkOn'); E.hud().classList.remove('talking');
}
// the four directions pick their line at once (as modern games do); OK takes the highlighted one, Back leaves
export function talkInput(action) {
    if (!talk.on) return false;
    if (action === 'cancel' || (action === 'right' && talk.ending > 0)) { talkClose(); return true; }
    if (talk.guard > 0 || talk.ending > 0) return true;
    let id = '';
    if (action === 'confirm') id = talk.opts[talk.sel];
    else if (talk.slot[action]) { id = talk.slot[action]; talk.sel = talk.opts.indexOf(id); }
    if (id) pick(id);
    return true;
}
function pick(id) {
    const P = talk.P; if (!P) return;
    talk.guard = 0.35;
    if (talk.her) {                                                   // Salma: her answers and what they do (src/sim/romance.js)
        talk.used[id] = 1; const a = E.salmaPick(id); talk.log.push('gf:' + id); if (talk.log.length > 20) talk.log.shift(); E.sound('ok'); if (!talk.on) return;   // (0.47.0: her talks' log kept short too)
        say(a);
        if (a.end) { paintLine(); talk.ending = a.endT || 2.4; hideChoices(); return; }
        talk.opts = E.salmaOpts(talk.used); talk.sel = 0; layout(); paint(); return;
    }
    if (talk.ask) { const A = talk.ask; talk.ask = null; A.pick(id, P); return; }   // (they spoke first: his answer to that)
    const a = answer(id, P);
    talk.log.push(id + ':' + a.tone); if (talk.log.length > 20) talk.log.shift();
    E.sound('ok'); talk.used[id] = 1;
    if (id === 'bye') { say(a); paintLine(); hideChoices(); talk.t = 0; talk.ending = 1.4; return; }
    // what the answer does, then what they say (a fight or a flight closes the talk: the line is still said)
    const fx = a.fx, ends = fx && (id === 'eat' || id === 'drink' || id === 'rob' || id === 'threat' || id === 'provoke' || id === 'dance' || id === 'give' || id === 'hush' || id === 'bribe' || (id === 'insult' && a.tone !== 'angry'));
    say(a);
    if (fx) { const more = fx(); if (typeof more === 'string' && more) talk.line += ' ' + more; }
    if (!talk.on) return;
    if (ends) { paintLine(); hideChoices(); talk.ending = 2.2; return; }
    if (a.tone === 'scared') { paintLine(); hideChoices(); talk.ending = 2; E.leave(P, true); return; }
    if (id === 'hush' || id === 'bribe') talk.used.hush = talk.used.bribe = 1;   // (refused: once is enough)
    if (a.tone === 'angry' && id !== 'defuse') talk.heat = true;
    talk.opts = options(P).filter(o => o !== 'hi' && o !== 'again'); talk.sel = 0; layout(); paint();
}
// each step: the talk holds (they stay turned to him); someone may speak first; dt = real seconds
export function talkStep(dt) {
    if (talk.cool > 0) talk.cool -= dt;
    if (talk.on) {
        const P = talk.P;
        talk.t += dt; if (talk.guard > 0) talk.guard -= dt;
        if (!P || !P.on || P.down > 0 || (!talk.her && (P.fear > 0 || P.free > 0 || P.watch > 0)) || P.rag >= 0 || !player.on || Math.hypot(P.rx - player.x, P.rz - player.z) > 4.5 || (talk.her && player.hurtT > 0)) { talkClose(); return; }
        // the camera moves in over his shoulder, a little to the side, so both are in the picture
        const want = Math.atan2(P.rx - player.x, P.rz - player.z) + 0.5; let dc = want - player.camYaw; dc -= Math.round(dc / 6.283185) * 6.283185;
        const k = Math.min(1, dt * 3.5); player.camYaw += dc * k; player.camPitch += (0.08 - player.camPitch) * k; player.camDist += (2.5 - player.camDist) * k; player.lookT = 0;
        if (talk.ending > 0 && (talk.ending -= dt) <= 0) { talk.ending = 0; talkClose(); return; }
        if (talk.her) return;
        P.chatH = Math.atan2(player.x - P.rx, player.z - P.rz);
        if (P.inRoom || P.seatArr) { let dh = P.chatH - P.rh; dh -= Math.round(dh / 6.283185) * 6.283185; if (!P.seatArr) { P.rh += dh * Math.min(1, dt * 6); P.h = P.rh; } }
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
    const li = (P.nm + P.said++) % t.tk_first[kind].length, line = t.tk_first[kind][li];
    const opts = kind === 'lost' ? ['f_help', 'f_no'] : kind === 'fan' ? ['f_thanks', 'f_photo', 'f_no'] : kind === 'warn' ? ['f_thanks', 'f_no'] : kind === 'ask' ? ['f_give', 'f_no'] : ['f_yes', 'f_no'];
    talkOpen(P, {
        line, tone: kind === 'fan' ? 'fan' : kind === 'warn' ? 'scared' : 'ok', k: 'first_' + kind + '_' + li, opts, pick: (id, Q) => {
            const tt = E.t();
            let k = id === 'f_no' ? 'no' : 'yes', dv = id === 'f_no' ? -0.15 : 0.25, tone = id === 'f_no' ? 'cold' : 'warm', line = null, key = '';
            if (kind === 'time' && id === 'f_yes') line = tt.tk_firstR.time.replace('%s', E.clockText());
            else if (kind === 'lost' && id === 'f_help') { E.helpLost(Q); key = 'lost'; }
            else if (kind === 'ask' && id === 'f_give') { E.give(Q, 20); key = 'ask'; dv = 0.4; }
            else if (kind === 'fan' && id === 'f_photo') { E.selfie(Q); key = 'photo'; dv = 0.4; tone = 'fan'; }
            else key = k;
            if (!talk.on) return;
            say({ line: line || tt.tk_firstR[key], tone, k: key ? 'firstR_' + key : null });
            Q.memV = Math.max(-1, Math.min(1, Q.memV + dv));
            talk.opts = options(Q).filter(o => o !== 'hi' && o !== 'again'); talk.sel = talk.opts.length - 1; layout(); talk.sel = talk.opts.length - 1;   // (then he can go on, or Goodbye)
            paint();
        }
    });
    E.sound('first');
}

// ---------------------------------------------------------------- on screen (0.17.16, owner: "not the modal style, immersive like modern
// games"): cinema bars, their words as a subtitle over the street, his choices as four small lines on the four directions
const ARROW = { up: '▲', right: '▶', left: '◀', down: '▼' };
const FACE = { down: 0, right: 1, left: 2, up: 3 };   // (a pad's A, B, X, Y by where they lie)
function make() {
    panel = document.createElement('div'); panel.className = 'talkp';
    for (const c of ['tk-bar tp', 'tk-bar bt']) { const b = document.createElement('div'); b.className = c; panel.appendChild(b); }
    const sub = document.createElement('div'); sub.className = 'tk-sub'; panel.appendChild(sub);
    elWho = document.createElement('b'); sub.appendChild(elWho);
    elLine = document.createElement('div'); elLine.className = 'tk-line'; sub.appendChild(elLine);
    elList = document.createElement('div'); elList.className = 'tk-list'; panel.appendChild(elList);
    E.hud().appendChild(panel);
}
function paintLine() { if (!panel) make(); elWho.textContent = talk.who; elWho.className = talk.her ? 'her' : ''; elLine.textContent = talk.line; elLine.className = 'tk-line ' + talk.tone; }
function hideChoices() { if (elList) elList.textContent = ''; }
function paint() {
    if (!panel) make();
    const t = E.t();
    paintLine();
    elList.textContent = '';
    for (const k of ['down', 'up', 'left', 'right']) {
        const o = talk.slot[k]; if (!o) continue;
        const r = document.createElement('div'); r.className = 'tk-o ' + k + (talk.opts.indexOf(o) === talk.sel ? ' f' : '') + (risky(o) ? ' bad' : '');
        const key = E.key(FACE[k]), a = document.createElement('i'); a.textContent = key || ARROW[k]; if (key) a.className = 'btn'; r.appendChild(a);   // (the pad's button, or the remote's arrow)
        if (o === 'bye' || o === 'f_no') r.className += ' bye';
        const s = document.createElement('span'); s.textContent = (talk.her ? t.gf_o[o] : t.tk_o[o]) || o; r.appendChild(s);
        elList.appendChild(r);
    }
    panel.classList.add('on');
}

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
        const Q = L[j]; if (Q === P || !Q.on || Q.seatArr || Q.chat > 0 || Q.socT > 5 || !PEOPLE_OK(Q) || Q === talk.P) continue;   // (0.85.0: up to 5 s = he only looked round and saw nobody: he can be greeted; two passing are near each other for under 2 s, so hardly anybody ever was)
        const dx = Q.rx - P.rx, dz = Q.rz - P.rz, d2 = dx * dx + dz * dz; if (d2 > 2.2 * 2.2 || d2 < 0.09) continue;
        const know = ((P.nm * 7 + Q.nm * 7) % 4) === 0, h = Math.atan2(dx, dz);
        if (Q.socT <= 0 && P.aggr + Q.aggr > 1.35 && P.mood + Q.mood < 0.9 && R() < 0.5) {            // an argument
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
    P.socT = 1 + R() * 1.5;                                             // (nobody near: look again a little later; 0.85.0: was 2 to 5 s, and people passing each other were missed)
}
