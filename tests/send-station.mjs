// (0.57.0) "Send to station", logic only (no browser): the owner (2026-12-14) "when I caught a criminal in handcuffs I don't have to ride
// him to the station ... a police car shows up to deliver him instead of me, fast". The cuffed suspect is booked at once (the call and
// the arrest count as at the station), a police car comes close by, an officer gets out, walks over, takes him to its back door, gets
// back in and the car leaves. src/sim/cop.js, src/sim/crimes.js and src/sim/arrest.js bundled with the rest stubbed.
// Needs esbuild (npm install).   node tests/send-station.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'send-'));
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
globalThis.__STUB = { mateT: { on: false, x: 0, z: 0 },
  player, drive, career, agents, isPolice: () => true, addXp: () => false, rankOf: () => 0, unitFor: () => 0, camRoom: () => false,
  spawnAgent: mkAgent, walkAgent: (A, x, z, s) => { A.mode = 5; A.gx = x; A.gz = z; A.speed = s; }, setHostile: (A, h) => { A.hostile = h; }, freeAgent: A => { A.on = false; }, dressAgent: () => {},
  faintStart: A => { A.faint = 0; }, faintUp: A => { A.faint = -1; },
  buildCuffed: () => 0, buildReach: () => 0, writeRow: () => 0, WRISTS: [0, 0],
  npcMake, npcDrive, npcFree: N => { N.on = false; },
  carRoute: (x, z, tx, tz, R) => { R[0] = x; R[1] = z; R[2] = tx; R[3] = tz; return 2; },
  arms: {}, world: { cars: { moving: [], left: [] } }, onStreet: () => false, insideLot: () => false, clipOf: () => ({ n: 40 }),
};
const { cop, copInit, copStep, command, acceptCall } = await import('__ROOT__/src/sim/cop.js');
const { CUST } = await import('__ROOT__/src/sim/arrest.js');
const said = [], radio = [], ends = [];
const STA = { x: -690, z: -600, px: -680, pz: -575 };
copInit({ roadAt: (x, z) => [x, z, 0], carStreet: () => true, street: () => 'Rue Test', offered: () => {}, ended: (C, r) => ends.push(r), paid: () => {}, busy: () => false, onCase: () => false,
  gps: () => {}, radio: l => radio.push(l), say: k => said.push(k), follow: () => {}, path: () => 0, victim: () => {}, shout: () => {}, obeyNear: () => false, station: () => STA, toStation: () => {},
  parkCar: (x, z, h) => car(x, z, h), heat: () => 0, policeCars: () => [], colleague: () => {}, callName: () => '' });
let fails = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) fails++; };
// people walk where they are sent (the game's own walking is not in this bundle)
function walk(dt) { for (const A of agents.list) if (A.on && A.mode === 5) { const dx = A.gx - A.x, dz = A.gz - A.z, d = Math.hypot(dx, dz), m = (A.speed || 1.5) * dt; if (d <= m) { A.x = A.gx; A.z = A.gz; A.mode = 4; } else { A.x += dx / d * m; A.z += dz / d * m; } } }
let watch = null; const seen = { st: new Set(), O: false, Oclose: false };
const step = (s) => { for (let t = 0; t < s; t += 1 / 30) { copStep(1 / 30); walk(1 / 30);
  if (watch) { seen.st.add(watch.st); if (watch.O && watch.O.on) { seen.O = true; if (watch.A && Math.hypot(watch.O.x - watch.A.x, watch.O.z - watch.A.z) < 1.3) seen.Oclose = true; } } } };
function cuffedCall(st) { player.on = true; drive.on = false; player.x = 0; player.z = -100; cop.call = null; cop.want = 'rob'; cop.nextT = 0; cop.blind = true; copStep(0.03); acceptCall(); const C = cop.call;
  player.x = C.x; player.z = C.z - 1; step(0.2); const A = C.sus[0]; A.sus.st = st; A.faint = -1; A.x = player.x; A.z = player.z - 1.5; return C; }
