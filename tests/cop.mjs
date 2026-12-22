// (0.41.0) the officer's work, played: the police HUD, three stations on the maps, a shift, a crime call (accept from the wheel),
// on scene the suspects, the L wheel's orders (stop, hands up, cuff, search, arrest), the pay and XP; colleagues who greet him and
// who hunt him when he acts like a criminal (then XP lost); a crime near him when off duty. Pictures of each.
//   SDK=/path/to/mypc-sdk.js node tests/cop.mjs <out folder>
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
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 480000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=badge&gfx=0&res=2&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { window.SK.setClock(11 * 60); window.SK.cop.nextT = 9999; });
await settle();

// the HUD and the stations
const st = await ev(() => window.SK.SHOPS.filter(S => S.kind === 'station' && !window.SK.stationHidden()).length);
check(st === 3, 'three police stations on his maps (' + st + ')');
const hud = await ev(() => { const d = document.querySelector('.duty'), p = document.querySelector('.ply'); return { duty: !!(d && d.offsetParent), cop: p.classList.contains('cop'), stars: !!(document.querySelector('.heat') || {}).offsetParent, txt: d ? d.innerText.replace(/\s+/g, ' ') : '' }; });
check(hud.duty && hud.cop && !hud.stars, 'the police HUD: officer panel, no stars (' + hud.txt + ')');
await ev(() => window.SK.stationUse('shift')); await page.waitForTimeout(1200);
await shot('cop_hud_station');

// a call: offered, taken from the wheel
await ev(() => { window.SK.cop.nextT = 0; });
await page.waitForFunction(() => window.SK.cop.call && window.SK.cop.call.st === 0, null, { polling: 200, timeout: 20000 }).catch(() => {});
const offer = await ev(() => { const C = window.SK.cop.call; return C ? { kind: C.kind, st: C.st, d: Math.round(C.dist) } : null; });
check(!!offer, 'dispatch offers a call during the shift (' + JSON.stringify(offer) + ')');
await page.waitForTimeout(700);
await shot('cop_call_offered');
await ev(() => window.SK.openCmdWheel('menu')); await page.waitForTimeout(500);
const wheel = await ev(() => [...document.querySelectorAll('.cw-it span')].map(e => e.textContent));
check(wheel.length === 10 && wheel.includes('Send to station') && wheel.includes('Cuff') && wheel.includes('Arrest'), 'the command wheel: ' + wheel.join(', '));
await shot('cop_wheel');
await ev(() => window.SK.closeCmdWheel(false));
await ev(() => window.SK.copOrder('accept'));
const acc = await ev(() => ({ st: window.SK.cop.call && window.SK.cop.call.st, nav: window.SK.nav.on, id: window.SK.nav.id }));
check(acc.st === 1 && acc.nav && acc.id === 'call', 'the call taken: GPS to it (' + JSON.stringify(acc) + ')');

// on scene
await ev(() => { const K = window.SK, C = K.cop.call; C.kind = 'sus'; K.cop.blind = true; K.walkTo(C.x + 25, C.z + 5, 0); });   // (0.74.0: one who gives up, as in arrest-scene)
await settle();
await page.waitForFunction(() => window.SK.cop.call && window.SK.cop.call.st === 2, null, { polling: 200, timeout: 15000 }).catch(() => {});
const scene = await ev(() => { const C = window.SK.cop.call; return C ? { st: C.st, n: C.sus.length, nat: C.sus.map(A => A.sus.nat) } : null; });
check(scene && scene.st === 2 && scene.n >= 1, 'on scene: the suspects are there (' + JSON.stringify(scene) + ')');
// walk up to the first suspect, order by order
await ev(() => { const K = window.SK, A = K.cop.call.sus[0]; A.sus.nat = 0; A.sus.act = ''; K.walkTo(A.x + Math.sin(A.h) * 1.8, A.z + Math.cos(A.h) * 1.8, A.h + Math.PI); K.player.camYaw = A.h; });
await page.waitForTimeout(900);
const msgs = [];
for (const o of ['stop', 'hands', 'cuff', 'search']) { await ev((id) => window.SK.copOrder(id), o); await page.waitForTimeout(500); await page.waitForFunction(() => !window.SK.AR.on, null, { polling: 100, timeout: 15000 }); msgs.push(o + ':' + await ev(() => window.SK.cop.call && window.SK.cop.call.sus[0].sus && window.SK.cop.call.sus[0].sus.st)); if (o === 'hands') await shot('cop_hands_up'); }
check(msgs.join(' ') === 'stop:stopped hands:hands cuff:cuffed search:cuffed', 'orders: ' + msgs.join(' '));
const before = await ev(() => ({ m: window.SK.game.money, xp: window.SK.career.xp, arr: window.SK.career.st.arr }));
await ev(() => window.SK.copOrder('arrest'));
await shot('cop_arrest');
// (0.52.0) on a call the arrested suspect is in his custody: walked to a station's door, he is booked there
const cus = await ev(() => { const C = window.SK.cop.call; return C ? { st: C.sus[0] && C.sus[0].sus && C.sus[0].sus.st, tr: C.tr } : null; });
check(cus && cus.st === 'custody' && cus.tr, 'arrest: in custody, to a station (' + JSON.stringify(cus) + ')');
await ev(() => { const K = window.SK, S = K.SHOPS.find(q => q.id === 'police'), A = K.cop.call.sus[0]; K.walkTo(S.x + 8, S.z + 4, 0); A.x = A.P.x = A.P.rx = S.x + 9; A.z = A.P.z = A.P.rz = S.z + 5; });
await settle();
await page.waitForFunction(() => !window.SK.cop.call, null, { polling: 200, timeout: 8000 }).catch(() => {});
const after = await ev(() => ({ m: window.SK.game.money, xp: window.SK.career.xp, arr: window.SK.career.st.arr, res: window.SK.cop.lastRes }));
check(after.res === 'done' && after.arr === before.arr + 1 && after.m > before.m && after.xp > before.xp, 'booked at the station: the call closes, pay and XP (' + JSON.stringify([before, after]) + ')');
await page.waitForTimeout(800);
await shot('cop_call_done');

