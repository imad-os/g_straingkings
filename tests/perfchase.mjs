// (0.44.2) the heaviest moments, measured: a police chase on foot and at the wheel (3-5 stars: police cars after him, officers
// on foot shooting, the helicopter overhead), with the traffic and the crowd, by day and by night, at a graphics preset. Each
// phase records the dev profiler (main.js PF: ms per system in the 60 Hz step and in the drawing, steps per drawn frame, late
// frames), the draw calls and triangles by kind (stats.tc), the garbage collections on the main thread and the sampled
// allocation sites. Results: <out>/perfchase.json and a table; pictures of each phase.
//   PWCHROME=... SDK=/path/to/mypc-sdk.js node tests/perfchase.mjs <out> [presets] [tods] [seconds]
//   presets: comma list of light,detailed,ultra (default all three, each at locked 30); tods: day,night (default both)
// Launch one at a time on the owner's PC GPU (ANGLE d3d11, as tests/livery.mjs): the numbers are this PC's, not the TV's:
// compare runs with each other (before / after), and the calm phase with the chase.
// (0.45.0) GFXQ= the graphics part of the address instead of the preset's (e.g. 'gfx=3' = Ultra 60), RES=1920 = 1920 x 1080 (the
// page then 1920 x 1080 too); GPUT=1: each phase also prints the chip's ms per pass (dev profiler, main.js gt(): needs the driver's timer;
// reading them costs a little: leave them off when the frame rate itself is measured). UNCAP=1: no 60 FPS limit.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const PRESETS = (process.argv[3] || 'light,detailed,ultra').split(',');
const TODS = (process.argv[4] || 'day,night').split(',');
const SECS = +(process.argv[5] || 15);
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 60 * 60 * 1000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = process.env.GAMEJS && u === '/dist/game.js' ? process.env.GAMEJS : path.join(ROOT, u === '/' ? 'index.html' : u);   // (GAMEJS: another build, e.g. the one before a change)
        if ((!f.startsWith(ROOT) && f !== process.env.GAMEJS) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'].concat(process.env.JSFLAGS ? ['--js-flags=' + process.env.JSFLAGS] : []).concat(process.env.UNCAP ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []) });   // (UNCAP=1: no 60 FPS limit, the chip at full speed: its real ms; JSFLAGS=--trace-deopt with DEBUG=pw:browser: why a hot path allocates)
// a fake controller (standard mapping): aim (ZL 6) and fire (ZR 7) on foot
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const GFX0 = { light: 'gfx=2&opt=fps:30', detailed: 'gfx=0', ultra: 'gfx=3&opt=fps:30' }, GFX = new Proxy(GFX0, { get: (o, k) => process.env.GFXQ || o[k] });
const TOD = { day: 0, night: 2 };
const all = [];
let errorsAll = 0;
for (const pr of PRESETS) for (const td of TODS) {
    const ctx = await browser.newContext({ viewport: +process.env.RES > 1280 ? { width: 1920, height: 1080 } : { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
    const page = await ctx.newPage();
    await page.addInitScript(FAKE);
    await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&arms&${GFX[pr]}&res=${process.env.RES || 0}&tod=${TOD[td]}&weather=clear&nosound`);
    await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    const ev = (f, a) => page.evaluate(f, a);
    const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
    await ev(() => { const K = window.SK; K.setClock(K.clock.min); if (K.cop) K.cop.nextT = 9999; });
    await ev((g) => { window.__gput = g; }, !!process.env.GPUT);   // (the chip's timers only when asked: their reading costs the page a little)
    await settle(); await page.waitForTimeout(4000);
    const cdp = await ctx.newCDPSession(page);
    // one measured phase: GC on the main thread + sampled allocations + the profiler
    const measure = async (name, secs, during) => {
        const names = new Map(), raw = [];
        const onData = e => { for (const v of e.value) { if (v.ph === 'M' && v.name === 'thread_name') names.set(v.pid + ':' + v.tid, v.args && v.args.name); else if (/^(MinorGC|MajorGC|V8\.GC_SCAVENGER|V8\.GC_MARK_COMPACTOR|V8\.GCScavenger|V8\.GCFinalizeMC)$/.test(v.name) && v.ph !== 'E') raw.push(v); } };
        cdp.on('Tracing.dataCollected', onData);
        const done = new Promise(r => cdp.once('Tracing.tracingComplete', r));
        await cdp.send('HeapProfiler.enable');
        await cdp.send('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: !process.env.SURV });
        if (process.env.CPUPROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
        await cdp.send('Tracing.start', { categories: 'devtools.timeline,v8', transferMode: 'ReportEvents' });
        await ev(() => { const K = window.SK; K.prof(1, !!window.__gput); window.__st = { d: 0, t: 0, n: 0, tc: new Float64Array(8), ag: 0, pc: 0, live: 0 };
            window.__sti = setInterval(() => { const S = K.stats, Q = window.__st; Q.d += S.draws; Q.t += S.tris; for (let i = 0; i < 8; i++) Q.tc[i] += S.tc[i]; Q.n++;
                Q.ag += K.agents.list.filter(a => a.on && !a.inCar).length; Q.pc += K.policeCars().filter(c => c.on).length; }, 250); });
        const t0 = Date.now();
        while (Date.now() - t0 < secs * 1000) { if (during) await during((Date.now() - t0) / 1000); await page.waitForTimeout(250); }
        const r = await ev(() => { const K = window.SK; clearInterval(window.__sti); const Q = window.__st, P = K.prof(0), n = Math.max(1, Q.n);
            return { prof: P, draws: Math.round(Q.d / n), tris: Math.round(Q.t / n), tc: Array.from(Q.tc, v => +(v / n / 1000).toFixed(1)), agents: +(Q.ag / n).toFixed(1), policeCars: +(Q.pc / n).toFixed(1), stars: K.heat.level, heli: !!(K.heli && K.heli.on) }; });
        await cdp.send('Tracing.end'); await done; cdp.off('Tracing.dataCollected', onData);
        const prof = (await cdp.send('HeapProfiler.stopSampling')).profile;
        let cpuTop = [];
        if (process.env.CPUPROF) {   // the functions with the most time of their own (a --dev build keeps the names)
            const cp = (await cdp.send('Profiler.stop')).profile, self = new Map(), byId = new Map(); for (const n of cp.nodes) byId.set(n.id, n);
            const cnt = new Map(); for (const id of cp.samples) cnt.set(id, (cnt.get(id) || 0) + 1);
            const tot = cp.samples.length || 1;
            for (const [id, c] of cnt) { const f = byId.get(id).callFrame; const k = (f.functionName || '(anon)') + (f.url ? ':' + f.lineNumber : ''); self.set(k, (self.get(k) || 0) + c); }
            // inclusive time of some functions, and who calls the hottest ones (CALLERS=a,b)
            const parent = new Map(); for (const n of cp.nodes) for (const c of n.children || []) parent.set(c, n.id);
            const incl = new Map(), callers = new Map(), WANT = (process.env.CALLERS || 'surfaceAt,groundQ').split(',');
            for (const [id, c] of cnt) {
                const seen = new Set(); let x = id, first = true;
                while (x !== undefined) { const nm = byId.get(x).callFrame.functionName || '(anon)'; if (!seen.has(nm)) { seen.add(nm); incl.set(nm, (incl.get(nm) || 0) + c); }
                    if (first && WANT.includes(nm)) { let y = parent.get(x), path = []; while (y !== undefined && path.length < 3) { path.push(byId.get(y).callFrame.functionName || '?'); y = parent.get(y); } const k = nm + '<' + path.join('<'); callers.set(k, (callers.get(k) || 0) + c); }
                    first = false; x = parent.get(x); }
            }
            const busy = tot - (cnt.size ? [...cnt].filter(([id]) => /idle|program/.test(byId.get(id).callFrame.functionName)).reduce((s, [, c]) => s + c, 0) : 0);
            console.log('    incl (% of busy JS) ' + (process.env.INCL || 'update,render,updateAgents,policeStep,stepCar,heliStep,sightBlocked,nextRoad,updateCrowd,updateCars,surfaceAt,groundQ,livePoses,holdPose,playerCamera,footInput,combatStep,shoot,fireAt,fire,stepPlayer,animate,stepCar2,drawCarLights,placeMarks,drawMinimap,soundFrame').split(',').map(k => k + ' ' + (100 * (incl.get(k) || 0) / Math.max(1, busy)).toFixed(1)).join(', '));
            console.log('    callers ' + [...callers].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => k + ' ' + (100 * v / Math.max(1, busy)).toFixed(1)).join(' | '));
            cpuTop = [...self].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.CPUPROF) || 20).map(([k, v]) => k + ' ' + (100 * v / tot).toFixed(1) + '%');
        }
        const sites = new Map(); let alloc = 0;
        (function walk(n) { const f = n.callFrame; if (n.selfSize) { alloc += n.selfSize; const k = (f.functionName || '(anon)') + ':' + (f.url ? path.basename(f.url.split('?')[0]) : '') + ':' + f.lineNumber + ':' + f.columnNumber; sites.set(k, (sites.get(k) || 0) + n.selfSize); } for (const c of n.children || []) walk(c); })(prof.head);
        const gcs = raw.filter(v => names.get(v.pid + ':' + v.tid) === 'CrRendererMain');
        if (process.env.DEBUGGC) { const h = new Map(); for (const v of gcs) { const k = v.name + ' ' + JSON.stringify(v.args || {}).slice(0, 160); h.set(k, (h.get(k) || 0) + 1); } console.log('    gc kinds', [...h].sort((a, b) => b[1] - a[1]).slice(0, 6)); }
        // (one collection leaves several events: count V8.GCScavenger for the minor ones, MajorGC for the major ones)
        const scav = gcs.filter(v => v.name === 'V8.GCScavenger'), major = gcs.filter(v => v.name === 'MajorGC');
        const gcMs = scav.concat(major).reduce((s, v) => s + (v.dur || 0) / 1000, 0), gcMax = scav.concat(major).reduce((m, v) => Math.max(m, (v.dur || 0) / 1000), 0);
        const P = r.prof, F = Math.max(1, P.frames);
        const row = { preset: pr, tod: td, phase: name, fps: +(F / secs).toFixed(1), cpuAvg: +(P.cpu / F).toFixed(2), cpuMax: P.cpuMax, updPerFrame: +(P.upd / F).toFixed(2), stepsPerFrame: +(P.steps / F).toFixed(2), multi: P.multi, steps3: P.steps3, gpuWait: P.gpuWait,
            drawnGapAvg: +(P.gapSum / F).toFixed(1), late: P.late, slow: P.slow, gc: scav.length, gcMajor: major.length, gcMs: +gcMs.toFixed(1), gcMax: +gcMax.toFixed(1), allocKB: Math.round(alloc / 1024), top: [...sites].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOP || 5)).map(([k, v]) => k + ' ' + (v / 1024).toFixed(0) + 'KB'),
            draws: r.draws, tris: r.tris, tc: r.tc, agents: r.agents, policeCars: r.policeCars, stars: r.stars, heli: r.heli, sys: {} };
        const steps = Math.max(1, P.steps);
        for (const k of ['head', 'agents', 'fireWreck', 'ragdoll', 'places', 'police', 'gigsMil', 'social', 'jobsMissions', 'weatherInput', 'cars', 'crowd']) row.sys[k] = +(P[k] / steps * 1000).toFixed(0);   // µs per step
        for (const k of ['stream', 'shadow', 'collect', 'worldDraw', 'livePoses', 'drawCars', 'crowdDraw', 'renderRest', 'hud']) row.sys[k] = +(P[k] / F * 1000).toFixed(0);   // µs per drawn frame
        all.push(row);
        console.log(`${pr.padEnd(8)} ${td.padEnd(5)} ${name.padEnd(5)} fps ${row.fps}  cpu ${row.cpuAvg} (max ${row.cpuMax.toFixed ? row.cpuMax.toFixed(1) : row.cpuMax}) ms  upd ${row.updPerFrame}  steps/f ${row.stepsPerFrame} (>1 ${row.multi}, >2 ${row.steps3})  late ${row.late} slow ${row.slow}  gpuWait ${row.gpuWait}  gc ${row.gc}+${row.gcMajor} (${row.gcMs} ms, max ${row.gcMax}, ${row.allocKB} KB)  draws ${row.draws} tris ${row.tris}  agents ${row.agents} cops-cars ${row.policeCars} ★${row.stars}${row.heli ? ' heli' : ''}`);
        if (P.gpu) { let s = 0; for (const k in P.gpu) if (k !== 'frames' && !k.startsWith('n_')) s += P.gpu[k]; row.gpu = P.gpu; console.log('    GPU ms/frame ' + s.toFixed(2) + ': ' + Object.entries(P.gpu).filter(([k]) => k !== 'frames' && !k.startsWith('n_')).map(([k, v]) => k + ' ' + v.toFixed(2) + '/' + P.gpu['n_' + k]).join(', ') + '  (ms / draw calls)'); }
        console.log('    µs/step ' + Object.entries(row.sys).slice(0, 12).map(([k, v]) => k + ' ' + v).join(', '));
        console.log('    µs/frame ' + Object.entries(row.sys).slice(12).map(([k, v]) => k + ' ' + v).join(', ') + '   tc ' + row.tc.join('/'));
        if (row.top.length) console.log('    alloc ' + row.top.join(' | '));
        if (cpuTop.length) console.log('    cpu ' + cpuTop.join(' | '));
        await page.screenshot({ path: path.join(OUT, `chase_${pr}_${td}_${name}.png`) }).catch(() => {});
        return row;
    };
    // he and his car kept alive the whole time (the measurement is of the chase, not of the hospital): a page timer, 10 a second
    await ev(() => { const K = window.SK; window.__keep = setInterval(() => { K.game.dmgK = 0; if (K.player.hp < 90) K.player.hp = 100; if (K.drive.on && K.drive.hp < 90) { K.drive.hp = 100; K.drive.fireT = -1; } }, 100); });
    const keep = () => ev(() => { const K = window.SK; K.game.dmgK = 0; K.player.hp = Math.max(K.player.hp, 80); });
    // 1 calm: on foot, the city around
    await measure('calm', Math.min(8, SECS), keep);
    // 2 on foot at 4 stars: the units arrive, officers shoot; he aims and fires in bursts
    await ev(() => { const K = window.SK; K.game.dmgK = 0; K.arms.cur = 2; K.setWanted(4); });
    await page.waitForTimeout(9000);
    await ev(() => window.__press(6, true));
    await measure('foot', SECS, async (t) => { await keep(); await ev((on) => window.__press(7, on), Math.floor(t * 2) % 3 === 0); });
    await ev(() => { window.__press(7, false); window.__press(6, false); });
    // 3 at the wheel at 5 stars: in a car along the street, the police cars after him, the army, the helicopter
    await ev(() => { const K = window.SK, p = K.player, r = K.roadAt(p.x, p.z); if (r) K.drv(r[0], r[1], r[2], 0); K.cruise(9); });
    await page.waitForTimeout(1500);
    for (let k = 0; k < 6; k++) {                                   // (in a car and at 5 stars, checked: a start in the medina's lanes can fail)
        const st = await ev(() => { const K = window.SK; if (!K.drive.on) { const p = K.player, r = K.roadAt(p.x + 20 * k, p.z); if (r) { K.drv(r[0], r[1], r[2], 0); K.cruise(9); } } if (K.drive.on && K.heat.level < 5) K.setWanted(5); return K.drive.on && K.heat.level === 5; });
        if (st) break; await page.waitForTimeout(1000);
    }
    console.log('    (in the car: ' + JSON.stringify(await ev(() => ({ drive: window.SK.drive.on, stars: window.SK.heat.level, hp: window.SK.player.hp, over: !!window.SK.game.over }))) + ')');
    await page.waitForTimeout(8000);
    console.log('    (8 s later: ' + JSON.stringify(await ev(() => ({ drive: window.SK.drive.on, stars: window.SK.heat.level, over: !!window.SK.game.over, ev: window.SK.heat.event }))) + ')');
    // (the cruise holds a speed along the nose: every 5 s back on the street ahead, so it is a chase along the streets, not into a wall)
    let lastPut = 0;
    await measure('car', SECS, async (t) => { await keep(); if (t - lastPut > 5) { lastPut = t; await ev(() => { const K = window.SK, v = K.drive.veh; if (!K.drive.on || !v) return; const r = K.roadAt(v.px, v.pz); if (r) { K.drv(r[0], r[1], r[2], 0); K.cruise(9); } }); } });
    await ev(() => window.SK.cruise(null));
    if (errors.length) { console.log('  page errors:', errors.slice(0, 3).join(' | ')); errorsAll++; }
    await ctx.close();
}
fs.writeFileSync(path.join(OUT, 'perfchase.json'), JSON.stringify(all, null, 1));
clearTimeout(hard);
await browser.close(); server.close();
console.log(errorsAll ? 'FAILED (page errors)' : 'done');
process.exit(errorsAll ? 1 : 0);
