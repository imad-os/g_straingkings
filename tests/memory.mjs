// (0.16.13, todo item 7: "story characters who remember him between sessions"): a mission passed with Mourad, saved; a new
// session days later: Mourad writes on WhatUp about it; his next mission opens with a line from memory under the title; a
// mission failed with someone hurt: the next one opens with that; the memory kept in the save. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/memory.mjs <out folder>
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
const port = server.address().port, Q = 'dev&nosound&gfx=2&res=3&tod=0&weather=clear';
const ready = async () => { await page.waitForFunction(() => window.SK && window.SK.player.on, null, { polling: 1000, timeout: 300000 }); await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 500, timeout: 120000 }).catch(() => {}); };
const until = (fn, s) => page.evaluate(async ([f, s]) => { const K = window.SK, t0 = K.world.time, F = eval(f); while (K.world.time - t0 < s) { if (F(K)) return true; await new Promise(r => setTimeout(r, 100)); } return !!F(K); }, [String(fn), s]);
// session 1: a new story, mission 4 (Mourad's) passed, saved
await page.goto(`http://localhost:${port}/index.html?${Q}&fresh`); await ready();
const g = await page.evaluate(async () => { const K = window.SK; K.talk.first = 1e9; K.storyBegin(3); let t0 = K.world.time; while (K.world.time - t0 < 1) await new Promise(r => setTimeout(r, 100));
    K.story.step = K.story.cur.steps.length; t0 = K.world.time; while (K.story.cur && K.world.time - t0 < 5) await new Promise(r => setTimeout(r, 100));
    const M = K.story.data.missions[3]; let g = ''; for (const S of M.steps) if (S[0] === 'say' && S[1] !== 'rayan') { g = S[1]; break; }
    return { g, idx: K.story.idx, r: K.mem.ch[g] || null, crew: Object.keys(K.mem.ch) }; });
check('a mission passed: remembered', g.idx === 4 && g.r && g.r.k === 'pass' && g.r.n === 1 && g.r.t === 1, JSON.stringify(g));
await page.evaluate(() => { const K = window.SK; K.saveGame(); const s = MyPC.load('auto', null); s.mm.l -= 3 * 1440; for (const id in s.mm.c) s.mm.c[id][6] -= 3 * 1440; MyPC.save('auto', s); });   // (as if 3 days went by)
const saved = await page.evaluate(() => MyPC.load('auto', null).mm);
check('kept in the save', saved && saved.c && saved.c[g.g] && saved.c[g.g][4] === 'pass' && JSON.stringify(saved).length < 400, JSON.stringify(saved));
// session 2, three days later: a message from him
await page.goto(`http://localhost:${port}/index.html?${Q}`); await ready();
const W = await page.evaluate(() => { const K = window.SK, out = {}; for (const who of K.wu.order) { const L = K.wu.th[who], m = L[L.length - 1]; if (m && /^wu_mem_/.test(m.k)) { out.who = who; out.k = m.k; out.p = m.p; out.q = m.q; } } return { ...out, gap: K.mem.gap, idx: K.story.idx }; });
check('days later, he writes', W.who === g.g && W.k === 'wu_mem_gap' && W.p === 3 && W.idx === 4, JSON.stringify(W));
await page.evaluate(() => window.SK.openAppId('msg')); await page.waitForTimeout(1500);
const txt = await page.evaluate(() => document.querySelector('.ph') ? document.querySelector('.ph').innerText.slice(0, 400) : '');
await page.screenshot({ path: path.join(OUT, '01-message.png') });
check('the message on the phone', /days and not a word|Tangier is quiet/.test(txt), txt.replace(/\n/g, ' | ').slice(0, 200));
await page.evaluate(() => { const K = window.SK; for (let i = 0; i < 6 && K.phone.open; i++) K.phoneInput('cancel'); }); await page.waitForTimeout(500);   // (the phone closed: the world runs again)
// his next mission opens with a line from memory
const B = await page.evaluate(async () => { const K = window.SK; K.storyBegin(4); const t0 = K.world.time; for (let w = 0; K.world.time - t0 < 0.5 && w < 300; w++) await new Promise(r => setTimeout(r, 100)); return { sub: K.mission.bannerSub, title: K.mission.banner, line: K.memLine(K.story.cur) }; });
await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, '02-mission-start.png') });
check('a mission opens with a memory', /“.+”/.test(B.sub) && /days/.test(B.sub) && B.line && B.line[0] === 'back', JSON.stringify(B));
// that mission fails with one of theirs hurt: the next start says so
const F = await page.evaluate(async () => { const K = window.SK; K.missionFail('friendDown'); let t0 = K.world.time; for (let w = 0; K.world.time - t0 < 6 && w < 900; w++) await new Promise(r => setTimeout(r, 100));
    const M = K.story.data.missions[4]; let g = ''; for (const S of M.steps) if (S[0] === 'say' && S[1] !== 'rayan') { g = S[1]; break; }
    K.storyBegin(4); t0 = K.world.time; for (let w = 0; K.world.time - t0 < 0.5 && w < 300; w++) await new Promise(r => setTimeout(r, 100));
    const t = K.text(); return { g, r: K.mem.ch[g], sub: K.mission.bannerSub, ok: t.mem_down.some(l => K.mission.bannerSub.includes(l.split('%m')[0].slice(0, 12))) }; });
await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, '03-after-fail.png') });
check('a failure remembered', F.r && F.r.k === 'down' && F.r.h === 1 && F.ok, JSON.stringify(F));
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await ctx.close(); await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
