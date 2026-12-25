// 0.17.0 boats on the bay: the four moorings: on drawn water, boarded on foot, driven out, turned, brought back
// to the shore and stepped off; by day and at night. Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/boat.mjs <out>
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const errors = [];
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
for (const tod of [0, 2]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' }), page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=${tod}&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 1000, timeout: 300000 });
    const n = await page.evaluate(() => window.SK.boats.list.length);
    check(tod + ': four boats moored', n === 4, String(n));
    for (let i = 0; i < (tod ? 1 : 4); i++) {
        const name = tod + '-' + ['port', 'marina', 'corniche', 'cove'][i];
        const B = await page.evaluate((i) => { const K = window.SK, b = K.boats.list[i]; K.walkTo(b.qx, b.qz, Math.atan2(b.x - b.qx, b.z - b.qz)); return { x: b.x, z: b.z, h: b.h, qx: b.qx, qz: b.qz }; }, i);
        await page.waitForFunction(() => window.SK.LOAD.on, null, { polling: 200, timeout: 4000 }).catch(() => {}); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
        await page.waitForTimeout(4000);
        const at = await page.evaluate((B) => { const K = window.SK, s = K.world.I.seaY, fx = Math.sin(B.h), fz = Math.cos(B.h); let wet = 0; for (const d of [-3, 0, 3]) if (K.openSea(B.x + fx * d, B.z + fz * d)) wet++; return { wet, quay: +(K.heightAt(B.qx, B.qz) - s).toFixed(1), player: +(K.player.y - s).toFixed(1), d: +Math.hypot(B.x - K.player.x, B.z - K.player.z).toFixed(1) }; }, B);
        await page.screenshot({ path: path.join(OUT, name + '-1-quay.png') });
        check(name + ': on drawn water, by its quay', at.wet === 3 && at.quay > 0.6 && at.player > 0.3 && at.d < 12, JSON.stringify(at));
        await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
        const on = await page.evaluate((i) => window.SK.cam() === 6 && window.SK.boats.drive === window.SK.boats.list[i], i);
        check(name + ': boarded with OK', on);
        await page.screenshot({ path: path.join(OUT, name + '-2-aboard.png') });
        // bow out to sea, full throttle, then a turn
        await page.evaluate((B) => { const K = window.SK, b = K.boats.drive; let best = -1; for (const h of [Math.atan2(B.x - B.qx, B.z - B.qz), B.h, B.h + Math.PI]) { let d = 0; while (d < 150 && K.openSea(b.x + Math.sin(h) * d, b.z + Math.cos(h) * d)) d += 4; if (d > best) { best = d; b.h = h; } } }, B);   // (the way with the most water ahead)
        await page.keyboard.down('ArrowUp'); await page.waitForTimeout(7000);
        const st = await page.evaluate((B) => { const K = window.SK, b = K.boats.drive; return { v: +b.v.toFixed(1), p: +b.pitch.toFixed(3), out: Math.round(Math.hypot(b.x - B.x, b.z - B.z)), sea: K.openSea(b.x, b.z) }; }, B);
        await page.screenshot({ path: path.join(OUT, name + '-3-out.png') });
        await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(2500);
        const tr = await page.evaluate(() => { const b = window.SK.boats.drive; return { roll: +b.roll.toFixed(3), w: +b.w.toFixed(2) }; });
        await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp');
        check(name + ': leaves the quay on the water', st.out > 30 && st.v > 6 && st.sea, JSON.stringify(st));
        check(name + ': heels into the turn', Math.abs(tr.roll) > 0.02 && Math.abs(tr.w) > 0.1, JSON.stringify(tr));
        await page.evaluate((B) => { const b = window.SK.boats.drive; b.x = B.x; b.z = B.z; b.h = B.h; b.v = 0; b.vs = 0; b.w = 0; }, B);
        await page.waitForTimeout(800);
        await page.keyboard.press('Enter'); await page.waitForTimeout(2000);
        const off = await page.evaluate(() => ({ cam: window.SK.cam(), on: window.SK.player.on, dry: +(window.SK.heightAt(window.SK.player.x, window.SK.player.z) - window.SK.world.I.seaY).toFixed(1) }));
        check(name + ': stepped off onto land', off.cam === 5 && off.on && off.dry > 0.6, JSON.stringify(off));
        await page.screenshot({ path: path.join(OUT, name + '-4-off.png') });
    }
    if (!tod) {   // the story's boats take the nearest mooring, beside the one already there
        const M = await page.evaluate(() => { const K = window.SK, out = []; for (const p of [[600, -620], [1000, -60]]) { const m = K.moor(p[0], p[1]); out.push({ x: +m[0].toFixed(1), z: +m[1].toFixed(1), apart: +Math.min(...K.boats.list.map(b => Math.hypot(b.x - m[0], b.z - m[1]))).toFixed(1) }); } return out; });
        check('story boats: moored apart', M.every(m => m.apart > 6 && m.apart < 40), JSON.stringify(M));
        await page.evaluate(() => { const K = window.SK, b = K.boats.list[0]; K.walkTo(b.qx - 45, b.qz + 10, 1.57); }); await page.waitForTimeout(6000); await page.screenshot({ path: path.join(OUT, 'near.png') });
        await page.evaluate(() => window.SK.openBigmap(true)); await page.waitForTimeout(2000); await page.screenshot({ path: path.join(OUT, 'map.png') });
    }
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
