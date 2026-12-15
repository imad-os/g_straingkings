// (0.54.0, 0.55.0 the takedown bar) the police calls' criminals, logic only (no browser): the stolen car driven when he gets there, the chase and what starts it,
// out of a stopped car he runs or fights, and no criminal caught in the act just stands (owner 2026-12-13: "the criminals must never stay
// standing still, they either run or drive to escape or fight"). src/sim/cop.js and src/sim/crimes.js bundled with the rest stubbed.
// Needs esbuild (npm install).   node tests/chase-logic.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'chase-'));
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
const { cop, copInit, copStep, command, acceptCall, copCrime } = await import('__ROOT__/src/sim/cop.js');
const { crimeReact } = await import('__ROOT__/src/sim/crimes.js');
const said = [], radio = [];
copInit({ roadAt: (x, z) => [x, z, 0], carStreet: () => true, street: () => 'Rue Test', offered: () => {}, ended: () => {}, paid: () => {}, busy: () => false, onCase: () => false,
  gps: () => {}, radio: l => radio.push(l), say: k => said.push(k), follow: () => {}, path: () => 0, victim: () => {}, shout: () => {}, obeyNear: () => false, station: () => null, toStation: () => {},
  parkCar: (x, z, h) => car(x, z, h), heat: () => 0, policeCars: () => [], colleague: () => {}, callName: () => '' });
