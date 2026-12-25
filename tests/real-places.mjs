// (step 8 of docs/XBOX_TV_PLAN.md) the popular places as in real life, group by group: the landmarks are there and solid, nothing stands in a street or in a house,
// the game's own places round them still have their doors, the traffic flows, the triangles stay in the budget; pictures by day, at sunset and at night.
//   SDK=/path/to/mypc-sdk.js node tests/real-places.mjs <out folder>      (GROUP=centre; PART=solid|traffic|tris|pics; GFX=0..5; each part under a minute or so)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
// box = [x0, z0, x1, z1]; solid = points inside a landmark, push = [x, z, metres] of one that is solid without being a building, free = points that must be open; at = where he stands [name, x, z, heading]; cars = where the traffic is watched
const GROUPS = {
    centre: {
        box: [-260, -230, 800, 712],
        solid: { consulate: [-146, -76], cervantes: [66, -140], bank: [469, 382], court: [452, 456], church: [410, 658] },
        free: { terrace: [0, -28], square: [-60, -36], nations: [660, 420], garden: [440, 575] },
        at: [['terrace', 3, -22, 0], ['france', -60, -36, 0], ['salaf', 121, 44, 1.2], ['corner', 262, 105, 1], ['bank', 500, 340, 0], ['nations', 735, 452, 0], ['church', 436, 580, 0]],
        cars: [['france', -60, -36], ['corner', 262, 105], ['nations', 690, 460]]
    },
    medina: {
        box: [-338, -1000, 340, -300],
        solid: { palace: [-60, -872], york: [-20, -912], mosque: [190, -576], continental: [190, -762], tower: [283.8, -811], bastion: [-305, -891], wall: [124.7, -365] },
        free: { kasbah: [-38, -880], socco: [94, -539], esplanade: [275, -690], tabor: [-272, -905], babKasbah: [-289, -879.5], babAssa: [-31, -829.5], babHaha: [-17.5, -890.5], babBahr: [-36.3, -919.6], babMarsa: [244.1, -597.6], babJdida: [-136, -642], babRahbat: [-76.1, -541.6], amreeka: [101.4, -342.7] },
        at: [['kasbah', -36, -872, 3.6], ['assa', -30, -812, 3.1], ['tabor', -274, -897, 5], ['socco', 104, -539, 4.6], ['siaghine', 30, -522, 4.9], ['marine', 170, -578, 2.2], ['port', 268, -690, 4], ['portugal', 150, -376, 2.3], ['jdida', -128, -660, 2.6]],
        cars: [['port', 338, -700], ['avenue', 352, -420]], lanes: true
    },
    gare: {
        box: [2100, 760, 2700, 1200],
        solid: { hall: [2263, 1037], hotel: [2298.5, 859.4], ibis: [2560, 930] }, free: { plaza: [2205, 975], front: [2240, 965] },
        at: [['plaza', 2205, 975, 5.2], ['avenue', 2150, 930, 0], ['ibis', 2480, 900, 1.2]], cars: [['plaza', 2190, 940]]
    },
    port: {
        box: [150, -1200, 760, -700],
        solid: { terminal: [640.6, -941.7], mosque: [417.8, -978.9], tower: [596.6, -1150.8] }, free: { quay: [520, -900], boats: [420, -860], gate: [360, -780] },
        at: [['quay', 520, -900, 0.6], ['gate', 360, -780, 0.5], ['mole', 575, -1050, 3.1]], cars: [['gate', 360, -780]]
    },
    marina: {
        box: [600, -220, 1800, 640],
        solid: { hotel: [1265, 450] }, free: { quay: [770, 40], steps: [735, 30], breakwater: [870, -30], promenade: [870, 140], corniche: [1200, 310], corniche2: [1500, 440] },
        at: [['marina', 770, 40, 0.8], ['promenade', 870, 140, 5], ['corniche', 1200, 310, 5], ['corniche2', 1500, 440, 5]], cars: [['roundabout', 790, 150], ['corniche', 1300, 380]]
    },
    marchan: {
        box: [-1400, -1270, -860, -900],
        solid: { mendoub: [-1187, -1197], palace: [-1315, -1092], cafe: [-959, -1211] }, free: { door: [-912.5, -1189], stairs: [-912.5, -1220], terrace1: [-930, -1205], terrace7: [-930, -1231], court: [-1193, -1174], garden: [-1262, -1075] },
        at: [['hafa', -930, -1205, 0], ['street', -930, -1185, 4], ['court', -1193, -1172, 0], ['garden', -1230, -1070, 4.7]], cars: [['marchan', -1180, -1105]]
    },
    iberia: {
        box: [-1000, -370, -500, 180],
        solid: { gate: [-778, -31], minaret: [-771, -69], mosque: [-710, -38], cathedral: [-570, -120] }, free: { square: [-806, -45], church: [-580, -158] },
        at: [['koweit', -862, -96, 1.4], ['square', -803, -34, 1.6], ['church', -580, -165, 0]], cars: [['koweit', -835, -78]]
    },
    malabata: {
        box: [3950, -760, 4660, 60],
        solid: { harris: [4308.1, -230.9], masjid: [4565.3, -538.8] }, free: { path: [4296, -222] },
        at: [['harris', 4270, -210, 1.2], ['masjid', 4500, -500, 1.2]], cars: []
    },
    casabarata: {
        box: [-1330, 1490, -560, 2230],
        solid: { rowA: [-970.1, 1881.9], rowB: [-960.6, 1907.9], arcades: [-809, 1815.5], mosque: [-1076.4, 1616.2], minaret: [-1103.5, 1602] }, free: { lane: [-965.4, 1894.9], park: [-1059, 1772] }, bare: true,
        at: [['souk', -965.4, 1894.9, 0.35], ['arcades', -788, 1822, 4.5], ['ibnziad', -1060, 1660, 3.6]], cars: []
    },
    makada: {
        box: [60, 2680, 620, 3230],
        solid: { hall: [379, 2901] }, free: { yard: [335, 2990] },
        at: [['hall', 335, 2990, 2.6], ['round', 106, 2972, 0.7]], cars: []
    },
    rabat: {
        box: [-3130, 3530, -2600, 3930],
        solid: { marjane: [-2945, 3780] }, free: { park: [-2850, 3700], island: [-2677.3, 3666.2] },
        at: [['marjane', -2850, 3700, 4.2], ['round', -2655, 3705, 3]], cars: []
    },
    // (step 9) the rest of the city: a spot on each of its avenues
    avenues: {
        box: [-9900, -3400, 4700, 8100], solid: {}, free: {}, cars: [],
        at: [['far', -6290, 5749, 2], ['tetouan', 1458, 2046, 3.5], ['ismail', 428, 1441, 2.2], ['beethoven', 856, 957, 2.7], ['rachid', -1266, 206, 2], ['abattoir', 2084, 2790, 1.9], ['zaraa', -1947, 2239, 1.1],
            ['idriss', 1142, 1005, 2.1], ['youssef', 566, 1180, 1.4], ['mohammed6', 3359, 243, 2.2], ['abdellah', -333, 905, 0.9], ['errachid', -937, 1096, 5.7], ['tarik', 692, 1882, 0.4], ['soulaymane', -15, 2495, 3.8],
            ['faisal', -1416, 1638, 3.9], ['quds', 1106, 3369, 0.4], ['moujahidine', -2622, 682, 5.4], ['malabata', 2758, 822, 5]]
    },
    // (0.84.0: the Atlantic side and the stadium)
    spartel: {
        box: [-10240, -1250, -10020, -860],
        solid: { fort: [-10108, -1148], tower: [-10109.4, -1156.6] }, free: { gate: [-10130.9, -1054.3], view: [-10158.5, -1057.7] },
        at: [['gate', -10136, -1040, 2.6], ['court', -10121, -1088, 2.8], ['view', -10158, -1058, 4.4]], cars: []
    },
    caves: {
        box: [-11610, 2170, -11350, 2470],
        solid: { rock: [-11529, 2331.7], jamb: [-11523.5, 2330.9], jamb2: [-11527.4, 2332.8], south: [-11545, 2327.9] }, free: { square: [-11490, 2278], terrace: [-11497, 2310], hall: [-11529, 2323.6], passage: [-11525, 2333.2], hall2: [-11508, 2344.4] },      // (0.85.0: the second hall)
        at: [['square', -11486, 2274, 3.6], ['terrace', -11497, 2306, 0], ['hall', -11524, 2322.4, 4.7], ['hall2', -11519.6, 2338.6, 1.1]], cars: []
    },
    // (0.85.0) the roundabouts' islands and their fountains
    isles: {
        box: [-742, 316, -656, 400],
        solid: { ktiouet: [-699.3, 357.6], long: [739.2, 325.6] }, push: { france: [-92.6, -29.8, 2.4] }, bare: true, free: { tiles: [-691.9, 360.7], lawn: [-699.3, 374], island: [-282, 1467] },
        at: [['ktiouet', -680, 372, 4.2], ['long', 752, 340, 3.9], ['france', -80, -22, 4.2], ['errachid', -262, 1490, 3.9]], cars: [['ktiouet', -668, 380]]
    },
    perdicaris: {
        box: [-6040, -1330, -5935, -1215],
        solid: { villa: [-5990, -1274] }, free: { forecourt: [-5990, -1246] },
        at: [['front', -5990, -1240, 3.1], ['drive', -5945, -1205, 4]], cars: []
    },
    achakar: {
        box: [-11130, 1130, -11000, 1340],
        solid: {}, free: { camels: [-11072, 1153], beach: [-11110, 1200] },
        at: [['camels', -11052, 1166, 1], ['bank', -11095, 1200, 0.5]], cars: []
    },
    stade: {
        box: [-4345, 4205, -4010, 4560],
        solid: { stands: [-4184, 4530] }, free: { gate: [-4184, 4227] }, bare: true,
        at: [['south', -4184, 4580, 3.1], ['north', -4184, 4205, 0]], cars: []
    }
};
const Q = GROUPS[process.env.GROUP || 'centre'], PART = (process.env.PART || 'solid,traffic,tris,pics').split(','), GFX = process.env.GFX || 0;
if (!Q || PART.some(p => !['solid', 'traffic', 'tris', 'pics'].includes(p))) { console.log('FAIL  no such group or part'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = process.env.GAMEJS && u === '/dist/game.js' ? process.env.GAMEJS : process.env.CITY && u.startsWith('/assets/city/') ? path.join(process.env.CITY, u.slice(13)) : path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' })).newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
let fails = 0; const check = (n, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (info ? '  ' + info : '')); if (!ok) fails++; };
const open = async (tod, gfx, whole) => { await page.goto(`http://localhost:${server.address().port}/index.html?dev&nostory&fresh&gfx=${gfx === undefined ? GFX : gfx}&res=1280&tod=${tod}&weather=clear&nosound${whole ? '&nodesync' : ''}`);   // (nodesync: an ordinary canvas, so a picture is never a half-drawn frame)
    await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 500, timeout: 120000 }); await page.evaluate(() => { if (window.SK.cop) window.SK.cop.nextT = 9999; }); };
