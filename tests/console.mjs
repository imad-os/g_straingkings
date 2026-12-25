// (0.78.0) the Console graphics level: its size by itself (src/engine/conlevel.js), its settings (src/settings.js), and in the browser chosen with the
// keys as on an Xbox, played, turned off again; a TV never sees it, makes none of its shaders and none of its pictures.
//   PWCHROME=<chrome.exe> SDK=/path/to/mypc-sdk.js node tests/console.mjs <out>     (PART=rules|xbox|tv|night|refused, GAMEJS=<another build>)
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { LADDER, CN, conStart, conAdapt, benchStep } from '../src/engine/conlevel.js';
import { defaults, clean, derive, lighter, applyPreset, setIdx, pips, countOf, step, presetOf, optText, CUSTOM } from '../src/settings.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), PART = process.env.PART || '', SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
fs.mkdirSync(OUT, { recursive: true }); let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(52) + ' ' + (info === undefined ? '' : info)); if (!ok) fails++; }

if (!PART || PART === 'rules') {
    conStart(0, 30, null, null); const a = CN.cur; conStart(0, 60, null, null); const b = CN.cur;
    check('a new device starts at 1080p', a[0] === 1920 && a[2] === 4 && b[0] === 1920 && b[2] === 0);
    let t = 0; while (conAdapt(0.4, ++t, false)); check('late: smaller, then without the dear effects, and stops', CN.i === LADDER.length - 1 && CN.cur[0] === 1280 && CN.cur[3] === 1, t + ' s');
    for (let k = 0; k < 30; k++) conAdapt(0, ++t, false); check('the size that was late is left alone 5 minutes', CN.i === LADDER.length - 1);
    for (let k = 0; k < 2000; k++) conAdapt(0, ++t, false); check('on time: up again, no further than 1440p', CN.cur[0] === 2560 && CN.cur[2] === 4, CN.cur.join(' '));
    conStart(0, 30, null, null); for (let k = 0; k < 9; k++) conAdapt(0.4, ++t, true); check('late right after a loading: the size stays', CN.i === 4);
    const Z = (s, ms4, p) => ({ scene: s, ms4, geo: p, ao: p, lit: p, glow: p, final: p, ssr: p, rays: p }), fast = { sizes: { '1920x1080': Z(3, 5, 0.4), '2560x1440': Z(4, 8, 0.7), '3840x2160': Z(8, 20, 1.6) } }, slow = { sizes: { '1920x1080': Z(13, 28, 4), '2560x1440': Z(15, 45, 8), '3840x2160': Z(25, 83, 20) } };
    check('the bench: a fast chip 4K at 30, 1440p at 60', LADDER[benchStep(fast, 30)][0] === 3840 && LADDER[benchStep(fast, 60)][0] === 2560, benchStep(fast, 30) + ' ' + benchStep(fast, 60));
    check('the bench: a slow chip under 1080p; none: nothing', LADDER[benchStep(slow, 30)][0] === 1600 && benchStep(null, 30) === -1 && benchStep({ sizes: {} }, 30) === -1);
    conStart(0, 30, { a: 7, b: 2 }, fast); check('what it held last time comes first', CN.i === 7 && CN.top === 0);
    conStart(3840, 30, null, null); const f = CN.cur; conStart(2560, 60, null, null); check('his own size: held, 4K without the samples', f[0] === 3840 && f[2] === 0 && CN.cur[2] === 4 && !conAdapt(0.9, 1, false));
    const S = defaults('high', 'xbox'); applyPreset(S, 3); const G = derive(S, {}, 'high', 'xbox');
    check('the level: beyond Ultra', G.con && G.lod === 210 && G.shadowSize === 4096 && G.load === 620 && S.preset === 3 && presetOf(S) === 3);
    setIdx(S, 'res', 5); check('sizes: 5 of them, up to 3840', countOf(S, 'res') === 6 && S.res === 3840 && pips(S, 'res')[0] === 5 && optText(S, 'res', 4, {}) === '2560 × 1440');
    const C = clean(JSON.parse(JSON.stringify(S)), 'high', 'xbox'), T = clean(JSON.parse(JSON.stringify(S)), 'mid', 'tv'), P = clean(JSON.parse(JSON.stringify(S)), 'mid', 'pc');
    check('saved and read back; on every PC too (0.87.1); on a TV: Ultra', C.fx === 1 && C.res === 3840 && C.preset === 3 && !T.fx && !T.res && T.preset === 2 && P.fx === 1 && derive(P, {}, 'mid', 'pc').con && !derive(T, {}, 'mid', 'tv').con);
    applyPreset(S, 2); check('back to Ultra: a size it does not have is automatic', S.res === 0 && !S.fx);
    applyPreset(S, 3); S.cars = 1; S.preset = presetOf(S); check('another option: Custom, the effects stay', S.preset === CUSTOM && derive(S, {}, 'high', 'xbox').con);
    applyPreset(S, 2); step(S, 'preset', 1); const no = S.preset; step(S, 'preset', 1, true); check('◀▶ goes to Console only where it is offered', no === 2 && S.preset === 3);
    lighter(S, 'xbox'); check('a lost chip: Ultra next, at 1280', S.preset === 2 && S.res === 1280);
}
if (PART !== 'rules') {
    const { chromium } = createRequire(import.meta.url)('playwright'), W = 1280, H = 720;
    const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 8 * 60 * 1000);
    const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
    const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = process.env.GAMEJS && u === '/dist/game.js' ? process.env.GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
    const UA = { xbox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edge/44.18363.8131', tv: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 9.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/9.0 TV Safari/537.36' };
    const browser = await chromium.launch({ executablePath: process.env.PWCHROME, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--ignore-gpu-blocklist'] });
    const open = async (kind, q, before) => {
        const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, userAgent: UA[kind] })).newPage(); page.bad = [];
        page.on('pageerror', e => page.bad.push(String(e.stack).slice(0, 300))); page.on('console', m => { if (/GL_INVALID|GL ERROR/i.test(m.text())) page.bad.push(m.text().slice(0, 200)); });
        if (before) await page.addInitScript(before);
        await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
        await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&nosound&weather=clear&${q}`);
        await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on && !window.SK.LOAD.on, null, { polling: 500, timeout: 120000 }); return page;
    };
    const st = (page) => page.evaluate(() => { const K = window.SK; return { p: K.S.preset, con: K.G.con, hdr: K.DIAG.hdr, off: K.CONP.off, post: K.post.on, w: K.post.w, made: K.conMade(), leaves: K.leaves.k, cv: document.getElementById('c').width, cur: K.CONL.cur, i: K.CONL.i, load: K.LOAD.on, fps: +K.stats.fps.toFixed(1), tris: Math.round(K.stats.tris) }; });
    const rows = (page) => page.evaluate(() => document.body.innerText);
    if (!PART || PART === 'xbox') {
        const page = await open('xbox', 'tod=1'); let s = await st(page); check('Xbox: starts at Detailed, nothing of Console made', s.p === 1 && s.hdr === false && !s.made[0] && !s.post);
        await page.evaluate(() => window.SK.menuGo('graphics')); await page.waitForTimeout(600);
        for (let k = 0; k < 2; k++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); }
        const txt = await rows(page); s = await st(page); check('chosen with the keys; its two switches are there', s.p === 3 && /CONSOLE/i.test(txt) && /PICTURE EFFECTS/i.test(txt) && /MOTION BLUR/i.test(txt));
        await page.waitForTimeout(2500); s = await st(page); check('the menu is not covered', !s.load && s.hdr === false); await page.screenshot({ path: path.join(OUT, 'console-menu.png') });
        const t0 = Date.now(); await page.evaluate(() => window.SK.openMenu(false)); await page.waitForFunction(() => window.SK.DIAG.hdr && !window.SK.LOAD.on, null, { polling: 100, timeout: 60000 });
        const ms = Date.now() - t0; await page.waitForTimeout(6000); s = await st(page); check('closed: Console behind the loading screen', s.hdr && s.post && s.w === s.cv && s.leaves === 1 && !s.off, ms + ' ms, ' + s.cur.join(' ') + ', ' + s.fps + ' FPS, ' + s.tris); await page.screenshot({ path: path.join(OUT, 'console-play.png') });
        await page.evaluate(() => { const K = window.SK, q = K.roadAt(60, 30); K.driveIn(q[0], q[1], q[2], 'sedan'); K.cruise(16); }); await page.waitForTimeout(6000); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 40000 }); await page.waitForTimeout(3000); s = await st(page); check('at the wheel', s.hdr && !s.off, s.cur.join(' ') + ', ' + s.fps + ' FPS'); await page.screenshot({ path: path.join(OUT, 'console-drive.png') });
        await page.evaluate(() => window.SK.menuGo('graphics')); await page.waitForTimeout(500); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300); await page.evaluate(() => window.SK.openMenu(false)); await page.waitForTimeout(1500); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 40000 }); await page.waitForTimeout(1500);
        s = await st(page); check('back to Ultra: its pictures given back', s.p === 2 && s.hdr === false && !s.post && s.leaves === 0); await page.screenshot({ path: path.join(OUT, 'console-back.png') });
        check('no errors', !page.bad.length, page.bad.slice(0, 3).join(' | ')); await page.context().close();
    }
    if (!PART || PART === 'night') {
        const page = await open('xbox', 'tod=2&gfx=4&weather=rain'); await page.waitForTimeout(4000); let s = await st(page); check('started at Console: the ordinary shaders are not made', s.hdr && s.made[0] && !s.made[1] && s.post, s.cur.join(' ') + ', ' + s.fps + ' FPS'); await page.screenshot({ path: path.join(OUT, 'console-night.png') });
        const lamps = await page.evaluate(() => window.SK.LAMPS.n); check('lamps light the street', lamps > 3, lamps); check('no errors', !page.bad.length, page.bad.slice(0, 3).join(' | ')); await page.context().close();
    }
    if (!PART || PART === 'refused') {
        // a chip that refuses the pictures, then one whose driver refuses the shaders: the game goes on with the ordinary picture
        for (const [what, fn] of [['pictures', () => { const P = WebGL2RenderingContext.prototype, f = P.texImage2D, s = P.texStorage2D, F = [0x881A]; let bad = false; const c = P.checkFramebufferStatus; P.texImage2D = function (...a) { if (F.includes(a[2])) bad = true; return f.apply(this, a); }; P.texStorage2D = function (...a) { if (F.includes(a[2])) bad = true; return s.apply(this, a); }; P.checkFramebufferStatus = function (t) { if (bad) { bad = false; return 0x8CDD; } return c.call(this, t); }; }],
            ['shaders', () => { const P = WebGL2RenderingContext.prototype, f = P.shaderSource; P.shaderSource = function (sh, src) { return f.call(this, sh, /#define HDR/.test(src) ? src + '\n refused' : src); }; }]]) {
            const page = await open('xbox', 'tod=0&gfx=4', fn); await page.waitForTimeout(3000); const s = await st(page);
            check('refused ' + what + ': the ordinary picture', s.off && s.hdr === false && !s.post && s.fps > 5 && s.tris > 20000, s.fps + ' FPS, ' + s.tris); await page.screenshot({ path: path.join(OUT, 'console-refused-' + what + '.png') });
            check('no errors', !page.bad.length, page.bad.slice(0, 3).join(' | ')); await page.context().close();
        }
    }
    if (!PART || PART === 'tv') {
        const page = await open('tv', 'tod=0'); await page.evaluate(() => window.SK.menuGo('graphics')); await page.waitForTimeout(600); const txt = await rows(page);
        for (let k = 0; k < 4; k++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); } let s = await st(page);
        check('TV: no Console, no effects in the menu', !/CONSOLE/i.test(txt) && !/PICTURE EFFECTS/i.test(txt) && s.p === 2, 'preset ' + s.p); await page.evaluate(() => window.SK.openMenu(false)); await page.waitForTimeout(3000); s = await st(page);
        check('TV: none of its shaders or pictures', s.hdr === false && !s.made[0] && !s.post && s.leaves === 0); check('no errors', !page.bad.length, page.bad.slice(0, 3).join(' | ')); await page.context().close();
    }
    await browser.close(); server.close(); clearTimeout(hard);
}
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
