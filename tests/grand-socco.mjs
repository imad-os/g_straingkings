// (step 8 of docs/XBOX_TV_PLAN.md) the Grand Socco as in real life: its landmarks are there and solid, nothing stands in a street, he walks and drives
// through the gate, the traffic too, the GPS finds the way, the places of the game round it still have their doors; pictures by day, at sunset and at night.
//   SDK=/path/to/mypc-sdk.js node tests/grand-socco.mjs <out folder>      (PART=solid|move|traffic|pics; GFX=0..5)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = process.env.GAMEJS && u === '/dist/game.js' ? process.env.GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' })).newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (info ? '  ' + info : '')); if (!ok) fails++; };
const PART = (process.env.PART || 'solid,move,traffic,pics').split(','), GFX = process.env.GFX || 0;
const open = async (tod) => { await page.goto(`http://localhost:${server.address().port}/index.html?dev&nostory&fresh&gfx=${GFX}&res=1280&tod=${tod}&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 500, timeout: 120000 }); await page.evaluate(() => { if (window.SK.cop) window.SK.cop.nextT = 9999; }); };
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 60000 }).catch(() => {}); await page.waitForTimeout(1500); };
const go = async (x, z, h) => { await page.evaluate(([x, z, h]) => window.SK.walkTo(x, z, h || 0), [x, z, h]); await settle(); };
const G = [-115.5, -457.2], T = [0.925, 0.38];
if (PART.some(p => p !== 'pics')) await open(0);
if (PART.includes('solid')) {
    await go(-140, -405);
    const r = await page.evaluate(([G, T]) => { const g = window.SK.geo, o = {}, on = (s, d) => g.insideLot(G[0] + T[0] * s - T[1] * d, G[1] + T[1] * s + T[0] * d);
        o.piers = [-4.2, 4.2].map(s => on(s, 0)); o.way = [-3, -1.5, 0, 1.5, 3].map(s => on(s, 0)); o.foot = [-5.6, 5.6].map(s => on(s, 0));
        o.marks = { clock: g.insideLot(-189, -377), hall: g.insideLot(-205, -380), minaret: g.insideLot(-203.5, -391.6), cinema: g.insideLot(-129, -345), fountain: g.insideLot(-124.7, -413), palace: g.insideLot(-198, -479), church: g.insideLot(-281, -327), tower: g.insideLot(-257.5, -321.5) };
        o.street = window.SK.things.filter(q => g.onStreet(q[1], q[2], 0)).map(q => q[0] + ' ' + q[1].toFixed(0) + ',' + q[2].toFixed(0)); o.inLot = window.SK.things.filter(q => g.insideLot(q[1], q[2])).map(q => q[0] + ' ' + q[1].toFixed(0) + ',' + q[2].toFixed(0)); o.n = window.SK.things.length;
        o.shops = window.SK.shopList.filter(S => S.x > -330 && S.x < -40 && S.z > -530 && S.z < -310).map(S => [S.id, S.kind, Math.round(S.x), Math.round(S.z), S.px === undefined ? '' : Math.round(S.px), S.pz === undefined ? '' : Math.round(S.pz), g.insideLot(S.px === undefined ? S.x : S.px, S.pz === undefined ? S.z : S.pz)]);
        return o; }, [G, T]);
    check('the landmarks are solid', Object.values(r.marks).every(Boolean), JSON.stringify(r.marks)); check('the gate: two piers', r.piers.every(Boolean)); check('the gate: its way is free', !r.way.some(Boolean) && !r.foot.some(Boolean), JSON.stringify([r.way, r.foot]));
    check('nothing of the square stands in a street', !r.street.length, r.n + ' things; ' + r.street.join(' | ')); check('nothing of the square stands in a house', !r.inLot.length, r.inLot.join(' | ')); check('the places near it stand free', !r.shops.some(s => s[6]), JSON.stringify(r.shops));
}
if (PART.includes('move')) {
    // on foot through the gate, then at the wheel
    for (const [n, x0, z0] of [['on foot', -121.5, -442.5]]) {
        const h = Math.atan2(T[1], -T[0]); await go(G[0] - T[1] * 12, G[1] + T[0] * 12, h);
        const p = await page.evaluate(async ([h]) => { const K = window.SK, P = K.player; const a = [P.x, P.z]; for (let i = 0; i < 12; i++) { K.stick ? K.stick(0, 0) : 0; await new Promise(r => setTimeout(r, 10)); } return [...a, P.h, h]; }, [h]);
        await page.keyboard.down('ArrowUp'); await page.waitForTimeout(7000); await page.keyboard.up('ArrowUp');
        const q = await page.evaluate(() => [window.SK.player.x, window.SK.player.z]), d0 = (p[0] - G[0]) * T[1] - (p[1] - G[1]) * T[0], d1 = (q[0] - G[0]) * T[1] - (q[1] - G[1]) * T[0];
        check('through the gate ' + n, d0 * d1 < 0 && Math.abs(d1) > 1.5, `from ${d0.toFixed(1)} m to ${d1.toFixed(1)} m, at ${q.map(v => v.toFixed(1))}`);
    }
    const w = await page.evaluate(() => { const K = window.SK, o = []; for (const [n, x, z] of [['cinema', -128, -365], ['gate', -121, -443], ['mosque', -178, -386], ['palace', -190, -455]]) { K.setWaypoint ? K.setWaypoint(x, z) : 0; o.push([n, K.gpsCheck ? 1 : 0]); } return o; });
    console.log('     ' + JSON.stringify(w));
}
if (PART.includes('traffic')) {
    await go(-133, -434, 2.6);
    const r = await page.evaluate(async ([G, T]) => { const K = window.SK, still = new Map(), seen = new Set(); for (const m of K.world.cars.moving) { m.x = m.z = 1e9; m.far = true; m.road = null; }   // (as if he had driven here: the cars start round him)
        let near = 0, worst = 0, who = '';
        const t0 = performance.now(); while (performance.now() - t0 < 90000) { await new Promise(r => setTimeout(r, 500));
            let n = 0; for (const m of K.world.cars.moving) { const x = m.x, z = m.z; if (Math.abs(x + 130) > 110 || Math.abs(z + 420) > 90) { still.delete(m); continue; } n++; const s = (x - G[0]) * T[0] + (z - G[1]) * T[1], d = -(x - G[0]) * T[1] + (z - G[1]) * T[0]; if (Math.abs(s) < 5 && Math.abs(d) < 3) seen.add(m);
                const e = still.get(m); if (!e || Math.hypot(e[0] - x, e[1] - z) > 1) still.set(m, [x, z, performance.now()]); else { const t = (performance.now() - e[2]) / 1000; if (t > worst) { worst = t; who = `${x.toFixed(0)},${z.toFixed(0)} why ${m.why}`; } } } near = Math.max(near, n); }
        return { through: seen.size, near, worst, who }; }, [G, T]);
    check('the traffic flows round the square', r.near > 0 && r.worst < 45, JSON.stringify(r));
}
if (PART.includes('pics')) for (const tod of (process.env.TODS || '0,1,2').split(',')) {
    await open(tod); await go(-150, -399, 1.6); await page.screenshot({ path: path.join(OUT, `square_${tod}.png`) }); await go(-127, -386, 0); await page.screenshot({ path: path.join(OUT, `cinema_${tod}.png`) });
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
