// 0.15.1 (owner: "he can have a girlfriend and a relationship"): Salma. Met at a café terrace in the evening (A / OK: her number);
// her WhatUp thread (her card, the rows); a dinner (asked, the time named, she waits at the café, A / OK: dinner, a card, 150 DH);
// a walk on the Corniche (she walks beside him); something sweet and a gift; together: a night at his place (a fade to black,
// the morning after); someone following her (the men dealt with: safe); a date missed (trust down, half since 0.16.26); the save; Arabic.
// Must print "all passed".   SDK=/path/to/mypc-sdk.js node tests/romance.mjs <out folder>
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

const R = (page) => page.evaluate(() => { const r = window.SK.rel; return { met: r.met, stage: r.stage, love: Math.round(r.love), trust: Math.round(r.trust), date: r.date ? r.date.kind + ':' + r.date.st : '', A: !!(r.A && r.A.on), nights: r.nights, danger: !!r.danger, money: window.SK.game.money, clock: Math.round(window.SK.clock.min), last: (window.SK.wu.th.salma || []).slice(-1).map(m => m.k)[0] || '' }; });
const settle = async (page) => { await page.waitForFunction(() => window.SK.LOAD.on, null, { polling: 200, timeout: 4000 }).catch(() => {}); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {}); };
const until = (page, fn, ms) => page.waitForFunction(fn, null, { polling: 300, timeout: ms || 60000 }).then(() => true).catch(() => false);
const nextTo = (page) => page.evaluate(() => { const K = window.SK, A = K.rel.A; K.walkTo(A.x + Math.sin(A.h) * 1.4, A.z + Math.cos(A.h) * 1.4, A.h + Math.PI); });
{
    const { page, ctx } = await open('en-US', '&tod=1', true);
    await page.evaluate(() => { const K = window.SK; K.game.money = 5000; K.game.rep = 500; K.rel.dangerT = 1e9; K.setClock(18 * 60); K.world.noTraffic = true; const S = K.cafeOf(); K.walkTo(S.px + Math.cos(S.h) * 9, S.pz - Math.sin(S.h) * 9, S.h + Math.PI / 2); });
    await settle(page);
    const met0 = await until(page, () => window.SK.rel.A && window.SK.rel.A.on && !window.SK.rel.A.dest, 120000);   // (0.22.0: she walks there)
    await nextTo(page); await page.waitForTimeout(1500);
    const prompt = await page.textContent('#hud .prompt').catch(() => '');
    await shot(page, '01-meet');
    await page.evaluate(() => window.SK.relTalk()); await page.waitForTimeout(1500);
    let r = await R(page);
    await shot(page, '02-met-card');
    check('met at the café', met0 && /Talk to her/.test(prompt) && r.met && r.stage === 1 && r.last === 'rl_hi', prompt + ' ' + JSON.stringify(r));
    // her thread
    await page.evaluate(() => { window.SK.openAppId('msg'); }); await page.waitForTimeout(500);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700);
    const th = await page.evaluate(() => ({ title: (document.querySelector('.ph-head b') || {}).textContent, card: (document.querySelector('.ph-card') || {}).innerText || '', rows: [...document.querySelectorAll('.ph-row .tx b')].map(e => e.textContent) }));
    await shot(page, '03-thread');
    check('her thread: card, rows', th.title === 'Salma' && /Talking/i.test(th.card) && th.rows.includes('Ask her out ›') && th.rows.includes('Send a gift ›'), JSON.stringify(th).slice(0, 260));
    await page.evaluate(() => window.SK.openPhone(false));
    // a dinner: asked, she names 20:00, she waits at the café, dinner
    await page.evaluate(() => { window.SK.askOut('dinner'); });
    const txt = await page.evaluate(() => { const L = window.SK.wu.th.salma, m = L[L.length - 1]; return m.k + ' ' + m.p; });
    await page.evaluate(() => { const K = window.SK; K.setClock(19 * 60 + 45); const S = K.cafeOf(); K.walkTo(S.px + Math.cos(S.h) * 12, S.pz - Math.sin(S.h) * 12, S.h); });
    await settle(page);
    const there = await until(page, () => window.SK.rel.A && window.SK.rel.A.on && !window.SK.rel.A.dest && window.SK.rel.date && window.SK.rel.date.st === 0, 120000);
    await nextTo(page); await page.waitForTimeout(1500);
    const pr2 = await page.textContent('#hud .prompt').catch(() => '');
    const m0 = (await R(page)).money;
    await page.evaluate(() => window.SK.relTalk()); await page.waitForTimeout(1200);
    r = await R(page);
    await shot(page, '04-dinner-card');
    check('a dinner date', txt === 'rl_ok_dinner 1200' && there && /dinner/.test(pr2) && m0 - r.money === 150 && r.love >= 18 && !r.date, txt + ' · ' + pr2 + ' · ' + JSON.stringify(r));
    // a walk on the Corniche: she walks beside him to the end
    await page.evaluate(() => { const K = window.SK; K.rel.date = null; K.askOut('walk'); const D = K.rel.date; K.setClock(18 * 60 + 15); K.rel.day = Math.floor(D.at / 1440); K.walkTo(D.x + 8, D.z + 8, 0); });
    await settle(page);
    await until(page, () => window.SK.rel.A && window.SK.rel.A.on && !window.SK.rel.A.dest, 120000);
    await nextTo(page); await page.waitForTimeout(800);
    await until(page, () => window.SK.rel.date && window.SK.rel.date.st === 1, 20000);
    const C = await page.evaluate(() => { const K = window.SK, D = K.rel.date; return D ? [D.x, D.z, K.mission.tx, K.mission.tz] : null; });
    for (let k = 1; k <= 6; k++) { await page.evaluate(([C, k]) => { const K = window.SK, x = C[0] + (C[2] - C[0]) * k / 6, z = C[1] + (C[3] - C[1]) * k / 6; K.walkTo(x, z, Math.atan2(C[2] - C[0], C[3] - C[1])); }, [C, k]); await page.waitForTimeout(k === 3 ? 2500 : 900); if (k === 3) await shot(page, '05-walk'); }
    await page.waitForTimeout(1500);
    r = await R(page);
    check('a walk on the Corniche', !!C && !r.date && r.love >= 25, JSON.stringify(r));
    check('his girlfriend after two dates (0.16.26)', r.stage === 3, JSON.stringify(r));
    // something sweet, a gift
    const g0 = (await R(page)).money;
    await page.evaluate(() => { window.SK.sendSweet(); window.SK.sendGift(1); }); await page.waitForTimeout(500);
    r = await R(page);
    check('sweet words and a gift', g0 - r.money === 900 && r.love >= 38, JSON.stringify(r));
    // together: a night at his place
    await page.evaluate(() => { const K = window.SK; K.age.v = 1; K.age.kid = false; K.setMature(true); K.rel.love = 80; K.rel.trust = 70; K.rel.stage = 3; K.rel.date = null; K.askOut('home'); const D = K.rel.date; K.rel.day = Math.floor(D.at / 1440); K.setClock(21 * 60 + 50); K.walkTo(D.x + 5, D.z + 5, 0); });
    await settle(page);
    await until(page, () => window.SK.rel.A && window.SK.rel.A.on && !window.SK.rel.A.dest, 120000);
    await nextTo(page); await page.waitForTimeout(1200);
    await page.evaluate(() => window.SK.enterPlace('home'));
    await until(page, () => window.SK.rel.nights > 0, 40000);
    await page.waitForTimeout(800); await shot(page, '06-night-card');
    r = await R(page);
    check('a night together: the morning after', r.stage === 3 && r.nights === 1 && r.clock >= 8 * 60 && r.clock < 10 * 60, JSON.stringify(r));
    await page.evaluate(() => window.SK.leaveClub()); await page.waitForTimeout(3000);
    await until(page, () => window.SK.wu.th.salma.some(m => m.k === 'rl_morning'), 30000);   // (her morning message comes a few seconds later)
    // danger: someone follows her; the men dealt with
    await page.evaluate(() => { const K = window.SK; K.dangerNow(); K.walkTo(K.rel.hx + 20, K.rel.hz + 20, 0); });
    await settle(page);
    const men = await until(page, () => window.SK.rel.danger && window.SK.rel.danger.st === 1, 30000);
    await page.waitForTimeout(1500); await shot(page, '07-danger');
    await page.evaluate(() => { for (const M of window.SK.rel.danger.men) { M.P.hp = 0; M.on = false; } });
    await until(page, () => !window.SK.rel.danger, 15000);
    r = await R(page);
    check('danger: safe', men && !r.danger && r.last === 'rl_safe', JSON.stringify(r));
    // a date missed
    const t0 = (await R(page)).trust;
    await page.evaluate(() => { const K = window.SK; K.askOut('dinner'); const D = K.rel.date; K.rel.day = Math.floor((D.at + 120) / 1440); K.setClock((D.at + 120) % 1440); });
    await until(page, () => !window.SK.rel.date, 15000);
    r = await R(page);
    check('a date missed: trust down', r.trust <= t0 - 7 && r.last === 'rl_noshow', t0 + ' -> ' + r.trust);
    // (0.17.7) busy at the hour (a job): she moves it two hours later and says so, no no-show
    await page.evaluate(() => { const K = window.SK; K.rel.date = null; K.askOut('walk'); const D = K.rel.date; K.rel.day = Math.floor(D.at / 1440); K.setClock((D.at - 10) % 1440); K.jobs.kind = 'courier'; });
    await page.waitForTimeout(1500);
    const lat = await page.evaluate(() => { const K = window.SK, L = K.wu.th.salma, m = L[L.length - 1]; K.jobs.kind = ''; return { k: m.k, date: !!K.rel.date, at: K.rel.date && K.rel.date.at, th: L.slice(-12).map(x => x.k + '@' + Math.round(x.m)).join(' ') }; });
    check('busy at the hour: moved later', lat.k === 'rl_later' && lat.date, JSON.stringify(lat));
    // (0.17.7) early at the place: Wait for Salma, then she comes
    await page.evaluate(() => { const K = window.SK, D = K.rel.date; K.setClock((D.at - 100 + 1440) % 1440); K.walkTo(D.x + 3, D.z + 3, 0); });
    await settle(page); await page.waitForTimeout(1200);
    const pw = await page.textContent('#hud .prompt').catch(() => '');
    await page.evaluate(() => window.SK.relTalk());
    const came = await until(page, () => window.SK.rel.A && window.SK.rel.A.on && !window.SK.rel.A.dest && window.SK.rel.date && window.SK.rel.date.st === 1, 120000);
    await shot(page, '08-waited');
    check('early: wait for her, she comes', /Wait for Salma/.test(pw) && came, pw);
    await page.evaluate(() => { const K = window.SK; K.rel.date = null; K.jobs.kind = ''; });
    // the save
    await page.evaluate(() => window.SK.saveGame());
    const sv = await page.evaluate(() => MyPC.load('auto', null).gf);
    check('in the save', sv && sv.m === 1 && sv.n === 1, JSON.stringify(sv));
    await ctx.close();
}
{
    const { page, ctx } = await open('ar', '', true);
    await page.evaluate(() => { const K = window.SK; K.rel.met = true; K.rel.stage = 2; K.rel.love = 40; window.SK.wu.th.salma = [{ k: 'rl_hi', m: 600 }]; window.SK.wu.order.unshift('salma'); window.SK.wu.ver++; });
    await page.evaluate(() => window.SK.openAppId('msg')); await page.waitForTimeout(500);
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(700);
    const th = await page.evaluate(() => ({ title: (document.querySelector('.ph-head b') || {}).textContent, rows: [...document.querySelectorAll('.ph-row .tx b')].map(e => e.textContent) }));
    await shot(page, '08-arabic');
    check('arabic', th.title === 'سلمى' && th.rows.some(r => /ادعُها/.test(r)), JSON.stringify(th).slice(0, 200));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
