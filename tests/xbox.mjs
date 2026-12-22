// 0.73.0: the game on an Xbox (Microsoft Edge there: "Xbox" in the browser's name, an Xbox controller that vibrates, its pointer):
// settings of its own (Detailed at 30 from 1280x720, up to 1920x1080, 60 tried by itself and given up when late), a click of Edge's
// pointer never takes the mouse and says how to play, the names printed on the pad (LB RB LT RT View Menu), View tapped = the map and
// View held = nothing here (My PC's menu), the HUD inside the TV's safe area, vibration (a shot, an explosion, a crash, a kerb, a wound, off
// in the settings). Not a real Xbox. Screenshots. Must print "all passed".
//   PWCHROME=... SDK=/path/to/mypc-sdk.js node tests/xbox.mjs <out folder>     (PART=play | drive | rules: one part)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auto60, A60 } from '../src/auto60.js';
import { defaults, derive, clean, lighter, setIdx } from '../src/settings.js';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(44) + ' ' + (info === undefined ? '' : info)); if (!ok) fails++; }
const part = (p) => !process.env.PART || process.env.PART === p;

if (part('rules')) {
    const run = (lates, res) => { A60.trying = false; A60.good = A60.bad = A60.n = 0; const out = []; for (let i = 0; i < lates.length; i++) { const a = auto60(lates[i], res); if (a) out.push(i + ':' + a); } return out.join(' '); };
    check('60: tried after 8 good seconds, kept', run(new Array(40).fill(0), 2).startsWith('7:try 32:keep'), run(new Array(40).fill(0), 2));
    check('60: given up after 4 late seconds', run([...new Array(8).fill(0), 0, .3, .3, 0, .3, .3, 0], 2) === '7:try 13:back');
    check('60: never tried while late or blurry', run([0, 0, 0, 0, 0, 0, 0, .2, 0, 0, 0, 0, 0, 0, 0], 2) === '' && run(new Array(20).fill(0), 4) === '');
    const S = defaults('high', 'xbox'), G = derive(S, {}, 'high', 'xbox');
    check('first settings', S.preset === 1 && S.fps === 30 && S.a60 === 1 && G.r0 === 2 && G.rTop === 0);
    check('an Xbox found slow starts smaller', derive(defaults('mid', 'xbox'), {}, 'mid', 'xbox').r0 === 4);
    const saved = clean(Object.assign({}, S, { fps: 60 }), 'high', 'xbox'), own = Object.assign({}, S); setIdx(own, 'fps', 1);
    check('left in the middle of the try: 30 again', saved.fps === 30 && saved.a60 === 1);
    check('his own frame rate ends the try', own.fps === 60 && own.a60 === 0 && clean(own, 'high', 'xbox').fps === 60);
    const L = Object.assign({}, S); lighter(L, 'xbox');
    check('after a lost chip: Light, 1280x720, no 60', L.preset === 0 && L.res === 1280 && L.a60 === 0 && L.fps === 30);
    check('the others: nothing new', !('a60' in defaults('high')) && !('a60' in clean({ fps: 60 }, 'mid', 'tv')));
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edge/44.18363.8131';
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 17; i++) B.push({ pressed: false, touched: false, value: 0 });
    window.__buzz = [];
    const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0,
        vibrationActuator: { type: 'dual-rumble', playEffect: (k, o) => { window.__buzz.push([k, +o.strongMagnitude.toFixed(2), +o.weakMagnitude.toFixed(2), Math.round(o.duration), Math.round(performance.now())]); return Promise.resolve('complete'); }, reset: () => Promise.resolve('complete') } };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
if (process.env.PART === 'rules') { console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0); }   // (no browser needed)
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale, userAgent: UA });
    const page = await ctx.newPage(); page.errors = [];
    page.on('pageerror', e => page.errors.push(e.message));
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 500, timeout: 180000 });
    await page.waitForTimeout(800);
    return { page, ctx };
}
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(ms || 120), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 3); await page.waitForTimeout(150); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 60000 });
const safe = (page) => page.evaluate(() => {                                // what of the HUD goes past 5 % (0.3 % allowed: rounding, a shadow)
    const W = innerWidth, H = innerHeight, bad = [];
    for (const e of document.querySelectorAll('#hud .ply-l, #hud .ply-r, #hud .speed, #hud .stat, #hud .hint, #hud .ply .obj')) {
        const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).display === 'none' || !e.textContent && !e.querySelector('canvas')) continue;
        const m = Math.min(r.left / W, 1 - r.right / W, r.top / H, 1 - r.bottom / H); if (m < 0.047) bad.push(e.className + ' ' + (m * 100).toFixed(1) + '%');
    }
    return bad;
});

