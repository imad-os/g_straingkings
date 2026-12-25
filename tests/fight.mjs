// Street fighting, Stage 1 (COMBAT.md): the fight lab (?dev&fightlab: a training dummy, the world paused and stepped 60 Hz at a time,
// the lab's side / front cameras), the jab, the cross and the lead hook each landing on the dummy's head at its contact moment with
// its hitstop, the one hit reacting, a body shot, one button chaining three blows (presses made early wait for the chain window),
// the out-of-reach miss, nothing left running afterwards (the layer out, his walk back), the Developer tools row and the fight
// clubs' own row untouched. Screenshots of each phase. Must print "all passed".
//   SDK=/path/to/mypc-sdk.js node tests/fight.mjs <out folder>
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
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = [], glErr = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (/GL_INVALID|WebGL: /.test(m.text())) glErr.push(m.text()); });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(16) + ' ' + info); if (!ok) fails++; }
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 }).catch(() => {});

// (nodesync: an ordinary canvas, so the pictures are whole frames; the game runs a low-latency one)
await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&story=3&fightlab&nostory&tod=0&res=3&nodesync`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
await page.mouse.click(640, 360).catch(() => {});
await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 500, timeout: 200000 });
await page.waitForTimeout(2000);
const lab0 = await page.evaluate(() => { const K = window.SK; return { on: K.lab.on, dummy: !!(K.lab.dummy && K.lab.dummy.on), tag: K.lab.dummy && K.lab.dummy.tag }; });
check('lab', lab0.on && lab0.dummy && lab0.tag === 'dummy', JSON.stringify(lab0));

// every step asked for taken (SwiftShader is slow: a fixed wait read it too soon)
// (0.74.0) at most three steps asked for at a time: since 0.44.3 a drawn frame plays no more than CATCH steps, the rest were lost and
// every blow stopped before its contact
const step = (n) => page.evaluate((n) => new Promise((ok) => { const L = window.SK.lab, f = () => { if (!(L.stepReq > 0)) { if (n <= 0) { ok(); return; } const k = Math.min(3, n); L.stepReq += k; n -= k; } requestAnimationFrame(f); }; f(); }), n);
const drained = () => page.waitForFunction(() => !(window.SK.lab.stepReq > 0), null, { polling: 100, timeout: 60000 });
// one blow, stepped: returns what happened at each step asked for (and pictures of them)
async function blow(name, force, dist, cam, steps, presses, worn, kick) {
    await page.evaluate(([d, f, c, w]) => { const K = window.SK; K.lab.paused = false; K.fightReset(); K.labDummy(d); K.lab.dummy.P.bal = w ? 1e6 : 0; K.fightDev.force = f; K.lab.cam = c; const L = K.fighter.last; L.hits = 0; L.misses = 0; L.zone = -1; }, [dist, force, cam, !!worn]);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.SK.lab.paused = true; });
    await page.waitForTimeout(300);
    const hit1 = (k) => { const K = window.SK; if (k) { K.lab.dummy.P.threat = true; K.kickTry(); } else K.fistInput(true, K.lab.dummy.P); };
    await page.evaluate(hit1, !!kick);
    const log = []; let done = 0;
    const press = presses || [];
    for (const s of steps) {
        for (const q of press) if (q > done && q <= s) { await step(q - done); done = q; await drained(); await page.waitForTimeout(250); await page.evaluate(hit1, !!kick); }
        await step(s - done); done = s;
        await drained();
        await page.waitForTimeout(450);
        const st = await page.evaluate(() => {
            const K = window.SK, F = K.fighter, L = F.last, A = K.lab.dummy, X = K.reactsOf ? K.reactsOf(A.P) : 0;
            return { m: F.m ? F.m.id : '', t: Math.round(F.t), stop: F.stop > 0, w: F.w, hits: L.hits, misses: L.misses, zone: L.zone, chain: F.chain, react: X };
        });
        log.push(st);
        if (cam >= 0) await shot(name + '-' + String(s).padStart(2, '0'));
    }
    return log;
}
const jab = await blow('jab', 'jab', 1.0, 2, [3, 10, 13, 45]);   // (0.17.6: the library's clips: contact ~150 ms, over ~650 ms)
check('jab', jab[1].hits === 1 && jab[1].zone >= 0 && jab.some(s => s.stop) && jab[3].m === '', 'hit ' + jab[1].hits + ', hitstop ' + jab.some(s => s.stop) + ', over at step 45: ' + (jab[3].m === ''));
check('reaction', jab.some(s => s.react > 0), 'the dummy reacting: ' + jab.map(s => s.react).join(','));
const cross = await blow('cross', 'cross', 1.0, 3, [4, 13, 16, 60]);
check('cross', cross.some(s => s.hits === 1) && cross.some(s => s.stop) && cross[3].m === '', cross.map(s => s.m + ':' + s.t + (s.stop ? ' stop' : '')).join(', '));
const hook = await blow('hook', 'hook', 0.7, 1, [6, 9, 15, 30]);
check('hook', hook.some(s => s.hits === 1) && hook.some(s => s.stop), hook.map(s => s.m + ':' + s.t + (s.stop ? ' stop' : '')).join(', '));
const far = await blow('miss', 'hook', 2.2, -1, [40]);   // (0.17.12: he slides in up to 0.45 m after him: 2.2 m is still out of reach)
check('out of reach', far[0].misses === 1 && far[0].hits === 0 && far[0].m === '', 'a hook at 2.2 m: misses ' + far[0].misses);
// one button: the first press, then two more made early (during the blow before): three blows chained
const chain = await blow('chain', '', 1.0, 1, [10, 25, 40, 55, 70, 95], [12, 30]);
const ids = []; for (const s of chain) if (s.m && ids[ids.length - 1] !== s.m + s.chain) ids.push(s.m + s.chain);
check('combo', chain.some(s => s.chain === 3) && chain[chain.length - 1].hits >= 3, ids.join(' -> ') + ', hits ' + chain[chain.length - 1].hits + '  ' + chain.map(s => s.m + s.chain + ':' + s.t).join(' '));
// (Stage 2) the lunge from 2 m: it lands; a fresh dummy stays up (0.17.11: one blow never knocks down)
const lunge0 = await blow('lunge fresh', 'lunge', 2.0, 2, [6, 14, 40, 90, 200]);
const kn0 = await page.evaluate(() => window.SK.lab.dummy.P.knock);
check('one blow: up', lunge0.some(s => s.hits === 1) && kn0 === 0, 'knock ' + kn0);
// ...a worn-down one (his balance gone) is knocked down (the library's knockback), lies, gets up
const lunge = await blow('lunge', 'lunge', 2.0, 2, [6, 14, 40, 90, 200], null, true);
const kn = await page.evaluate(() => { const K = window.SK, D = K.lab.dummy; return { knock: D.P.knock, clip: Object.keys(K.crowd.J.clips).find(k => K.crowd.J.clips[k] === D.P.clip) }; });
check('lunge 2 m', lunge.some(s => s.hits === 1) && lunge.some(s => s.stop), lunge.map(s => s.m + ':' + s.t + (s.stop ? ' stop' : '')).join(', '));
await step(200); await page.waitForTimeout(3000);
const up = await page.evaluate(() => { const K = window.SK, D = K.lab.dummy; return { knock: D.P.knock, clip: Object.keys(K.crowd.J.clips).find(k => K.crowd.J.clips[k] === D.P.clip) }; });
check('knocked, up', kn.knock > 0 && up.knock === 0, 'during: ' + JSON.stringify(kn) + ', after: ' + JSON.stringify(up));
// (Stage 2, the owner's Mixamo clips) the power right hand at 0.9 m, the kick at 1.3 m: each lands
const pw = await blow('power', 'power', 0.9, 2, [8, 14, 30, 60]);
check('power hand', pw.some(s => s.hits === 1) && pw.some(s => s.m === 'power'), pw.map(s => s.m + ':' + s.t + (s.stop ? ' stop' : '')).join(', '));
const kk = await blow('kick', 'kick', 1.3, 1, [10, 18, 30, 80]);
check('kick', kk.some(s => s.hits === 1) && kk.some(s => s.m === 'kick'), kk.map(s => s.m + ':' + s.t + (s.stop ? ' stop' : '')).join(', '));
// (0.17.15) the three more kicks: the long roundhouse from 2 m, the high round kick, the quick body kick; then the kick button's
// combo from 2 m (the roundhouse, then two more)
await page.evaluate(() => { const K = window.SK, C = K.crowd; window.__hid2 = []; for (let k = 0; k < C.active; k++) { const Q = C.list[k]; if (Q.on && Q !== K.player.P && Q.down <= 0) { window.__hid2.push(Q); Q.down = 9; } } });
for (const [id, d] of [['round', 2.0], ['mma', 1.3], ['snap', 1.1]]) {
    const r = await blow(id, id, d, 1, [8, 16, 24, 30, 90]);
    check('kick ' + id, r.some(s => s.hits === 1 && s.m === id) && r[4].m === '', d + ' m: ' + r.map(s => s.m + ':' + s.t + (s.stop ? ' stop' : '')).join(', '));
}
const kc = await blow('kcombo', '', 2.0, 1, [14, 30, 40, 50, 60, 70, 80, 90, 105, 130, 137, 145, 160], [20, 55], false, true);
const kids = []; for (const s of kc) if (s.m && kids[kids.length - 1] !== s.m) kids.push(s.m);
check('kick combo 2 m', kids.join() === 'round,kick,mma' && kc.some(s => s.chain === 3) && kc[kc.length - 1].hits >= 3, kids.join(' -> ') + ', hits ' + kc[kc.length - 1].hits + '  ' + kc.map(s => s.m + s.chain + ':' + s.t + ' h' + s.hits + ' x' + s.misses).join(' | '));
await page.evaluate(() => { for (const Q of window.__hid2) Q.down = 0; });
// the kick button (X): a kick with someone in reach in front, nothing with no one (kickTry false)
const kx = await page.evaluate(async () => { const K = window.SK, C = K.crowd, hid = []; for (let k = 0; k < C.active; k++) { const Q = C.list[k]; if (Q.on && Q.down <= 0) { hid.push(Q); Q.down = 9; } } K.lab.paused = false; K.fightReset(); K.fightDev.force = ''; K.labDummy(1.3); K.lab.dummy.P.threat = true; await new Promise(r => setTimeout(r, 800)); const near = K.kickTry();
    K.fightReset(); const D = K.lab.dummy, x = D.P.rx, z = D.P.rz; K.labDummy(6); await new Promise(r => setTimeout(r, 800)); const far = K.kickTry(); K.fightReset(); for (const Q of hid) Q.down = 0; return { near, far }; });
check('kick needs reach', kx.near === true && kx.far === false, JSON.stringify(kx));
// (0.17.12) auto aim (the dummy marked a threat: chosen over people passing in front, as an enemy is): the dummy 35 degrees off his facing, 1.1 m: one press (no forced move) lands; 3.5 m away: faced, no blow
async function offAim(dist, turn) {
    await page.evaluate(([d, a]) => { const K = window.SK, p = K.player; K.lab.paused = false; K.fightReset(); K.labDummy(d); K.lab.dummy.P.threat = true; K.fightDev.force = ''; const L = K.fighter.last; L.hits = 0; L.misses = 0; }, [dist, turn]);
    await page.waitForTimeout(1500); await page.evaluate(() => { window.SK.lab.paused = true; }); await page.waitForTimeout(300);
    await page.evaluate(a => { const p = window.SK.player; p.h += a; p.wantH = p.h; }, turn);
    await page.evaluate(() => { window.SK.fistInput(true, null); });
    await step(3); await page.waitForTimeout(400);
    const mid = await page.evaluate(() => { const F = window.SK.fighter; return F.m ? F.m.id : ''; });
    await step(60); await page.waitForTimeout(1200);
    return await page.evaluate(([m]) => { const K = window.SK, p = K.player, A = K.lab.dummy, L = K.fighter.last; return { m, hits: L.hits, misses: L.misses, turned: Math.abs(Math.atan2(A.P.rx - p.x, A.P.rz - p.z) - p.h) < 0.15 }; }, [mid]);
}
const off = await offAim(1.1, 0.6);
check('auto aim', off.hits === 1 && off.turned, JSON.stringify(off));
// (passers-by within reach would rightly be punched: kept out of it for this one)
await page.evaluate(() => { const K = window.SK, C = K.crowd, D = K.lab.dummy; window.__hid = []; for (let k = 0; k < C.active; k++) { const Q = C.list[k]; if (Q.on && Q !== K.player.P && Q.down <= 0) { window.__hid.push(Q); Q.down = 9; } } });
const far3 = await offAim(3.5, 0.4);
await page.evaluate(() => { for (const Q of window.__hid) Q.down = 0; });
check('too far: faced', far3.m === '' && far3.hits === 0 && far3.misses === 0 && far3.turned, JSON.stringify(far3));
await page.evaluate(() => { window.SK.lab.paused = false; });
// (Stage 2) from 2 m one button: the lunge opens the chain
const far2 = await blow('far chain', '', 2.0, 1, [10, 30], [14]);
check('opens with lunge', far2[0].m === 'lunge', far2.map(s => s.m + s.chain).join(', '));
// (Stage 2) a fighter with fists, 2.45 m away (inside 2.6 m: his lunge roll, set, is kept), ready: lunges at him, then jab / cross; he is knocked down by it now and then
const npc = await page.evaluate(() => { const K = window.SK, p = K.player; K.fightReset(); K.lab.paused = true; p.hp = 5000;
    const A = K.spawnAgent(1, 0, p.x + Math.sin(p.h) * 2.45, p.z + Math.cos(p.h) * 2.45, p.h + Math.PI); K.setHostile(A, true); A.cool = 0; A.lr = 1; window.__A = A; return !!A; });
const nseen = {}; let nk = false;
for (let k = 0; k < 24 && npc; k++) {
    await step(k < 10 ? 4 : 15); await page.waitForTimeout(350);
    const r = await page.evaluate(() => { const A = window.__A, p = window.SK.player; return { mv: A.mv ? A.mv.anim.clip : '', kt: p.knockT }; });
    if (r.mv) nseen[r.mv] = 1; if (r.kt > 0) nk = true;
}
const nhp = await page.evaluate(() => { const K = window.SK, A = window.__A, p = K.player, h = p.hp; if (A) K.clearAgents(); p.hp = 100; p.knockT = 0; return h; });
check('npc moves', nseen.lunge && (nseen.jab || nseen.cross || nseen.snap) && nhp < 5000, Object.keys(nseen).join(', ') + ', he lost ' + Math.round(5000 - nhp) + ' hp, knocked down: ' + nk);
// afterwards: let go, the layer out, he walks again (nothing stuck)
await page.evaluate(() => { const K = window.SK; K.lab.paused = false; K.fightDev.force = ''; K.lab.cam = 0; });
await page.waitForFunction(() => { const K = window.SK; return !K.fighter.m && K.fighter.w < 0.01 && K.player.act !== 'fight'; }, null, { polling: 250, timeout: 60000 }).catch(() => {});   // (the guard held 2.5 s of game time, then out)
const after = await page.evaluate(() => { const K = window.SK, F = K.fighter; return { m: !!F.m, w: F.w, act: K.player.act, strike: K.player.strike }; });
check('released', !after.m && after.w < 0.01 && after.act !== 'fight' && !after.strike, JSON.stringify(after));
await shot('after');
// Developer tools > Fight lab (its own row; the fight clubs' row keeps its name: tests/ring.mjs)
const rowName = await page.evaluate(() => { const t = window.SK.text(); return [t.n_fightlab, t.n_fight]; });
check('strings', rowName[0] && rowName[1] && rowName[0] !== rowName[1], rowName.join(' / '));
check('page', errors.length === 0 && glErr.length === 0, errors.length + ' page errors, ' + glErr.length + ' GL errors ' + (errors[0] || glErr[0] || ''));
console.log(fails ? fails + ' failed' : 'all passed');
await browser.close(); server.close();
process.exit(fails ? 1 : 0);
