// 0.17.16 (owner: "when Salma is around me I need to interact with her; she should attack when I attack; we can go on missions
// and hang out"): she sits at her cafe's terrace in the evening; Talk to Salma; face to face, a few lines; walk with me: she
// joins; as partner other lines, a tea heals; whoever he attacks she attacks; his gun out: hers. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/salma.mjs <out folder>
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
const errors = [];
async function open(locale, q) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => { const K = window.SK; K.world.noTraffic = true; K.player.hp = 9999; K.game.money = 2000; K.setClock(12 * 60); K.talk.first = 1e9; K.age.v = 1; K.age.kid = false; });
    await page.waitForTimeout(2500);
    return { page, ctx };
}
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 });
// someone on foot near him, held and faced (set: their mind for the case); he stands 1.4 m in front of them
const meet = (page, set) => page.evaluate((set) => {
    const K = window.SK, L = K.crowd.list.slice(0, K.crowd.active).filter(P => P.on && !P.seatArr && P.down <= 0 && P.fear <= 0 && P.free <= 0 && !P.agent && P.met === 0);
    L.sort((a, b) => Math.hypot(a.rx - K.player.x, a.rz - K.player.z) - Math.hypot(b.rx - K.player.x, b.rz - K.player.z));
    const alone = (P) => !K.crowd.list.some(Q => Q !== P && Q.on && Math.hypot(Q.rx - P.rx, Q.rz - P.rz) < 3.5);   // (0.16.12: nobody else at hand: the prompt is for this one)
    const P = L.find(alone) || L[0]; if (!P) return false; Object.assign(P, set || {}); P.chat = 4;
    K.walkTo(P.rx + Math.sin(P.rh) * 1.4, P.rz + Math.cos(P.rh) * 1.4, P.rh + Math.PI); K.player.h = P.rh + Math.PI; window.__P = P; return true;
}, set);
const S = (page) => page.evaluate(() => { const K = window.SK, T = K.talk, p = document.querySelector('.talkp'); return { on: T.on, line: T.line, tone: T.tone, who: T.who, opts: T.opts.slice(), sel: T.sel, vis: !!p && p.classList.contains('on'), money: K.game.money,
    prompt: (document.querySelector('#hud .prompt') || {}).textContent || '' }; });
// (0.17.16) the lines sit on the four directions: the arrow of its place picks it. forced: put there when not offered now
const choose = async (page, id, forced) => {
    await page.waitForFunction(() => window.SK.talk.guard <= 0, null, { polling: 100, timeout: 20000 }).catch(() => {});
    const dir = await page.evaluate(([id, forced]) => { const T = window.SK.talk; let d = Object.keys(T.slot).find(k => T.slot[k] === id); if (!d && forced) { d = 'up'; T.slot.up = id; } return d || ''; }, [id, forced]);
    if (!dir) return false; await page.keyboard.press('Arrow' + dir[0].toUpperCase() + dir.slice(1)); await page.waitForTimeout(500); return true; };