const play = async () => {
    const { page, ctx } = await open('en-GB', 'dev&fresh&nostory&nosound&weather=clear');
    await page.evaluate(() => window.SK.fakeLate(0));                          // (this PC's own late frames left out)
    const s = await page.evaluate(() => ({ k: window.SK.kindNow(), cls: document.documentElement.classList.contains('xbox'), p: window.SK.S.preset, fps: window.SK.S.fps, top: window.SK.G.rTop, r0: window.SK.G.r0, w: document.getElementById('c').width }));
    check('an Xbox: its own start', s.k === 'xbox' && s.cls && s.p === 1 && s.fps === 30 && s.top === 0 && s.r0 === 2 && s.w >= 1024, JSON.stringify(s));
    // 60 by itself: 8 good seconds, tried; late: back to 30, never again
    const at60 = await page.waitForFunction(() => window.SK.S.fps === 60, null, { polling: 200, timeout: 25000 }).then(() => true, () => false);
    const w60 = await page.evaluate(() => { const w = document.getElementById('c').width; window.SK.fakeLate(0.4); return w; });
    const back = await page.waitForFunction(() => window.SK.S.fps === 30, null, { polling: 200, timeout: 15000 }).then(() => true, () => false);
    await page.evaluate(() => window.SK.fakeLate(0)); await page.waitForTimeout(700);
    const w30 = await page.evaluate(() => document.getElementById('c').width);
    check('the picture as sharp as before the try', w60 >= 1280 && w30 >= 1280, w60 + ' -> ' + w30);
    const sv = await page.evaluate(() => window.MyPC.load('gfx_xbox', null));
    check('60 tried by itself, given up when late', at60 && back && sv && sv.fps === 30 && sv.a60 === 0, 'tried ' + at60 + ', back ' + back + ', saved ' + JSON.stringify(sv && { fps: sv.fps, a60: sv.a60 }));
    await press(page, 13, 60); await press(page, 13, 60);                       // (a first press: the controller is there)
    const hint = await page.evaluate(() => (document.querySelector('#hud .hint') || {}).textContent || '');
    check('hints: the pad\'s own names', /^Menu /.test(hint) && /LT/.test(hint) && /RT/.test(hint) && /LS/.test(hint) && !/Z[LR]/.test(hint), hint.slice(0, 160));
    check('HUD inside 5 % (on foot)', !(await safe(page)).length, (await safe(page)).join(' | '));
    await shot(page, 'xbox-foot');
    // Edge's pointer: a click in play takes no mouse, says how
    await page.mouse.click(960, 540); await page.waitForTimeout(500);
    const c = await page.evaluate(() => ({ lock: !!document.pointerLockElement, toast: (document.querySelector('#hud .toast') || {}).textContent, vis: (document.querySelector('#hud .toast') || { style: {} }).style.display }));
    check('Edge\'s pointer: no mouse taken, says how', !c.lock && c.vis === 'block' && /Use game controls/.test(c.toast), JSON.stringify(c));
    await shot(page, 'xbox-cursor');
    // View: down does nothing yet, let go opens the map; held: nothing here
    await page.evaluate(() => window.__press(8, true)); await page.waitForTimeout(250);
    const m0 = await page.evaluate(() => window.SK.bigmap.open); await page.evaluate(() => window.__press(8, false)); await page.waitForTimeout(500);
    const m1 = await page.evaluate(() => window.SK.bigmap.open), foot = await page.evaluate(() => (document.querySelector('.bmap-foot') || {}).textContent || '');
    check('View tapped: the map when let go', !m0 && m1, m0 + ' -> ' + m1);
    check('the map\'s help: LB, RB', /A \/ RB, LB zoom/.test(foot) && /LS/.test(foot), foot);
    await press(page, 8, 200); const m2 = await page.evaluate(() => window.SK.bigmap.open);
    await press(page, 8, 900); const m3 = await page.evaluate(() => [window.SK.bigmap.open, window.SK.menuState.open]);
    check('View again closes it; held: nothing', !m2 && !m3[0] && !m3[1], m2 + ' ' + m3.join(' '));
    // Settings > Controls: the picture as an Xbox pad is, the Vibration row
    await page.evaluate(() => window.SK.menuGo('controls')).catch(() => {}); await page.waitForTimeout(500);
    if (!(await page.evaluate(() => window.SK.menuState.open))) { await page.evaluate(() => { window.SK.openMenu(true); window.SK.menuGo('controls'); }); await page.waitForTimeout(500); }
    const pic = await page.evaluate(() => { const o = {}; for (const g of document.querySelectorAll('.ck-pad [data-b]')) { const x = g.querySelector('text'); o[g.getAttribute('data-b')] = [x.textContent || (g.querySelector('.ic') ? 'sign' : ''), +x.getAttribute('x'), +x.getAttribute('y')]; } return o; });
    check('the picture: A at the bottom, LB ... Menu', pic[0] && pic[0][0] === 'A' && pic[0][2] > pic[3][2] && pic[1][1] > pic[2][1] && pic[4][0] === 'LB' && pic[7][0] === 'RT' && pic[8][0] === 'sign' && pic[9][0] === 'sign', JSON.stringify(pic));
    const note = await page.evaluate(() => { const n = document.querySelector('.ck-note'); return [Math.round(n.getBoundingClientRect().bottom), Math.round(n.closest('.gm-card').getBoundingClientRect().bottom), n.textContent]; });
    check('the line under it: whole, Menu named', note[0] <= note[1] - 8 && /Menu: /.test(note[2]), note.join(' | '));
    await shot(page, 'xbox-controls');
    const vib = await page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item')].map(e => e.textContent).find(x => /^Vibration/.test(x)) || '');
    check('Settings > Controls: Vibration', /On/.test(vib), vib);
    await page.evaluate(() => window.SK.openMenu(false)); await page.waitForTimeout(400);
    check('play: page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
};
const drive = async () => {
    const { page, ctx } = await open('fr-FR', 'dev&fresh&nostory&nosound&weather=clear&arms&res=1280');
    await press(page, 13, 60);
    const took = async (fn, ms, arg) => { await page.evaluate(() => { window.__buzz.length = 0; }); await page.evaluate(fn, arg); await page.waitForTimeout(ms); return page.evaluate(() => window.__buzz.slice()); };
    let b = await took(() => { window.__press(7, true); setTimeout(() => window.__press(7, false), 250); }, 900);
    check('a shot is felt', b.length >= 1 && b[0][0] === 'dual-rumble' && b[0][2] > 0.2, JSON.stringify(b.slice(0, 3)));
    b = await took(() => window.SK.hurtPlayer(20, window.SK.player.x + 3, window.SK.player.z), 600);
    check('a wound is felt', b.length >= 1, JSON.stringify(b.slice(0, 3)));
    // at the wheel: on the pavement (kerbs), then flat into a wall
    await page.evaluate(() => { const p = window.SK.player; window.SK.drv(p.x, p.z, p.h); window.SK.world.noTraffic = true; }); await page.waitForTimeout(1200);
    check('HUD inside 5 % (driving)', !(await safe(page)).length, (await safe(page)).join(' | '));
    await shot(page, 'xbox-drive');
    b = await took(() => { window.__press(7, true); window.__pad.axes = [0.55, 0, 0, 0]; window.__pad.timestamp++; }, 6500);
    await page.evaluate(() => { window.__press(7, false); window.__pad.axes = [0, 0, 0, 0]; window.__pad.timestamp++; });
    const big = b.filter(x => x[1] > 0.3), small = b.filter(x => x[1] <= 0.3);
    check('at the wheel: kerbs and knocks are felt', b.length >= 2 && b.length < 40, b.length + ' buzzes, strong ' + big.length + ', light ' + small.length + ': ' + JSON.stringify(b.slice(0, 6).map(x => x.slice(1, 4))));
    // switched off: nothing
    await page.evaluate(() => { window.SK.ctl.vib = false; });
    b = await took(() => window.SK.hurtPlayer(20, window.SK.player.x + 3, window.SK.player.z), 500);
    check('Vibration off: nothing', b.length === 0, b.length);
    check('drive: page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
};
await Promise.all([part('play') ? play() : 0, part('drive') ? drive() : 0]);
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