// a fleeing suspect: tackled down when caught up with
await ev(() => { const K = window.SK; K.cop.blind = false; K.cop.nextT = 0; });
await page.waitForFunction(() => window.SK.cop.call, null, { polling: 200, timeout: 20000 }).catch(() => {});
await ev(() => { const K = window.SK, C = K.cop.call; C.kind = 'fight'; K.copOrder('accept'); K.walkTo(C.x + 30, C.z, 0); });
await settle();
await page.waitForFunction(() => window.SK.cop.call && window.SK.cop.call.st === 2, null, { polling: 200, timeout: 15000 }).catch(() => {});
const fl = await ev(() => { const K = window.SK, A = K.cop.call && K.cop.call.sus[0]; if (!A) return 'none'; A.sus.nat = 1; K.walkTo(A.x + 3, A.z, 0); return 'ok'; });
await page.waitForTimeout(600);
await ev(() => { const K = window.SK, A = K.cop.call.sus[0]; if (A.sus.st === 'calm' || A.sus.st === 'stopped') { A.sus.st = 'calm'; } });
let fst = ''; for (let i = 0; i < 30 && fst !== 'flee'; i++) { await ev(() => { const K = window.SK, A = K.cop.call.sus[0]; if (A.sus.st !== 'flee') { A.sus.st = 'calm'; A.sus.act = ''; A.sus.nat = 2; A.w = 0; K.copOrder('stop'); } }); fst = await ev(() => window.SK.cop.call.sus[0].sus.st); await page.waitForTimeout(100); }
check(fst === 'flee', 'a criminal runs from "Stop!" (' + fl + ', ' + fst + ')');
await page.waitForTimeout(1500);
await shot('cop_suspect_runs');
let tack = ''; for (let i = 0; i < 40 && tack !== 'down'; i++) { await ev(() => { const K = window.SK, A = K.cop.call.sus[0]; K.walkTo(A.x - Math.sin(A.h) * 1.2, A.z - Math.cos(A.h) * 1.2, A.h); }); await page.waitForTimeout(150); tack = await ev(() => window.SK.cop.call && window.SK.cop.call.sus[0].sus ? window.SK.cop.call.sus[0].sus.st : 'gone'); }
check(tack === 'down', 'caught up with: the suspect is tackled to the ground (' + tack + ')');
await page.waitForTimeout(500);
await shot('cop_suspect_down');
await ev(() => window.SK.copReset());

// colleagues: a greeting, then a crime in front of them
await ev(() => { const K = window.SK; K.cop.greetT = 0; const c = K.world.cars.police[0]; if (c) { c.v = 0; c.x = K.player.x + 4; c.z = K.player.z; } });
await page.waitForTimeout(1500);
const greet = await ev(() => window.SK.mission.sub || '');
check(/Officer:/.test(greet), 'a colleague greets him (' + greet + ')');
const xp0 = await ev(() => window.SK.career.xp);
await ev(() => { const K = window.SK; for (let i = 0; i < 2; i++) K.crime(K.player.x, K.player.z, 3); });
let lv = 0; for (let i = 0; i < 30 && !lv; i++) { await page.waitForTimeout(500); lv = await ev(() => window.SK.careerHeat()); }
const rg = await ev(() => ({ rogue: window.SK.career.rogue, heat: window.SK.careerHeat() }));
check(rg.rogue && rg.heat > 0, 'killing in front of colleagues: they hunt him (' + JSON.stringify(rg) + ')');
await page.waitForTimeout(1500);
await shot('cop_rogue');
await ev(() => window.SK.resetPolice()); await page.waitForTimeout(1200);
const rg2 = await ev(() => ({ rogue: window.SK.career.rogue, xp: window.SK.career.xp }));
check(!rg2.rogue && rg2.xp < xp0, 'lost them: back on duty, XP lost (' + xp0 + ' -> ' + rg2.xp + ')');

// off duty: a crime near him
await ev(() => { const K = window.SK; K.career.shiftMin = 30; K.stationUse('shiftEnd'); K.cop.nextT = 0; });
await page.waitForFunction(() => window.SK.cop.call, null, { polling: 200, timeout: 20000 }).catch(() => {});
const off = await ev(() => { const C = window.SK.cop.call; return C ? { d: Math.round(C.dist), st: C.st, shift: window.SK.career.shift } : null; });
check(!!off && off.d < 200 && !off.shift, 'off duty: a crime nearby now and then (' + JSON.stringify(off) + ')');
await page.waitForTimeout(800);
await shot('cop_offduty_crime');

check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard);
await browser.close(); server.close();
process.exit(fails.length ? 1 : 0);
