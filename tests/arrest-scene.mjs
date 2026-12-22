// (0.53.0) the arrest played and each call's crime: pictures of the cuffing at its moments from the side and behind, the prisoner's
// car, every kind of call under way; checks: cuffs on, wrists together behind him, the car comes and takes him, the thief drives
// off / is stopped, nobody just stands.   SDK=... PWCHROME=... node tests/arrest-scene.mjs <out> [cuff,rob,fight,...,stolen,chase]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(process.argv[2] || 'shots'), ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 560000);
const server = await new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: process.env.LOC || 'en-US' })).newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: process.env.SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errors.push(m.text()); });
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=1&res=2&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(500); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const ev = (f, a) => page.evaluate(f, a), want = (k) => !ONLY || ONLY.includes(k);
await ev(() => { const K = window.SK; K.setClock(11 * 60); K.cop.nextT = 9999; K.career.caseDay = K.career.day; });
await settle();
await ev(() => window.SK.stationUse('shift')); await page.waitForTimeout(500);
// a call of one kind, him at d metres from it along the street
async function scene(kind, d) {
    await ev((k) => { const K = window.SK; K.copReset(); K.player.hp = 100; K.cop.want = k; K.cop.nextT = 0; }, kind);
    await page.waitForFunction(() => window.SK.cop.call, null, { polling: 100, timeout: 30000 });
    await ev(([k, dd]) => { const K = window.SK, C = K.cop.call; K.cop.nextT = 9999; C.kind = k; K.copOrder('accept'); const x = C.x + Math.sin(C.h) * dd, z = C.z + Math.cos(C.h) * dd; K.walkTo(x, z, C.h + Math.PI); K.player.camYaw = C.h + Math.PI; }, [kind, d]);
    await settle();
    await page.waitForFunction(() => window.SK.cop.call && window.SK.cop.call.st === 2 && window.SK.cop.call.sus.length, null, { polling: 100, timeout: 30000 });
}
const card = () => ev(() => (document.querySelector('.pcall') || {}).innerText || '');
const stateOf = () => ev(() => { const C = window.SK.cop.call; return C ? { kind: C.kind, ph: C.phase, sus: C.sus.map(A => [A.sus && A.sus.st, A.sus && A.sus.act, Math.round(A.x), Math.round(A.z), A.w, A.mode, A.pose]), v: C.N ? C.N.v : null } : null; });
// look at (x, y, z) from the side: the camera held there
const lookAt = (who, dx, dist, up) => ev(([w, a, di, u]) => { const K = window.SK; const A = w === 'sus' ? K.cop.call.sus[0] : w; K.player.camYaw = a; }, [who, dx, dist, up]);

