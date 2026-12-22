// (0.56.0) the commissioner's cases, logic only (no browser): every case of the police story (assets/missions/police.json) run from
// its first step to its end with a stand-in player (owner 2026-12-13: "all of them must be started and finished without dead ends"),
// and the ways the new cases fail: their boat gets away, the plane lost, the target lost from the helicopter. src/sim/missions.js and
// src/sim/boat.js run for real (their boats on the sea of assets/city/terrain.bin, the far grid: the quays' fine shapes are not
// loaded here); the rest stubbed: cars drive in straight lines, suspects are booked when the 'arrest' step comes.
// Needs esbuild (npm install).   node tests/police-cases.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cases-'));
// the sea, as src/world/world.js openSea reads it where no tile is loaded (its far grid)
let tb = fs.readFileSync(path.join(ROOT, 'assets/city/terrain.bin')); if (tb[0] === 0x1f) tb = zlib.gunzipSync(tb);
const seaY = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/city/index.json'), 'utf8')).seaY;
const dv = new DataView(tb.buffer, tb.byteOffset, tb.length), T = { x0: dv.getFloat32(0, true), z0: dv.getFloat32(4, true), step: dv.getFloat32(8, true), nx: dv.getUint16(12, true), nz: dv.getUint16(14, true) };
T.h = new Int16Array(tb.buffer.slice(tb.byteOffset + 16, tb.byteOffset + 16 + T.nx * T.nz * 2));
const farY = (i, j) => { const y = T.h[j * T.nx + i] / 10; return y < seaY + 0.6 ? seaY - 4 : y; };
globalThis.__SEA = (x, z) => {
    const i = Math.floor((x - T.x0) / T.step / 2) * 2, j = Math.floor((z - T.z0) / T.step / 2) * 2;
    if (i < 0 || j < 0 || i >= T.nx - 2 || j >= T.nz - 2) return true;
    const a = (x - T.x0 - i * T.step) / (2 * T.step), b = (z - T.z0 - j * T.step) / (2 * T.step), A = farY(i, j), C = farY(i, j + 2), D = farY(i + 2, j + 2), E = farY(i + 2, j);
    return (b >= a ? A + (C - A) * (b - a) + (D - A) * a : A + (D - A) * b + (E - A) * (a - b)) < seaY - 0.2;
};
globalThis.__DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/missions/police.json'), 'utf8'));
globalThis.__TEXT = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/missions/police.en.json'), 'utf8'));
fs.writeFileSync(path.join(TMP, 'stub.cjs'), "const S = globalThis.__STUB, NOOP = ['spawnFx', 'impact', 'why', 'focusMissionPass', 'focusMissionFail', 'memPass', 'memFail', 'setWanted', 'caseScene', 'caseEnd', 'dressAgent', 'setHostile', 'tube'];\nfor (const k of NOOP) if (!(k in S)) S[k] = () => 0;\nmodule.exports = S;\n");
fs.writeFileSync(path.join(TMP, 'entry.mjs'), String.raw`
const player = { on: true, x: -680, z: -590, y: 0, h: 0, swim: false }, drive = { on: false, veh: null, hit: 0 };
const agents = { list: [], uni: -1 };
function mkAgent(role, w, x, z, h) { const A = { on: true, role, w, x, z, h, y: 0, P: { hp: 100, on: true, col: { set() {}, slice() { return []; } } }, mode: 4, tag: '' }; agents.list.push(A); return A; }
const chop = { on: false, flying: false, ground: true, roof: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, hp: 100 };
const plane = { on: false, flying: false, ground: true, wreck: false, wet: false, x: 0, y: 0, z: 0 };
const rc = { on: false, kind: 0, o: { x: 0, y: 0, z: 0 } };
const cop = { backup: [], call: null };
const mission = { route: new Float32Array(1024) }, fx = { goal: {}, start: {} }, game = { money: 0, rep: 0 }, heat = { level: 0 };
const line = (x, z, tx, tz, R) => { R[0] = x; R[1] = z; R[2] = tx; R[3] = tz; return 2; };
globalThis.__STUB = {
  player, drive, agents, chop, plane, rc, cop, mission, fx, game, heat,
  world: { cars: { left: [], moving: [], styles: [] }, I: { seaY: ${seaY} } },
  nearestRoad: (x, z, o) => { o[0] = x; o[1] = 0; o[2] = z; return true; }, streetHeading: () => 0, standing: (p) => Object.assign({}, p), onStreet: () => false, heightAt: () => 0, sightBlocked: () => false, HIT: [0, 0, 0],
  openSea: (x, z) => globalThis.__SEA(x, z),
  arms: {}, WEAPONS: [], spawnAgent: mkAgent, freeAgent: A => { A.on = false; }, walkAgent: (A, x, z) => { A.x = x; A.z = z; A.mode = 4; },
  findRoute: line, carRoute: line, walkRoute: () => 0, snapTo: () => 1e9, routeLen: () => 0,
  caseAdd: (A, nat, tag) => { A.sus = { st: 'live', nat }; A.ctag = tag; },
  caseCount: (tag, C) => { C.fill(0); for (const A of agents.list) if (A.on && A.ctag === tag && A.sus) C[{ live: 0, booked: 1, down: 2, escaped: 3 }[A.sus.st]]++; },
};
const M = await import('__ROOT__/src/sim/missions.js'), B = await import('__ROOT__/src/sim/boat.js');
const { story, storyHooks, begin, missionStep } = M, { boats, stepBoat, water } = B;
story.data = globalThis.__DATA; story.text = globalThis.__TEXT; story.which = 'badge';
storyHooks.station = S => { S[2] = -680; S[3] = -590; };
storyHooks.chopper = () => { chop.on = true; chop.flying = false; chop.ground = true; chop.hp = 100; chop.x = -660; chop.z = -560; };
let fails = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) fails++; };
const DT = 1 / 30;
function reset() {
  agents.list.length = 0; boats.list.length = 0; boats.drive = null; Object.assign(player, { on: true, x: -680, z: -590, swim: false });
  Object.assign(drive, { on: false, veh: null }); Object.assign(chop, { on: false, flying: false, ground: true, hp: 100 }); Object.assign(plane, { on: false, flying: false, ground: true, wreck: false, wet: false });
  rc.on = false; story.idx = 0; story.cur = null; mission.bannerKind = '';
}
// toward (tx, tz) at v m/s
function move(o, tx, tz, v) { const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz); if (d < 1e-6) return; const s = Math.min(d, v * DT); o.x += dx / d * s; o.z += dz / d * s; }
// his boat at the wheel: along a list of points (the way their boat went: open water), the last aimed at directly
function steer(b, tx, tz, thr) { let a = Math.atan2(tx - b.x, tz - b.z) - b.h; a -= Math.round(a / 6.283185) * 6.283185; stepBoat(b, DT, Math.max(-1, Math.min(1, -a * 2)), thr, 0); }
let crumbs = [], mine = [];
function targetOf(S) { const N = story.npc[S[1]], K = story.sk[S[1]], A = agents.list.find(q => q.on && q.tag === S[1]); return N ? N.c : K ? K.b : A; }
// the stand-in player: does what the step asks, the shortest way (opts: hooks that play it badly, for the fail paths)
function play(S, o) {
  const t = story.t;
  switch (S[0]) {
    case 'goto': Object.assign(player, { on: true, swim: false, x: story.gx, z: story.gz }); drive.on = false; break;
    case 'watch': { const P = targetOf(S); if (!P) break;
      if (S[4] === 'drone') { rc.on = true; rc.kind = 0; rc.o.x = P.x + 10; rc.o.y = 30; rc.o.z = P.z; }
      else if (S[4] === 'heli') { chop.flying = true; chop.ground = false; if (!o.loseHeli || !story.seenOnce || story.wt < 5) move(chop, P.x, P.z + 20, 38); else move(chop, P.x + 5000, P.z, 38); }
      else { plane.on = plane.flying = true; plane.ground = false; const a = t * 50 / 300; plane.x = P.x + Math.sin(a) * 300; plane.z = P.z + Math.cos(a) * 300; if (o.wreck && t > 5) plane.wreck = true; }
      break; }
    case 'chase': { const N = story.npc[S[1]]; if (!N) break; player.on = false; drive.on = true; const c = N.c, fx0 = Math.sin(c.h), fz0 = Math.cos(c.h);
      drive.veh = { px: c.x - fx0 * 4, pz: c.z - fz0 * 4, py: 0, vx: fx0 * (N.v + 6), vz: fz0 * (N.v + 6), speed: N.v + 6, yaw: () => c.h }; break; }
    case 'arrest': for (const A of agents.list) if (A.on && A.ctag === S[1] && A.sus) A.sus.st = 'booked'; drive.on = false; player.on = true; break;
    case 'board': chop.on = chop.flying = true; chop.ground = false; break;
    case 'land': Object.assign(chop, { x: S[1], z: S[2], ground: true, flying: false, vx: 0, vz: 0, roof: false }); break;
    case 'landnear': { const N = story.npc[S[1]]; if (N && N.v < 0.5) Object.assign(chop, { x: N.c.x + 30, z: N.c.z, ground: true, flying: false, vx: 0, vz: 0, roof: false }); break; }
    case 'out': chop.flying = false; plane.flying = false; boats.drive = null; drive.on = false; Object.assign(player, { on: true, swim: false }); break;
    case 'plane': Object.assign(plane, { on: true, flying: true, ground: false, x: -9383, z: 6420 }); break;
    case 'pfly': move(plane, S[1], S[2], 50); break;
    case 'pland': if (Math.hypot(plane.x + 9383, plane.z - 6420) > 50) move(plane, -9383, 6420, 50); else { plane.flying = false; plane.ground = true; player.on = true; } break;
    case 'intercept': { const K = story.sk[S[1]]; if (o.noBoat) break;
      if (!boats.drive) { const L = boats.list.find(q => q.tag === 'm:launch'); for (let k = 0; k < 40 && !water(L.x, L.z); k++) L.x += 2; boats.drive = L; crumbs = []; mine = []; }   // (its mooring is on the quay's real edge: the far grid here is coarser)
      const b = boats.drive; if (!crumbs.length || Math.hypot(K.b.x - crumbs[crumbs.length - 1][0], K.b.z - crumbs[crumbs.length - 1][1]) > 30) crumbs.push([K.b.x, K.b.z]);
      if (!mine.length || Math.hypot(b.x - mine[mine.length - 1][0], b.z - mine[mine.length - 1][1]) > 30) mine.push([b.x, b.z]);
      const d = Math.hypot(K.b.x - b.x, K.b.z - b.z);
      if (d < 60) steer(b, K.b.x, K.b.z, d < 10 ? Math.max(0, Math.min(1, K.b.v / 12.8)) : 1);
      else { let k = 0, best = 1e9; for (let i = 0; i < crumbs.length; i++) { const e = Math.hypot(crumbs[i][0] - b.x, crumbs[i][1] - b.z); if (e < best) { best = e; k = i; } } const p = crumbs[Math.min(crumbs.length - 1, k + 1)]; steer(b, p[0], p[1], o.slow || 1); }
      break; }
    case 'escort': { const b = boats.drive; if (!b) break; if (!mine.length) mine.push([S[2], S[3]]);
      let k = mine.length - 1; while (k > 0 && Math.hypot(mine[k][0] - b.x, mine[k][1] - b.z) < 35) { mine.pop(); k--; }
      const p = mine[k], d = Math.hypot(p[0] - b.x, p[1] - b.z); steer(b, p[0], p[1], k ? 0.9 : d < 30 ? 0 : 0.5); if (!k && d < 40) stepBoat(b, 0, 0, 0, 0);
      if (!k && d < 40 && Math.abs(b.v) > 3) b.v *= 0.9; break; }
  }
  if (boats.drive) { player.x = boats.drive.x; player.z = boats.drive.z; }
}
// a case run until it ends (or the time is up): 'pass', 'fail:why' or 'stuck at step n (type)'; seen: the step types reached
function run(id, o = {}, limit = 2400) {
  reset(); const i = story.data.missions.findIndex(m => m.id === id); begin(i); const seen = []; let last = '';
  for (let t = 0; t < limit; t += DT) {
    const S = story.cur && story.cur.steps[story.step];
    if (!story.cur) return { r: mission.bannerKind === 'pass' ? 'pass' : 'fail:' + mission.bannerSub, t, seen };
    if (S && last !== S[0] + story.step) { last = S[0] + story.step; seen.push(last + (process.env.TL ? "@" + Math.round(t) : "")); }
    if (S) play(S, o);
    missionStep(DT);
    for (const A of agents.list) if (A.on && A.P.hp > 0 && A.tag && !A.friend && !A.sus && Number.isNaN(A.x)) return { r: 'NaN', t, seen };
  }
  const S = story.cur && story.cur.steps[story.step]; return { r: 'stuck at step ' + story.step + ' (' + (S && S[0]) + ')', t: limit, seen };
}
const ids = story.data.missions.map(m => m.id);
ok(ids.join() === 'c1,c2,c3,c4,c5,c6,c7,c8,c9', 'nine cases: ' + ids.join());
for (const m of story.data.missions) for (const k of ['.title', '.brief']) ok(!!story.text[m.id + k], m.id + k + ' has an English text');
for (const L of ['fr', 'es', 'ar']) { const X = JSON.parse(globalThis.__TEXTS[L]); const miss = Object.keys(story.text).filter(k => !(k in X)); ok(!miss.length, L + ': every English key there' + (miss.length ? ' (missing ' + miss.slice(0, 5).join(', ') + ')' : '')); }
for (const m of story.data.missions) for (const S of m.steps) { const k = S[0] === 'say' ? S[2] : S[0] === 'obj' ? S[1] : null; if (k && !story.text[k]) ok(false, m.id + ': no text for ' + k); }
for (const id of ids) { const R = run(id); ok(R.r === "pass", id + " started and finished: " + R.r + " in " + Math.round(R.t) + " s"); if (R.r !== "pass" || process.env.TL) console.log('     steps: ' + R.seen.join(' ')); }
// the new cases' ways to fail: never a dead end either
let R = run('c6', { noBoat: true }); ok(R.r === 'fail:escaped', 'c6, he never takes the launch: their boat gets away (' + R.r + ', ' + Math.round(R.t) + ' s)');
R = run('c7', { wreck: true }); ok(R.r === 'fail:lost', 'c7, the plane wrecked over the sea: failed (' + R.r + ')');
R = run('c9', { loseHeli: true }); ok(R.r === 'fail:lostTail', 'c9, the helicopter flies off: lost them (' + R.r + ')');
R = run('c6', { slow: 0.3 }); ok(R.r === 'fail:escaped', 'c6, too slow after them: they get away (' + R.r + ', ' + Math.round(R.t) + ' s)');
// their boats stay on the water along their routes
for (const m of story.data.missions) for (const S of m.steps) { if (S[0] === 'skiff') ok(water(S[2], S[3]), m.id + ': ' + S[1] + ' starts on water'); if (S[0] === 'bflee') S[2].forEach((p, k) => ok(water(p[0], p[1]) || k === S[2].length - 1, m.id + ': ' + S[1] + ' point ' + k + ' on water')); }
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
`.replaceAll('__ROOT__', ROOT.replaceAll('\\', '/')));
globalThis.__TEXTS = {}; for (const L of ['fr', 'es', 'ar']) globalThis.__TEXTS[L] = fs.readFileSync(path.join(ROOT, 'assets/missions/police.' + L + '.json'), 'utf8');
const KEEP = ['sim/missions.js', 'sim/boat.js', 'world/bases.js'].map(f => path.join('src', f));
await esbuild.build({ entryPoints: [path.join(TMP, 'entry.mjs')], bundle: true, format: 'esm', outfile: path.join(TMP, 'out.mjs'), platform: 'node', logLevel: 'error',
    plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /\.js$/ }, a => { if (a.importer.endsWith('entry.mjs')) return; const f = path.resolve(a.resolveDir, a.path); if (KEEP.some(k => f.endsWith(k))) return; return { path: path.join(TMP, 'stub.cjs') }; }); } }] });
await import(path.join(TMP, 'out.mjs').replace(/^/, 'file://'));
