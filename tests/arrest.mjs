// todo 1 (owner 2026-12-01: "when I get arrested the cops still follow me even after I got free after jail; it should be reset"):
// wanted at 3 stars with units on him, arrested (busted); after the bail and the respawn: 0 stars, no police car or officer near
// him, no helicopter, nothing queued (a crime from before arriving late counts for nothing), and still so a minute later; the same after a death at the hospital. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/arrest.mjs <out folder>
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
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK; K.talk.first = 1e9; K.game.money = 3000; });
const P = () => page.evaluate(() => { const K = window.SK, px = K.player.on ? K.player.x : K.drive.veh.px, pz = K.player.on ? K.player.z : K.drive.veh.pz;
    const cars = K.policeCars().filter(c => c.on && c.mode), near = cars.filter(c => Math.hypot(c.x - px, c.z - pz) < 300).length;
    const offs = K.agents.list.filter(A => A.on && A.role === 0 && !A.inCar && A.P.hp > 0 && Math.hypot(A.x - px, A.z - pz) < 300).length;
    return { stars: K.heat.level, pts: Math.round(K.heat.pts), cars: cars.length, near, offs, heli: !!K.heli.on, cq: K.arms.cn || 0, over: K.game.over, seen: !!K.heat.seen }; });
async function round(fateKind, name, stars) {
    await page.evaluate((s) => window.SK.setWanted(s), stars || 3);
    await page.waitForFunction(() => window.SK.policeCars().filter(c => c.on && c.mode).length > 0, null, { polling: 500, timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(6000);
    const before = await P();
    if (fateKind === 'real') {                                        // an officer walks up and holds him (he stands still)
        const got = await page.waitForFunction(() => window.SK.game.over === 'busted', null, { polling: 300, timeout: 120000 }).then(() => true).catch(() => false);
        console.log('      arrested by an officer: ' + got);
    } else await page.evaluate((k) => window.SK.fate(k), fateKind);
    await page.waitForFunction(() => !window.SK.game.over, null, { polling: 500, timeout: 90000 }).catch(() => {});
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 500, timeout: 90000 }).catch(() => {});
    const at0 = await P();
    await page.evaluate(() => { const K = window.SK; K.crime(K.player.x + 30, K.player.z, 11); K.crowd.hits += 2; });   // (a late crime from before: someone his car hit dying now)
    await page.waitForTimeout(30000);
    const at30 = await P();
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    await page.waitForTimeout(30000);
    const at60 = await P();
    console.log('      ' + name + ' before ' + JSON.stringify(before) + '\n        after ' + JSON.stringify(at0) + '\n        +30 s ' + JSON.stringify(at30) + '\n        +60 s ' + JSON.stringify(at60));
    const clean = (s) => s.stars === 0 && s.near === 0 && s.offs === 0 && !s.heli;
    check(name + ': chase over, stays over', before.stars >= (stars || 3) && clean(at0) && clean(at30) && clean(at60), 'stars ' + [before.stars, at0.stars, at30.stars, at60.stars].join(' -> ') + ', cars near ' + [at0.near, at30.near, at60.near].join('/') + ', officers ' + [at0.offs, at30.offs, at60.offs].join('/'));
}
await round('real', '00-arrested-by-officer', 1);
await round('busted', '01-after-arrest');
await round('dead', '02-after-death');
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