let fails = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) fails++; };
const step = (s) => { for (let t = 0; t < s; t += 1 / 30) copStep(1 / 30); };
function newStolen() { player.on = true; drive.on = false; drive.siren = false; player.x = 0; player.z = -200; cop.call = null; cop.want = 'stolen'; cop.nextT = 0; copStep(0.03); acceptCall(); const C = cop.call; player.x = C.x; player.z = C.z - 100; step(0.2); return cop.call; }
// 1 the thief is at the wheel when he gets there
let C = newStolen(); const A = C.sus[0];
ok(C.st === 2 && A.sus.st === 'drive' && A.inCar && C.N && !C.N.flee, 'stolen: at the wheel on arrival (' + A.sus.st + ', flee ' + (C.N && C.N.flee) + ')');
step(3); ok(!C.N.flee && C.N.v > 5 && C.N.vmax === 9.5, 'cruising at a town speed while he is 100 m off on foot (v ' + C.N.v.toFixed(1) + ')'); ok(C.phase === '', 'card: the stolen car on the GPS (phase "' + C.phase + '")');
// 2 in a car 70 m behind: still cruising; the siren: the chase
player.on = false; drive.on = true; drive.veh = { px: C.N.c.x, pz: C.N.c.z - 70, vx: 0, vz: 0 }; step(0.5);
ok(!C.N.flee, 'his car 70 m behind, no siren: still cruising');
drive.siren = true; step(0.3); ok(C.N.flee && C.phase === 'drive' && said.includes('cs_drives') && radio.includes('pursuit'), 'the siren: he races off, card "chase", radio pursuit (phase ' + C.phase + ')');
step(1); ok(C.N.vmax > 13, 'fleeing at speed (vmax ' + C.N.vmax.toFixed(1) + ')');
// 3 close without siren
C = newStolen(); player.on = false; drive.on = true; drive.siren = false; drive.veh = { px: C.N.c.x, pz: C.N.c.z - 30, vx: 0, vz: 0 }; step(0.3); ok(C.N.flee, 'his car 30 m behind: he races off');
// 4 on foot 20 m: races off
C = newStolen(); player.x = C.N.c.x; player.z = C.N.c.z - 20; step(0.3); ok(C.N.flee, 'on foot 20 m away: he races off');
// 5 a shot / ram before he saw him
C = newStolen(); C.N.hp = 90; step(0.1); ok(C.N.flee, 'car hit before he saw him: he races off');
// 6 Stop order within 45 m
C = newStolen(); cop.blind = true; player.x = C.N.c.x; player.z = C.N.c.z - 40; const r = command('stop'); step(0.1); cop.blind = false; ok(C.N.flee && r === 'cs_drives', 'Stop shouted at 40 m: he races off (' + r + ')');
// 7 stopped car: out, he runs or fights, never just stands
const outs = {}; for (let i = 0; i < 60; i++) { C = newStolen(); player.on = false; drive.on = true; drive.veh = { px: C.N.c.x, pz: C.N.c.z - 30, vx: 0, vz: 0 }; step(0.3); C.N.hp = 0; step(3); const st = C.sus[0] && C.sus[0].sus ? C.sus[0].sus.st : 'gone'; outs[st] = (outs[st] || 0) + 1; }
ok(Object.keys(outs).every(k => k === 'flee' || k === 'hostile'), 'car stopped: out he runs or fights ' + JSON.stringify(outs));
// 8 boxed in only once the chase is on, not when he pulls up beside the cruising car
C = newStolen(); cop.blind = true; player.on = false; drive.on = true; drive.veh = { px: C.N.c.x, pz: C.N.c.z - 5, vx: 0, vz: 0 }; C.N.v = 1; step(0.05); ok(C.N.hp > 0, 'pulled up beside it while unseen: no instant stop');
cop.blind = false;
// 9 every kind's reaction: run, drive or fight, never stand
const seen = {}; for (const k of ['rob', 'fight', 'snatch', 'vandal', 'stolen', 'sus', 'armed']) for (let i = 0; i < 400; i++) { const r = crimeReact({ kind: k, car: { hp: 100 } }, { sus: { i: i % 2, nat: i % 3 }, w: i % 2 ? 2 : 0 }); seen[r] = (seen[r] || 0) + 1; }
ok(!seen.stop && !seen.hands && !seen[''], 'reactions to the officer: ' + JSON.stringify(seen));
// 10 Hands up / Stop at a criminal caught in the act: never just stands
const cmd = {}; for (const k of ['rob', 'fight', 'snatch', 'vandal', 'sus', 'armed']) for (let i = 0; i < 40; i++) { player.on = true; drive.on = false; cop.call = null; cop.want = k; cop.nextT = 0; cop.blind = true; copStep(0.03); acceptCall(); const C2 = cop.call; player.x = C2.x; player.z = C2.z - 1; step(0.2); const id = ['stop', 'hands', 'down'][i % 3]; command(id); const st = C2.sus[0].sus.st; cmd[st] = (cmd[st] || 0) + 1; }
// 11 rams and shots at the fleeing car are his job, not misconduct
C = newStolen(); player.on = false; drive.on = true; drive.veh = { px: C.N.c.x, pz: C.N.c.z - 30, vx: 0, vz: 0 }; step(0.3); const m0 = career.misconduct; copCrime(8, C.N.c.x, C.N.c.z - 3); copCrime(2, C.N.c.x, C.N.c.z - 20); ok(career.misconduct === m0, 'ramming or shooting at the fleeing car: no misconduct');
cop.blind = false; ok(Object.keys(cmd).every(k => k === 'flee' || k === 'hostile' || k === 'board'), 'orders to a criminal caught in the act: ' + JSON.stringify(cmd));
// 12 (0.55.0) the takedown bar: a ram fills a step of it (a sixth to a third), flashes it; full, the car crashes and he gets out
C = newStolen(); player.on = false; drive.on = true; drive.veh = { px: C.N.c.x, pz: C.N.c.z - 30, py: 0, vx: 0, vz: 0 }; drive.siren = true; step(0.3); drive.siren = false;
{ const N = C.N, c = N.c, fx = Math.sin(c.h), fz = Math.cos(c.h), hits = []; said.length = 0;
  for (let k = 0; k < 12 && N.hp > 0; k++) { const h0 = N.hp; drive.veh.px = c.x - fx * 4; drive.veh.pz = c.z - fz * 4; drive.veh.vx = fx * (N.v + 5); drive.veh.vz = fz * (N.v + 5); copStep(1 / 30); hits.push(Math.round(h0 - N.hp)); if (k === 0) ok(N.hitF > 0, 'a ram flashes the bar'); N.hitT = 0; }
  ok(hits[0] >= 10 && hits[0] <= 34, 'a ram at 5 m/s fills ' + hits[0] + '% of the bar'); ok(hits.length >= 3 && hits.length <= 8, 'rams to fill the bar: ' + hits.length + ' ' + JSON.stringify(hits));
  drive.veh.px = c.x - fx * 40; drive.veh.pz = c.z - fz * 40; drive.veh.vx = drive.veh.vz = 0; step(0.15);
  ok(N.dead && N.spin !== 0 && said.includes('cs_crash'), 'bar full: the car crashes and spins (' + N.spin.toFixed(1) + '), "he crashed" said');
  step(3); const S2 = C.sus[0] && C.sus[0].sus; ok(!C.N && S2 && (S2.st === 'flee' || S2.st === 'hostile' || S2.st === 'out'), 'after the crash he is out of the car (' + (S2 && S2.st) + ')'); }
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
`.replaceAll('__ROOT__', ROOT.replaceAll('\\', '/')));
await esbuild.build({ entryPoints: [path.join(TMP, 'entry.mjs')], bundle: true, format: 'esm', outfile: path.join(TMP, 'out.mjs'), platform: 'node', logLevel: 'error',
    plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /\.js$/ }, a => { if (a.importer.endsWith('entry.mjs')) return; const f = path.resolve(a.resolveDir, a.path); if (f.endsWith(path.join('sim', 'cop.js')) || f.endsWith(path.join('sim', 'crimes.js'))) return; return { path: path.join(TMP, 'stub.cjs') }; }); } }] });
await import(path.join(TMP, 'out.mjs').replace(/^/, 'file://'));
