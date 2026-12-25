// The owner's recordings (0.10.11) and the screen's shake: each weapon plays its own recording (knife, shotgun, rifle), the
// petrol bomb and a car's tank play the blast, a fire crackles near it; the shotgun and the rifle kick the camera, an
// explosion shakes it hard near and little far. Pictures at the moment of the shake. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/impact.mjs <out folder>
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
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
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await page.addInitScript(FAKE);
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&arms&gfx=2&res=5&tod=0&weather=clear`);
await page.waitForFunction(() => !!document.querySelector('#hud .title') && window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(480, 270).catch(() => {});
await page.waitForTimeout(2000);
const hold = async (i, ms) => { await page.evaluate((i) => window.__press(i, true), i); await page.waitForTimeout(ms); await page.evaluate((i) => window.__press(i, false), i); await page.waitForTimeout(300); };
await page.evaluate(() => { const K = window.SK; K.snd.log = []; K.world.noTraffic = true; });
await page.waitForFunction(() => { const b = window.SK.snd.buf; return b.knife && b.rifle && b.shotgun && b.blast && window.SK.snd.loop.fire; }, null, { polling: 500, timeout: 60000 }).catch(() => {});
const loaded = await page.evaluate(() => { const K = window.SK; return ['knife', 'rifle', 'shotgun', 'blast'].filter(n => K.snd.buf[n]).concat(K.snd.loop.fire ? ['fire loop'] : []); });
check('recordings', loaded.length === 5, loaded.join(', ') + (await page.evaluate(() => window.SK.snd.ctx ? ' · audio ' + window.SK.snd.ctx.state : ' · no audio context')));
const reset = () => page.evaluate(() => { const K = window.SK; K.snd.log.length = 0; K.shake.peak = 0; K.shake.trauma = 0; K.shake.kick = 0; });
const got = () => page.evaluate(() => { const K = window.SK; return { log: K.snd.log.slice(), peak: +K.shake.peak.toFixed(2) }; });
async function picture(name, cond) {                              // the world held the moment cond is true, the picture, let go
    await page.evaluate((c) => window.SK.stopWhen(new Function('const K = window.SK; return ' + c + ';')), cond);
    await page.waitForFunction(() => window.SK.isHeld(), null, { polling: 100, timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, name + '.png'), timeout: 120000 });
    await page.evaluate(() => window.SK.hold(false));
}
const fireGun = async (w, ms) => {
    await page.evaluate((w) => { const K = window.SK; K.arms.cur = w; K.arms.ammo[w] = 99; K.arms.mag[w] = 30; }, w);
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(500);
    await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(ms);
    await page.evaluate(() => window.__press(7, false)); await page.waitForTimeout(300); await page.evaluate(() => window.__press(6, false));
};
// ---- the shotgun: its recording, a hard kick
await reset();
await page.evaluate(() => { const K = window.SK; K.arms.cur = 5; K.arms.ammo[5] = 99; });
await page.waitForTimeout(600);
await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(500);
const pShot = picture('impact-shotgun', 'K.shake.trauma > 0.3');
await page.evaluate(() => window.__press(7, true)); await page.waitForTimeout(200); await page.evaluate(() => window.__press(7, false));
await pShot; await page.waitForTimeout(400); await page.evaluate(() => window.__press(6, false));
let g = await got();
check('shotgun', g.log.includes('shotgun') && g.peak >= 0.35, 'played ' + g.log.join(' ') + ' · shake ' + g.peak);
const sg = g.peak;
// ---- the rifle: its recording, a kick each shot (a burst builds up)
await reset(); await fireGun(6, 1200); g = await got();
const rShots = g.log.filter(n => n === 'rifle').length;
check('rifle', rShots >= 3 && g.peak > 0.1 && g.peak < 1, rShots + ' shots of its recording · shake ' + g.peak);
// ---- the pistol: a small kick only
await reset(); await fireGun(2, 200); g = await got();
check('pistol', g.log.some(n => n.startsWith('pistol')) && g.peak < sg / 3, 'played ' + g.log.join(' ') + ' · shake ' + g.peak + ' (shotgun ' + sg + ')');
// ---- the knife: the slash
await reset(); await page.evaluate(() => { window.SK.arms.cur = 4; }); await page.waitForTimeout(500); await hold(3, 150); await page.waitForTimeout(900); g = await got();
check('knife', g.log.includes('knife'), 'played ' + g.log.join(' '));
// ---- a petrol bomb: the blast (smaller), a shake
await reset(); await page.evaluate(() => { const K = window.SK; K.arms.cur = 7; K.arms.ammo[7] = 5; }); await page.waitForTimeout(500);
await hold(7, 150); await page.waitForTimeout(3500); g = await got();
check('petrol bomb', g.log.includes('blast') && g.peak > 0.05, 'played ' + g.log.join(' ') + ' · shake ' + g.peak);
// ---- a car's tank going up at d m from him: near and far
async function blowAt(d, shot) {
    await reset();
    await page.evaluate((d) => { const K = window.SK, p = K.player, C = K.world.cars;
        const x = p.x + Math.sin(p.h) * d, z = p.z + Math.cos(p.h) * d, c = { style: 'sedan', si: 1, x, y: K.heightAt(x, z), z, h: p.h + 1.2, c: K.PAINTS[3], lights: 0, lean: 0, kvx: 0, kvz: 0, kw: 0, hp: 0, dk: 0.55, wreck: false, fireT: 7.5 };
        C.left.push(c); K.addBurn(c); K.player.hp = 100; }, d);
    if (shot) await picture('impact-explosion-' + d + 'm', 'K.shake.trauma > 0.5');
    await page.waitForTimeout(3500);
    return got();
}
const near = await blowAt(9, true);
check('explosion near', near.log.includes('blast') && near.peak >= 0.8, '9 m: played ' + near.log.join(' ') + ' · shake ' + near.peak);
const fireGain = await page.evaluate(() => { const L = window.SK.snd.loop.fire; return L ? +L.gain.value.toFixed(2) : -1; });
await page.screenshot({ path: path.join(OUT, 'impact-fire.png'), timeout: 120000 });
check('fire crackle', fireGain > 0.1, 'the fire loop near the burning car at ' + fireGain);
await page.evaluate(() => { const K = window.SK; K.walkTo(K.player.x - 120, K.player.z, K.player.h); });
await page.waitForTimeout(4000);
const far = await blowAt(45, false);
check('explosion far', far.log.includes('blast') && far.peak < near.peak / 3, '45 m: shake ' + far.peak + ' (9 m: ' + near.peak + ')');
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
