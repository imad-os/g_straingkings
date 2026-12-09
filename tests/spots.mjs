// (0.39.0) finds free ground for the new garages and parkings near their real places: a rectangle (w across, d deep) behind
// the pavement of a street a car reaches, outside every lot (building), off every street, fairly flat, its door facing the
// street. Prints the spots as code to paste (src/world/parkings.js, src/world/bays.js) and takes a picture of each.
//   SDK=/path/to/mypc-sdk.js node tests/spots.mjs <out folder>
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
// id, x, z (the real place, game coords), w, d (metres), search radius
const WANT = JSON.parse(process.env.WANT || '[]');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const ANGLE = process.env.ANGLE || 'd3d11';
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + ANGLE, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&nostory&gfx=0&res=5&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(1500); };
const res = [];
for (const W of WANT) {
    await page.evaluate(([x, z]) => window.SK.walkTo(x, z, 0), [W.x, W.z]); await settle();
    const r = await page.evaluate((W) => {
        const K = window.SK, g = K.geo, T = new Float32Array(4), out = [];
        const free = (x, z) => !g.insideLot(x, z) && !g.onStreet(x, z, 0.6) && !g.inPlaza(x, z);
        for (let gx = -W.r; gx <= W.r; gx += 6) for (let gz = -W.r; gz <= W.r; gz += 6) {
            let x = W.x + gx, z = W.z + gz; if (!g.nearestRoad(x, z, T)) continue;
            const rx = T[0], rz = T[2]; if (Math.hypot(rx - x, rz - z) > 40) continue;
            const h = g.streetHeading(rx, rz);
            for (const sd of [1, -1]) {
                const nx = Math.cos(h) * sd, nz = -Math.sin(h) * sd; let o = 0;
                while (o < 16 && g.onStreet(rx + nx * o, rz + nz * o, 0)) o += 0.5;
                if (o >= 16) continue;
                const f0 = o + (W.gap || 2.2);                          // (the pavement before the door)
                const ax = Math.sin(h), az = Math.cos(h), y0 = g.heightAt(rx + nx * f0, rz + nz * f0); let ok = true, ymin = 1e9, ymax = -1e9;
                for (let a = -W.w / 2; ok && a <= W.w / 2; a += 1) for (let d = 0; ok && d <= W.d; d += 1) {
                    const px = rx + nx * (f0 + d) + ax * a, pz = rz + nz * (f0 + d) + az * a;
                    if (!free(px, pz)) ok = false; const y = g.groundAt(px, pz); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
                }
                if (!ok || ymax - ymin > (W.slope || 1.6)) continue;
                for (let a = -W.w / 2 + 1; ok && a <= W.w / 2 - 1; a += 2) if (!g.onStreet(rx + nx * (o - 0.6) + ax * a, rz + nz * (o - 0.6) + az * a, 0)) ok = false;   // (a street along the whole front)
                if (!ok) continue;
                const cx = rx + nx * (f0 + W.d / 2), cz = rz + nz * (f0 + W.d / 2), hd = Math.atan2(nx, nz);   // (hd: the way in, from the street)
                out.push({ x: +cx.toFixed(1), z: +cz.toFixed(1), hd: +hd.toFixed(3), y: +y0.toFixed(2), dy: +(ymax - ymin).toFixed(2), dist: Math.round(Math.hypot(cx - W.x, cz - W.z)) });
            }
        }
        out.sort((a, b) => a.dist - b.dist);
        return out.slice(0, 4);
    }, W);
    console.log(W.id, JSON.stringify(r));
    res.push({ id: W.id, best: r });
    if (r[0]) {
        const b = r[0];
        await page.evaluate((b) => { const K = window.SK; K.walkTo(b.x - Math.sin(b.hd) * 22, b.z - Math.cos(b.hd) * 22, b.hd); }, b); await settle();
        await page.screenshot({ path: path.join(OUT, 'spot_' + W.id + '.png') });
    }
}
fs.writeFileSync(path.join(OUT, 'spots.json'), JSON.stringify(res, null, 1));
console.log('errors', errors.slice(0, 5));
await browser.close(); server.close();
