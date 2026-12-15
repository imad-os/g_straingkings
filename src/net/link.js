// The link with the friend (0.66.0, docs/MULTIPLAYER_PLAN.md phase 2): MyPC.multiplayer (API level 3), two devices on the same
// Wi-Fi. My PC owns every screen (Open a room, Join a friend, the Accept / Decline dialog, the errors); this file only keeps the one
// peer, says hello, checks it, and passes the friend's messages on, checked (they come from another device: numbers in range, known
// kinds, nothing ever put into the page as HTML). One friend at most (max: 1). Messages are small arrays:
//   ['h', proto, version, career, street16, name, height (scale x 50), col[], region]   once, both ways, as soon as the peer is there
//   ['m', x, y, z, h, clip, frame, clip2, frame2, w2, lean, weapon, aim, hp, car]   15 a second: where he is drawn, his pose
//        car: 0 on foot, else [id, style index + 100 x model, origin x, y, z, rotation qx, qy, qz, qw, velocity x, y, z, r, g, b,
//             seat, flags (1 patrol, 2 siren), forward speed]   (0.67.0: the full state, so a passenger's copy follows the driver's)
//   ['w', minute, weather kind, rain, cloud, fog, wind, wind direction]   from the host, every 2 s: the clock and the sky (0.67.0)
//   ['L', id, style + 100 x model, x, y, z, heading, r, g, b, flags (1 patrol)]   a car he left in the street, nobody in it (0.67.0)
//   ['o', body, col[]]  his outfit changed      ['r', region]  he is in another town now      ['b', why]  bye (he left, or his side refused)
// Nothing of the friend's own game (money, bag, phone, saves) ever comes here: each device keeps its own (plan section 2).
export const PROTO = 2;   // (0.67.0: 2, the car's full state, the host's world, cars left)
export const link = {
    on: false,          // a friend is connected and said a hello we accept
    host: false,        // this device opened the room
    st: '',             // '' none, 'open' (My PC's screens), 'hello' (connected, waiting for his hello), 'ok'
    name: '',           // his My PC profile name (shown as text only)
    peer: null, session: null,
    them: null,         // his hello: { ver, career, street16, body, col, rg }
    sentT: 0, ver: 0,   // ver: bumped on each change (the menu's line)
    hooks: { hello: null, me: null, outfit: null, region: null, closed: null, failed: null, world: null, left: null }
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
        session.onPeer((peer) => { if (link.peer) { try { peer.close(); } catch (e) { } return; } attach(peer); });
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
    link.on = false; link.peer = null; link.session = null; link.st = ''; link.them = null; changed();
    if (P) { try { P.close(); } catch (e) { } }
    if (S) { try { S.close(); } catch (e) { } }
    link.host = false;
    if (link.hooks.closed) link.hooks.closed(why, was);
}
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
        if (link.hooks.me) link.hooks.me(m);
        return;
    }
    if (k === 'o') { if (num(m[1], 64) && colOk(m[2]) && link.hooks.outfit) link.hooks.outfit(m[1] | 0, m[2]); return; }
    if (k === 'w') {                                                   // (only the host's world counts)
        if (link.host || m.length !== 8) return;
        for (let i = 1; i < 8; i++) if (!num(m[i], 1e4)) return;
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
    if (k === 'r') { if (str(m[1], 24) && link.them) { link.them.rg = m[1]; if (link.hooks.region) link.hooks.region(m[1]); } return; }
}
