// bug (owner 2026-12-02: "NPCs driving vehicles go in and do a U-turn in a hurry, as if without physics; they need basic physics;
// no U-turn unless the route is a dead end"): a minute and a half of traffic round him; every car's heading and speed sampled
// 10 times a second: no car within 170 m of him turns round (a heading change over 150° within 4 s), no car turns faster than its
// speed allows (a ~4.5 m circle), cars slow before sharp turns. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/traffic.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=3&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.talk.first = 1e9; K.world.noTraffic = false;
    const M = K.world.cars.moving, H = new Map(); window.__T = { ev: [], turns: 0, fastYaw: 0, maxRate: 0, samples: 0, slowTurns: 0, sharp: 0, lastH: H };
    let last = K.world.time;
    window.__iv = setInterval(() => { const now = K.world.time * 1000, dt = (now - last * 1000) / 1000; last = K.world.time; if (dt <= 0 || dt > 1) return; const T = window.__T, p = K.player;
        for (const m of M) { if (m.far || m.x > 1e8) continue; const d = Math.hypot(m.x - p.x, m.z - p.z); if (d > 170) { H.delete(m); continue; }
            let h = H.get(m); if (!h) { h = { list: [], h: m.h, x: m.x, z: m.z }; H.set(m, h); }
            if (Math.hypot(m.x - h.x, m.z - h.z) > 15) { h.list.length = 0; h.h = m.h; }   // (put somewhere else out of sight: a new car)
            h.x = m.x; h.z = m.z;
            let dh = m.h - h.h; dh -= Math.round(dh / 6.283185) * 6.283185; const gdt = dt * (K.focus ? 1 : 1);
            const rate = Math.abs(dh) / Math.max(dt, 1e-3), allowed = (m.v / 4.5 + 0.2) * 1.6 + 0.35;
            T.samples++; if (rate > allowed * 1.25 && rate > 0.6) T.fastYaw++; T.maxRate = Math.max(T.maxRate, rate);
            h.list.push([now, m.h, m.x, m.z]); while (h.list.length && now - h.list[0][0] > 4000) h.list.shift();
            for (const q of h.list) { let a = m.h - q[1]; a -= Math.round(a / 6.283185) * 6.283185; if (Math.abs(a) > 2.6 && Math.hypot(m.x - q[2], m.z - q[3]) < 12) { T.turns++; if (T.ev.length < 6) T.ev.push({ x: Math.round(m.x), z: Math.round(m.z), from: [Math.round(q[2]), Math.round(q[3]), +q[1].toFixed(2)], to: +m.h.toFixed(2), d: Math.round(d), v: +m.v.toFixed(1), dead: m.dead, park: +m.park.toFixed(1), one: !!m.road.one, len: Math.round(m.road.len), s: Math.round(m.s), dir: m.dir, dt: Math.round(now - q[0]), hit: m.hitT > 0, snap: m.snap }); h.list.length = 0; break; } }
            const toEnd = m.dir > 0 ? m.road.len - m.s : m.s; if (m.nx && m.nAng > 1.4 && toEnd < 5) { T.sharp++; if (m.v < 6) T.slowTurns++; }
            h.h = m.h; }
    }, 100); });
// he walks along for a while, then waits at a busy junction
for (let k = 0; k < 6; k++) { await page.waitForTimeout(15000); await page.evaluate(() => { const K = window.SK, p = K.player; K.walkTo(p.x + Math.sin(p.h) * 40, p.z + Math.cos(p.h) * 40, p.h); }); }
await page.screenshot({ path: path.join(OUT, '01-traffic.png') });
const T = await page.evaluate(() => { clearInterval(window.__iv); const T = window.__T; return { ev: T.ev, turns: T.turns, fastYaw: T.fastYaw, samples: T.samples, maxRate: +T.maxRate.toFixed(2), sharp: T.sharp, slowTurns: T.slowTurns }; });
console.log('      ' + JSON.stringify(T));
check('traffic seen', T.samples > 300, T.samples + ' samples');
check('no U-turn near him', T.turns === 0, T.turns + ' turned round within 4 s');
check('turns as its speed allows', T.fastYaw <= T.samples * 0.005, T.fastYaw + ' samples turning too fast (max ' + T.maxRate + ' rad/s)');
check('slows for sharp turns', T.sharp === 0 || T.slowTurns / T.sharp > 0.8, T.slowTurns + ' of ' + T.sharp + ' samples at a sharp turn (within 5 m) under 6 m/s');
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
