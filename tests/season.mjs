// 0.14.6 (owner: "half the women in a Western style, tight jeans; traditional dress under 10 %; men in shorts and T-shirts;
// a Season setting with each season's weather"): Settings > Season (four, saved, in the Weather app), the clothes counted over
// 4000 people per season, and a picture of the street in summer. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/season.mjs <out folder>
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
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });   // (0.48.0: the PC's graphics chip by default)
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const errors = [];
async function open(locale, q, fake) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    if (fake) await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 2); await page.waitForTimeout(150); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });

const { page, ctx } = await open('en-US', '', false);
// 1 the clothes, counted (dress() as the crowd uses it)
const stats = await page.evaluate(() => {
    const K = window.SK, out = [];
    for (let sv = 0; sv < 4; sv++) {
        K.setSeason(sv, false);
        let w = 0, west = 0, trad = 0, scarf = 0, m = 0, shorts = 0, shortSl = 0, mRobe = 0;
        for (let i = 0; i < 4000; i++) {
            const P = { col: new Uint8Array(24), body: 0, fbot: new Uint8Array(3) }; K.dress(P, Math.random); const f = P.col[7];
            if (P.body) { w++; if (f & 16) trad++; else if (P.west) west++; if (f & 4) scarf++; }
            else { m++; if (f & 2) shorts++; if (!(f & 1)) shortSl++; if (f & 16) mRobe++; }
        }
        out.push({ sv, western: Math.round(west / w * 100), traditional: Math.round(trad / w * 100), scarf: Math.round(scarf / w * 100), shorts: Math.round(shorts / m * 100), tshirt: Math.round(shortSl / m * 100), menRobe: Math.round(mRobe / m * 100) });
    }
    return out;
});
for (const S of stats) console.log('     ', ['spring', 'summer', 'autumn', 'winter'][S.sv], JSON.stringify(S));
const su = stats[1], wi = stats[3];
// (0.14.7) the Western style's fitted cut only for 18 or older: the cut byte of the Western women by the age answer
const cut = await page.evaluate(() => {
    const K = window.SK, out = {};
    for (const v of [1, 2, 0]) {
        K.age.v = v; K.age.kid = v === 2; K.setMature(true); let n = 0, tight = 0;
        for (let i = 0; i < 2000; i++) { const P = { col: new Uint8Array(24), body: 0, fbot: new Uint8Array(3) }; K.dress(P, Math.random); if (P.west) { n++; if (P.col[19] <= 30) tight++; } }
        out[v] = Math.round(tight / Math.max(1, n) * 100);
    }
    K.age.v = 1; K.age.kid = false; K.setMature(true); return out;
});
check('fitted cut 18+ only', cut[1] === 100 && cut[2] === 0 && cut[0] === 0, '18+ ' + cut[1] + '% fitted, under 18 ' + cut[2] + '%, not asked ' + cut[0] + '%');
check('women: half Western, traditional < 10 %', stats.every(S => S.western >= 40 && S.western <= 60 && S.traditional < 10), stats.map(S => S.western + '/' + S.traditional).join(' '));
check('men: shorts and T-shirts in summer', su.shorts >= 25 && su.tshirt >= 75 && wi.tshirt < 35, 'summer ' + su.shorts + '% shorts, ' + su.tshirt + '% short sleeves; winter ' + wi.tshirt + '% short sleeves');
// 2 Settings > Season: four, saved, in the Weather app
await page.evaluate(() => window.SK.setSeason(1, true));
await page.evaluate(() => window.SK.openMenu(true)); await page.waitForTimeout(700);
const goRow = async (re) => { for (let i = 0; i < 12; i++) { const f = await page.evaluate(() => (document.querySelector('.gm-item.f .l') || {}).textContent || ''); if (re.test(f)) return true; await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); } return false; };
await goRow(/^Settings$/); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
await goRow(/^Game & content$/); await page.keyboard.press('Enter'); await page.waitForTimeout(500);   // (0.48.0: its own page)
const found = await goRow(/^Season$/);
const vals = [];
for (let k = 0; k < 4; k++) { vals.push(await page.evaluate(() => (document.querySelector('.gm-item.f') || {}).innerText.replace(/\s+/g, ' '))); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); }
await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300);   // (four to the right: Summer again; one to the left: Spring)
await shot(page, '01-settings-season');
const saved = await page.evaluate(() => MyPC.load('season', null));
check('Settings > Season: four, saved', found && /Summer/.test(vals[0]) && /Autumn/.test(vals[1]) && /Winter/.test(vals[2]) && /Spring/.test(vals[3]) && saved && saved.v === 0, vals.join(' | ') + ' · saved ' + JSON.stringify(saved));
await page.evaluate(() => window.SK.openMenu(false)); await page.waitForTimeout(400);
await page.evaluate(() => window.SK.openAppId('weather')); await page.waitForTimeout(700);
const wx = await page.evaluate(() => (document.querySelector('.ph-card small') || {}).textContent || '');
check('the Weather app shows it', /Spring/.test(wx), wx);
await page.evaluate(() => window.SK.openPhone(false));
await ctx.close();
// 3 a summer street: a lineup of people dressed as the crowd is
{
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const p2 = await ctx2.newPage();
    await p2.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    await p2.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    p2.on('pageerror', e => errors.push(e.message));
    await p2.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&lineup=walk&gfx=2&res=5&tod=0&weather=clear&nosound`);
    await p2.waitForFunction(() => window.SK && document.querySelector('#hud .title'), null, { polling: 1000, timeout: 300000 });
    await p2.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    for (const seed of [11, 23]) {
        await p2.evaluate((seed) => { const K = window.SK; K.setSeason(1, false); let s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
            for (const P of K.crowd.list) if (P.on) K.dress(P, R);
            const T = K.world.tour.path, a = T[2], b = T[5], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l;
            K.walkTo(a[0] + dx * 1.2, a[2] + dz * 1.2, Math.atan2(dx, dz)); }, seed);
        await p2.waitForTimeout(2500); await p2.evaluate(() => window.SK.camOpen()); await p2.waitForTimeout(2500);
        await p2.screenshot({ path: path.join(OUT, '02-summer-' + seed + '.png') });
        await p2.evaluate(() => window.SK.camClose(false));
    }
    await ctx2.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
