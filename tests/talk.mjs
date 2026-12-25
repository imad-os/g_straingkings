// 0.16.0 (owner 2026-12-02: "interaction with NPCs with options like Hi, Let's eat... for all NPCs of all places and streets;
// NPCs interact with me and act smart"): A by someone = Talk; the panel (their name, their line, his answers) with the remote's
// arrows / OK / Back; answers by who they are and how they see him (a gun out: scared; memory: "you again"); directions on the
// phone, news, a tea shared (time, health, money), a robbery (money, they run, a crime), an insult (a brave one fights); inside a
// café and a club their own answers; someone speaks first; Arabic. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/talk.mjs <out folder>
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
// 1 the street: A / OK facing someone
await meet(page, { warm: 0.9, mood: 0.8, soc: 0.8, brave: 0.6, aggr: 0.2 });
await page.waitForFunction(() => /Talk/.test((document.querySelector('#hud .prompt') || {}).textContent || ''), null, { polling: 200, timeout: 5000 }).catch(() => {});
let s = await S(page);
const near = await page.evaluate(() => window.SK.talkNear() === window.__P);
check('facing someone: Talk', near && /Talk/.test(s.prompt), s.prompt + ' ' + JSON.stringify(await page.evaluate(() => { const K = window.SK, Q = K.talkNear(), P = window.__P, p = K.player; const f = (X) => X ? { d: +Math.hypot(X.rx - p.x, X.rz - p.z).toFixed(2), crs: X.crs, wit: X.wit, lead: !!X.lead, ledBy: X.lead === P, chat: +X.chat.toFixed(1), stand: X.stand, free: X.free } : null; return { Q: f(Q), P: f(P), same: Q === P }; })));
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
s = await S(page);
await shot(page, '01-street-hi');
check('the screen: name, line, a few answers', s.on && s.vis && s.who && s.line && s.opts.length >= 3 && s.opts.length <= 4 && s.opts.includes('bye'), JSON.stringify(s));
await choose(page, 'way', true);
const nav = await page.evaluate(() => ({ on: window.SK.nav.on, name: window.SK.nav.name }));
s = await S(page);
check('the way: on his phone', nav.on && / m from here/.test(s.line), s.line + ' · ' + JSON.stringify(nav));
await choose(page, 'news', true); s = await S(page);
await shot(page, '02-street-news');
check('news from the city', s.line.length > 20 && s.on, s.line);
await choose(page, 'eat', true);
const ate = await page.evaluate(() => ({ ban: window.SK.mission.banner, money: window.SK.game.money, min: Math.round(window.SK.clock.min) }));
await page.waitForTimeout(600); await shot(page, '03-tea-shared');
check('a tea shared: time, money', /Half an hour/.test(ate.ban) && ate.money === 1960 && ate.min >= 12 * 60 + 29, JSON.stringify(ate));
await page.waitForTimeout(3000);
// 2 memory: the same person again
const again = await page.evaluate(() => { const K = window.SK, P = window.__P; K.talk.cool = 0; P.chat = 4; K.walkTo(P.rx + Math.sin(P.rh) * 1.4, P.rz + Math.cos(P.rh) * 1.4, P.rh + Math.PI); K.player.h = P.rh + Math.PI; K.talkOpen(P); return { met: P.met, line: K.talk.line, memV: Math.round(P.memV * 100) / 100 }; });
check('remembered: "you again"', again.met === 2 && again.memV > 0 && /again|other day|Twice/.test(again.line), JSON.stringify(again));
await end(page);
// 3 a gun out: the same greeting, scared (counted over 12 people)
const tones = await page.evaluate(() => { const K = window.SK, out = { calm: {}, gun: {} };
    for (const mode of ['calm', 'gun']) { K.arms.have.fill(true); K.arms.cur = mode === 'gun' ? 2 : 0;
        const L = K.crowd.list.slice(0, K.crowd.active).filter(P => P.on && !P.agent).slice(0, 24);   // (0.16.12: 24, a steadier count)
        for (const P of L) { const m = P.met, v = P.memV, s0 = P.said; P.met = 0; P.memV = 0; K.talk.cool = 0; K.talkOpen(P); out[mode][K.talk.tone] = (out[mode][K.talk.tone] || 0) + 1; K.talkClose(); P.met = m; P.memV = v; P.said = s0; P.chat = 0; } }
    K.arms.cur = 0; return out; });