const end = async (page) => { await page.evaluate(() => window.SK.talkClose()); await page.waitForTimeout(400); };
let { page, ctx } = await open('en-US');
const until = (fn, ms) => page.waitForFunction(fn, null, { polling: 300, timeout: ms || 30000 }).then(() => true).catch(() => false);
// 1 an evening: she is at her cafe's terrace; walk up to her
await page.evaluate(() => { const K = window.SK, r = K.rel; r.met = true; r.stage = 2; r.trust = 75; r.love = 60; r.dangerT = 1e9; r.nextMsg = 1e9; r.awayT = 0; K.setClock(18 * 60); const S = K.cafeOf(); K.walkTo(S.px, S.pz, S.h); });
await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 400, timeout: 90000 }).catch(() => {});
check('evening: she walks to her terrace', await until(() => !!window.SK.salmaP() && !window.SK.rel.A.dest, 120000), '');
const walkUp = () => page.evaluate(() => { const K = window.SK, P = K.salmaP(); const a = K.player.h; K.walkTo(P.rx - Math.sin(a) * 1.5, P.rz - Math.cos(a) * 1.5, a); K.player.h = a; K.talk.cool = 0; });
await walkUp(); await until(() => /Salma/.test((document.querySelector('#hud .prompt') || {}).textContent || ''), 15000);
const pr = await page.evaluate(() => (document.querySelector('#hud .prompt') || {}).textContent || '');
check('prompt: Talk to Salma', /Talk to Salma/.test(pr), pr);
await page.keyboard.press('Enter'); await page.waitForTimeout(2500);
let s = await S(page); await shot(page, 's1-salma');
check('face to face with her', s.on && s.who === 'Salma' && s.opts.includes('bye') && s.opts.length <= 4 && s.opts.includes('hang'), s.who + ': ' + s.line + ' · ' + s.opts.join(','));
await choose(page, 'sweet', true); s = await S(page);
check('her answer, new lines', s.on && !s.opts.includes('sweet') && s.line.length > 5, s.line + ' · ' + s.opts.join(','));
await choose(page, 'hang', true); s = await S(page); await shot(page, 's2-walk');
check('walk with me: she comes', await page.evaluate(() => { const P = window.SK.rel.pt; return !!P && P.st === 'with' && P.A.on && window.SK.agents.ally === P.A; }), s.line);
await until(() => !window.SK.talk.on, 40000);
// 2 with him: other lines; a tea heals (a number)
await page.waitForTimeout(1200); await walkUp(); await page.waitForTimeout(500);
const o2 = await page.evaluate(() => { const K = window.SK; K.player.hp = 90; K.talkOpen(K.salmaP()); return { her: K.talk.her, opts: K.talk.opts.slice(), line: K.talk.line }; });
await page.waitForTimeout(1200); await shot(page, 's3-partner');
check('as partner: wait, tea, ...', o2.her && (o2.opts.includes('wait') || o2.opts.includes('tea') || o2.opts.includes('patch')), JSON.stringify(o2));
await choose(page, 'tea', true);
const hp = await page.evaluate(() => window.SK.player.hp);
check('a tea: healed, a number', hp > 90 && isFinite(hp), String(hp));
await page.evaluate(() => { window.SK.talkClose(); window.SK.player.hp = 9999; });
await page.waitForTimeout(1500);
// 3 he punches a passer-by: she goes for the same one, with her fists
const hit = await page.evaluate(() => { const K = window.SK, C = K.crowd, A = K.rel.pt.A;
    const P = C.list.slice(0, C.active).find(P => P.on && !P.seatArr && !P.agent && P.down <= 0 && P.crs !== 2 && P.rag < 0); if (!P) return false;
    P.chat = 30; P.brave = 0.45; P.hp = 100; window.__V = P; const a = P.rh + Math.PI;
    K.walkTo(P.rx - Math.sin(a) * 1.0, P.rz - Math.cos(a) * 1.0, a); K.player.h = a; K.arms.cur = 0;
    A.x = K.player.x - Math.cos(a) * 1.8; A.z = K.player.z + Math.sin(a) * 1.8; return true; });
await page.waitForTimeout(600);
await page.evaluate(() => window.SK.fistInput(true, null));
const joined = await until(() => { const A = window.SK.rel.pt && window.SK.rel.pt.A; return A && A.tgt && A.tgt.P === window.__V; }, 15000);
await page.waitForTimeout(900); await shot(page, 's4-together');
const bark = await page.evaluate(() => [...document.querySelectorAll('#hud .toast')].map(e => e.textContent).join(' '));
check('he attacks: she attacks the same', hit && joined, 'bark: ' + bark + ' · ' + JSON.stringify(await page.evaluate(() => { const A = window.SK.rel.pt && window.SK.rel.pt.A; return A ? { w: A.w, vhp: window.__V.hp, down: window.__V.down, salma: A.P.hp } : null; })));
await page.waitForTimeout(500); const h0 = await page.evaluate(() => window.__V.hp);
const hurtHer = await until(`window.__V.hp < ${h0} - 1 || window.__V.down > 0`, 30000);
check('her blows land', hurtHer, h0 + ' -> ' + JSON.stringify(await page.evaluate(() => [window.__V.hp, window.__V.down])));
// 4 a gun in his hand: hers too
await page.evaluate(() => { const K = window.SK; K.arms.have.fill(true); K.arms.cur = 2; });
await page.waitForTimeout(1200);
check('a gun out: she draws hers', await page.evaluate(() => window.SK.rel.pt && window.SK.rel.pt.A.w === 2), '');
await ctx.close();
// 5 arabic
({ page, ctx } = await open('ar'));
await page.evaluate(() => { const K = window.SK, r = K.rel; r.met = true; r.stage = 2; r.trust = 75; r.dangerT = 1e9; r.nextMsg = 1e9; r.awayT = 0; K.setClock(18 * 60); const S = K.cafeOf(); K.walkTo(S.px, S.pz, S.h); });
await page.waitForFunction(() => !!window.SK.salmaP(), null, { polling: 300, timeout: 60000 }).catch(() => {});
await page.evaluate(() => { const K = window.SK, P = K.salmaP(); const a = K.player.h; K.walkTo(P.rx - Math.sin(a) * 1.5, P.rz - Math.cos(a) * 1.5, a); K.player.h = a; K.talk.cool = 0; K.talkOpen(K.salmaP()); });
await page.waitForTimeout(2500); s = await S(page); await shot(page, 's5-arabic');
check('arabic', s.on && /[؀-ۿ]/.test(s.line), s.who + ': ' + s.line);
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