// 1 not yet in cuffs: nothing sent
let C = cuffedCall('surrender'); let r = command('send'); ok(r === 'sd_cuffFirst' && C.sus[0].sus.st === 'surrender', 'not in cuffs yet: "cuff him first" (' + r + ')');
// 2 in cuffs: booked at once, the arrest counted, a fast police car close by
C = cuffedCall('cuffed'); const A = C.sus[0], arr0 = career.st.arr; ends.length = 0; r = command('send');
ok(r === 'sd_sent' && A.sus.st === 'booked' && career.st.arr === arr0 + 1, 'in cuffs: sent, booked, the arrest counted (' + r + ', ' + (A.sus && A.sus.st) + ')');
step(0.5); ok(!cop.call && ends[0] === 'done', 'the call is over, done like a drop-off at the station (' + ends.join() + ')');
const K = CUST.find(k => k.A === A); ok(!!K && K.fast && K.N && Math.hypot(K.N.c.x - A.x, K.N.c.z - A.z) < 75, 'a police car on its way, near (' + (K && K.N ? Math.round(Math.hypot(K.N.c.x - A.x, K.N.c.z - A.z)) + ' m' : 'none') + ')');
watch = K; let t = 0; while (K.st < 1 && t < 20) { step(0.5); t += 0.5; }
ok(K.st >= 1 && t <= 8, 'it is there in ' + t + ' s');
t = 0; while (CUST.includes(K) && K.st !== 2 && t < 40) { step(0.5); t += 0.5; }
ok(seen.O && seen.Oclose, 'an officer got out and came to him (' + seen.O + ', ' + seen.Oclose + ')');
ok(seen.st.has(4) && !A.on, 'he is in the car, the officer back in (' + [...seen.st].join() + ', ' + A.on + ', ' + t + ' s)');
ok(!agents.list.some(B => B.on && B.tag === 'escort'), 'no officer left standing in the street');
t = 0; while (CUST.includes(K) && t < 70) { step(1); t += 1; } ok(!CUST.includes(K) && !K.N.on, 'the car drove off and is gone');
// 3 he is in the player's car: out, and sent
watch = null; C = cuffedCall('custody'); const B = C.sus[0]; player.on = false; drive.on = true; drive.veh = { px: B.x, pz: B.z + 3, py: 0, vx: 0, vz: 0, speed: 0, yaw: 0 }; step(0.5);
ok(B.sus && B.sus.st === 'held', 'in the player\'s car (' + (B.sus && B.sus.st) + ')');
drive.veh.speed = 10; r = command('send'); ok(r === 'sd_stopFirst', 'driving: stop first (' + r + ')');
drive.veh.speed = 0; r = command('send'); ok(r === 'sd_sent' && !B.inCar && B.P.on && B.sus.st === 'booked', 'stopped: he is taken out and sent (' + r + ')');
step(0.5); ok(CUST.some(k => k.A === B && k.fast), 'a car comes for him');
// 4 no call: nothing to send
cop.call = null; r = command('send'); ok(r === 'c_noSuspect', 'no call: nothing to send (' + r + ')');
cop.blind = false;
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
`.replaceAll('__ROOT__', ROOT.replaceAll('\\', '/')));
await esbuild.build({ entryPoints: [path.join(TMP, 'entry.mjs')], bundle: true, format: 'esm', outfile: path.join(TMP, 'out.mjs'), platform: 'node', logLevel: 'error',
    plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /\.js$/ }, a => { if (a.importer.endsWith('entry.mjs')) return; const f = path.resolve(a.resolveDir, a.path); if (f.endsWith(path.join('sim', 'cop.js')) || f.endsWith(path.join('sim', 'crimes.js')) || f.endsWith(path.join('sim', 'arrest.js'))) return; return { path: path.join(TMP, 'stub.cjs') }; }); } }] });
await import(path.join(TMP, 'out.mjs').replace(/^/, 'file://'));
