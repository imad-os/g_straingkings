// The phone's Music app (0.14.4, src/ui/phone.js musicMain + src/audio/radio.js musicPlay / musicAct) with a fake MyPC.music
// (API 27) added to the SDK: in the dock; Now Playing, a green Play, Playlists and Radio; a playlist chosen plays on foot
// (the slim line shows it), shuffle and repeat; into a car: the connect sound + "Phone connected", the music goes on through
// the car; out: the disconnect sound, the music goes on; without the bridge: "Music unavailable"; Arabic.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/music.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(26) + ' ' + (info || '')); if (!ok) fails++; }

// a fake Xbox-style pad (standard mapping) the page can move: window.__pad.axes / buttons
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;


const FAKE_MUSIC = `
;(function () {
    MyPC.apiLevel = 27;
    var _info = MyPC.info;
    MyPC.info = function () { var i = _info.apply(MyPC, arguments) || {}; i.bridges = Object.assign({}, i.bridges || {}, { music: 1 }); return i; };
    var favs = [
        { id: 's1', name: 'Medi Tanger FM', genres: 'pop, arabic', country: 'MA', logo: '' },
        { id: 's2', name: 'Radio Detroit', genres: 'chaabi', country: 'MA', logo: '' },
        { id: 's3', name: 'Cap Spartel Jazz', genres: 'jazz', country: 'MA', logo: '' },
        { id: 's4', name: 'Atlas Rai', genres: 'rai', country: 'MA', logo: '' },
        { id: 's5', name: 'Kasbah Gnawa', genres: 'gnawa', country: 'MA', logo: '' }];
    var lists = [{ id: 'p1', name: 'Night drive', kind: 'songs', count: 12, at: 0 }, { id: 'p2', name: 'USB: Chaabi', kind: 'folder', count: null, at: 0 }];
    var st = { has: false, playing: false, loading: false, live: false, title: '', artist: '', album: '', pos: 0, dur: 0, ts: Date.now(), index: -1, count: 0, shuffle: false, repeat: 'off', error: '', from: null, station: null, logo: '' };
    var fns = [], log = [], fail = {};
    window.__music = { log: log, fail: fail, state: function () { return st; } };
    function emit(why) { st = Object.assign({}, st, { ts: Date.now() }); var s = st; setTimeout(function () { fns.forEach(function (f) { f(s, why); }); }, 30); return Promise.resolve(s); }
    function call(op, f) { log.push(op); if (fail[op]) { var e = new Error(fail[op]); e.code = fail[op]; delete fail[op]; return Promise.reject(e); } return f(); }
    function station(i) { var s = favs[(i + favs.length) % favs.length]; st = Object.assign({}, st, { has: true, playing: true, loading: false, live: true, title: s.name + ' — morning show', artist: '', pos: 0, dur: 0, index: (i + favs.length) % favs.length, count: favs.length, from: { kind: 'radio', name: s.name, id: s.id }, station: s, logo: s.logo, error: '' }); }
    function song(l, i) { st = Object.assign({}, st, { has: true, playing: true, loading: false, live: false, title: 'Song ' + (i + 1), artist: 'Artist ' + (i + 1), pos: 0, dur: 200, index: i, count: 12, from: { kind: l.kind === 'folder' ? 'folder' : 'playlist', name: l.name, id: l.id }, station: null, logo: '', error: '' }); }
    MyPC.music = {
        playlists: function () { return call('playlists', function () { return Promise.resolve(lists.slice()); }); },
        stations: function (w) { return call('stations', function () { return Promise.resolve(favs.slice()); }); },
        tracks: function () { return Promise.resolve([]); },
        state: function () { return Promise.resolve(st); },
        playStation: function (id) { return call('playStation:' + id, function () { var i = favs.findIndex(function (f) { return f.id === id; }); if (i < 0) { var e = new Error('nf'); e.code = 'not-found'; return Promise.reject(e); } station(i); return emit('track'); }); },
        playList: function (id, o) { return call('playList:' + id + (o && o.shuffle ? ':shuffle' : ''), function () { var l = lists.find(function (x) { return x.id === id; }); song(l, 0); return emit('track'); }); },
        toggle: function () { return call('toggle', function () { st = Object.assign({}, st, { playing: !st.playing }); return emit(st.playing ? 'play' : 'pause'); }); },
        play: function () { return call('play', function () { st = Object.assign({}, st, { playing: true }); return emit('play'); }); },
        pause: function () { return call('pause', function () { st = Object.assign({}, st, { playing: false }); return emit('pause'); }); },
        next: function () { return call('next', function () { if (st.live) station(st.index + 1); else song(lists.find(function (x) { return x.id === st.from.id; }), st.index + 1); return emit('track'); }); },
        prev: function () { return call('prev', function () { if (st.live) station(st.index - 1); else song(lists.find(function (x) { return x.id === st.from.id; }), Math.max(0, st.index - 1)); return emit('track'); }); },
        setShuffle: function (on) { return call('setShuffle:' + on, function () { st = Object.assign({}, st, { shuffle: !!on }); return emit('mode'); }); },
        setRepeat: function (m) { return call('setRepeat:' + m, function () { st = Object.assign({}, st, { repeat: m }); return emit('mode'); }); },
        onChange: function (f) { fns.push(f); return function () {}; }
    };
})();`;
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i) => { await page.evaluate((i) => window.__press(i, true), i); await frames(page, 3); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 3); };   // (held for 3 frames: frames are slow here, a short press can fall between two polls)
const axes = (page, a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
const shot = (page, f) => page.screenshot({ path: path.join(OUT, f), timeout: 120000 }).catch(e => console.log('     (no picture ' + f + ': ' + e.message.split('\\n')[0] + ')'));
async function open(q, locale, music) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: locale || 'en-GB' });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    const sdk = fs.readFileSync(SDK, 'utf8') + (music ? FAKE_MUSIC : '');
    await page.route('**/mypc-sdk.js', r => r.fulfill({ body: sdk, contentType: 'text/javascript' }));
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForTimeout(2500);
    await page.mouse.click(640, 360).catch(() => {});
    return { page, ctx };
}
const Q = 'dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear';
const P = (page) => page.evaluate(() => ({ title: (document.querySelector('.ph-head b') || {}).textContent, rows: [...document.querySelectorAll('.ph-row .tx b')].map(e => e.textContent),
    card: (document.querySelector('.ph-card') || {}).innerText || '', btn: [...document.querySelectorAll('.ph-row.btn.good .tx b')].map(e => e.textContent), f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '' }));
