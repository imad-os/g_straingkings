// (0.42.0) the police units' uniforms: the eight units lined up, front and back, by day; the hero in one; officers dressed by the stars.
//   SDK=/path/to/mypc-sdk.js node tests/uniforms.mjs <out folder>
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
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 420000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && /shader|GLSL|compile/i.test(m.text())) errors.push(m.text()); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=2&tod=0&weather=clear&nosound&fresh&nostory`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { window.SK.setClock(12 * 60); if (window.SK.cop) window.SK.cop.nextT = 9999; });
await settle();
const lite = await ev(() => window.SK.lite || null);
check(!lite || !lite.n, 'the people shader compiled in full (' + JSON.stringify(lite) + ')');

// the eight units in a row, 6 m before the camera, facing it; then turned away
const line = async (back) => ev((back) => {
    const K = window.SK, p = K.player, h = p.camYaw, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    for (const A of K.agents.list) if (A.tag === 'lineup') { A.on = false; A.P.on = false; A.tag = ''; }
    const out = [];
    for (let u = 0; u < 8; u++) {
        K.agents.uni = u; const s = (u - 3.5) * 0.78 + 1.6;
        const A = K.spawnAgent(0, 0, p.x + fx * 4.4 + rx * s, p.z + fz * 4.4 + rz * s, h + (back ? 0 : Math.PI)); K.agents.uni = -1;
        if (!A) { out.push(-1); continue; }
        A.tag = 'lineup'; A.friend = true; A.mode = 9; A.speed = 0; out.push(A.uniK);
    }
    p.P.on = false; return out;
}, back);
const u1 = await line(false);
check(u1.join() === '0,1,2,3,4,5,6,7', 'eight officers, one per unit (' + u1.join() + ')');
await page.waitForTimeout(1500);
await shot('units_front');
await line(true); await page.waitForTimeout(1500);
await shot('units_back');
// close up: the three vests (tourist, judicial, anti-gang), front and back
const close = async (back) => { await ev((back) => { const K = window.SK, p = K.player, h = p.camYaw; let k = 0; for (const A of K.agents.list) if (A.tag === 'lineup') { if (A.uniK < 4 || A.uniK > 6) { A.on = false; A.P.on = false; A.tag = ''; continue; } const s = (A.uniK - 5) * 0.72; A.x = A.P.x = A.P.rx = p.x + Math.sin(h) * 2.3 + Math.cos(h) * s; A.z = A.P.z = A.P.rz = p.z + Math.cos(h) * 2.3 - Math.sin(h) * s; A.h = A.P.h = A.P.rh = h + (back ? 0 : Math.PI); } }, back); await page.waitForTimeout(1200); };
await close(false); await shot('units_close');
await close(true); await shot('units_close_back');
await ev(() => { const K = window.SK; for (const A of K.agents.list) if (A.tag === 'lineup') { A.on = false; A.P.on = false; A.tag = ''; } K.player.P.on = true; });

// the hero in the anti-gang uniform (rank 3), then in civvies
await ev(() => { const K = window.SK; K.career.xp = 3300; K.career.rank = 3; K.career.ver++; K.stationUse('uni6'); });
await page.waitForTimeout(1500);
const hero = await ev(() => ({ uni: window.SK.clo.uni, c23: window.SK.player.P.col[23] }));
check(hero.uni === 6 && hero.c23 === 16 + 7 + 8 * 14, 'the hero wears the anti-gang uniform (' + JSON.stringify(hero) + ')');
await shot('hero_antigang');
await ev(() => window.SK.stationUse('civ')); await page.waitForTimeout(800);
const civ = await ev(() => ({ uni: window.SK.clo.uni, c23: window.SK.player.P.col[23] }));
check(civ.uni === -1 && civ.c23 < 16 + 8 * 8, 'civilian clothes take it off (' + JSON.stringify(civ) + ')');
const locked = await ev(() => { const K = window.SK; K.career.xp = 0; K.career.rank = 0; K.career.ver++; return K.stationUse('uni6'); });
check(locked === 'rankLow', 'a cadet cannot wear the anti-gang uniform (' + locked + ')');

check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard);
await browser.close(); server.close();
process.exit(fails.length ? 1 : 0);