check('a gun out: they are scared', (tones.gun.scared || 0) >= (tones.calm.scared || 0) + 2, JSON.stringify(tones));
// 4 a robbery (a timid one, his gun out): money, they run, a crime
await page.evaluate(() => { window.SK.talk.cool = 0; window.SK.arms.cur = 2; });
await meet(page, { brave: 0.1, aggr: 0.1, warm: 0.5 });
await page.evaluate(() => window.SK.talkOpen(window.__P)); await page.waitForTimeout(400);
const m0 = await page.evaluate(() => [window.SK.game.money, window.SK.arms.crimes]);
check('a gun out: threaten or rob', await page.evaluate(() => { const T = window.SK.talk; return T.opts.includes('rob') && T.opts.includes('threat') && T.opts.length === 3; }), '');
await choose(page, 'rob'); s = await S(page);
await page.waitForTimeout(400); await shot(page, '04-robbed');
const rob = await page.evaluate(() => ({ money: window.SK.game.money, crimes: window.SK.arms.crimes, free: window.__P.free > 0 }));
check('a robbery: money, they run, a crime', rob.money > m0[0] && rob.crimes > m0[1] && rob.free && s.tone === 'scared', JSON.stringify(rob) + ' ' + s.line);
await page.waitForTimeout(2600);
// 5 an insult to a hard one (fists): he fights
// (the police stay away from here on: a witness of the robbery called them, they arrested him in the middle of this and the bail took the money for the tea and the drink)
await page.evaluate(() => { const K = window.SK; K.arms.cur = 0; K.talk.cool = 0; K.setWanted(0); K.heat.grace = 1e6; });
// (everybody near ran off from the robbery: a street further on, where people are calm)
await page.evaluate(() => { const K = window.SK; K.walkTo(-300, 180, 0); }); await page.waitForTimeout(3000);
for (let k = 0; k < 20 && !await meet(page, { brave: 1, aggr: 1, warm: 0.2, mood: 0.3 }); k++) await page.waitForTimeout(1000);
await page.evaluate(() => window.SK.talkOpen(window.__P)); await page.waitForTimeout(400);
await choose(page, 'insult', true); s = await S(page);
await page.waitForTimeout(500); await shot(page, '05-heated');
check('a taunt: he squares up', s.on && s.tone === 'angry' && s.opts.includes('defuse') && s.opts.includes('provoke'), s.line + ' ' + s.opts.join(','));
await choose(page, 'provoke'); s = await S(page);
await page.waitForTimeout(600);
const fought = await page.evaluate(() => window.SK.agents.list.some(A => A.on && A.civ && A.hostile));
await shot(page, '05-insult');
check('provoked: he fights', s.tone === 'angry' && fought, s.line + ' fought ' + fought);
await page.evaluate(() => { const K = window.SK; K.clearAgents(); K.setWanted(0); K.talkClose(); K.player.hp = 9999; });
await page.waitForTimeout(1500);
// 6 someone speaks first
await page.evaluate(() => { const K = window.SK; K.talk.cool = 0; K.setWanted && K.setWanted(0); const L = K.crowd.list.slice(0, K.crowd.active).filter(P => P.on && !P.seatArr && !P.agent && P.crs !== 2 && !P.rider && P.down <= 0 && P.rag < 0);
    const P = L[0]; P.soc = 1; P.cur = 1; P.warm = 1; P.chat = 3; P.brave = 1; P.watch = 0; P.fear = 0; P.free = 0; P.stag = 0; K.walkTo(P.rx + Math.sin(P.rh) * 2.2, P.rz + Math.cos(P.rh) * 2.2, P.rh); K.talk.first = 0; });
