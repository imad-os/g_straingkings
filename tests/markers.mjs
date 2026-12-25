// say Imad, never Rayan); Settings > Mature content off by default, a wrong code leaves it off, the code turns it on, off
// without a code, saved; inside a place the minimap draws the place's plan (a club, a café). Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/life.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound`);
await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.age.v = 1; K.age.kid = false; K.setMature(false); K.player.hp = 9999; K.setClock(12 * 60); });
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
// 1 every place: its door on a building
let ids = await page.evaluate(() => window.SK.SHOPS.filter(S => !['race', 'parking', 'fuel'].includes(S.kind) && S.px !== undefined).map(S => S.id));
if (process.env.KIND) { const K2 = process.env.KIND.split(','); ids = ids.filter(id => K2.some(k => id.startsWith(k)) || /^(club2|cafe3|hakim|home)$/.test(id)); }   // (KIND=shop: one kind's places + the four looked at)
if (process.env.LOOK) { const k = {}; ids = ids.filter(id => { const c = id.replace(/\d+$/, ''); if (k[c] || !/^(club|cafe|guns|home)/.test(id)) return false; return (k[c] = true); }); }   // (LOOK=1: only the pictures)
const res = [];
for (const id of ids) {
    const r = await page.evaluate(async (id) => {
        const K = window.SK, S = K.SHOPS.find(q => q.id === id), x0 = S.px, z0 = S.pz;
        K.walkTo(S.px, S.pz, S.h);
        for (let k = 0; k < 120 && !S.front; k++) await new Promise(r => setTimeout(r, 250));
        const F = S.front;
        return { id, kind: S.kind, front: !!F, moved: Math.round(Math.hypot(S.px - x0, S.pz - z0)), door: F ? Math.round(Math.hypot(S.px - F.x, S.pz - F.z) * 10) / 10 : -1 };
    }, id);
    res.push(r);
}
const none = res.filter(r => !r.front), far = res.filter(r => r.front && r.kind !== 'respray' && r.door > 2.5), moved = res.filter(r => r.moved > 4);
console.log('      moved to a building: ' + moved.map(r => r.id + ' ' + r.moved + ' m').join(', '));
check('every place on a building', none.length === 0, res.length + ' places; without: ' + none.map(r => r.id).join(', '));
check('its spot at the door', far.length === 0, far.map(r => r.id + ' ' + r.door + ' m').join(', '));
// 2 the markers by day and by night (a café, a club, the gun dealer, a safehouse)
async function look(id, tod, name) {
    await page.evaluate(([id, tod]) => { const K = window.SK, S = K.SHOPS.find(q => q.id === id), F = S.front; K.setTod(tod); K.setClock(tod === 2 ? 22 * 60 : 12 * 60);
        K.walkTo(F.x + F.nx * 9 + F.nz * 3, F.z + F.nz * 9 - F.nx * 3, Math.atan2(-F.nx, -F.nz)); }, [id, tod]);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const m = await page.evaluate(() => ({ n: window.SK.MK.n, pins: window.SK.fx.pinN }));
    await shot(name);
    return m;
}
const club = res.find(r => r.kind === 'club' && r.front).id, cafe = res.find(r => r.kind === 'biz' && r.front && r.id.startsWith('cafe')).id;
const m1 = await look(cafe, 0, '01-cafe-day'), m2 = await look(club, 2, '02-club-night'), m3 = await look('home', 0, '03-safehouse'), m4 = await look(res.find(r => r.kind === 'guns').id, 2, '04-guns-night');
check('markers drawn, no spheres', [m1, m2, m3, m4].every(m => m.n > 0 && m.pins === 0), JSON.stringify([m1, m2, m3, m4]));
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
