// 0.17.0 boats on the bay: one moored at the port's slip, boarded on foot, driven out (planing, the wake), turned, brought back
// to the shore and stepped off; by day and at night. Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/boat.mjs <out>
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const errors = [];
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
for (const tod of [0, 2]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' }), page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=${tod}&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 1000, timeout: 300000 });
    const B0 = await page.evaluate(() => { const b = window.SK.boats.list[0]; return { x: b.x, z: b.z, h: b.h, qx: b.qx, qz: b.qz }; });
    // on the shore beside it
    const land = B0.qx !== undefined ? [B0.qx, B0.qz, Math.atan2(B0.x - B0.qx, B0.z - B0.qz)] : await page.evaluate((B) => { const K = window.SK; for (let r = 3; r < 40; r += 1) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, x = B.x + Math.sin(a) * r, z = B.z + Math.cos(a) * r; if (K.quay(x, z)) return [x, z, Math.atan2(B.x - x, B.z - z)]; } return null; }, B0);
    if (!land) console.log(await page.evaluate(() => { const K = window.SK, out = []; for (const b of K.boats.list) { let best = 1e9, bx = 0, bz = 0; for (let x = b.x - 300; x < b.x + 300; x += 8) for (let z = b.z - 300; z < b.z + 300; z += 8) if (K.quay(x, z)) { const d = Math.hypot(x - b.x, z - b.z); if (d < best) { best = d; bx = x; bz = z; } } out.push([Math.round(b.x), Math.round(b.z), Math.round(best), bx, bz]); } return JSON.stringify(out); }));
    check(tod + ': a boat at the slip, dry ground by it', !!land, JSON.stringify(B0) + ' ' + JSON.stringify(land));
    await page.evaluate((L) => window.SK.walkTo(L[0], L[1], L[2]), land);
    await page.waitForFunction(() => window.SK.LOAD.on, null, { polling: 200, timeout: 4000 }).catch(() => {}); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, tod + '-1-slip.png') });
    const near = await page.evaluate(() => { const K = window.SK, b = K.boats.list[0]; return Math.hypot(b.x - K.player.x, b.z - K.player.z); });
    await page.keyboard.press('Enter'); await page.waitForTimeout(800);
    const on = await page.evaluate(() => window.SK.cam() === 6 && !!window.SK.boats.drive);
    check(tod + ': boarded with OK', on, 'd ' + near.toFixed(1));
    // out: full throttle 8 s, then a turn
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(8000);
    const st = await page.evaluate(() => { const b = window.SK.boats.drive; return { v: +b.v.toFixed(1), p: +b.pitch.toFixed(3), x: Math.round(b.x), z: Math.round(b.z) }; });
    await page.screenshot({ path: path.join(OUT, tod + '-2-planing.png') });
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(2500);
    const tr = await page.evaluate(() => { const b = window.SK.boats.drive; return { roll: +b.roll.toFixed(3), w: +b.w.toFixed(2) }; });
    await page.screenshot({ path: path.join(OUT, tod + '-3-turn.png') });
    await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowUp');
    check(tod + ': planing (speed, bow up)', st.v > 8 && st.p > 0.02, JSON.stringify(st));
    check(tod + ': heels into the turn', Math.abs(tr.roll) > 0.02 && Math.abs(tr.w) > 0.1, JSON.stringify(tr));
    // back alongside the slip's shore (placed there), stopped, stepped off
    await page.evaluate((B) => { const b = window.SK.boats.drive; b.x = B.x; b.z = B.z; b.v = 0; b.vs = 0; b.w = 0; }, B0);
    await page.waitForTimeout(600);
    await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
    const off = await page.evaluate(() => ({ cam: window.SK.cam(), on: window.SK.player.on, dry: window.SK.quay(window.SK.player.x, window.SK.player.z) }));
    check(tod + ': stepped off onto the quay', off.cam === 5 && off.on && off.dry, JSON.stringify(off));
    await page.screenshot({ path: path.join(OUT, tod + '-4-off.png') });
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