const first = await page.waitForFunction(() => window.SK.talk.on && window.SK.talk.ask, null, { polling: 200, timeout: 8000 }).then(() => true).catch(() => false);
s = await S(page); await shot(page, '06-speaks-first');
check('someone speaks first', first && s.opts.includes('f_no'), s.line + ' ' + s.opts.join(',') + ' ' + JSON.stringify(await page.evaluate(() => { const K = window.SK, p = K.player; return { first: K.talk.first, cool: K.talk.cool, on: p.on, cam: K.cam(), room: K.room.on, over: K.game.over, hp: p.hp, down: p.knockT, near: K.crowd.list.slice(0, K.crowd.active).filter(P => P.on && Math.hypot(P.rx - p.x, P.rz - p.z) < 4).map(P => [P.crs, P.down, P.fear, P.free, P.watch, P.rag, P.stag, !!P.agent, !!P.rider, !!P.hero, P.hp, !!P.inRoom, !!P.seatArr, P.brave, +Math.hypot(P.rx - p.x, P.rz - p.z).toFixed(1), K.game.rep, P.cur, P.soc]), heat: K.heat && K.heat.level, jobs: K.jobs && K.jobs.kind }; })));
if (first) { await page.waitForFunction(() => window.SK.talk.guard <= 0, null, { polling: 100, timeout: 20000 }).catch(() => {}); await page.keyboard.press('Enter'); await page.waitForTimeout(700); s = await S(page); const why = await page.evaluate(() => ({ menu: window.SK.menuState.open, phone: window.SK.phone.open, seq: window.SK.seq.on, cam: window.SK.cam(), knock: window.SK.player.knockT, over: window.SK.game.over })); check('his answer, then talk on', s.on && s.opts.includes('bye'), s.line + ' ' + JSON.stringify(why)); }
await end(page);
// 7 inside: a café by day, a club by night (their own answers)
async function inside(kind, night, name) {
    await page.evaluate(() => { window.SK.openMenu(false); window.SK.talkClose(); });
    const id = await page.evaluate(([kind, night]) => { const K = window.SK, S = K.SHOPS.find(q => q.tpl === kind && K.isOpen(q, night ? 23 * 60 : 11 * 60)); K.setClock(night ? 23 * 60 : 11 * 60); K.setTod(night ? 2 : 0); K.walkTo(S.px, S.pz, S.h); return S.id; }, [kind, night]);
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 400, timeout: 90000 }).catch(() => {});
    await page.evaluate((id) => window.SK.enterPlace(id), id);
    await page.waitForFunction(() => window.SK.room.on && !window.SK.inside.dir, null, { polling: 300, timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const ok = await page.evaluate(() => { const K = window.SK, L = K.crowd.extra.filter(P => P.on && P.inRoom && !P.agent && P.down <= 0);
        L.sort((a, b) => Math.hypot(a.rx - K.player.x, a.rz - K.player.z) - Math.hypot(b.rx - K.player.x, b.rz - K.player.z)); const P = L[0]; if (!P) return false;
        P.warm = 1; P.mood = 1; P.soc = 1; P.brave = 0.8; K.talk.cool = 0; K.player.x = P.rx + Math.sin(P.rh) * 1.2; K.player.z = P.rz + Math.cos(P.rh) * 1.2; K.player.h = P.rh + Math.PI; return K.talkOpen(P); });
    await page.waitForTimeout(900);
    const st = await S(page); await shot(page, name);
    const tpl = await page.evaluate(() => window.SK.club.S && window.SK.club.S.tpl);
    await end(page); await page.evaluate(() => window.SK.leaveClub()); await page.waitForFunction(() => !window.SK.room.on && !window.SK.inside.dir, null, { polling: 300, timeout: 40000 }).catch(() => {});
    await page.waitForTimeout(1500);
    return Object.assign({ ok, tpl }, st);
}
const cafe = await inside('cafe', false, '07-cafe');
check('a café: eat offered, few lines', cafe.ok && cafe.tpl === 'cafe' && cafe.opts.includes('eat') && cafe.opts.length <= 4, cafe.ok + ' ' + cafe.tpl + ': ' + cafe.opts.join(','));
const club = await inside('club', true, '08-club');
check('a club: a drink', club.ok && club.tpl === 'club' && club.opts.includes('drink'), club.tpl + ': ' + club.opts.join(','));
await ctx.close();
// 8 Arabic
({ page, ctx } = await open('ar'));
await meet(page, { warm: 0.9, mood: 0.8, soc: 0.8 });
await page.evaluate(() => window.SK.talkOpen(window.__P)); await page.waitForTimeout(800);
s = await S(page); await shot(page, '09-arabic');
check('arabic', s.on && /[\u0600-\u06FF]/.test(s.line + s.who), s.who + ': ' + s.line);
await ctx.close();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
