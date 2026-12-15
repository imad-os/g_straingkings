// (0.63.0) A's quick police order, logic only (no browser): the owner (2026-12-15) "arresting a criminal when I'm near him must appear
// as the fast action on A; make sure not to miss when a car and a criminal are near me together". src/sim/cop.js quickOrder picks
// the suspect and the order, command(id, T) gives it to that one. src/sim/cop.js, crimes.js, arrest.js bundled, the rest stubbed.
// Needs esbuild (npm install).   node tests/quick-arrest.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'quick-'));
fs.writeFileSync(path.join(TMP, 'stub.cjs'), "const S = globalThis.__STUB, NOOP = ['spawnFx', 'alarm', 'gunshot', 'impact', 'playSfx', 'carAlarm', 'carDamage'];\nfor (const k of NOOP) if (!(k in S)) S[k] = () => 0;\nmodule.exports = S;\n");
fs.writeFileSync(path.join(TMP, 'entry.mjs'), String.raw`const player = { on: true, x: 0, z: -100, y: 0, h: 0 }, drive = { on: false, veh: null, siren: false };
const career = { shift: true, st: { calls: 0, fail: 0, arr: 0 }, ver: 0, xp: 0, rogue: false, misconduct: 0 };
const agents = { list: [], uni: -1 };
function mkAgent(role, w, x, z, h) { const A = { on: true, role, w, x, z, h, y: 0, P: { hp: 100, on: true }, mode: 4, pose: '', poseF: -1, dist: 50, faint: -1 }; agents.list.push(A); return A; }
const car = (x, z, h) => ({ x, z, h, y: 0, hp: 100 });
function npcMake(kind, x, z) { return { kind, c: { x, z, h: 0, y: 0 }, R: new Float32Array(1024), n: 0, i: 0, s: 0, v: 0, on: true }; }
// a car along its route at up to vmax; true at its end
function npcDrive(N, dt, vmax) { if (N.i >= N.n - 1) { N.v = Math.max(0, N.v - dt * 8); return N.v < 0.3; }
  const tx = N.R[N.i * 2 + 2], tz = N.R[N.i * 2 + 3], dx = tx - N.c.x, dz = tz - N.c.z, d = Math.hypot(dx, dz);
  N.v += Math.max(-dt * 8, Math.min(dt * 4, vmax - N.v)); N.c.h = Math.atan2(dx, dz); const m = N.v * dt;
  if (m >= d) { N.c.x = tx; N.c.z = tz; N.i++; } else { N.c.x += dx / d * m; N.c.z += dz / d * m; } return false; }
globalThis.__STUB = {
  player, drive, career, agents, isPolice: () => true, addXp: () => false, rankOf: () => 0, unitFor: () => 0, camRoom: () => false,
  spawnAgent: mkAgent, walkAgent: (A, x, z, s) => { A.mode = 5; A.gx = x; A.gz = z; A.speed = s; }, setHostile: (A, h) => { A.hostile = h; }, freeAgent: A => { A.on = false; }, dressAgent: () => {},
  faintStart: A => { A.faint = 0; }, faintUp: A => { A.faint = -1; },
  buildCuffed: () => 0, buildReach: () => 0, writeRow: () => 0, WRISTS: [0, 0],
  npcMake, npcDrive, npcFree: N => { N.on = false; },
  carRoute: (x, z, tx, tz, R) => { R[0] = x; R[1] = z; R[2] = tx; R[3] = tz; return 2; },
  arms: {}, world: { cars: { moving: [], left: [] } }, onStreet: () => false, insideLot: () => false, clipOf: () => ({ n: 40 }),
};
const { cop, copInit, copStep, command, quickOrder, acceptCall } = await import('__ROOT__/src/sim/cop.js');
const { arrestStop, arrestBusy } = await import('__ROOT__/src/sim/arrest.js');
const said = [], radio = [], ends = [];
const STA = { x: -690, z: -600, px: -680, pz: -575 };
copInit({ roadAt: (x, z) => [x, z, 0], carStreet: () => true, street: () => 'Rue Test', offered: () => {}, ended: (C, r) => ends.push(r), paid: () => {}, busy: () => false, onCase: () => false,
  gps: () => {}, radio: l => radio.push(l), say: k => said.push(k), follow: () => {}, path: () => 0, victim: () => {}, shout: () => {}, obeyNear: () => false, station: () => STA, toStation: () => {},
  parkCar: (x, z, h) => car(x, z, h), heat: () => 0, policeCars: () => [], colleague: () => {}, callName: () => '' });
let fails = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) fails++; };
// a call on scene, its suspects placed round him (dx, dz from him; he faces +z)
function scene(kind, list) { arrestStop(false); for (const A of agents.list) A.on = false; agents.list.length = 0;
  player.on = true; drive.on = false; player.x = 0; player.z = -100; player.h = 0; cop.call = null; cop.want = kind; cop.nextT = 0; cop.blind = true; copStep(0.03); acceptCall(); const C = cop.call;
  player.x = C.x; player.z = C.z - 1; copStep(0.03); player.h = 0;
  list.forEach((q, i) => { const A = C.sus[i]; A.sus.st = q.st; A.faint = q.st === 'faint' ? 0 : -1; A.x = player.x + q.dx; A.z = player.z + q.dz; A.mode = 4; A.hostile = false; if (q.nat != null) A.sus.nat = q.nat; });
  return C; }
// 1 hands up 2 m in front (a car may stand right beside him: A's order is decided before any car)
let C = scene('rob', [{ st: 'hands', dx: 0, dz: 2 }]); let q = quickOrder();
ok(q === 'arrest' && cop.qA === C.sus[0], 'hands up in front: A = Arrest, him (' + q + ')');
let r = command(q, cop.qA); ok(r === 'cs_cuffing' && C.sus[0].sus.st === 'cuffing' && arrestBusy(), 'A arrests: the cuffs go on (' + r + ')');
ok(quickOrder() === '', 'while cuffing: no other order on A');
// 2 two of them: the nearer one fighting, the other with his hands up: A is for the one under control
C = scene('fight', [{ st: 'hostile', dx: 0.8, dz: 1.0 }, { st: 'hands', dx: -1.2, dz: 2.4 }]); q = quickOrder();
ok(q === 'arrest' && cop.qA === C.sus[1], 'one fights nearer, one has his hands up: A = Arrest the second (' + q + ')');
r = command(q, cop.qA); ok(C.sus[1].sus.st === 'cuffing' && C.sus[0].sus.st === 'hostile', 'the cuffs go on the right one (' + r + ', ' + C.sus[0].sus.st + ')');
// 3 two under control: the one he faces, not the one behind him
C = scene('fight', [{ st: 'down', dx: 0, dz: -1.4 }, { st: 'down', dx: 0.3, dz: 2.0 }]); q = quickOrder();
ok(q === 'arrest' && cop.qA === C.sus[1], 'one behind him, one in front: the one in front (' + q + ')');
// 4 still standing there, calm: Hands up; aggressive and stopped: Hands up too (Arrest would say hands up first)
C = scene('sus', [{ st: 'calm', dx: 0, dz: 4.5, nat: 1 }]); q = quickOrder(); ok(q === 'hands' && cop.qA === C.sus[0], 'calm suspect 4.5 m away: A = Hands up (' + q + ')');
C = scene('sus', [{ st: 'stopped', dx: 0, dz: 2, nat: 1 }]); q = quickOrder(); ok(q === 'hands', 'stopped, not cooperative: Hands up (' + q + ')');
C = scene('sus', [{ st: 'stopped', dx: 0, dz: 2, nat: 0 }]); q = quickOrder(); ok(q === 'arrest', 'stopped, cooperative: Arrest (' + q + ')');
// 5 out cold on the ground 3 m away: Arrest (lifted, cuffed)
C = scene('rob', [{ st: 'faint', dx: 2, dz: 2 }]); q = quickOrder(); ok(q === 'arrest', 'out cold 2.8 m away: A = Arrest (' + q + ')');
r = command(q, cop.qA); ok(r === 'cs_cuffing', 'and the cuffs go on (' + r + ')');
// 6 cuffed beside him: Arrest takes him (custody)
C = scene('rob', [{ st: 'cuffed', dx: 0, dz: 1.5 }]); q = quickOrder(); r = command(q, cop.qA);
ok(q === 'arrest' && C.sus[0].sus.st === 'custody', 'in cuffs: A = Arrest, he is taken (' + q + ', ' + C.sus[0].sus.st + ')');
// 7 nothing for A: running or fighting, too far, in his car, the call only offered
C = scene('rob', [{ st: 'flee', dx: 0, dz: 2 }]); ok(quickOrder() === '', 'running away: nothing on A (a car beside him keeps A)');
C = scene('rob', [{ st: 'hostile', dx: 0, dz: 2 }]); ok(quickOrder() === '', 'fighting: nothing on A');
C = scene('rob', [{ st: 'hands', dx: 0, dz: 7 }]); ok(quickOrder() === '', 'hands up 7 m away: nothing yet');
C = scene('rob', [{ st: 'hands', dx: 0, dz: 2 }]); player.on = false; ok(quickOrder() === '', 'not on foot: nothing'); player.on = true;
C.st = 0; ok(quickOrder() === '', 'a call only offered: nothing');
cop.blind = false;
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
`.replaceAll('__ROOT__', ROOT.replaceAll('\\', '/')));
await esbuild.build({ entryPoints: [path.join(TMP, 'entry.mjs')], bundle: true, format: 'esm', outfile: path.join(TMP, 'out.mjs'), platform: 'node', logLevel: 'error',
    plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /\.js$/ }, a => { if (a.importer.endsWith('entry.mjs')) return; const f = path.resolve(a.resolveDir, a.path); if (f.endsWith(path.join('sim', 'cop.js')) || f.endsWith(path.join('sim', 'crimes.js')) || f.endsWith(path.join('sim', 'arrest.js'))) return; return { path: path.join(TMP, 'stub.cjs') }; }); } }] });
await import(path.join(TMP, 'out.mjs').replace(/^/, 'file://'));
