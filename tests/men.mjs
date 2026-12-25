// (0.88.0) his men (src/sim/men.js): only after the story's second ending; asked on the phone they come round a corner, two of them, armed; they fight who fights him, get up again when knocked down,
// ride along in his car, wait at the door of a house, and go home when he says so.   SDK=... node tests/men.mjs <out folder>
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js'), GAMEJS = process.env.GAMEJS;
const FAKE = `(() => { const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad; window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] }); })();`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = GAMEJS && u === '/dist/game.js' ? GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + ' ' + (info || '')); if (!ok) fails++; };
const browser = await chromium.launch({ executablePath: process.env.PWCHROME, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errors = [];
await page.addInitScript(FAKE); await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' })); page.on('pageerror', e => errors.push(e.message));
const ONLY = (process.env.PART || 'all').split(','), part = (n) => ONLY.includes(n);
const until = (fn, ms, a) => page.waitForFunction(fn, a, { polling: 60, timeout: ms }).then(() => true).catch(() => false);
const open = async (gfx, tod) => { await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&arms&gfx=${gfx}&res=1280&tod=${tod}&weather=clear&nosound&nodesync`); await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 500, timeout: 60000 }); };
const settle = async () => { await page.waitForTimeout(500); await until(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), 40000); await page.waitForTimeout(400); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const S = () => page.evaluate(() => { const K = window.SK, M = K.men, p = K.player; return { st: M.st, rest: Math.round(M.rest), L: M.L.map(A => A && A.on ? { d: +Math.hypot(A.x - (K.drive.on ? K.drive.veh.px : p.x), A.z - (K.drive.on ? K.drive.veh.pz : p.z)).toFixed(1), w: A.w, hp: Math.round(A.P.hp), car: A.inCar, hold: A.hold, bro: A.bro } : null), th: (K.wu.th.men || []).map(m => m.k) }; });
await open(1, +(process.env.TOD || 0)); await page.evaluate(() => window.SK.walkTo(1090, 560, 0)); await settle();
check('before that ending nobody can be called', await page.evaluate(() => !window.SK.menOffer() && !window.SK.askMen() && !window.SK.wu.th.men));
await page.evaluate(() => { window.SK.game.ending = 'stay'; }); await until(() => !!window.SK.wu.th.men, 8000); let s = await S();
check('after it they write to him', s.th.join() === 'mn_hi', s.th.join());
await page.evaluate(() => window.SK.openAppId('msg')); await page.waitForTimeout(900); await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700); await shot('1_thread');
await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(300); s = await S(); check('the phone\'s row calls them', s.st === 'ask' && s.th.includes('mn_ask'), s.st + ' ' + s.th.join());
await page.evaluate(() => window.SK.openPhone(false)); check('they answer and come', await until(() => window.SK.men.st === 'with', 60000)); s = await S(); console.log('     ' + JSON.stringify(s.L));
check('two, one with a pistol, one with an SMG, from out of sight', s.L.every(q => q && q.d > 18) && s.L.map(q => q.w).join() === '2,3');
check('at his side', await until(() => window.SK.men.L.every(A => A && A.on && Math.hypot(A.x - window.SK.player.x, A.z - window.SK.player.z) < 6), 45000), JSON.stringify((await S()).L)); await page.waitForTimeout(1500); await shot('2_at_his_side');
await page.evaluate(() => { const K = window.SK, h = K.player.h; window.__e = []; for (let i = 0; i < 3; i++) { const A = K.spawnAgent(1, 2, K.player.x + Math.sin(h) * 17 + i * 2 - 2, K.player.z + Math.cos(h) * 17, h + 3.14); A.tag = 'keep'; K.setHostile(A, true); window.__e.push(A); } K.player.hp = 9000; });
await page.waitForTimeout(2500); await shot('3_the_fight'); check('they win a fight against three without his help', await until(() => window.__e.every(A => A.P.hp <= 0 || !A.on), 60000), await page.evaluate(() => window.__e.map(A => Math.round(A.P.hp)).join()));
await page.evaluate(() => { const A = window.SK.men.L[0]; A.P.hp = 0.5; }); check('one knocked down gets up again', await until(() => window.SK.men.L[0] && window.SK.men.L[0].P.hp > 60, 40000));
await page.evaluate(() => { const K = window.SK; K.walkTo(K.player.x, K.player.z, 0); K.driveIn(K.player.x + 3, K.player.z, 0, 'sedan', [0.2, 0.3, 0.5]); }); check('they get into his car', await until(() => window.SK.men.L.every(A => A && A.inCar), 40000), JSON.stringify((await S()).L)); await page.waitForTimeout(800); await shot('4_in_the_car');
await page.evaluate(() => window.SK.getOut()); check('and out with him', await until(() => window.SK.men.L.every(A => A && A.on && !A.inCar), 15000)); await page.waitForTimeout(1200); await shot('5_out_again');
await page.evaluate(() => window.SK.menHome()); s = await S(); check('sent home: they go, and rest', !s.st && s.rest > 50 && s.th.includes('mn_byeR') && !(await page.evaluate(() => window.SK.menOffer())), s.rest + ' s ' + s.th.join()); await page.waitForTimeout(2500); await shot('6_going_home');
check('later they can be called again', await page.evaluate(async () => { window.SK.men.rest = 0.2; await new Promise(r => setTimeout(r, 900)); return window.SK.menOffer(); }));
await page.evaluate(() => { window.SK.askMen(); }); await until(() => window.SK.men.st === 'with', 60000); await page.evaluate(() => { window.SK.game.arrests++; }); await page.waitForTimeout(400); s = await S(); check('he is arrested: they are gone', !s.st && s.th[s.th.length - 1] === 'mn_lost', s.th.join());
await page.evaluate(() => { window.SK.game.ending = 'leave'; }); check('not for the one who left', !(await page.evaluate(() => { window.SK.men.rest = 0; return window.SK.menOffer(); })));
check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
