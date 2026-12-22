// The controller (0.6.4): a fake standard gamepad (navigator.getGamepads, read by the SDK standalone) checks that the left stick
// walks the way it points from the camera (a sideways push walks a straight line, not a circle; a gentle push walks, a full one
// jogs), that B sprints without opening the menu, that the stick steers the car in proportion; then the menu: Settings >
// Controls (screenshots, the button panel, a new button that works in play, the swap, saved, the defaults back) and the
// Missions screen (screenshots, the GPS route to the next mission, taken off and put back). English and Arabic.
// Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/controls.mjs <out folder>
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

async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.errors = [];
    page.on('pageerror', e => page.errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?${q}`);
    await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForTimeout(2500);
    return { page, ctx };
}
const axes = (page, a) => page.evaluate((a) => { window.__pad.axes = a; window.__pad.timestamp++; }, a);
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
// held at least ms and 3 frames (frames are slow here: a short press can fall between two polls of the pad)
const press = async (page, i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(ms || 150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 3); await page.waitForTimeout(200); };
const key = async (page, k, n) => { for (let i = 0; i < (n || 1); i++) { await page.keyboard.press(k); await page.waitForTimeout(120); } };
// the menu: focus the row whose text matches, then OK
async function choose(page, re) {
    for (let i = 0; i < 30; i++) {
        const t = await page.evaluate(() => { const f = document.querySelector('.gm-list .f'); return f ? f.textContent : ''; });
        if (re.test(t)) { await key(page, 'Enter'); await page.waitForTimeout(400); return true; }
        await key(page, 'ArrowDown');
    }
    return false;
}
const st = (page) => page.evaluate(() => { const p = window.SK.player; return { x: p.x, z: p.z, h: p.h, cy: p.camYaw, sp: p.speed, menu: window.SK.menuState.open }; });

// PART=1, en or ar runs one part only (three at once: a third of the wait)
const part = (p) => !process.env.PART || process.env.PART === p;
// ---------------------------------------------------------------- 1. on foot and in the car (English)
if (part('1')) {
    const { page, ctx } = await open('en-GB', 'dev&fresh&gfx=2&res=5&tod=0&nosound');
    await page.mouse.click(640, 360).catch(() => {});
    // a sideways push: he walks to the camera's right, in a straight line, and the camera does not swing round after him
    let a = await st(page);
    await axes(page, [1, 0, 0, 0]); await page.waitForTimeout(3500);
    let b = await st(page);
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), rx = -Math.cos(a.cy), rz = Math.sin(a.cy), along = (dx * rx + dz * rz) / (d || 1);
    check('stick right: camera right', d > 1.5 && along > 0.9, d.toFixed(1) + ' m, ' + (along * 100).toFixed(0) + ' % along the camera\'s right; camera turned ' + (Math.abs(b.cy - a.cy) * 57.3).toFixed(0) + '°');
    check('stick right: no circling', Math.abs(b.cy - a.cy) < 0.25, 'camera yaw ' + (a.cy * 57.3).toFixed(0) + '° -> ' + (b.cy * 57.3).toFixed(0) + '°');
    // a gentle push walks, a full one jogs (a pushed stick used to turn into the remote's turn-on-the-spot controls)
    await axes(page, [0, -0.45, 0, 0]); await page.waitForTimeout(2000); const slow = (await st(page)).sp;
    await axes(page, [0, -1, 0, 0]); await page.waitForTimeout(2000); const full = (await st(page)).sp;
    check('stick: speed by push', slow > 0.4 && slow < 1.6 && full > 2.8, 'gentle ' + slow.toFixed(2) + ' m/s, full ' + full.toFixed(2) + ' m/s');
    // diagonal (up-right): heading 45° off the camera
    a = await st(page); await axes(page, [0.7, -0.7, 0, 0]); await page.waitForTimeout(1500); b = await st(page);
    let off = b.h - b.cy; off -= Math.round(off / 6.2832) * 6.2832;
    check('stick diagonal', Math.abs(Math.abs(off) - 0.785) < 0.2, 'heading ' + (off * 57.3).toFixed(0) + '° from the camera (45° expected)');
    // L3 (a click) sprints until the stick lets go; then the stick alone runs (slower); B opens no menu
    await axes(page, [0, -1, 0, 0]); await press(page, 10, 120); await page.waitForTimeout(1800);
    b = await st(page);
        await axes(page, [0, 0, 0, 0]); await page.waitForTimeout(1200);
    await axes(page, [0, -1, 0, 0]); await page.waitForTimeout(1800); const again = (await st(page)).sp;
    check('L3 sprints, stick runs', b.sp > 6 && again > 3 && again < 4, 'L3: ' + b.sp.toFixed(2) + ' m/s, after letting go the stick alone: ' + again.toFixed(2) + ' m/s');
    await press(page, 1, 300);
    check('B opens no menu', !(await st(page)).menu, 'menu closed');
    await axes(page, [0, 0, 0, 0]); await page.waitForTimeout(800);
    // the right stick: up looks up (the camera goes lower), as in most games
    const p0 = await page.evaluate(() => window.SK.player.camPitch);
    await axes(page, [0, 0, 0, -1]); await page.waitForTimeout(500); await axes(page, [0, 0, 0, 0]);
    const p1 = await page.evaluate(() => window.SK.player.camPitch);
    check('right stick up: look up', p1 < p0 - 0.1, 'pitch ' + p0.toFixed(2) + ' -> ' + p1.toFixed(2));
    await page.screenshot({ path: path.join(OUT, 'foot-pad.png') });
    // the car: half a push steers about half (it used to jump to the arrows' full lock past half way)
    await page.evaluate(() => { const p = window.SK.player; window.SK.drv(p.x, p.z, p.h); window.SK.world.noTraffic = true; });
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(2500);
    await axes(page, [0.6, 0, 0, 0]); await page.waitForTimeout(400);
    const steer = await page.evaluate(() => { const v = window.SK.drive.veh; return [v.input ? v.input.steer : NaN, window.SK.drive.kmh]; });
    await axes(page, [0, 0, 0, 0]); await page.evaluate(() => window.__press(7, false));
    const menuC = await page.evaluate(() => window.SK.menuState.open);
    check('car: stick steers', !menuC && steer[1] > 0.5 && Math.abs(Math.abs(steer[0]) - Math.pow(0.6 * 0.88 / 0.88 - 0.12 / 0.88 * 1, 1)) < 0.6 && Math.abs(steer[0]) > 0.2 && Math.abs(steer[0]) < 0.8, 'steer ' + (isNaN(steer[0]) ? '(no field)' : steer[0].toFixed(2)) + ', ' + steer[1].toFixed(0) + ' km/h');
    await press(page, 1, 400);                                                  // B (handbrake): no menu
    check('car: B is the handbrake', !(await page.evaluate(() => window.SK.menuState.open)), 'menu stays closed');
    await page.screenshot({ path: path.join(OUT, 'car-pad.png') });
    // the hints name the buttons the player chose
    const hint = await page.evaluate(() => (document.querySelector('#hud .hint') || {}).textContent || '');
    check('car hint', /RT/.test(hint) && /LT/.test(hint) && /^Menu /.test(hint), hint);
    check('page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}

// ---------------------------------------------------------------- 2. the menus (English, then Arabic)
for (const [lang, tag] of [['en-GB', 'en'], ['ar', 'ar']]) {
    if (!part(tag)) continue;
    const { page, ctx } = await open(lang, 'dev&fresh&story=1&gfx=2&res=5&tod=1&nosound');
    await page.mouse.click(640, 360).catch(() => {});
    // + opens the menu; Settings > Controls with the remote's keys
    await press(page, 9, 120);
    await page.waitForFunction(() => window.SK.menuState.open, null, { polling: 200, timeout: 10000 }).catch(() => {});
    check(tag + ': + opens the menu', await page.evaluate(() => window.SK.menuState.open));
    const titles = () => page.evaluate(() => [...document.querySelectorAll('.gm-list .gm-item .l')].map(e => e.textContent));
    const mainRows = await titles();
    const iSet = mainRows.findIndex(s => /Settings|الإعدادات/.test(s));
    check(tag + ': main menu rows', iSet > 0 && !mainRows.some(s => /^Story$|^القصة$|^Phone$|^الهاتف$|^Character$|^الشخصية$/.test(s)),   // (0.10.5: Missions, Character, the city map in the phone; Story gone; Phone only without a controller)
        mainRows.join(' | '));
    // the story's jobs: the phone's Agenda (0.10.5)
    await key(page, 'Escape'); await page.waitForTimeout(300);
    await page.evaluate(() => window.SK.openAppId('agenda')); await page.waitForTimeout(500);
    const mrows = await page.evaluate(() => Array.from(document.querySelectorAll('.ph-row')).map(e => e.textContent));
    check(tag + ': Agenda (the missions)', mrows.length >= 4 && mrows.some(r => /Not yet known|غير معروفة/.test(r)), mrows.length + ' rows: ' + mrows.slice(0, 3).join(' | '));
    await page.screenshot({ path: path.join(OUT, 'missions-' + tag + '.png') });
    await page.evaluate(() => window.SK.openPhone(false)); await page.waitForTimeout(300);
    await press(page, 9, 120); await page.waitForTimeout(300);
    // Settings > Controls
    await choose(page, /Settings|الإعدادات/);
    const srows = await titles();
    check(tag + ': settings rows', srows.length === 6 && srows.some(r => /Controls|التحكم/.test(r)), srows.join(' | '));   // (0.48.0: Graphics, Controls, Audio, HUD & map, Game & content; 0.59.0 + Keyboard and mouse)
    await choose(page, /Controls|التحكم/); await page.waitForTimeout(300);
    const crow = await page.evaluate(() => document.querySelectorAll('.gm-item.ck').length);
    check(tag + ': controls screen', crow === 27,   // (0.10.0 + Phone on foot and at the wheel)
          // (0.21.1: + Kick; 0.8.2: + jump; 0.9.0: the D-pad is shortcuts: no walk / steer rows, + Focus and GPS; 0.9.3 + Headlights)
          crow + ' actions');
    await key(page, 'ArrowDown'); await page.waitForTimeout(300);           // Sprint
    await page.screenshot({ path: path.join(OUT, 'controls-' + tag + '.png') });
    await key(page, 'ArrowDown'); await key(page, 'ArrowDown'); await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, 'controls-kick-' + tag + '.png') }); await key(page, 'ArrowUp'); await key(page, 'ArrowUp'); await page.waitForTimeout(200);
    await key(page, 'Enter'); await page.waitForTimeout(500);                // the button panel
    const tiles = await page.evaluate(() => document.querySelectorAll('.pk-tile').length);
    check(tag + ': button panel', tiles === 16, tiles + ' buttons');
    await key(page, 'ArrowUp', 2); await key(page, tag === 'ar' ? 'ArrowLeft' : 'ArrowRight'); await page.waitForTimeout(250);   // from L3 up to B, then X (the panel is mirrored in Arabic)
    await page.screenshot({ path: path.join(OUT, 'controls-pick-' + tag + '.png') });
    await key(page, 'Enter'); await page.waitForTimeout(400);
    const b = await page.evaluate(() => [Array.from(window.SK.ctl.b[0]), MyPC.load('pad', null)]);
    check(tag + ': sprint on X', b[0][1] === 2 && b[0][17] === 10 && b[0][12] === 1 && b[1] && b[1].f[1] === 2, 'foot ' + b[0].join(',') + ' (saved ' + (b[1] ? b[1].f.join(',') : 'nothing') + ')');
    await page.screenshot({ path: path.join(OUT, 'controls-after-' + tag + '.png') });
    if (tag === 'en') {
        // in play X now sprints and B (the jump since 0.21.1) does not
        await key(page, 'Escape'); await key(page, 'Escape'); await press(page, 9, 120);
        await page.waitForFunction(() => !window.SK.menuState.open, null, { polling: 200, timeout: 5000 }).catch(() => {});
        await axes(page, [0, -1, 0, 0]); await page.evaluate(() => window.__press(2, true)); await page.waitForTimeout(1800); await page.waitForFunction(() => window.SK.player.speed > 6, null, { polling: 200, timeout: 10000 }).catch(() => {});   // (slow frames: up to 10 s for the sprint)
        const sx = (await st(page)).sp; await page.evaluate(() => window.__press(2, false));
        await page.evaluate(() => window.__press(1, true)); await page.waitForTimeout(1500);
        const sb = (await st(page)).sp; await page.evaluate(() => window.__press(1, false)); await axes(page, [0, 0, 0, 0]);
        check('X sprints, B does not', sx > 6 && sb < 4, 'X ' + sx.toFixed(2) + ' m/s, B ' + sb.toFixed(2) + ' m/s');
        const hint = await page.evaluate(() => (document.querySelector('#hud .hint') || {}).textContent || '');
        check('foot hint follows', /X\sSprint/.test(hint), hint);
        // 0.9.0: the D-pad does not walk: shortcuts (owner). 0.51.0, his mapping: ▲ the phone, ▼ the GPS; Focus on R3
        await page.evaluate(() => window.__press(12, true)); await page.waitForTimeout(1200);
        const dsp = (await st(page)).sp; await page.evaluate(() => window.__press(12, false)); await page.waitForTimeout(300);
        const ph = await page.evaluate(() => { const e = document.querySelector('.ph-row, .ph-app, [class^=ph-]'); return !!e && !!e.getClientRects().length; });
        await page.evaluate(() => window.SK.openPhone(false)); await page.waitForTimeout(600);
        await press(page, 11, 250); const fo = await page.evaluate(() => window.SK.focus.on);
        if (fo) await press(page, 11, 250);
        const tr0 = await page.evaluate(() => window.SK.story.track);
        await page.evaluate(() => window.__press(13, true)); await page.waitForTimeout(250); await page.evaluate(() => window.__press(13, false)); await page.waitForTimeout(300);
        const tr1 = await page.evaluate(() => window.SK.story.track);
        await page.evaluate(() => window.__press(13, true)); await page.waitForTimeout(250); await page.evaluate(() => window.__press(13, false)); await page.waitForTimeout(300);
        const tr2 = await page.evaluate(() => window.SK.story.track);
        check('D-pad: shortcuts, no walking', dsp < 0.5 && ph && fo && tr1 === !tr0 && tr2 === tr0, 'speed on ▲ ' + dsp.toFixed(2) + ' m/s, phone on ▲ ' + ph + ', Focus on R3 ' + fo + ', GPS ' + tr0 + ' -> ' + tr1 + ' -> ' + tr2);
        // the GPS from the phone's Agenda: the next job on it (0.10.5)
        await page.evaluate(() => { const K = window.SK; K.openAppId('agenda'); for (let k = 0; k < 3; k++) K.phoneInput('up'); K.phoneInput('confirm'); }); await page.waitForTimeout(500);
        await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(800);
        const ag = await page.evaluate(() => ({ on: window.SK.nav.on, k: window.SK.nav.kind, n: window.SK.nav.name, rn: window.SK.nav.rn }));
        await page.evaluate(() => window.SK.openPhone(false)); await page.waitForTimeout(3500);
        const rn1 = await page.evaluate(() => window.SK.nav.rn);
        check('GPS to the next mission (Agenda)', ag.on && ag.k === 'mission' && rn1 > 1, JSON.stringify(ag) + ', route ' + rn1 + ' points');
        await page.screenshot({ path: path.join(OUT, 'gps-' + tag + '.png') });
        // the defaults come back
        await press(page, 9, 120); await choose(page, /^Settings/); await choose(page, /^Controls/);
        await key(page, 'ArrowUp'); await key(page, 'Enter'); await key(page, 'Enter'); await page.waitForTimeout(300);     // (the last row: Reset controls; 0.48.0: a second OK)
        const d = await page.evaluate(() => Array.from(window.SK.ctl.b[0]).join(','));
        check('default buttons', d === '0,10,3,6,7,14,15,8,-1,-1,-1,-1,1,11,13,12,-1,2', d);   // (0.51.0: the owner's mapping)
    }
    check(tag + ': page errors', !page.errors.length, page.errors.slice(0, 3).join(' | '));
    await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