const M = (page) => page.evaluate(() => { const r = window.SK.radio, s = r.state || {}; return { playing: !!s.playing, from: s.from && s.from.id, phone: r.phone, shuffle: !!s.shuffle, repeat: s.repeat, log: window.__music.log.slice(-6), snd: (window.SK.snd.log || []).slice() }; });
async function pick(page, re) { for (let i = 0; i < 30; i++) { const s = await P(page); if (re.test(s.f)) return true; await page.evaluate(() => window.SK.phoneInput('down')); await page.waitForTimeout(80); } return false; }
{
    const { page, ctx } = await open(Q, 'en-GB', true);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => { window.SK.snd.log = []; window.SK.openPhone(true); }); await page.waitForTimeout(700);
    const dock = await page.evaluate(() => [...document.querySelectorAll('.ph-dock .ph-app')].map(a => a.getAttribute('data-id') || a.textContent));
    await page.evaluate(() => window.SK.openAppId('music')); await page.waitForTimeout(900);
    let s = await P(page);
    await shot(page, '01-music.png');
    check('Music: lists, a green Play', s.title === 'Music' && s.btn.some(b => /Play/.test(b)) && s.rows.includes('Night drive') && s.rows.includes('Medi Tanger FM') && s.rows.includes('Playlists') && s.rows.includes('Radio'), s.rows.slice(0, 9).join(' | '));
    await pick(page, /^Night drive$/); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(1200);
    let m = await M(page); s = await P(page);
    const pill = await page.evaluate(() => { const e = document.querySelector('.rad'); return e && e.style.display !== 'none' ? e.innerText : ''; });
    await page.waitForTimeout(800); await shot(page, '02-playing-on-foot.png');
    check('a playlist plays on foot', m.playing && m.from === 'p1' && m.phone && /Song 1/.test(s.card) && /Artist 1/.test(s.card) && /phone/i.test(s.card), JSON.stringify(m) + ' | ' + s.card.replace(/\n/g, ' / ').slice(0, 120));
    await pick(page, /^Shuffle$/); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(500);
    await pick(page, /^Repeat$/); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(500);
    m = await M(page);
    check('shuffle, repeat', m.shuffle && m.repeat === 'all', JSON.stringify(m.log));
    await page.evaluate(() => window.SK.openPhone(false)); await page.waitForTimeout(800);
    const pillFoot = await page.evaluate(() => { const e = document.querySelector('.rad'); return e && e.style.display !== 'none' ? e.innerText : ''; });
    check('now playing line on foot', /Song 1/.test(pillFoot), pillFoot);
    // into a car: connected
    await page.evaluate(() => { const K = window.SK, p = K.player; K.world.noTraffic = true; K.snd.log = []; K.drv(p.x, p.z, K.streetHeading(p.x, p.z)); });
    await page.waitForTimeout(1500);
    const toastIn = await page.evaluate(() => [...document.querySelectorAll('#hud .toast, .toast')].map(e => e.textContent).join(' '));
    m = await M(page);
    await shot(page, '03-in-the-car.png');
    check('in: connect sound, plays on', m.snd.includes('bt_on') && m.playing && /connected/i.test(toastIn), JSON.stringify(m.snd) + ' | ' + toastIn);
    await page.evaluate(() => window.SK.openAppId('music')); await page.waitForTimeout(800); s = await P(page);
    check('the app says: through the car', /vehicle/i.test(s.card), s.card.replace(/\n/g, ' / ').slice(0, 140));
    await shot(page, '04-music-in-car.png');
    await page.evaluate(() => window.SK.openPhone(false));
    // out: disconnected, the music goes on
    await page.evaluate(() => { window.SK.snd.log = []; window.SK.getOut(); });
    await page.waitForFunction(() => window.SK.player.on && !window.SK.seq.on, null, { polling: 300, timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1200);
    m = await M(page);
    const toastOut = await page.evaluate(() => [...document.querySelectorAll('#hud .toast, .toast')].map(e => e.textContent).join(' '));
    check('out: disconnect sound, plays on', m.snd.includes('bt_off') && m.playing && !m.log.includes('pause'), JSON.stringify(m.snd) + ' | ' + JSON.stringify(m.log) + ' | ' + toastOut);
    check('no page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
{
    const { page, ctx } = await open(Q, 'ar', true);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => window.SK.openAppId('music')); await page.waitForTimeout(900);
    const s = await P(page); await shot(page, '05-arabic.png');
    check('arabic', s.title === 'الموسيقى' && s.rows.includes('قوائم التشغيل'), s.rows.slice(0, 6).join(' | '));
    await ctx.close();
}
{
    const { page, ctx } = await open(Q, 'en-GB', false);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => window.SK.openAppId('music')); await page.waitForTimeout(900);
    const s = await P(page);
    check('no bridge: says so', /unavailable/i.test(s.card) && /MyMusic/.test(s.rows.join(' ')), s.card + ' | ' + s.rows.join(' | '));
    await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
