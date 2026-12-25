// (0.16.11, todo item 5: "drivers who honk, queue and give way"): people cross the streets (at the kerb first, then over) and the
// drivers stop for them; cars queue round a corner without driving into each other; they give way at junctions without lights;
// the horn: when he blocks a car, never in a queue at a red light nor for someone crossing. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/drivers.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=3&tod=0&weather=clear&nosound&opt=people:4`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.talk.first = 1e9; K.world.noTraffic = false; K.crowd.crossP = 0.7; K.crowd.rush = true;
    const M = K.world.cars.moving, L = K.crowd.list;
    window.__D = { samples: 0, peds: 0, crossed: 0, waitKerb: 0, passed: 0, closePass: 0, overlap: 0, ov: [], yields: 0, whyHonk: [0, 0, 0, 0, 0, 0, 0], queueAround: 0, shot: false };
    const was = new Map();
    window.__iv = setInterval(() => { const D = window.__D, p = K.player; D.samples++;
        for (const P of L) { if (!P.on) continue; const w = was.get(P) || 0; if (w === 2 && P.crs === 0) D.crossed++; if (P.crs === 1) D.waitKerb++; was.set(P, P.crs); }
        D.peds += K.world.pedN;
        for (let q = 0; q < K.world.pedN; q++) { const px = K.world.peds[q * 2], pz = K.world.peds[q * 2 + 1];
            for (const m of M) { if (m.far) continue; const hx = Math.sin(m.h), hz = Math.cos(m.h), rx = px - m.x, rz = pz - m.z, a = rx * hx + rz * hz, s = Math.abs(rx * hz - rz * hx);
                if (a > 0 && a < 3.5 && s < 1.6 && m.v > 3) D.closePass++; if (a > 0 && a < 12 && s < 2.2 && m.v < 0.5) D.passed++; } }
        for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.far || Math.hypot(m.x - p.x, m.z - p.z) > 200) continue;
            if (m.why === 5) D.yields++; if (m.honk) D.whyHonk[m.why]++;
            for (let j = i + 1; j < M.length; j++) { const o = M[j]; if (o.far) continue; const d = Math.hypot(o.x - m.x, o.z - m.z);
                const fx = Math.sin(m.h), fz = Math.cos(m.h), rx = o.x - m.x, rz = o.z - m.z, al = Math.abs(rx * fx + rz * fz), ac = Math.abs(rx * fz - rz * fx);   // (in m's frame: bodies overlapping, not cars side by side in two lanes)
                if (al < (m.hl + o.hl) * 0.55 && ac < 1.3 && m.si !== 4 && m.si !== 5 && o.si !== 4 && o.si !== 5 && (m.v > 1 || o.v > 1)) { D.overlap++; if (D.ov.length < 6 && !D.ov.some(e => e.k === i * 100 + j)) D.ov.push({ k: i * 100 + j, d: +d.toFixed(1), al: +al.toFixed(1), ac: +ac.toFixed(1), a: m.why, b: o.why, same: m.road === o.road, sameDir: m.dir === o.dir, va: +m.v.toFixed(1), vb: +o.v.toFixed(1), jdA: +m.jd.toFixed(1), ldA: +m.ld.toFixed(1), jdB: +o.jd.toFixed(1), ldB: +o.ld.toFixed(1), nxAB: m.nx === o.road, nxBA: o.nx === m.road, oneA: !!m.road.one, oneB: !!o.road.one, hwA: m.road.hw, hwB: o.road.hw, dh: +Math.abs(Math.atan2(Math.sin(m.h - o.h), Math.cos(m.h - o.h))).toFixed(2), ylA: +m.yT.toFixed(1), yGoB: o.yGo }); } } }
    }, 100); });
// he walks Boulevard Pasteur's way for a while (crossings at its lights and the side streets)
for (let k = 0; k < 6; k++) {
    await page.waitForTimeout(15000);
    if (!(await page.evaluate(() => window.__D.shot))) {          // (a picture of a car stopped for someone crossing)
        const got = await page.evaluate(() => { const K = window.SK; for (let q = 0; q < K.world.pedN; q++) { const px = K.world.peds[q * 2], pz = K.world.peds[q * 2 + 1];
            for (const m of K.world.cars.moving) { if (m.far || m.why !== 4 || Math.hypot(m.x - px, m.z - pz) > 14) continue; window.__D.shot = true; return [px, pz, m.x, m.z]; } } return null; });
        if (got) { await page.evaluate(([px, pz, mx, mz]) => { const K = window.SK, h = Math.atan2(px - mx, pz - mz), d = Math.hypot(px - mx, pz - mz) + 7; K.walkTo(px - Math.sin(h) * d + Math.cos(h) * 1.2, pz - Math.cos(h) * d - Math.sin(h) * 1.2, h); }, got); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, '01-crossing.png') }); continue; }
    }
    await page.evaluate(() => { const K = window.SK, p = K.player; K.walkTo(p.x + Math.sin(p.h) * 40, p.z + Math.cos(p.h) * 40, p.h); });
}
// the horn: he stands in a car's lane in front of it (up to four cars: one that turns off before it reaches him says nothing)
const honk = await page.evaluate(async () => { const K = window.SK, p = K.player, M = K.world.cars.moving, seen = new Set(); let r = { none: true };
    for (let go = 0; go < 4; go++) {
        let best = null, bd = 1e9; for (const m of M) { if (m.far || m.v < 3 || m.si === 4 || m.si === 5 || seen.has(m)) continue; const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd) { bd = d; best = m; } }
        if (!best) { await new Promise(q => setTimeout(q, 1500)); continue; } seen.add(best);
        const hx = Math.sin(best.h), hz = Math.cos(best.h); K.walkTo(best.x + hx * 22, best.z + hz * 22, best.h + Math.PI);
        const t0 = K.world.time; let stopped = false, honked = false;
        while (K.world.time - t0 < 14 && !honked) { await new Promise(q => setTimeout(q, 100)); if (best.v < 0.6) stopped = true; if (best.honk && stopped) honked = true; }
        r = { stopped, honked, why: best.why, t: +(K.world.time - t0).toFixed(1), car: go + 1 }; if (stopped && honked) break;
    }
    return r;
});
await page.screenshot({ path: path.join(OUT, '02-honk.png') });
const D = await page.evaluate(() => { clearInterval(window.__iv); const D = window.__D; return D; });
console.log('      ' + JSON.stringify(D)); console.log('      honk ' + JSON.stringify(honk));
check('people cross the streets', D.crossed >= 3, D.crossed + ' crossings finished, ' + D.waitKerb + ' samples at the kerb');
check('cars stop for them', D.passed > 0 && D.closePass <= 2, D.passed + ' samples stopped before someone crossing, ' + D.closePass + ' driving by within 3.5 m');
check('no car drives into another', D.ov.length <= 2, D.ov.length + ' pairs (' + D.overlap + ' samples; 0.16.10: 15) of two cars overlapping ' + JSON.stringify(D.ov));
check('cars give way at junctions', D.yields > 0, D.yields + ' samples giving way');
check('he blocks a car: it stops, honks', honk.stopped && honk.honked, JSON.stringify(honk));
check('no horn at a red light / crossing', D.whyHonk[2] + D.whyHonk[4] + D.whyHonk[6] === 0, 'honks by reason ' + JSON.stringify(D.whyHonk));
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
