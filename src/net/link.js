// The link with the friend (0.66.0, docs/MULTIPLAYER_PLAN.md phase 2): MyPC.multiplayer (API level 3), two devices on the same
// Wi-Fi. My PC owns every screen (Open a room, Join a friend, the Accept / Decline dialog, the errors); this file only keeps the one
// peer, says hello, checks it, and passes the friend's messages on, checked (they come from another device: numbers in range, known
// kinds, nothing ever put into the page as HTML). One friend at most (max: 1). Messages are small arrays:
//   ['h', proto, version, career, street16, name, height (scale x 50), col[], region]   once, both ways, as soon as the peer is there
//   ['m', x, y, z, h, clip, frame, clip2, frame2, w2, lean, weapon, aim, hp, car, stars, fate]   15 a second: where he is drawn, his pose
//        car: 0 on foot, else [id, style index + 100 x model, origin x, y, z, rotation qx, qy, qz, qw, velocity x, y, z, r, g, b,
//             seat, flags (1 patrol, 2 siren), forward speed]   (0.67.0: the full state, so a passenger's copy follows the driver's)
//        stars: his wanted level 0-5; fate: 0 in play, 1 down, 2 arrested (0.68.0)
//   ['w', minute, weather kind, rain, cloud, fog, wind, wind direction, friendly fire]   from the host, every 2 s: the clock and the sky (0.67.0), friendly fire 0 / 1 (0.68.0)
//   ['L', id, style + 100 x model, x, y, z, heading, r, g, b, flags (1 patrol)]   a car he left in the street, nobody in it (0.67.0)
// (0.68.0, docs/MULTIPLAYER_PLAN.md phase 4: fighting together; each device runs its own enemies, the other draws them)
//   ['S', gun x, y, z, target x, y, z, weapon]   a shot he fired (the flash, the sound, the sparks where it went)
//   ['E', [id, x, y, z, h, clip, frame, role, state (1 dead, 2 fired, 4 a suspect not fighting), weapon, unit, body, suspect] ...]   10 a second: the enemies near him (8 at most), every
//        one each time (one not in it is gone); id 1-64: his agents' list
//   ['K', id, damage, from x, z, shot]   I hit one of his enemies (his device hurts it)
//   ['H', damage, from x, z]   one of my enemies (or I, with friendly fire on) hurt him: his device hurts him
//   ['U', kind]   I helped him: 1 up on his feet, 2 freed from the police
// (0.69.0, docs/MULTIPLAYER_PLAN.md phase 5: careers together; the host's calls, cases and missions are the team's: src/net/career.js)
//   ['C', kind (-1 none), x, z, state, seconds, phase, suspects, arrested, case, result]   from the host: his police call (the guest's copy)
//   ['A']   from the guest: he takes the call offered      ['O', order, suspect id, x, z, suspect x, z]   from the guest: an order to one of the host's suspects (0.70.1: where he saw it)
//   ['R', message, XP, arrested, found]   from the host: what the order did
//   ['P', kind (1 call, 2 mission passed, 3 mission failed), pay, XP, rep, mission, call kind]   from the host: the guest's share
//   ['Q', mission (-1 none), x, z, target]   from the host: his story mission, the guest as backup
//   ['G', n, kind (1 money, 2 weapon), amount or weapon, ammo] an offer   ['g', n, yes]   his answer   ['J', n, kind, amount or weapon, ammo]   given
//   ['Y', line]   a quick line      ['Z', x, z]   a spot marked on the map
// (0.70.0, docs/MULTIPLAYER_PLAN.md phase 6: travel, rejoin, polish)
//   ['T', town, minutes, fare, step]   from the host: step 0 he asks (his fare kept aside), 1 go (both ride now), 2 he cannot go after all  (town '' : he went without him)   (0.70.1: step)
//   ['t', answer]   from the guest: 1 coming (he pays his own fare on the host's go), 0 staying (he leaves the game), 2 not enough money
//   ['p', paused]   1 My PC's menu is over my game (sent each second while it is), 0 back      ['X', money, XP, arrests, kills]   my session so far (every 10 s)
//   a dropped guest (no bye): the host keeps the room open 60 s for the same friend (st 'wait'), and his Join comes back in
//   ['o', body, col[]]  his outfit changed      ['r', region]  he is in another town now      ['b', why]  bye (he left, or his side refused)
// Nothing of the friend's own game (money, bag, phone, saves) ever comes here: each device keeps its own (plan section 2).
export const PROTO = 6;   // (0.67.0: 2, the car's full state, the host's world, cars left) (0.68.0: 3, fighting together) (0.69.0: 4, careers together) (0.70.0: 5, travel, rejoin, pause) (0.70.1: 6, the coach's go, where a suspect was seen)
export const link = {
    on: false,          // a friend is connected and said a hello we accept
    host: false,        // this device opened the room
    st: '',             // '' none, 'open' (My PC's screens), 'hello' (connected, waiting for his hello), 'ok', 'wait' (0.70.0: the host, his guest dropped: 60 s to come back)
    waitT: 0, waitName: '',   // (0.70.0) when the guest dropped, and his name (only he comes back in)
    name: '',           // his My PC profile name (shown as text only)
    peer: null, session: null,
    them: null,         // his hello: { ver, career, street16, body, col, rg }
    sentT: 0, ver: 0,   // ver: bumped on each change (the menu's line)
    hooks: { hello: null, me: null, outfit: null, region: null, closed: null, failed: null, world: null, left: null, shot: null, foes: null, hit: null, hurt: null, help: null, call: null, accept: null, order: null, reply: null, pay: null, story: null, offer: null, answer: null, given: null, line: null, ping: null, trip: null, tripAnswer: null, paused: null, sum: null }
};
export function coopSupported() {
    const M = typeof MyPC !== 'undefined' ? MyPC : null;
    return !!(M && M.multiplayer && M.multiplayer.supported && (M.apiLevel | 0) >= 3 && !M.offline);
}
let mine = null;   // () => my hello array (main.js), read when the peer arrives
function changed() { link.ver++; }
function attach(peer) {
    link.peer = peer; link.name = typeof peer.name === 'string' ? peer.name.slice(0, 40) : ''; link.st = 'hello'; changed();
    peer.onMessage((m) => { try { onMsg(m); } catch (e) { /* a bad message is dropped */ } });
    peer.onClose(() => { if (link.peer === peer) end('closed'); });
    peer.send(mine());
}
// host a room: My PC shows "Open a room"; resolves when the room is open (the friend comes later, through onPeer)
export function hostGame(hello) {
    if (link.st) return Promise.resolve(false);
    mine = hello; link.st = 'open'; link.host = true; changed();
    return MyPC.multiplayer.host({ max: 1 }).then((session) => {
        link.session = session;
        session.onPeer((peer) => {
            if (link.peer || (link.st === 'wait' && (typeof peer.name !== 'string' || !link.waitName || peer.name.slice(0, 40) !== link.waitName))) { try { peer.close(); } catch (e) { } return; }   // (0.70.0: while waiting, only the same friend; 0.70.1: one with no name can not be told apart, nobody then)
            attach(peer);
        });
        return true;
    }, (e) => { link.st = ''; link.host = false; changed(); if (link.hooks.failed) link.hooks.failed(e && e.code || ''); return false; });
}
// join a friend: My PC shows the rooms of this game and asks the host; resolves once accepted and connected
export function joinGame(hello) {
    if (link.st) return Promise.resolve(false);
    mine = hello; link.st = 'open'; link.host = false; changed();
    return MyPC.multiplayer.join().then((peer) => { attach(peer); return true; },
        (e) => { link.st = ''; changed(); if (link.hooks.failed) link.hooks.failed(e && e.code || ''); return false; });
}
// leave (the menu's Leave, or a hello refused): a bye first, so he hears why
export function leave(why) {
    if (link.peer) { try { link.peer.send(['b', why || 'left']); } catch (e) { } }
    end(why || 'left');
}
function end(why) {
    const was = link.on, P = link.peer, S = link.session;
    if (why === 'closed' && was && link.host && S) {                  // (0.70.0) his device dropped (no bye): the room stays open 60 s for him
        link.on = false; link.peer = null; link.st = 'wait'; link.them = null; link.waitT = Date.now(); link.waitName = link.name; changed();
        if (P) { try { P.close(); } catch (e) { } }
        if (link.hooks.closed) link.hooks.closed('wait', true);
        return;
    }
    link.on = false; link.peer = null; link.session = null; link.st = ''; link.them = null; changed();
    if (P) { try { P.close(); } catch (e) { } }
    if (S) { try { S.close(); } catch (e) { } }
    link.host = false;
    if (link.hooks.closed) link.hooks.closed(why, was);
}
// (0.70.0, main.js every frame) the host's 60 s for a dropped guest: then the room closes
export function linkStep(now) { if (link.st === 'wait' && now - link.waitT > 60000) end('gone'); }
export function send(m) { const P = link.peer; return !!P && link.st === 'ok' && P.send(m) !== false; }
// (main.js, every step) my body, 15 times a second
export function sendMe(now, m) { if (link.st !== 'ok' || now - link.sentT < 66) return; link.sentT = now; send(m); }

