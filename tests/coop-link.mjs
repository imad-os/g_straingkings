// (0.66.0) Play together's link (src/net/link.js), in node: a fake MyPC.multiplayer joins two copies of the module (the host's
// device and the guest's) the way My PC does: host() opens a room, join() gives the guest a peer and the host the other end.
// Checks the hello, refusals (version, under 16), the checked reading of messages, and leaving.
// Run: node tests/coop-link.mjs
let fail = 0, ok = 0;
const check = (c, msg) => { if (c) ok++; else { fail++; console.log('FAIL', msg); } };
const tick = () => new Promise((r) => setTimeout(r, 5));

let room = null;
function pair() {
    const mk = (name) => ({ name, id: name, h: [], c: [], other: null, open: true,
        send(m) { if (!this.open) return false; const o = this.other, s = JSON.stringify(m); queueMicrotask(() => { if (o.open) for (const f of o.h) f(JSON.parse(s)); }); return true; },
        onMessage(f) { this.h.push(f); }, onClose(f) { this.c.push(f); },
        close() { if (!this.open) return; this.open = false; const o = this.other; queueMicrotask(() => { if (o.open) { o.open = false; for (const f of o.c) f(); } }); } });
    const a = mk('Guest'), b = mk('Host'); a.other = b; b.other = a; return [a, b];
}
globalThis.MyPC = { apiLevel: 3, offline: false, multiplayer: { supported: true,
    host() { return Promise.resolve(room = { cb: null, onPeer(f) { this.cb = f; }, close() { } }); },
    join() { const [toHost, toGuest] = pair(); room.cb(toHost); return Promise.resolve(toGuest); } } };

async function fresh(tag) { return import('../src/net/link.js?' + tag); }
function wire(L, side, opts) {
    const log = { me: [], closed: [], hello: null };
    L.link.hooks.hello = (h) => { log.hello = h; return opts.refuse ? opts.refuse(h) : ''; };
    L.link.hooks.me = (m) => log.me.push(m);
    L.link.hooks.closed = (why, was) => log.closed.push([why, was]);
    return log;
}
const hello = (ver, career, s16) => () => ['h', 3, ver, career, s16, '', 20, [1, 2, 3], 'tanger'];
const ME = (over) => Object.assign(['m', 10, 2, -30, 1.5, 'walk', 3, '', 0, 0, 0, 0, 0, 100, 0, 2, 1], over || {});   // (0.68.0: his stars, his fate)