const settle = async () => { await page.waitForTimeout(500); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 200, timeout: 60000 }).catch(() => {}); await page.waitForTimeout(600); };
const go = async (x, z, h) => { await page.evaluate(([x, z, h]) => window.SK.walkTo(x, z, h || 0), [x, z, h]); await settle(); };
if (PART.includes('solid')) {
    await open(0); const bad = { things: new Set(), lots: new Set(), shops: new Set(), lanes: new Set() }, marks = {}, free = {}; let n = 0;
    for (const [, x, z, h] of Q.at) { await go(x, z, h);
        const r = await page.evaluate(([B, solid, free, lanes]) => { const K = window.SK, g = K.geo, P = K.player, o = { s: {}, f: {} }, near = (x, z) => Math.hypot(x - P.x, z - P.z) < 170;
            for (const k in solid) if (near(...solid[k])) o.s[k] = !!g.insideLot(...solid[k]); for (const k in free) if (near(...free[k])) o.f[k] = !g.insideLot(...free[k]);
            const T = K.things.filter(q => q[1] > B[0] && q[1] < B[2] && q[2] > B[1] && q[2] < B[3]), nm = q => q[0] + ' ' + q[1].toFixed(0) + ',' + q[2].toFixed(0);
            // (for each that is wrong: the nearest spot a metre clear of streets and houses)
            const clear = (x, z, m) => ![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([a, c]) => g.onStreet(x + a, z + c, 0) || g.insideLot(x + a, z + c)), to = q => { for (let r = 0.5; r < 14; r += 0.5) for (let a = 0; a < 6.28; a += 0.26) { const x = q[1] + Math.cos(a) * r, z = q[2] + Math.sin(a) * r; if (clear(x, z, 0.9)) return nm(q) + ' -> ' + x.toFixed(1) + ',' + z.toFixed(1); } return nm(q); };
            o.n = T.length; o.street = T.filter(q => near(q[1], q[2]) && g.onStreet(q[1], q[2], 0)).map(to); o.inLot = T.filter(q => q[0] !== 'i' && near(q[1], q[2]) && g.insideLot(q[1], q[2])).map(to);   // (i: the small fountain, whose basin is that lot)
            o.shops = K.shopList.filter(S => near(S.x, S.z) && g.insideLot(S.px === undefined || S.kind === 'parking' ? S.x : S.px, S.pz === undefined || S.kind === 'parking' ? S.z : S.pz)).map(S => S.id + ' ' + Math.round(S.x) + ',' + Math.round(S.z));
            // (a wall or a gate's pier in a lane: along its middle, and half a metre to each side)
            o.lanes = []; if (lanes) for (const r of g.roadsNear(P.x, P.z, [])) { const p = r.p; for (let k = 3; k < p.length; k += 3) { const ax = p[k - 3], az = p[k - 1], w = Math.hypot(p[k] - ax, p[k + 2] - az) || 1, tx = (p[k] - ax) / w, tz = (p[k + 2] - az) / w;
                for (let s = 0.5; s < w; s += 1) { const x = ax + tx * s, z = az + tz * s; if (x < B[0] || x > B[2] || z < B[1] || z > B[3] || !near(x, z)) continue; if ([0, 0.5, -0.5].some(d => g.insideLot(x - tz * d, z + tx * d))) o.lanes.push((r.name || 'lane') + ' ' + x.toFixed(0) + ',' + z.toFixed(0)); } } }
            return o; }, [Q.box, Q.solid, Q.free, !!Q.lanes]);
        Object.assign(marks, r.s); Object.assign(free, r.f); n = Math.max(n, r.n); r.street.forEach(q => bad.things.add(q)); r.inLot.forEach(q => bad.lots.add(q)); r.shops.forEach(q => bad.shops.add(q)); r.lanes.forEach(q => bad.lanes.add(q)); }
    // (set down near its middle and walking he is pushed out of it, that many metres)
    for (const k in Q.push || {}) { const [x, z, r] = Q.push[k]; await go(x + 0.6, z, 0); await page.waitForTimeout(900); const d = await page.evaluate(([x, z]) => Math.hypot(window.SK.player.x - x, window.SK.player.z - z), [x, z]); marks[k] = d > r; if (d <= r) console.log('     ' + k + ': he stands ' + d.toFixed(1) + ' m from its middle'); }
    check('the landmarks are solid', Object.keys(Q.push || {}).every(k => marks[k]) && Object.keys(Q.solid).every(k => marks[k]), JSON.stringify(marks)); check('the open places are open', Object.keys(Q.free).every(k => free[k]), JSON.stringify(free));
    check('nothing stands in a street', (n > 0 || Q.bare) && !bad.things.size, n + ' things; ' + [...bad.things].join(' | ')); check('nothing stands in a house', !bad.lots.size, [...bad.lots].join(' | ')); if (Q.lanes) check('no wall stands in a lane', !bad.lanes.size, [...bad.lanes].slice(0, 40).join(' | ')); check('the game\'s places stand free', !bad.shops.size, [...bad.shops].join(' | '));
}
if (PART.includes('traffic')) {
    await open(0);
    for (const [name, X, Z] of Q.cars) { await go(X, Z, 0);
        // (0.83.0: he waits on the pavement: in the lane, the first car stops for him and honks, as it should)
        const off = await page.evaluate(([X, Z]) => { const g = window.SK.geo; for (let r = 0; r < 20; r += 1) for (let a = 0; a < 6.28; a += 0.4) { const x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; if (!g.onStreet(x, z, 1) && !g.insideLot(x, z)) return [x, z]; } return [X, Z]; }, [X, Z]); await go(off[0], off[1], 0);
        const r = await page.evaluate(async ([X, Z, S]) => { const K = window.SK, still = new Map(); for (const m of K.world.cars.moving) { m.x = m.z = 1e9; m.far = true; m.road = null; }
            let near = 0, worst = 0, who = ''; const all = new Set(), t0 = performance.now(); while (performance.now() - t0 < S * 1000) { await new Promise(r => setTimeout(r, 500));
                let n = 0; for (const m of K.world.cars.moving) { const x = m.x, z = m.z; if (Math.hypot(x - X, z - Z) > 120) { still.delete(m); continue; } n++; all.add(m);
                    const e = still.get(m); if (!e || Math.hypot(e[0] - x, e[1] - z) > 1) still.set(m, [x, z, performance.now()]); else { const t = (performance.now() - e[2]) / 1000; if (t > worst) { worst = t; who = `${x.toFixed(0)},${z.toFixed(0)} why ${m.why}`; } } } near = Math.max(near, n); }
            return { near, all: all.size, worst: +worst.toFixed(1), who }; }, [X, Z, +process.env.SECS || 50]);
        check('the traffic flows: ' + name, r.near > 0 && r.worst < 40, JSON.stringify(r)); }
}
// what a frame draws, looking round (the TV: about 140 thousand triangles a frame at 30, 70 at 60; the centre in 0.79.0, measured the same way: Detailed 149k on average, 203k at most, Light 55k and 70k)
if (PART.includes('tris')) for (const [gfx, name, top] of [[0, 'Detailed', 200000], [2, 'Light', 95000]]) {
    await open(0, gfx); let sum = 0, n = 0, max = 0, where = '';
    for (const [k, x, z] of Q.at) for (const h of [0, 2.1, 4.2]) { await page.evaluate(([x, z, h]) => window.SK.walkTo(x, z, h), [x, z, h]); if (!h) await settle(); else await page.waitForTimeout(700); const t = await page.evaluate(() => window.SK.stats.tris); sum += t; n++; if (t > max) { max = t; where = k + ' ' + h; } }
    check('triangles, ' + name, n > 0 && max < top && sum / n < top * 0.75, `average ${Math.round(sum / n / 1000)}k, most ${Math.round(max / 1000)}k at ${where}`);
}
// a picture of one whole frame: the next frame is held back and the chip given time to finish this one (a screenshot in the middle of a frame shows no sky, no ground, no player)
const still = async (file) => { await page.evaluate(() => new Promise(r => { const W = window; W.__raf = W.requestAnimationFrame; W.__held = []; W.requestAnimationFrame = f => { W.__held.push(f); return 0; }; setTimeout(r, 500); })); await page.screenshot({ path: file }); await page.evaluate(() => { const W = window, h = W.__held; W.requestAnimationFrame = W.__raf; for (const f of h) W.requestAnimationFrame(f); return h.length; }); };
if (PART.includes('pics')) for (const tod of (process.env.TODS || '0,1,2').split(',')) { await open(tod, undefined, true); for (const [n, x, z, h] of Q.at) { await go(x, z, h); await page.waitForFunction(() => { if (window.SK.LOAD.on) return false; const e = document.getElementById('ldc'); if (!e) return true; const s = getComputedStyle(e); return s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.02; }, null, { polling: 200, timeout: 40000 }).catch(() => {}); await page.waitForTimeout(300); await still(path.join(OUT, `${n}_${tod}.png`)); } }
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
