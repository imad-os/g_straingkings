// (0.55.2) a dispatch call's arrests taken in, logic only (no browser): the owner's police career stuck (2026-12-13: "the boss doesn't
// call me anymore"): a call whose arrested suspects never got booked stayed under way for good, and while a call is under way the
// commissioner's case does not open. Booked at the station's door (its spot lies 23-26 m back from the street), one left behind in
// cuffs taken in by a colleague; the call then ends. src/sim/cop.js and src/sim/crimes.js bundled with the rest stubbed.
// Needs esbuild (npm install).   node tests/custody-chain.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'custody-'));
fs.writeFileSync(path.join(TMP, 'stub.cjs'), "const S = globalThis.__STUB, NOOP = ['spawnFx', 'alarm', 'gunshot', 'impact', 'playSfx', 'carAlarm', 'carDamage'];\nfor (const k of NOOP) if (!(k in S)) S[k] = () => 0;\nmodule.exports = S;\n");
fs.writeFileSync(path.join(TMP, 'entry.mjs'), String.raw`const R0 = Math.random;
const player = { on: true, x: 0, z: -100, y: 0, h: 0 }, drive = { on: false, veh: null, siren: false };
const career = { shift: true, st: { calls: 0, fail: 0, arr: 0 }, ver: 0, xp: 0, rogue: false, misconduct: 0 };
const agents = { list: [], uni: -1 };
function mkAgent(role, w, x, z, h) { const A = { on: true, role, w, x, z, h, y: 0, P: { hp: 100, on: true }, mode: 4, pose: '', poseF: -1, dist: 50, faint: -1 }; agents.list.push(A); return A; }
const car = (x, z, h) => ({ x, z, h, y: 0, hp: 100 });
globalThis.__STUB = { mateT: { on: false, x: 0, z: 0 },
  player, drive, career, agents, isPolice: () => true, addXp: () => false, rankOf: () => 0, unitFor: () => 0,
  spawnAgent: mkAgent, walkAgent: (A, x, z, s) => { A.mode = 5; A.gx = x; A.gz = z; A.speed = s; }, setHostile: (A, h) => { A.hostile = h; }, freeAgent: A => { A.on = false; }, dressAgent: () => {},
  faintStart: A => { A.faint = 0; }, faintUp: A => { A.faint = -1; },
  arrestBusy: () => false, CUST: [], ME: [0, 0], arrestReset: () => {}, arrestStop: () => {}, arrestStart: () => true, custody: () => {}, custodyStep: () => {}, intoStation: () => {},
  // the stolen car: straight on along its heading
  npcDrive: (N, dt, vmax) => { N.v += Math.max(-dt * 7, Math.min(dt * 3.5, vmax - N.v)); N.c.x += Math.sin(N.c.h) * N.v * dt; N.c.z += Math.cos(N.c.h) * N.v * dt; N.vmax = vmax; return false; },
  carRoute: (x, z, tx, tz, R) => { R[0] = x; R[1] = z; R[2] = tx; R[3] = tz; return 2; },
  arms: {}, world: { cars: { moving: [], left: [] } }, onStreet: () => false, insideLot: () => false, clipOf: () => ({ n: 40 }),
};
const { cop, copInit, copStep, command, acceptCall, copCrime, mateOrder } = await import('__ROOT__/src/sim/cop.js');
const { crimeReact } = await import('__ROOT__/src/sim/crimes.js');
const said = [], radio = [], ends = [];
const STA = { x: -690, z: -600, px: -680, pz: -575 };
copInit({ roadAt: (x, z) => [x, z, 0], carStreet: () => true, street: () => 'Rue Test', offered: () => {}, ended: (C, r) => ends.push(r), paid: () => {}, busy: () => false, onCase: () => false,
  gps: () => {}, radio: l => radio.push(l), say: k => said.push(k), follow: () => {}, path: () => 0, victim: () => {}, shout: () => {}, obeyNear: () => false, station: () => STA, toStation: () => {},
  parkCar: (x, z, h) => car(x, z, h), heat: () => 0, policeCars: () => [], colleague: () => {}, callName: () => '' });
let fails = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) fails++; };
const step = (s) => { for (let t = 0; t < s; t += 1 / 30) copStep(1 / 30); };
function newStolen() { player.on = true; drive.on = false; drive.siren = false; player.x = 0; player.z = -200; cop.call = null; cop.want = 'stolen'; cop.nextT = 0; copStep(0.03); acceptCall(); const C = cop.call; player.x = C.x; player.z = C.z - 100; step(0.2); return cop.call; }
function arrested() { player.on = true; drive.on = false; cop.call = null; cop.want = 'rob'; cop.nextT = 0; cop.blind = true; copStep(0.03); acceptCall(); const C = cop.call; player.x = C.x; player.z = C.z - 1; step(0.2);
  const A = C.sus[0]; A.sus.st = 'custody'; A.faint = -1; A.x = player.x; A.z = player.z - 1.5; C.tr = true; return C; }
// 1 at the door, 20 m along the pavement from it (39 m from the station's spot): booked, the call ends
let C = arrested(); player.x = STA.px + 20; player.z = STA.pz; C.sus[0].x = player.x; C.sus[0].z = player.z - 1.5; ends.length = 0; step(4);
ok(!cop.call && ends[0] === 'done' && said.includes('sb_booked'), 'on foot 20 m from the door (39 m from its spot): booked, call over (' + ends.join() + ')');
// 2 in his car, stopped on the street by the door
C = arrested(); const A = C.sus[0]; player.on = false; drive.on = true; drive.veh = { px: A.x, pz: A.z + 3, py: 0, vx: 0, vz: 0, speed: 0, yaw: 0 }; step(0.5);
ok(A.sus && A.sus.st === 'held', 'the arrested one gets into his car (' + (A.sus && A.sus.st) + ')');
drive.veh.px = STA.px - 6; drive.veh.pz = STA.pz + 7; ends.length = 0; step(4); ok(!cop.call && ends[0] === 'done', 'his car stopped on the street by the door: booked, call over (' + ends.join() + ')');
// 3 left behind in cuffs: he drove off in another car; a colleague takes the suspect in, the call ends
C = arrested(); player.on = false; drive.on = true; drive.veh = { px: player.x + 400, pz: player.z, py: 0, vx: 0, vz: 0, speed: 0, yaw: 0 }; ends.length = 0; step(4);
ok(!cop.call && ends[0] === 'done', 'left behind 400 m away in cuffs: taken in by a colleague, call over (' + ends.join() + ')');
// 4 far from any station with him in custody: still under way (not lost), the way to the station shown
C = arrested(); player.x = 2000; player.z = 2000; C.sus[0].x = player.x; C.sus[0].z = player.z - 1.5; ends.length = 0; step(4);
ok(cop.call === C && C.tr && C.dist > 1000, 'far from a station with him in cuffs: still taking him in (dist ' + Math.round(C.dist) + ')');
cop.blind = false;
// 6 (0.69.0) the teammate's orders, on the host's call: too far is refused; hands up then cuffed by the mate; his arrest sends him in by car
C = arrested(); const M = C.sus[0]; M.sus.st = 'hands'; M.x = player.x + 30; M.z = player.z;
let R = mateOrder('cuff', M, M.x + 10, M.z); ok(R[0] === 'c_noSuspect' && M.sus.st === 'hands', 'the mate 10 m away: no cuffs (' + R[0] + ')');
R = mateOrder('cuff', M, M.x + 1, M.z); ok(R[0] === 'c_cuffDone' && M.sus.st === 'cuffed', 'the mate next to him: cuffed (' + R[0] + ', ' + M.sus.st + ')');
R = mateOrder('arrest', M, M.x + 1, M.z); ok(R[2] === 1 && M.sus.fast === true, 'the mate arrests: booked by a police car (' + R[0] + ')');
ok(mateOrder('cuff', null, 0, 0)[0] === 'c_noSuspect', 'no suspect: refused');
cop.call = null; ok(mateOrder('cuff', M, M.x, M.z)[0] === 'c_noCall', 'no call: refused');
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
`.replaceAll('__ROOT__', ROOT.replaceAll('\\', '/')));
await esbuild.build({ entryPoints: [path.join(TMP, 'entry.mjs')], bundle: true, format: 'esm', outfile: path.join(TMP, 'out.mjs'), platform: 'node', logLevel: 'error',
    plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /\.js$/ }, a => { if (a.importer.endsWith('entry.mjs')) return; const f = path.resolve(a.resolveDir, a.path); if (f.endsWith(path.join('sim', 'cop.js')) || f.endsWith(path.join('sim', 'crimes.js'))) return; return { path: path.join(TMP, 'stub.cjs') }; }); } }] });
await import(path.join(TMP, 'out.mjs').replace(/^/, 'file://'));
