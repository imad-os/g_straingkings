// bug (owner 2026-12-02: "some roads throw the car very far, 20 or 50 m from the ground; it needs to bounce on a badly shaped road,
// never fly that far"): the drive bot's worst spots (bot_log/drive: in the air, wheels off, jolts) driven at ~110 km/h both ways;
// the longest flight (no wheel touching) and the highest point above the road. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/jumps.mjs <out folder>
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
const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'bot_log/drive/report.json'), 'utf8'));
const spots = R.found.filter(e => /airborne|wheelOff|jolt/.test(e.type)).sort((a, b) => b.sev - a.sev).slice(0, 8);
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=3&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.evaluate(() => { const K = window.SK; K.talk.first = 1e9; K.world.noTraffic = true; });
let worstAir = 0, worstH = 0, worstAt = '';
for (const sp of spots) for (const back of [0, 1]) {
    const start = await page.evaluate(([x, z, back]) => { const K = window.SK; let h = K.streetHeading(x, z) + (back ? Math.PI : 0);
        const sx = x - Math.sin(h) * 45, sz = z - Math.cos(h) * 45; const r = K.roadAt(sx, sz); const px = r ? r[0] : sx, pz = r ? r[1] : sz;
        h = Math.atan2(x - px, z - pz); K.drv(px, pz, h); return [px, pz, h]; }, [sp.x, sp.z, back]);
    await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(500);
    const r = await page.evaluate(async (h) => { const K = window.SK, v = K.drive.veh; K.drv(v.px, v.pz, h); const fx = Math.sin(h), fz = Math.cos(h); v.vx = fx * 30; v.vz = fz * 30;
        let air = 0, run = 0, x0 = v.px, z0 = v.pz, maxH = 0; const t0 = K.world.time;
        await new Promise(res => { const tick = () => { const on = v.wheels.some(w => w.contact); v.input.throttle = 1; v.input.steer = 0;
            const g = K.groundAt ? K.groundAt(v.px, v.pz) : K.heightAt(v.px, v.pz); const hh = v.py - g; if (hh > maxH) maxH = hh;
            if (!on && K.world.time - t0 > 0.4) { run = Math.hypot(v.px - x0, v.pz - z0); if (run > air) air = run; } else { x0 = v.px; z0 = v.pz; }   // (not the drop where it was put down)
            if (K.world.time - t0 > 4) res(); else setTimeout(tick, 30); }; tick(); });
        return { air: +air.toFixed(1), maxH: +maxH.toFixed(2), kmh: Math.round(Math.hypot(v.vx, v.vz) * 3.6) }; }, start[2]);
    if (r.air > worstAir) { worstAir = r.air; worstAt = sp.street + ' (' + sp.type + ') ' + (back ? 'back' : 'on'); }
    if (r.maxH > worstH) worstH = r.maxH;
    console.log('      ' + (sp.street || '?').padEnd(28) + (back ? ' back' : ' on  ') + '  flight ' + r.air + ' m, highest ' + r.maxH + ' m above, ' + r.kmh + ' km/h');
}
check('no long flights', worstAir < 10, 'longest ' + worstAir + ' m at ' + worstAt);
check('never high above the road', worstH < 2.5, 'highest ' + worstH + ' m');
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