if (want('cuff')) {
    await ev(() => { window.SK.cop.blind = true; }); await scene('sus', 14);   // (0.74.0: one who gives up: since 0.54.0 a call's suspect runs or fights by his crime, `act`)
    await ev(() => { const K = window.SK, A = K.cop.call.sus[0]; A.sus.nat = 0; A.sus.act = ''; const C = K.cop.call, b = C.out2; K.walkTo(A.x + Math.sin(C.h) * 1.9, A.z + Math.cos(C.h) * 1.9, C.h + Math.PI); K.player.camYaw = C.h + Math.PI; });
    await settle();
    await ev(() => { const K = window.SK; K.copOrder('stop'); K.copOrder('hands'); }); await page.waitForTimeout(700); await shot('cuff0_hands');
    const st0 = await ev(() => window.SK.cop.call.sus[0].sus.st); check(st0 === 'hands', 'hands up (' + st0 + ')');
    await ev(() => window.SK.copOrder('cuff'));
    for (const [n, ph, t] of [['1_step', 0, 0.3], ['2_right', 1, 0.6], ['3_first', 1, 0.95], ['4_left', 1, 1.4], ['5_both', 1, 1.75], ['6_shoulder', 1, 2.2]]) {
        await ev(([p, q]) => { const K = window.SK; K.stopWhen(() => !K.AR.on || (K.AR.ph === p && K.AR.t >= q)); }, [ph, t]);
        await page.waitForFunction(() => window.SK.isHeld(), null, { polling: 50, timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(150); await shot('cuff' + n);
        await ev(() => window.SK.stopWhen(null)); await ev(() => window.SK.hold(false));
    }
    await page.waitForFunction(() => window.SK.cop.call.sus[0].sus.st === 'cuffed', null, { polling: 100, timeout: 8000 }).catch(() => {});
    const c = await ev(() => { const A = window.SK.cop.call.sus[0]; return { st: A.sus.st, cuff: A.cuff, cl: A.cl, cr: A.cr }; });
    check(c.st === 'cuffed' && c.cuff === 2 && c.cl === 1 && c.cr === 1, 'cuffed: both wrists (' + JSON.stringify(c) + ')');
    await page.waitForTimeout(900); await shot('cuff7_done');
    await ev(() => { const K = window.SK, A = K.cop.call.sus[0]; K.walkTo(A.x - Math.sin(A.h) * 1.4, A.z - Math.cos(A.h) * 1.4, A.h + Math.PI); K.player.camYaw = A.h + 0.5; }); await page.waitForTimeout(900); await shot('cuff8_behind');
    await ev(() => window.SK.copOrder('search')); await page.waitForTimeout(1700); await shot('cuff9_search'); await page.waitForFunction(() => !window.SK.AR.on, null, { polling: 100, timeout: 9000 });
    console.log('     before arrest', JSON.stringify(await stateOf())); await ev(() => { window.SK.cop.call.kind = 'case'; window.SK.copOrder('arrest'); });   /* (booked on the spot as in a story case: the police car; a call's custody run: tests/subdue.mjs) */ for (let i = 0; i < 5; i++) { await page.waitForTimeout(450); console.log('     ', JSON.stringify(await stateOf()), JSON.stringify(await ev(() => [window.SK.CUST.length, window.SK.AR.on, window.SK.cop.lastRes]))); }
    const cu = await ev(() => window.SK.CUST.map(C => ({ st: C.st, car: !!C.N })));
    check(cu.length === 1 && cu[0].car, 'booked: a police car is on its way (' + JSON.stringify(cu) + ')');
    let last = 99, seen = 0, d0 = 1e9; for (let i = 0; i < 330; i++) {
        const q = await ev(() => { const K = window.SK, C = K.CUST[0]; if (!C) return null; if (C.A) K.player.camYaw += 0; return { st: C.st, d: C.A && C.N ? Math.hypot(C.A.x - C.N.c.x, C.A.z - C.N.c.z) : -1, x: C.N && C.N.c.x, z: C.N && C.N.c.z }; });
        if (!q) break; if (q.x) await ev(([x, z]) => { const p = window.SK.player; p.camYaw = Math.atan2(x - p.x, z - p.z); }, [q.x, q.z]);
        if (q.d >= 0) { d0 = Math.min(d0, q.d); if (q.st === 1) last = q.d; } if (q.st === 1 && seen < 1) { seen = 1; await page.waitForTimeout(500); await shot('car1_here'); } if (q.st === 2 && seen < 2) { seen = 2; await page.waitForTimeout(1500); await shot('car2_leaves'); break; }
        await page.waitForTimeout(300);
    }
    check(seen === 2 && last < 3, 'the car came, he walked to its door (' + last.toFixed(1) + ' m) and it drove off');
}
for (const [k, d] of [['rob', 30], ['fight', 13], ['snatch', 30], ['vandal', 19], ['sus', 16], ['armed', 54], ['stolen', 30]]) {
    if (!want(k)) continue;
    await scene(k, d);
    if (k === 'stolen') { const q0 = await ev(() => { const C = window.SK.cop.call, A = C.sus[0]; return { st: A.sus.st, N: !!C.N, inCar: !!A.inCar }; }); check(q0.st === 'drive' && q0.N && q0.inCar, 'stolen: the thief is already at the wheel when he gets there (' + JSON.stringify(q0) + ')'); }   // (0.54.0)
    const a = await stateOf(); const mv = []; for (let i = 0; i < 8; i++) { mv.push(await ev(() => { const A = window.SK.cop.call && window.SK.cop.call.sus[0]; return A ? [A.P.clip && A.P.frame, A.x, A.z, A.pose, A.act].join() : ''; })); await page.waitForTimeout(300); }
    const before = await stateOf();
    await ev((kk) => { const K = window.SK, C = K.cop.call, A = C.sus[0], p = K.player; if (A && kk !== 'armed') { const v = Math.atan2(A.x - p.x, A.z - p.z), dd = Math.hypot(A.x - p.x, A.z - p.z); C._st = C.st; p.camYaw = v; p.camPitch = 0.12; } }, k);
    await page.waitForTimeout(500); await shot(k + '1_' + (a.sus[0][0]));
    check(new Set(mv).size > 2 || k === 'rob' || k === 'armed', k + ': doing something (' + JSON.stringify(before && before.sus) + ') card: ' + (await card()).replace(/\s+/g, ' '));
    // close up, unseen (cop.blind): what they are doing
    await ev(() => { const K = window.SK, C = K.cop.call; K.cop.blind = true; const A = C.sus[0], B = C.vic || C.sus[1] || A, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, a = C.h + (C.car ? 0.5 : 0.9) * (Math.sin(C.out2 - C.h) > 0 ? -1 : 1); K.walkTo(mx - Math.sin(a) * 4.2, mz - Math.cos(a) * 4.2, a); K.player.camYaw = a; K.player.camPitch = 0.1; });
    await settle(); for (const n of ['a', 'b', 'c']) { await shot(k + '0' + n); await page.waitForTimeout(370); }
    await ev(() => { window.SK.cop.blind = false; });
    await ev(() => { const K = window.SK, C = K.cop.call; if (!C) return; const A = C.sus[0], p = K.player, dd = Math.hypot(A.x - p.x, A.z - p.z) || 1, g = C.kind === 'armed' ? 34 : 7; if (dd > g) K.walkTo(A.x - (A.x - p.x) / dd * g, A.z - (A.z - p.z) / dd * g, Math.atan2(A.x - p.x, A.z - p.z)); p.camYaw = Math.atan2(A.x - p.x, A.z - p.z); });
    await page.waitForFunction(() => { const C = window.SK.cop.call; return !C || C.sus.some(A => A.sus && A.sus.st !== 'calm'); }, null, { polling: 100, timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1300); const b = await stateOf(); await ev(() => { const K = window.SK, C = K.cop.call; if (C && C.sus[0]) K.player.camYaw = Math.atan2(C.sus[0].x - K.player.x, C.sus[0].z - K.player.z); }); await page.waitForTimeout(300); await shot(k + '2_' + (b && b.ph || 'over'));
    check(b && b.sus.some(q => q[0] !== 'calm'), k + ': they react to him (' + JSON.stringify(b && b.sus) + ') card: ' + (await card()).replace(/\s+/g, ' '));
    if (k === 'snatch') { const r = await ev(() => { const A = window.SK.cop.call.sus[0]; return [A.x, A.z]; }); await page.waitForTimeout(3000); const q = await ev(() => { const A = window.SK.cop.call && window.SK.cop.call.sus[0]; return A ? [A.x, A.z, A.sus.pn] : null; }); check(q && Math.hypot(q[0] - r[0], q[1] - r[1]) > 8, 'the runner gets away through the streets (' + JSON.stringify(q) + ')'); }
    if (k === 'stolen') {
        await ev(() => { const J = window.__J = { m: 0, x: null }; setInterval(() => { const C = window.SK.cop.call, c = C && C.N && C.N.c; if (!c) { J.x = null; return; } const t = performance.now(); if (J.x !== null) J.m = Math.max(J.m, Math.hypot(c.x - J.x, c.z - J.z) - (t - J.t) / 1000 * 20); J.x = c.x; J.z = c.z; J.t = t; }, 30); });
        await page.waitForFunction(() => window.SK.cop.call && window.SK.cop.call.N, null, { polling: 100, timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(4000); const q = await ev(() => { const C = window.SK.cop.call; return C && C.N ? { v: +C.N.v.toFixed(1), d: Math.round(C.dist), nav: window.SK.nav.id, n: C.N.n, f: C.N.flee } : null; });
        check(q && q.v > 4 && q.d < 130 && q.f, 'the thief drives off (' + JSON.stringify(q) + ')');
        // he chases it in a car, rams it
        await ev(() => { const K = window.SK, c = K.cop.call.N.c; K.driveIn(c.x - Math.sin(c.h) * 14, c.z - Math.cos(c.h) * 14, c.h, 'police'); }); await page.waitForTimeout(250); await shot('stolen3_chase');
        for (let i = 0; i < 3; i++) { await ev(() => { const K = window.SK, N = K.cop.call.N; if (!N) return; const c = N.c; K.driveIn(c.x - Math.sin(c.h) * 6.5, c.z - Math.cos(c.h) * 6.5, c.h, 'police'); const v = K.drive.veh; v.vx = Math.sin(c.h) * 24; v.vz = Math.cos(c.h) * 24; }); await page.waitForTimeout(900); if (i === 1) await shot('stolen3_ram'); }
        const h0 = await ev(() => { const N = window.SK.cop.call.N; return N && N.hp; });
        await ev(() => { const N = window.SK.cop.call.N; if (N) N.hp = 0; }); await page.waitForTimeout(3500); const o = await stateOf(); await shot('stolen4_out');
        { const J = await ev(() => window.__J.m); check(J < 3, 'his car never leaps (' + J.toFixed(1) + ' m)'); } check(h0 === null || h0 < 80, 'ramming hurts his car (' + h0 + ')'); check(o && o.sus[0] && ['flee', 'hands', 'hostile', 'out', 'down'].includes(o.sus[0][0]), 'the car stopped: the thief is out (' + h0 + ', ' + JSON.stringify(o && o.sus) + ') card: ' + (await card()).replace(/\s+/g, ' '));
        await ev(() => window.SK.leaveCar && window.SK.leaveCar());
    }
}
// (0.54.0) the stolen car found driving: he comes up behind it in a police car; it races off at his siren
if (want('chase')) {
    await ev(() => { window.SK.cop.blind = true; }); await scene('stolen', 100);
    const c0 = await ev(() => { const C = window.SK.cop.call; return C && C.N ? { st: C.sus[0].sus.st, f: C.N.flee, ph: C.phase } : null; });
    check(c0 && c0.st === 'drive' && !c0.f && !c0.ph, 'chase: the stolen car drives through the streets, not yet fleeing (' + JSON.stringify(c0) + ') card: ' + (await card()).replace(/\s+/g, ' '));
    await page.waitForTimeout(2500); await ev(() => { const K = window.SK, c = K.cop.call.N.c; K.cop.blind = false; K.driveIn(c.x - Math.sin(c.h) * 70, c.z - Math.cos(c.h) * 70, c.h, 'police'); K.drive.siren = false; }); await page.waitForTimeout(600);
    const c1 = await ev(() => { const C = window.SK.cop.call; return C && C.N ? { f: C.N.flee, v: +C.N.v.toFixed(1), d: Math.round(C.dist) } : null; }); await shot('chase1_behind');
    check(c1 && !c1.f && c1.v > 4, 'chase: 70 m behind it, no siren: it drives on at a town speed (' + JSON.stringify(c1) + ')');
    await ev(() => { window.SK.drive.siren = true; }); await page.waitForTimeout(700);
    const c2 = await ev(() => { const C = window.SK.cop.call; return C && C.N ? { f: C.N.flee, ph: C.phase } : null; }); await shot('chase2_siren');
    check(c2 && c2.f && c2.ph === 'drive', 'chase: the siren: it races off, the card says chase it (' + JSON.stringify(c2) + ') card: ' + (await card()).replace(/\s+/g, ' '));
    await ev(() => { window.SK.drive.siren = false; window.SK.leaveCar && window.SK.leaveCar(); });
}
check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + [...new Set(errors)].slice(0, 4).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard); await browser.close(); server.close(); process.exit(fails.length ? 1 : 0);
