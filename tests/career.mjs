// (0.40.0) the whole game knows the career: the same things done in the crime story ('underworld') and the police career ('badge')
// must differ where the owner said (2026-12-10): a crime near people and police (stars, units / nothing), the Missions app (the
// story / duties), the phone's apps (Ghost + Cop Scanner / Dispatch), the HUD (stars / rank and duty), the police station (hidden /
// shown), colleagues' cars; plus the station's shift, uniform and patrol car, and the two careers' saves kept apart.
// Pictures: the phone's home screen and the HUD in each career, the station, the patrol car.
//   SDK=/path/to/mypc-sdk.js node tests/career.mjs <out folder>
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
const hard = setTimeout(() => { console.log('FAIL hard time limit'); process.exit(2); }, 420000);
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const ANGLE = process.env.ANGLE || 'd3d11';
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + ANGLE, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'en-US' });
const page = await ctx.newPage();
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
const errors = []; page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&career=underworld&gfx=0&res=5&tod=0&weather=clear&nosound&fresh`);
await page.waitForFunction(() => window.SK && window.SK.player && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
const settle = async () => { await page.waitForTimeout(800); await page.waitForFunction(() => !window.SK.LOAD.on && !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {}); await page.waitForTimeout(600); };
const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const fails = []; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
await page.evaluate(() => window.SK.setClock(12 * 60));
await settle();

// what differs, read the same way in each career
async function probe(name) {
    const r = {};
    r.id = await page.evaluate(() => window.SK.career.id);
    r.story = await page.evaluate(() => window.SK.storyCur()); r.threads = await page.evaluate(() => Object.keys(window.SK.wu.th));
    r.missions = await page.evaluate(() => window.SK.missionList().length);
    r.station = await page.evaluate(() => !window.SK.stationHidden());
    await page.evaluate(() => { window.SK.openPhone(true); });
    await page.waitForTimeout(900);
    r.apps = await page.evaluate(() => [...document.querySelectorAll('.ph-app')].filter(e => e.style.display !== 'none' && e.offsetParent).map(e => e.textContent.trim()));
    await shot(name + '_phone');
    r.toast = await page.evaluate(() => { const e = document.querySelector('#hud .toast'); return e && e.offsetParent ? e.textContent : ''; });
    await page.evaluate(() => window.SK.openAppId('agenda')); await page.waitForTimeout(700);
    r.agenda = await page.evaluate(() => [...document.querySelectorAll('.ph-row')].map(e => e.textContent.trim()).slice(0, 4));
    await shot(name + '_missions');
    await page.evaluate(() => window.SK.openPhone(false)); await page.waitForTimeout(700);
    r.stars = await page.evaluate(() => { const h = document.querySelector('.heat'), d = document.querySelector('.duty'); return { stars: !!(h && h.offsetParent), duty: !!(d && d.offsetParent), dutyText: d ? d.textContent : '' }; });
    // the same crime by people and an officer's car: a gunshot and a fight, a police car stopped beside him
    const at = await page.evaluate(() => { const K = window.SK; K.resetPolice(); return [K.player.x, K.player.z]; });
    await page.evaluate(() => { const K = window.SK; if (K.career.id === 'badge') { K.crime(K.player.x, K.player.z, 2); return; }   /* (0.41.0: one shove = his record; repeated crimes make him rogue: tests/cop.mjs) */ for (let i = 0; i < 3; i++) K.crime(K.player.x, K.player.z, 2); K.crime(K.player.x, K.player.z, 4); });
    let lvl = 0; for (let i = 0; i < 24 && !lvl; i++) { await page.waitForTimeout(500); lvl = await page.evaluate(() => window.SK.careerHeat()); }
    await page.waitForTimeout(3000);
    r.heat = await page.evaluate(() => window.SK.careerHeat());
    r.cops = await page.evaluate(() => window.SK.policeCars().length);
    r.misconduct = await page.evaluate(() => window.SK.career.misconduct);
    await shot(name + '_hud');
    console.log(name, JSON.stringify(r));
    await page.evaluate(() => window.SK.resetPolice());
    return r;
}

const U = await probe('underworld');
check(U.id === 'underworld', 'started in the crime story');
check(U.heat >= 1, 'crime story: the crime gives stars (' + U.heat + ', police cars ' + U.cops + ')');
check(U.missions > 0 && U.agenda.length > 1, 'crime story: the Missions app lists the story (' + U.missions + ' missions)');
check(U.apps.some(a => /Ghost/i.test(a)) && U.apps.some(a => /Scanner|Cop/i.test(a)), 'crime story: Ghost and Cop Scanner on the phone');
check(!U.apps.some(a => /Dispatch/i.test(a)), 'crime story: no Dispatch app');
check(U.stars.stars && !U.stars.duty, 'crime story: stars on the HUD, no duty block');
check(!U.station, 'crime story: the police station is not a place of his');

// the other career, from its own (empty) slot
const had = await page.evaluate(() => window.SK.switchCareer('badge'));
check(had === false, 'police career: a new game (its slot was empty)');
await settle();
const B = await probe('badge');
check(B.id === 'badge', 'switched to the police career');
check(B.heat === 0 && B.misconduct >= 1, 'police career: the same crime gives no stars (' + B.heat + '), it goes on his record (' + B.misconduct + ')');
const CASES = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/missions/police.json'), 'utf8')).missions.length;
check(B.missions === CASES && CASES >= 5 && B.agenda.some(s => /case/i.test(s)), 'police career: its own ' + CASES + ' cases in Missions (' + B.missions + '), the case of the day in the Agenda');   // (0.46.0: the cases listed)   // (0.43.0: the police story)
check(!B.apps.some(a => /Ghost/i.test(a)) && !B.apps.some(a => /Scanner/i.test(a)), 'police career: no Ghost, no Cop Scanner');
check(B.apps.some(a => /Dispatch/i.test(a)), 'police career: the Dispatch app');
check(['Glovo', 'inDrive', 'Maps', 'Music', 'Camera'].every(n => B.apps.some(a => a.indexOf(n) >= 0)), 'police career: Glovo, inDrive, Maps, Music and Camera kept');
check(!B.stars.stars && B.stars.duty && /Cadet/.test(B.stars.dutyText), 'police career: rank and duty on the HUD, no stars (' + B.stars.dutyText + ')');
check(B.station, 'police career: the police station is on his maps');
check(!/witness|Ilyas|Mourad/i.test(B.toast), 'police career: no line of the crime story on screen (' + B.toast + ')');
check(!B.story && B.threads.length === 0, 'police career: no crime mission running, none of the story\'s messages (' + B.threads.join(',') + ')');

// the station: in uniform at its door, a shift, a patrol car
const st = await page.evaluate(() => { const K = window.SK, S = K.stationShop(), d = Math.hypot(K.player.x - (S.px || S.x), K.player.z - (S.pz || S.z)); return { d: Math.round(d), uni: K.clo.uni, c23: K.player.P.col[23] }; });
check(st.d < 30 && st.uni === 0 && st.c23 === 16 + 7 + 64, 'a new police game starts at the station in uniform (' + st.d + ' m, unit ' + st.uni + ', ' + st.c23 + ')');   // (0.42.0: src/sim/uniforms.js)
await page.evaluate(() => window.SK.stationUse('shift'));
check(await page.evaluate(() => window.SK.career.shift), 'a shift starts at the station');
await page.evaluate(() => { const K = window.SK; K.setClock(K.clock.min + 0.01); });
await page.evaluate(() => window.SK.stationUse('pv0')); await page.waitForTimeout(1200);
const pc = await page.evaluate(() => { const L = window.SK.world.cars.left, c = L.find(x => x.patrol); return c ? { style: c.style, d: Math.round(Math.hypot(c.x - window.SK.player.x, c.z - window.SK.player.z)) } : null; });
check(!!pc && pc.style === 'police', 'his patrol car is parked outside (' + JSON.stringify(pc) + ')');
const rk = await page.evaluate(() => window.SK.stationUse('pv2'));
check(rk === 'rankLow', 'a Cadet cannot take the unmarked car (' + rk + ')');
await page.waitForTimeout(1500); await settle();
await shot('badge_station');
await page.evaluate(() => { const K = window.SK; K.player.camYaw = K.player.h + Math.PI; }); await page.waitForTimeout(250); await shot('badge_officer_front');
await page.waitForTimeout(4000);
const end = await page.evaluate(() => { const K = window.SK, m0 = K.game.money; K.career.shiftMin = 120; K.stationUse('shiftEnd'); return { pay: K.game.money - m0, xp: K.career.xp, on: K.career.shift }; });
check(end.pay === 120 && end.xp === 80 && !end.on, 'a 2-hour shift pays 120 DH and 80 police XP (' + JSON.stringify(end) + ')');

// back to the crime story: its save kept, the police one too
const back = await page.evaluate(() => window.SK.switchCareer('underworld'));
await settle();
const u2 = await page.evaluate(() => ({ id: window.SK.career.id, xp: window.SK.career.xp, m: window.SK.missionList().length }));
check(u2.id === 'underworld' && u2.xp === 0 && u2.m > 0, 'back in the crime story: its own state (' + JSON.stringify(u2) + ', had a save ' + back + ')');
const b2 = await page.evaluate(() => window.SK.switchCareer('badge'));
await settle();
const b3 = await page.evaluate(() => ({ xp: window.SK.career.xp, shifts: window.SK.career.st.shifts }));
check(b2 === true && b3.xp === 80 && b3.shifts === 1, 'the police career\'s save came back (' + JSON.stringify(b3) + ')');
await shot('badge_reloaded');

check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(fails.length ? fails.length + ' failed' : 'all passed');
clearTimeout(hard);
await browser.close(); server.close();
process.exit(fails.length ? 1 : 0);
