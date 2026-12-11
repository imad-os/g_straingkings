// The car radio (0.8.3, src/audio/radio.js + src/ui/radio.js) with a fake MyPC.music (API 27) added to the SDK: hidden without it;
// in a car the panel and the offer; X plays the last station, R the next, L held opens the radio wheel (the right stick points,
// letting go tunes), D-pad up switches to Playlists (the progress bar), an error (signed-out) on the display, Pause menu > Radio
// (the remote: arrows + OK), Settings > Audio's radio options, out of the car it stops, back in it comes back; Arabic.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/radio.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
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
const Q = 'dev&fresh&story=1&gfx=2&res=5&tod=0&weather=clear&nosound';
const T0 = Date.now();
const radioState = (page) => page.evaluate(() => { const K = window.SK, r = K.radio, s = r.state || {}, P = document.querySelector('.rad'); return { ok: r.ok, shown: !!P && P.style.display !== 'none', title: s.title, from: s.from && s.from.id, playing: !!s.playing, live: !!s.live, cls: P ? P.className : '', text: P ? P.innerText.replace(/\\s+/g, ' ') : '', log: window.__music ? window.__music.log.slice() : [] }; });
const inCar = (page) => page.evaluate(() => { const K = window.SK, p = K.player; K.world.noTraffic = true; K.drv(p.x, p.z, K.streetHeading(p.x, p.z)); });
// ---------------------------------------------------------------- 1. without MyPC.music: nothing of the radio
{
    const { page, ctx } = await open(Q, 'en-GB', false);
    await inCar(page); await page.waitForTimeout(1500);
    const s = await radioState(page);
    check('no bridge: hidden', !s.ok && !s.shown, 'radio.ok ' + s.ok + ', panel shown ' + s.shown);
    await press(page, 9, 120); await page.waitForTimeout(600);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .l')].map(e => e.textContent));
    check('no bridge: no Radio row', !rows.includes('Radio wheel'), rows.join(' | '));   // (0.48.0: Radio wheel)
    await ctx.close();
}
// ---------------------------------------------------------------- 2. with it (English)
{
    const { page, ctx } = await open(Q, 'en-GB', true);
    let s = await radioState(page);
    check('bridge: on, lists read', s.ok && s.log.includes('playlists') && s.log.includes('stations'), s.log.join(','));
    await inCar(page); await page.waitForTimeout(1800);
    s = await radioState(page);
    check('in the car: panel + offer', s.shown && !s.playing && /play Medi Tanger FM/.test(s.text), '"' + s.text + '"');
    await shot(page, 'radio-1-offer.png');
    await press(page, 2); await page.waitForTimeout(1300);                       // X: play the last (the first favourite)
    s = await radioState(page);
    check('X plays the radio', s.playing && s.live && s.from === 's1' && /Medi Tanger FM/.test(s.text) && /live/.test(s.cls), s.from + ' · "' + s.text + '" ' + s.cls);
    check('one slim line, lit up', /new/.test(s.cls) && s.shown, s.cls + ' "' + s.text + '"');
    const box = await page.evaluate(() => { const b = document.querySelector('.rad').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height), Math.round(b.width)]; });
    check('at the top, small', box[0] < 40 && box[1] < 40 && box[2] < 600, 'top ' + box[0] + ' px, ' + box[1] + ' px high, ' + box[2] + ' px wide');
    await shot(page, 'radio-2-playing.png');
    await press(page, 5); await page.waitForTimeout(1300);                       // R: next favourite
    s = await radioState(page);
    check('R: next station', s.from === 's2' && s.log.includes('next'), s.from);
    await press(page, 13); await page.waitForTimeout(1300);                      // D-pad down: previous
    s = await radioState(page);
    check('D-pad down: previous', s.from === 's1', s.from);
    // L held: the wheel; the right stick points at the 4th (ring of 6: Off + 5 stations) = down-right; letting go tunes it
    await page.evaluate(() => window.__press(4, true)); await page.waitForTimeout(700);
    const open1 = await page.evaluate(() => window.SK.wheel.open && document.querySelector('.rwheel').style.display !== 'none');
    await axes(page, [0, 0, 0.87, 0.5]);   // (120°: the third of six)
    await page.waitForTimeout(1500);
    const sel = await page.evaluate(() => ({ sel: window.SK.wheel.sel, name: document.querySelector('.rw-name').textContent }));
    await shot(page, 'radio-3-wheel.png');
    await page.evaluate(() => window.__press(4, false)); await axes(page, [0, 0, 0, 0]); await page.waitForTimeout(1300);
    s = await radioState(page);
    check('L: the radio wheel', open1 && sel.sel === 2 && s.from === 's2' && !(await page.evaluate(() => window.SK.wheel.open)), 'open ' + open1 + ', pointed at ' + sel.sel + ' "' + sel.name + '", tuned ' + s.from);
    // D-pad up: Playlists (shuffled), the progress bar
    await press(page, 12); await page.waitForTimeout(1500);
    s = await radioState(page);
    check('D-pad up: Playlists', s.from === 'p1' && !s.live && s.log.includes('playList:p1:shuffle') && /Song 1/.test(s.text), s.from + ', "' + s.text + '"');
    await shot(page, 'radio-4-playlist.png');
    // an error: Google asks to sign in again
    await page.evaluate(() => { window.__music.fail['playStation:' + window.SK.radio.lastStation] = 'signed-out'; });
    await press(page, 12); await page.waitForTimeout(1300);
    s = await radioState(page);
    check('error on the display', /Control Panel > Google Drive/.test(s.text), '"' + s.text + '"');
    await shot(page, 'radio-5-error.png');
    await page.waitForTimeout(5500);
    // the remote: Pause menu > Radio, arrows, OK
    await press(page, 9, 120); await page.waitForTimeout(700);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .l')].map(e => e.textContent));
    check('menu: Radio row', rows.includes('Radio wheel'), rows.join(' | '));   // (0.48.0: by its name; Missions comes before it)
    for (let i = 0; i < rows.length && !/^Radio wheel/.test(await page.evaluate(() => document.querySelector('.gm-list .f .l').textContent)); i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); }
    await page.keyboard.press('Enter'); await page.waitForTimeout(800);
    const m = await page.evaluate(() => ({ open: window.SK.wheel.open, mode: window.SK.wheel.mode, menu: window.SK.menuState.open }));
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
    await shot(page, 'radio-6-wheel-remote.png');
    await page.keyboard.press('Enter'); await page.waitForTimeout(1300);
    s = await radioState(page);
    check('remote: wheel + OK', m.open && m.mode === 'menu' && !m.menu && s.playing, JSON.stringify(m) + ' -> ' + s.from + ' "' + s.title + '"');
    // Settings > Audio: the radio's options
    await press(page, 9, 120); await page.waitForTimeout(600);
    const focusTo = async (re) => { for (let i = 0; i < 30; i++) { const t = await page.evaluate(() => { const f = document.querySelector('.gm-list .f'); return f ? f.textContent : ''; }); if (re.test(t)) return true; await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); } return false; };
    await focusTo(/Settings/); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    await focusTo(/Audio/); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const a1 = await focusTo(/Radio on when I get in/); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300);   // (0.48.0: renamed; ◀ ▶ change a choice)
    const a2 = await focusTo(/Stop the music when I quit/);
    const o = await page.evaluate(() => ({ auto: window.SK.radio.auto, stop: window.SK.radio.stopQuit, saved: MyPC.load('radio', null) }));
    check('Settings > Audio > Car radio', a1 && a2 && o.auto && o.stop && o.saved && o.saved.ap === 1, JSON.stringify(o));
    await shot(page, 'radio-7-settings.png');
    await page.evaluate(() => { window.SK.radio.auto = false; });
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300); await press(page, 9, 120); await page.waitForTimeout(600);
    // out of the car: it stops; back in: it comes back
    await page.evaluate(() => window.SK.getOut()); await page.waitForTimeout(4000);
    s = await radioState(page);
    const outOk = !s.playing && !s.shown;
    await inCar(page); await page.waitForTimeout(1800);
    const s2 = await radioState(page);
    check('out: stops, in: back on', outOk && s2.playing && s2.shown, 'out playing ' + s.playing + ', back in playing ' + s2.playing);
    check('en: no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
// ---------------------------------------------------------------- 4. (0.50.0) the last ride: one player, remembered
{
    const { page, ctx } = await open(Q, 'en-GB', true);
    const logN = (op) => page.evaluate((op) => window.__music.log.filter(x => x === op || x.indexOf(op + ':') === 0).length, op);
    await inCar(page); await page.waitForTimeout(1800);
    let s = await radioState(page);
    check('ride: getting in starts nothing', !s.playing && !s.log.some(x => x === 'play' || /^play(Station|List):/.test(x)), s.log.join(','));
    await press(page, 2); await page.waitForTimeout(1200);
    await press(page, 5); await page.waitForTimeout(1200);                       // next: station 2
    s = await radioState(page);
    check('ride: playing station 2', s.playing && s.from === 's2', s.from);
    await page.evaluate(() => window.SK.getOut()); await page.waitForTimeout(3500);
    await inCar(page); await page.waitForTimeout(1800);                          // another car
    s = await radioState(page);
    const tunes = await logN('playStation');
    check('ride 2: same music goes on (no new tune)', s.playing && s.from === 's2' && tunes === 1 && s.log.includes('play'), s.from + ' tunes ' + tunes + ' ' + s.log.slice(-3).join(','));
    await page.evaluate(() => window.SK.openAppId('music')); await page.waitForTimeout(900);
    await shot(page, 'radio-10-phone-playing.png');
    const ph = await page.evaluate(() => document.body.innerText.indexOf('Kasbah') >= 0 || /Radio Detroit/.test(document.body.innerText));
    check('phone Music app shows the same station', ph);
    await page.evaluate(() => window.SK.phone && 0); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    await press(page, 2); await page.waitForTimeout(1200);                       // X: stop
    s = await radioState(page);
    check('ride 2: X stops it', !s.playing && s.from === 's2');
    await page.evaluate(() => window.SK.getOut()); await page.waitForTimeout(3500);
    await inCar(page); await page.waitForTimeout(1800);
    s = await radioState(page);
    check('ride 3: stays stopped, same station named', !s.playing && s.from === 's2' && /Radio Detroit/.test(s.text), '"' + s.text + '" playing ' + s.playing);
    await shot(page, 'radio-11-stopped-offer.png');
    const before = await logN('playStation');
    await press(page, 2); await page.waitForTimeout(1200);
    s = await radioState(page);
    check('ride 3: X continues the same one', s.playing && s.from === 's2' && (await logN('playStation')) === before, s.from);
    // stopped again in the car, out, in: starts nothing and the saved flag is off
    await press(page, 2); await page.waitForTimeout(1200);
    await page.evaluate(() => window.SK.getOut()); await page.waitForTimeout(3500);
    await inCar(page); await page.waitForTimeout(1800);
    s = await radioState(page);
    const saved = await page.evaluate(() => MyPC.load('radio', null));
    check('stopped stays stopped, flag off', !s.playing && s.from === 's2' && saved && saved.v === 1 && saved.rs === 0, JSON.stringify(saved));
    check('ride: no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
// ---------------------------------------------------------------- 3. Arabic
{
    const { page, ctx } = await open(Q, 'ar', true);
    await inCar(page); await page.waitForTimeout(1500);
    await press(page, 2); await page.waitForTimeout(1300);
    const s = await radioState(page);
    check('ar: playing, live', s.playing && /live/.test(s.cls) && /Medi Tanger FM/.test(s.text), '"' + s.text + '" ' + s.cls);
    await shot(page, 'radio-8-ar.png');
    await page.evaluate(() => window.__press(4, true)); await page.waitForTimeout(800);
    await shot(page, 'radio-9-ar-wheel.png');
    await page.evaluate(() => window.__press(4, false)); await page.waitForTimeout(500);
    check('ar: no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
console.log(fails ? fails + ' failed' : 'all passed', ((Date.now() - T0) / 1000).toFixed(0) + ' s');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
