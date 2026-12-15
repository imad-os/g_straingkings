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
const hello = (ver, career, s16) => () => ['h', 1, ver, career, s16, '', 20, [1, 2, 3], 'tanger'];
const ME = (over) => Object.assign(['m', 10, 2, -30, 1.5, 'walk', 3, '', 0, 0, 0, 0, 0, 100, 0], over || {});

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
    G.send(ME({ 14: [3, 1, 2, 3, 0.5, 0.2, 0.3, 0.4, 1] })); await tick();
    check(lh.me.length === 2 && Array.isArray(lh.me[1][14]), 'a body message with a car');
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
    G.link.peer.close(); await tick();
    check(!H.link.on && lh.closed.length === 1 && lh.closed[0][0] === 'closed', 'a dropped peer ends the game on the other side');
    check(H.link.st === '' && !H.link.peer && !H.link.host, 'after a drop a new game can start');
}
// 5) not offered offline or before API 3
{
    const L = await fresh('x5');
    MyPC.offline = true; check(!L.coopSupported(), 'hidden offline'); MyPC.offline = false;
    MyPC.apiLevel = 2; check(!L.coopSupported(), 'hidden before API 3'); MyPC.apiLevel = 3;
}
console.log(ok + ' ok, ' + fail + ' failed');
if (fail) process.exit(1); else console.log('all passed');