// 1) a good hello both ways, then messages
{
    const H = await fresh('h1'), G = await fresh('g1');
    const lh = wire(H, 'host', {}), lg = wire(G, 'guest', {});
    check(H.coopSupported(), 'supported with API 3 online');
    await H.hostGame(hello('0.66.0', 'badge', true)); await G.joinGame(hello('0.66.0', 'badge', true)); await tick();
    check(H.link.st === 'ok' && G.link.st === 'ok' && H.link.on && G.link.on, 'both sides connected');
    check(H.link.host && !G.link.host, 'host and guest roles');
    check(G.link.name === 'Host' && H.link.name === 'Guest', 'names from My PC');
    check(lh.hello && lh.hello.career === 'badge' && lh.hello.ver === '0.66.0' && lh.hello.rg === 'tanger', 'hello read');
    G.send(ME()); await tick();
    check(lh.me.length === 1 && lh.me[0][5] === 'walk', 'a good body message arrives');
    G.send(ME({ 1: NaN })); G.send(ME({ 2: 1e9 })); G.send(ME({ 5: '<img src=x>' })); G.send(ME({ 14: [1, 2, 3] })); G.send(ME({ 12: 5 })); G.send('junk'); G.send(['zz']);
    await tick();
    check(lh.me.length === 1, 'bad body messages dropped (NaN, far, HTML, short car, aim, junk)');
    const CAR = [5, 3, 1, 2, 3, 0, 0.2, 0, 0.98, 4, 0, 1, 0.5, 0.2, 0.3, 1, 3, 4.1];   // (0.67.0: id, style, origin, rotation, velocity, paint, seat, flags, forward speed)
    G.send(ME({ 14: CAR })); await tick();
    check(lh.me.length === 2 && Array.isArray(lh.me[1][14]), 'a body message with a car');
    G.send(ME({ 14: [3, 1, 2, 3, 0.5, 0.2, 0.3, 0.4, 1] })); G.send(ME({ 14: Object.assign(CAR.slice(), { 15: 9 }) })); G.send(ME({ 14: Object.assign(CAR.slice(), { 1: 1000 }) })); await tick();
    check(lh.me.length === 2, 'old (0.66.0) car messages and a bad seat or style dropped');
    G.send(ME({ 15: 6 })); G.send(ME({ 16: 3 })); G.send(ME().slice(0, 15)); await tick();
    check(lh.me.length === 2 && lh.me[0][15] === 2 && lh.me[0][16] === 1, 'stars over 5, an unknown fate or an old (0.67.0) body message dropped');
    const lw = [], ll = [];
    H.link.hooks.world = (m) => lw.push(m); G.link.hooks.world = (m) => lw.push(['guest', m]);
    H.link.hooks.left = (m) => ll.push(m);
    H.send(['w', 600, 2, 0.8, 0.9, 0, 0.3, -1.5, 1]); G.send(['w', 600, 2, 0.8, 0.9, 0, 0.3, -1.5, 0]); await tick();
    check(lw.length === 1 && lw[0][0] === 'guest' && lw[0][1][1] === 600, "the host's clock and sky reach the guest; the guest's are not taken by the host");
    check(lw[0][1][8] === 1, 'friendly fire from the host');
    H.send(['w', 1440, 2, 0, 0, 0, 0, 0, 0]); H.send(['w', 60, 7, 0, 0, 0, 0, 0, 0]); H.send(['w', 60, 1]); H.send(['w', 600, 2, 0.8, 0.9, 0, 0.3, -1.5]); await tick();
    check(lw.length === 1, 'a bad clock, weather kind, short or old (0.67.0) world message dropped');
    G.send(['L', 5, 103, 10, 2, -30, 1.2, 0.5, 0.5, 0.5, 1]); G.send(['L', 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]); G.send(['L', 5, 1, 0, 0, 0, 0, 0, 0, 0]); G.send(['L', 5, 1, 1e9, 0, 0, 0, 0, 0, 0, 0]); await tick();
    check(ll.length === 1 && ll[0][1] === 5 && ll[0][10] === 1, 'a car left in the street arrives; no id, short or far ones dropped');
    // (0.68.0) fighting together: shots, enemies, hits, damage, help
    const lf = { shot: [], foes: [], hit: [], hurt: [], help: [] };
    for (const k in lf) H.link.hooks[k] = (m) => lf[k].push(m);
    G.send(['S', 1, 2, 3, 10, 2, 30, 2]); G.send(['S', 1, 2, 3, 10, 2, 30, 64]); G.send(['S', 1, 2, 3, 10, 2]); G.send(['S', NaN, 2, 3, 10, 2, 30, 2]); await tick();
    check(lf.shot.length === 1 && lf.shot[0][7] === 2, 'a shot arrives; a bad weapon, short or NaN one dropped');
    const FOE = (o) => Object.assign([3, 12, 1, -20, 0.5, 'run', 4, 1, 2, 2, -1, 0, 0], o || {});   // (0.69.0: 13 fields, the suspect's state last)
    G.send(['E', FOE(), FOE({ 0: 4, 7: 0, 10: 3, 11: 1 })]); G.send(['E']); await tick();
    check(lf.foes.length === 2 && lf.foes[0].length === 3 && lf.foes[1].length === 1, 'enemies arrive (an empty list too: all gone)');
    G.send(['E', FOE({ 0: 0 })]); G.send(['E', FOE({ 0: 65 })]); G.send(['E', FOE({ 5: '<b>' })]); G.send(['E', FOE({ 8: 8 })]); G.send(['E', FOE({ 12: 20 })]); G.send(['E', FOE().slice(0, 12)]); G.send(['E', FOE(), 5]);
    G.send(['E', FOE(), FOE(), FOE(), FOE(), FOE(), FOE(), FOE(), FOE(), FOE()]); await tick();
    check(lf.foes.length === 2, 'bad enemies dropped (id 0 or over 64, HTML clip, bad state or suspect state, short, not a list, more than 8)');
    G.send(['K', 3, 25, 10, -20, 1]); G.send(['K', 0, 25, 10, -20, 1]); G.send(['K', 3, 900, 10, -20, 1]); G.send(['K', 3, -5, 10, -20, 1]); await tick();
    check(lf.hit.length === 1 && lf.hit[0][2] === 25, 'a hit arrives; id 0, too much or negative damage dropped');
    G.send(['H', 12.5, 10, -20]); G.send(['H', 0, 10, -20]); G.send(['H', 600, 10, -20]); G.send(['H', 5, NaN, 0]); await tick();
    check(lf.hurt.length === 1 && lf.hurt[0][1] === 12.5, 'damage arrives; none, too much or NaN dropped');
    G.send(['U', 1]); G.send(['U', 2]); G.send(['U', 3]); G.send(['U', '1']); await tick();
    check(lf.help.length === 2 && lf.help[0] === 1 && lf.help[1] === 2, 'help up / free arrive; others dropped');
    // (0.69.0) careers together: the host's call copy, the guest's orders, replies, pay, missions, gifts, lines, pings
    const lc = { call: [], accept: [], order: [], reply: [], pay: [], story: [], offer: [], answer: [], given: [], line: [], ping: [] }, lh5 = { order: [], accept: [], offer: [], answer: [], given: [], line: [], ping: [] };
    for (const k in lc) G.link.hooks[k] = (m) => lc[k].push(m);
    for (const k in lh5) H.link.hooks[k] = (m) => lh5[k].push(m);
    H.send(['C', 2, 100, -50, 1, 30, 2, 3, 1, 4, 0]); H.send(['C', -1, 0, 0, 0, 0, 0, 0, 0, 0, 0]); H.send(['C', 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]); H.send(['C', 2, 100, -50, 1, 30, 2]); G.send(['C', 2, 100, -50, 1, 30, 2, 3, 1, 4, 0]); await tick();
    check(lc.call.length === 2 && lc.call[0][1] === 2 && lc.call[1][1] === -1, 'a call copy reaches the guest (and its end); bad kind, short or the wrong way dropped');
    G.send(['A']); G.send(['O', 1, 3, 10, -20, 11, -20]); G.send(['O', 12, 3, 10, -20, 0, 0]); G.send(['O', 1, 3, NaN, 0, 0, 0]); G.send(['O', 1, 3, 10, -20]); H.send(['O', 1, 3, 10, -20]); H.send(['A']); await tick();
    check(lh5.accept.length === 1 && lh5.order.length === 1 && lh5.order[0][2] === 3 && lc.order.length === 0, "the guest's accept and order reach the host; bad or wrong way dropped");
    H.send(['R', 'arrested', 20, 1, 0]); H.send(['R', '<b>x</b>'.repeat(9), 20, 1, 0]); H.send(['R', 'x', 900, 1, 0]); await tick();
    check(lc.reply.length === 1 && lc.reply[0][2] === 20, 'a reply arrives; too long or too much XP dropped');
    H.send(['P', 1, 300, 40, 0, -1, 2]); H.send(['P', 2, 900, 80, 3, 2, -1]); H.send(['P', 4, 300, 40, 0, -1, 2]); H.send(['P', 1, -5, 40, 0, -1, 2]); await tick();
    check(lc.pay.length === 2 && lc.pay[1][1] === 2, 'call and mission pay arrive; bad kind or negative pay dropped');
    H.send(['Q', 4, 100, 200, 1]); H.send(['Q', -1, 0, 0, 0]); H.send(['Q', 4, 100, 200, 2]); await tick();
    check(lc.story.length === 2, 'a mission start and end reach the guest; a bad flag dropped');
    G.send(['G', 1, 1, 500, 0]); G.send(['G', 2, 2, 3, 0]); G.send(['G', 3, 2, 9, 0]); G.send(['G', 4, 3, 1, 0]); G.send(['G', 5, 1, -1, 0]); await tick();
    check(lh5.offer.length === 2 && lh5.offer[1][3] === 3, 'money and weapon offers arrive; a bad weapon, kind or amount dropped');
    H.send(['g', 1, 1]); H.send(['g', 1, 2]); H.send(['J', 1, 1, 500, 0]); await tick();
    check(lc.answer.length === 1 && lc.given.length === 1, 'an answer and a gift arrive; a bad answer dropped');
    G.send(['Y', 3]); G.send(['Y', 8]); G.send(['Z', 10, -20]); G.send(['Z', NaN, 0]); await tick();
    check(lh5.line.length === 1 && lh5.line[0] === 3 && lh5.ping.length === 1, 'a quick line and a ping arrive; bad ones dropped');
    let n = 0; H.link.sentT = 0; for (let i = 0; i < 10; i++) { const before = H.link.sentT; H.sendMe(1000 + i * 10, ME()); if (H.link.sentT !== before) n++; }
    check(n === 2, 'sendMe throttled to about 15 a second (got ' + n + ' in 100 ms)');
    G.leave('left'); await tick();
    check(!H.link.on && !G.link.on && H.link.st === '' && G.link.st === '', 'leaving closes both');
    check(lh.closed.length === 1 && lh.closed[0][1] === true, 'the host hears the guest left');
    check(lg.closed.length === 1 && lg.closed[0][0] === 'left', 'the guest closed with left');
}
// 2) a version mismatch: both refuse with 'ver'
{
    const H = await fresh('h2'), G = await fresh('g2');
    const lh = wire(H, 'host', { refuse: (h) => (h.ver !== '0.66.0' ? 'ver' : '') }), lg = wire(G, 'guest', { refuse: (h) => (h.ver !== '0.65.0' ? 'ver' : '') });
    await H.hostGame(hello('0.66.0', 'badge', true)); await G.joinGame(hello('0.65.0', 'badge', true)); await tick(); await tick();
    check(!H.link.on && !G.link.on, 'versions differ: not connected');
    check(lh.closed.some((c) => c[0] === 'ver') && lg.closed.some((c) => c[0] === 'ver'), 'both told why (ver)');
}
// 3) the host is on street life and the guest is under 16: refused 'u16'
{
    const H = await fresh('h3'), G = await fresh('g3');
    const lh = wire(H, 'host', { refuse: (h) => (!h.street16 ? 'u16' : '') }), lg = wire(G, 'guest', {});
    await H.hostGame(hello('0.66.0', 'underworld', true)); await G.joinGame(hello('0.66.0', 'badge', false)); await tick(); await tick();
    check(!H.link.on && !G.link.on, 'under 16 on street life: not connected');
    check(lg.closed.some((c) => c[0] === 'u16'), 'the guest is told u16');
}
// 4) the peer drops (closed by My PC after 5 s of silence)
{
    const H = await fresh('h4'), G = await fresh('g4');
    const lh = wire(H, 'host', {}), lg = wire(G, 'guest', {});
    await H.hostGame(hello('0.66.0', 'badge', true)); await G.joinGame(hello('0.66.0', 'badge', true)); await tick();
    H.link.peer.close(); await tick();   // (0.70.0: the host dropped; a dropped guest is waited for, test 6)
    check(!G.link.on && lg.closed.length === 1 && lg.closed[0][0] === 'closed', 'a dropped peer ends the game on the other side');
    check(G.link.st === '' && !G.link.peer && !G.link.host, 'after a drop a new game can start');
}
// 6) (0.70.0) travel, pause, numbers; a dropped guest: the room waits a minute for him, only for him
{
    const H = await fresh('h6'), G = await fresh('g6');
    const lh = wire(H, 'host', {}), lg = wire(G, 'guest', {});
    const L6 = { trip: [], tripAnswer: [], paused: [], sum: [] }, G6 = { trip: [], tripAnswer: [], paused: [], sum: [] };
    for (const k in L6) H.link.hooks[k] = (m) => L6[k].push(m);
    for (const k in G6) G.link.hooks[k] = (m) => G6[k].push(m);
    await H.hostGame(hello('0.70.0', 'badge', true)); await G.joinGame(hello('0.70.0', 'badge', true)); await tick();
    H.send(['T', 'sidikacem', 150, 60, 0]); H.send(['T', '', 0, 0, 0]); H.send(['T', 'sidikacem', 150, 60, 1]); H.send(['T', 'sidikacem', 0, 0, 2]); H.send(['T', 'sidikacem', 150, 60, 3]); H.send(['T', 'sidikacem', 150, 60]); H.send(['T', '<x>', 150, 60, 0]); H.send(['T', 'sidikacem', -1, 60, 0]); G.send(['T', 'sidikacem', 150, 60, 0]); await tick();
    check(G6.trip.length === 4 && G6.trip[0][1] === 'sidikacem' && G6.trip[1][1] === '' && G6.trip[2][4] === 1 && G6.trip[3][4] === 2 && L6.trip.length === 0, 'the coach offer reaches the guest (and "went without you"); bad town, time or the wrong way dropped');
    G.send(['t', 1]); G.send(['t', 2]); G.send(['t', 3]); H.send(['t', 1]); await tick();
    check(L6.tripAnswer.length === 2 && L6.tripAnswer[0] === 1 && L6.tripAnswer[1] === 2 && G6.tripAnswer.length === 0, "the guest's answer reaches the host; a bad answer or the wrong way dropped");
    H.send(['p', 1]); G.send(['p', 0]); G.send(['p', 5]); await tick();
    check(G6.paused.length === 1 && G6.paused[0] === true && L6.paused.length === 1 && L6.paused[0] === false, 'pause both ways; a bad one dropped');
    G.send(['X', -200, 40, 2, 1]); G.send(['X', 0, 0, -1, 0]); G.send(['X', 0, 0, 0]); await tick();
    check(L6.sum.length === 1 && L6.sum[0][1] === -200, "the session's numbers arrive; negative arrests or short dropped");
    const drop = () => { const a = G.link.peer, b = a.other; a.open = false; b.open = false; for (const f of b.c) f(); for (const f of a.c) f(); };
    drop(); await tick();
    check(H.link.st === 'wait' && !H.link.on && lh.closed.length === 1 && lh.closed[0][0] === 'wait', 'the guest dropped: the host waits for him (the room open)');
    check(G.link.st === '' && lg.closed.length === 1 && lg.closed[0][0] === 'closed', 'the guest is back on his own');
    let other = null;
    { const [toHost, toGuest] = pair(); toHost.name = 'Stranger'; other = toHost; room.cb(toHost); await tick(); }
    check(!other.open && H.link.st === 'wait', 'another friend is not let in while waiting');
    { const nm = H.link.waitName; H.link.waitName = ''; const [toHost] = pair(); toHost.name = ''; room.cb(toHost); await tick(); check(!toHost.open && H.link.st === 'wait', 'with no name to tell him apart, nobody is let in'); H.link.waitName = nm; }
    await G.joinGame(hello('0.70.0', 'badge', true)); await tick();
    check(H.link.st === 'ok' && G.link.st === 'ok' && H.link.on, 'the same friend joins again within the minute: back together');
    drop(); await tick();
    H.linkStep(Date.now() + 59000); check(H.link.st === 'wait', 'still waiting at 59 s');
    H.linkStep(Date.now() + 61000); check(H.link.st === '' && lh.closed.some((c) => c[0] === 'gone'), 'after a minute the room closes (gone)');
    await H.hostGame(hello('0.70.0', 'badge', true)); await G.joinGame(hello('0.70.0', 'badge', true)); await tick();
    G.leave('left'); await tick();
    check(H.link.st === '' && lh.closed.some((c) => c[0] === 'bye'), 'a guest who leaves on purpose: no waiting');
}
// 5) not offered offline or before API 3
{
    const L = await fresh('x5');
    MyPC.offline = true; check(!L.coopSupported(), 'hidden offline'); MyPC.offline = false;
    MyPC.apiLevel = 2; check(!L.coopSupported(), 'hidden before API 3'); MyPC.apiLevel = 3;
}
console.log(ok + ' ok, ' + fail + ' failed');
if (fail) process.exit(1); else console.log('all passed');