// ---------------------------------------------------------------- checked reading
const num = (v, lim) => typeof v === 'number' && isFinite(v) && Math.abs(v) <= lim;
const str = (v, n) => typeof v === 'string' && v.length <= n && /^[A-Za-z0-9_.\-]*$/.test(v);
function colOk(c) { if (!Array.isArray(c) || c.length > 32) return false; for (const v of c) if (!num(v, 255) || v < 0) return false; return true; }
function onMsg(m) {
    if (!Array.isArray(m) || typeof m[0] !== 'string') return;
    const k = m[0];
    if (k === 'b') { end(m[1] && str(m[1], 24) && m[1] !== 'left' ? m[1] : 'bye'); return; }   // (a refused hello: he says why, the same reason here)
    if (k === 'h') {
        if (link.st !== 'hello') return;
        const them = { proto: m[1] | 0, ver: str(m[2], 20) ? m[2] : '', career: m[3] === 'badge' ? 'badge' : 'underworld', street16: !!m[4],
            body: num(m[6], 64) ? m[6] | 0 : 0, col: colOk(m[7]) ? m[7] : null, rg: str(m[8], 24) ? m[8] : 'tanger' };
        link.them = them; try { link.peer.send(mine()); } catch (e) { }   // (ours again: one sent before his side listened is not lost; a second is ignored)
        const why = link.hooks.hello ? link.hooks.hello(them) : '';
        if (why) { leave(why); return; }
        link.st = 'ok'; link.on = true; changed();
        return;
    }
    if (link.st !== 'ok') return;
    if (k === 'm') {
        for (let i = 1; i <= 4; i++) if (!num(m[i], 1e6)) return;
        if (!str(m[5], 24) || !num(m[6], 1e4) || !(m[7] === '' || str(m[7], 24)) || !num(m[8], 1e4) || !num(m[9], 1) || !num(m[10], 4) || !num(m[11], 64) || !num(m[12], 1) || !num(m[13], 1000)) return;
        const c = m[14];
        if (c !== 0 && !(Array.isArray(c) && c.length === 18 && c.every((v) => num(v, 1e6)) && c[15] >= 0 && c[15] < 8 && c[1] >= 0 && c[1] < 1000)) return;
        if (!num(m[15], 5) || m[15] < 0 || !num(m[16], 2) || m[16] < 0) return;   // (0.68.0: his stars, his fate)
        if (link.hooks.me) link.hooks.me(m);
        return;
    }
    if (k === 'o') { if (num(m[1], 64) && colOk(m[2]) && link.hooks.outfit) link.hooks.outfit(m[1] | 0, m[2]); return; }
    if (k === 'w') {                                                   // (only the host's world counts)
        if (link.host || m.length !== 9) return;
        for (let i = 1; i < 9; i++) if (!num(m[i], 1e4)) return;
        if (m[1] < 0 || m[1] >= 1440 || m[2] < 0 || m[2] > 4) return;
        if (link.hooks.world) link.hooks.world(m);
        return;
    }
    if (k === 'L') {
        if (m.length !== 11) return;
        for (let i = 1; i < 11; i++) if (!num(m[i], 1e6)) return;
        if (m[1] <= 0 || m[2] < 0 || m[2] >= 1000) return;
        if (link.hooks.left) link.hooks.left(m);
        return;
    }
    if (k === 'S') {                                                   // (0.68.0) a shot
        if (m.length !== 8) return;
        for (let i = 1; i < 7; i++) if (!num(m[i], 1e6)) return;
        if (!num(m[7], 63) || m[7] < 0) return;
        if (link.hooks.shot) link.hooks.shot(m);
        return;
    }
    if (k === 'E') {                                                   // (0.68.0) his enemies: each entry checked, a bad one drops the message
        if (m.length > 9) return;
        for (let i = 1; i < m.length; i++) {
            const e = m[i];
            if (!Array.isArray(e) || e.length !== 13 || !num(e[0], 64) || e[0] < 1) return;
            for (let j = 1; j < 5; j++) if (!num(e[j], 1e6)) return;
            if (!str(e[5], 24) || !num(e[6], 1e4) || !num(e[7], 9) || !num(e[8], 7) || e[8] < 0 || !num(e[9], 7) || e[9] < 0 || !num(e[10], 99) || !num(e[11], 1) || e[11] < 0 || !num(e[12], 19) || e[12] < 0) return;
        }
        if (link.hooks.foes) link.hooks.foes(m);
        return;
    }
    if (k === 'K') {                                                   // (0.68.0) a hit on one of my enemies
        if (m.length !== 6 || !num(m[1], 64) || m[1] < 1 || !num(m[2], 500) || m[2] < 0 || !num(m[3], 1e6) || !num(m[4], 1e6) || !num(m[5], 1)) return;
        if (link.hooks.hit) link.hooks.hit(m);
        return;
    }
    if (k === 'H') {                                                   // (0.68.0) damage to me
        if (m.length !== 4 || !num(m[1], 500) || m[1] <= 0 || !num(m[2], 1e6) || !num(m[3], 1e6)) return;
        if (link.hooks.hurt) link.hooks.hurt(m);
        return;
    }
    if (k === 'U') { if (m.length === 2 && (m[1] === 1 || m[1] === 2) && link.hooks.help) link.hooks.help(m[1]); return; }   // (0.68.0) he helped me
    // (0.69.0) careers together: the host sends C, R, P, Q; the guest A, O; both the gifts, lines and spots
    if (k === 'C') {
        if (link.host || m.length !== 11 || !num(m[1], 7) || m[1] < -1) return;
        for (let i = 2; i < 11; i++) if (!num(m[i], 1e6)) return;
        if (m[4] < 0 || m[4] > 3 || m[6] < 0 || m[6] > 8 || m[7] < 0 || m[7] > 99 || m[8] < 0 || m[8] > 99 || m[9] < -1 || m[9] > 99 || m[10] < 0 || m[10] > 9) return;
        if (link.hooks.call) link.hooks.call(m);
        return;
    }
    if (k === 'A') { if (link.host && m.length === 1 && link.hooks.accept) link.hooks.accept(); return; }
    if (k === 'O') {
        if (!link.host || m.length !== 7 || !num(m[1], 9) || m[1] < 0 || !num(m[2], 64) || m[2] < 0 || !num(m[3], 1e6) || !num(m[4], 1e6) || !num(m[5], 1e6) || !num(m[6], 1e6)) return;
        if (link.hooks.order) link.hooks.order(m);
        return;
    }
    if (k === 'R') {
        if (link.host || m.length !== 5 || !str(m[1], 24) || !num(m[2], 500) || m[2] < 0 || !num(m[3], 1) || m[3] < 0 || !num(m[4], 3) || m[4] < 0) return;
        if (link.hooks.reply) link.hooks.reply(m);
        return;
    }
    if (k === 'P') {
        if (link.host || m.length !== 7 || !num(m[1], 3) || m[1] < 1 || !num(m[2], 1e6) || m[2] < 0 || !num(m[3], 1e5) || m[3] < 0 || !num(m[4], 1e4) || !num(m[5], 99) || m[5] < -1 || !num(m[6], 7) || m[6] < -1) return;
        if (link.hooks.pay) link.hooks.pay(m);
        return;
    }
    if (k === 'Q') {
        if (link.host || m.length !== 5 || !num(m[1], 99) || m[1] < -1 || !num(m[2], 1e6) || !num(m[3], 1e6) || !num(m[4], 1) || m[4] < 0) return;
        if (link.hooks.story) link.hooks.story(m);
        return;
    }
    if (k === 'G' || k === 'J') {
        if (m.length !== 5 || !num(m[1], 1e6) || m[1] < 0 || (m[2] !== 1 && m[2] !== 2) || !num(m[3], 1e6) || m[3] < 0 || !num(m[4], 1e4) || m[4] < 0) return;
        if (m[2] === 2 && (m[3] < 1 || m[3] > 7)) return;
        if (k === 'G' && link.hooks.offer) link.hooks.offer(m); else if (k === 'J' && link.hooks.given) link.hooks.given(m);
        return;
    }
    if (k === 'g') { if (m.length === 3 && num(m[1], 1e6) && m[1] >= 0 && (m[2] === 0 || m[2] === 1) && link.hooks.answer) link.hooks.answer(m); return; }
    if (k === 'Y') { if (m.length === 2 && num(m[1], 7) && m[1] >= 0 && link.hooks.line) link.hooks.line(m[1] | 0); return; }
    if (k === 'Z') { if (m.length === 3 && num(m[1], 1e6) && num(m[2], 1e6) && link.hooks.ping) link.hooks.ping(m[1], m[2]); return; }
    // (0.70.0) travel, pause, the session's numbers
    if (k === 'T') { if (!link.host && m.length === 5 && (m[1] === '' || str(m[1], 24)) && num(m[2], 1440) && m[2] >= 0 && num(m[3], 1e5) && m[3] >= 0 && (m[4] === 0 || m[4] === 1 || m[4] === 2) && link.hooks.trip) link.hooks.trip(m); return; }
    if (k === 't') { if (link.host && m.length === 2 && (m[1] === 0 || m[1] === 1 || m[1] === 2) && link.hooks.tripAnswer) link.hooks.tripAnswer(m[1]); return; }
    if (k === 'p') { if (m.length === 2 && (m[1] === 0 || m[1] === 1) && link.hooks.paused) link.hooks.paused(m[1] === 1); return; }
    if (k === 'X') { if (m.length === 5 && num(m[1], 1e9) && num(m[2], 1e9) && num(m[3], 1e6) && m[3] >= 0 && num(m[4], 1e6) && m[4] >= 0 && link.hooks.sum) link.hooks.sum(m); return; }
    if (k === 'r') { if (str(m[1], 24) && link.them) { link.them.rg = m[1]; if (link.hooks.region) link.hooks.region(m[1]); } return; }
}
