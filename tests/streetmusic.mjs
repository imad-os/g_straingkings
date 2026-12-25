// 0.22.1 (the owner: the background without music; music now and then near some buildings, not all, not all the time):
// half the cafes, a third of the clothes shops and a house here and there, four spells in ten. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/streetmusic.mjs <out folder>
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
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear`);
await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = () => page.waitForFunction(() => !window.SK.streamingBusy() && !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
await settle();
await page.mouse.click(640, 360);
await page.waitForFunction(() => window.SK.snd.ctx, null, { polling: 500, timeout: 60000 });
await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.talk.first = 1e9; });
const info = await page.evaluate(() => {
    const K = window.SK, n = { cafe: [0, 0], boutique: [0, 0], lots: 0, houses: 0 };
    K.shopList.forEach((S, i) => { if (n[S.tpl]) { n[S.tpl][1]++; if (K.shopPlays(i)) n[S.tpl][0]++; } });
    for (const c of K.world.chunks) for (const L of c.lots) { n.lots++; if (K.housePlays(L)) n.houses++; }
    let on = 0, all = 0; for (let id = 0; id < 400; id++) for (let t = 70; t < 3000; t += 150) { all++; if (K.spellOf(id, t) > 0) on++; }
    n.spellShare = +(on / all).toFixed(2); return n;
});
check('only some places and houses', info.cafe[0] > 0 && info.cafe[0] < info.cafe[1] && info.boutique[0] > 0 && info.boutique[0] < info.boutique[1] && info.houses > 0 && info.houses < info.lots / 30, JSON.stringify(info));
check('and only some of the time', info.spellShare > 0.25 && info.spellShare < 0.55, 'share of spells ' + info.spellShare);
const state = () => page.evaluate(() => { const K = window.SK, S = K.soundNow(); return { music: S.music, gain: +S.musicGain.toFixed(3), muffle: S.musicMuffle, house: K.street.house, amb: K.ambienceNow(), x: Math.round(K.player.x), z: Math.round(K.player.z) }; });
// a house that plays: the nearest loaded one, every spell on for the check; stand at it
async function go(what) {
    const P = await page.evaluate((what) => {
        const K = window.SK; K.street.all = true; let best = null, bd = 1e18;
        if (what === 'house') { for (const c of K.world.chunks) for (const L of c.lots) { if (!K.housePlays(L)) continue; const x = (L.x0 + L.x1) / 2, z = (L.z0 + L.z1) / 2, d = (x - K.player.x) ** 2 + (z - K.player.z) ** 2; if (d < bd) { bd = d; best = [x, z]; } } }
        else K.shopList.forEach((S, i) => { if (S.tpl !== what || !K.shopPlays(i) || !K.isOpen(S, K.minute())) return; const d = (S.px - K.player.x) ** 2 + (S.pz - K.player.z) ** 2; if (d < bd) { bd = d; best = [S.px, S.pz]; } });
        if (best) K.walkTo(best[0], best[1], 0); return best;
    }, what);
    await page.waitForTimeout(500); await settle();
    const ok = await page.waitForFunction((w) => { const K = window.SK, S = K.soundNow(); return S.music && S.musicGain > 0.02 && (w !== 'house' || K.street.house); }, what, { polling: 300, timeout: 30000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(1500);
    const s = await state();
    check('music by a ' + what, ok && s.gain < 0.4, JSON.stringify(s) + ' at ' + JSON.stringify(P));
    await page.screenshot({ path: path.join(OUT, what + '.png') });
}
await go('cafe');
await go('house');
check('the street background still under it', (await state()).amb !== '', (await state()).amb);
// the spells off: the same place silent in some of them
const sil = await page.evaluate(() => { const K = window.SK; K.street.all = false; const id = K.street.id, t = K.gameTime(); let off = 0; for (let k = 0; k < 20; k++) if (!K.spellOf(id, t + k * 150)) off++; return off; });
check('the same door silent in some spells', sil > 3 && sil < 19, sil + ' of 20');
// far from every source: silent
const far = await page.evaluate(() => { const K = window.SK; K.street.all = true; K.walkTo(K.player.x + 400, K.player.z + 250, 0); return true; });
await page.waitForTimeout(500); await settle();
const quiet = await page.waitForFunction(() => !window.SK.soundNow().music || window.SK.street.on, null, { polling: 300, timeout: 30000 }).then(() => true).catch(() => false);
const q = await page.evaluate(() => { const K = window.SK; K.world.chunks.forEach(() => {}); K.streetPick(1e6, 1e6, K.minute(), K.gameTime()); return K.street.on; });
check('nothing far from any building', quiet && !q, JSON.stringify(await state()));
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' FAILED' : 'all passed');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
