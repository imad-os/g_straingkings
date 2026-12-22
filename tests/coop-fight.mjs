// (0.68.0) fighting together, logic only (no browser): src/net/foes.js, the enemies one device sends ('E') and the other draws
// (ghosts). My enemies near the friend go out, at most 8, each with its id, pose, kind and state (dead, fired once); the other
// device puts a ghost (P.ghost = id) where they are, drops the ones no longer sent, hides them all after 0.6 s of silence or in
// another town. src/net/foes.js bundled, the rest stubbed. Needs esbuild (npm install).   node tests/coop-fight.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'coopfight-'));
fs.writeFileSync(path.join(TMP, 'stub.cjs'), 'module.exports = globalThis.__STUB;\n');
fs.writeFileSync(path.join(TMP, 'entry.mjs'), String.raw`
const crowd = { extra: [] }, agents = { list: [] }, fx = [], shots = [], dressed = [];
const CLIPS = { idle: { n: 30, nm: 'idle' }, run: { n: 20, nm: 'run' }, die: { n: 50, nm: 'die' } };
globalThis.__STUB = {
  crowd, agents, newPerson: () => ({ on: false, col: new Uint8Array(24) }), dress: () => {}, clipOf: (k) => CLIPS[k] || null, rng: () => () => 0.5,
  ghostOutfit: (P, role, u, body) => { dressed.push([role, u, body]); return { hat: role === 0 ? 3 : -1, hatC: null }; },
  WEAPONS: [{ id: 'fist' }, { id: 'bat' }, { id: 'pistol', loud: 1 }, { id: 'smg' }, { id: 'knife' }, { id: 'shotgun' }, { id: 'rifle' }, { id: 'bottle' }],
  spawnFx: (k) => fx.push(k), gunshot: (s) => shots.push(s), clipName: (c) => (c ? c.nm : '')
};
const F = await import('${path.join(ROOT, 'src/net/foes.js').replace(/\\/g, '/')}');
export { F, crowd, agents, fx, shots, dressed, CLIPS };
`);
await esbuild.build({ entryPoints: [path.join(TMP, 'entry.mjs')], bundle: true, format: 'esm', outfile: path.join(TMP, 'out.mjs'), platform: 'node', logLevel: 'error',
    plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /\.js$/ }, a => { const f = path.resolve(a.resolveDir, a.path); if (f.endsWith(path.join('net', 'foes.js'))) return; return { path: path.join(TMP, 'stub.cjs') }; }); } }] });
const { F, crowd, agents, fx, shots, dressed, CLIPS } = await import(pathToFileURL(path.join(TMP, 'out.mjs')).href);
let fail = 0, ok = 0;
const check = (c, msg) => { if (c) ok++; else { fail++; console.log('FAIL', msg); } };
const agent = (i, o) => Object.assign({ on: true, inCar: false, hostile: true, role: 1, w: 2, uniK: 0, fired: false, x: i * 2, z: 0,
    P: { on: true, rx: i * 2, y: 0, rz: 0, rh: 0.3, clip: CLIPS.run, frame: 5, hp: 80, down: 0, body: 0 } }, o || {});
for (let i = 0; i < 12; i++) agents.list.push(agent(i, { hostile: i < 10 }));
agents.list[1].P.hp = 0; agents.list[1].P.down = 20; agents.list[1].hostile = false;   // (lying dead: still sent)
agents.list[2].role = 0; agents.list[2].uniK = 4; agents.list[2].P.body = 1; agents.list[2].fired = true;
agents.list[3].x = 500; agents.list[3].P.rx = 500;                                    // (far from him: not sent)
agents.list[4].inCar = true;                                                          // (in a car: not sent)

// 1) mine, for his device
const E = F.foesOut(0, 0);
check(E && E[0] === 'E' && E.length === 9, 'at most 8 enemies near him go out (got ' + (E ? E.length - 1 : 0) + ')');
const ids = E.slice(1).map((e) => e[0]);
check(ids[0] === 1 && ids.includes(2) && ids.includes(3) && !ids.includes(4) && !ids.includes(5), 'ids are the list index + 1; far and in-car ones left out; the dead one in');
const e2 = E.slice(1).find((e) => e[0] === 2), e3 = E.slice(1).find((e) => e[0] === 3);
check(e2[8] === 1 && e3[8] === 2 && e3[7] === 0 && e3[10] === 4 && e3[11] === 1, 'state (dead, fired), kind, unit and body sent');
check(E.slice(1).every((e) => e[5] === 'run' && e.length === 13 && e[12] === 0), 'each entry has its clip name and 13 fields (not a suspect: 0)');
check(agents.list[2].fired === false, 'fired is sent once');
const copy = JSON.parse(JSON.stringify(E));
for (const A of agents.list) A.on = false;
const E2 = F.foesOut(0, 0);
check(E2 && E2.length === 1, 'when they are all gone, one empty list goes out');
check(F.foesOut(0, 0) === null, 'then nothing more while there is nothing');

// 2) his, drawn here
const n0 = crowd.extra.length;
F.foesMsg(copy, 1000, 0, 0);
check(crowd.extra.length - n0 === 8, 'eight ghosts made (in the crowd extra list)');
check(fx.length >= 1 && shots.length === 1, 'the one that fired: a flash and a shot heard');
check(dressed.length === 8 && dressed.some((d) => d[0] === 0 && d[1] === 4 && d[2] === 1), 'dressed by kind; the officer by his unit and body');
F.foesStep(0.016, true, 1050);
const on = crowd.extra.filter((P) => P.on);
check(on.length === 8 && on.every((P) => P.ghost >= 1), 'drawn, each marked with his id');
const dead = crowd.extra.find((P) => P.ghost === 2);
check(dead && dead.hp === 0 && dead.down > 0 && !dead.threat, 'the dead one lies (no target)');
const live = crowd.extra.find((P) => P.ghost === 1);
check(live && live.hp > 0 && live.threat && live.clip === CLIPS.run, 'a live one is a target, posed by his clip');
F.foesMsg(['E', copy[1]], 1100, 0, 0); F.foesStep(0.016, true, 1110);
check(crowd.extra.filter((P) => P.on).length === 1, 'the ones not sent again are gone');
F.foesMsg(['E', copy[1], copy[2]], 1200, 0, 0);
check(crowd.extra.length - n0 === 8, 'ghosts reused, none made again');
F.foesStep(0.016, false, 1210);
check(crowd.extra.filter((P) => P.on).length === 0, 'hidden while he is in another town');
F.foesStep(0.016, true, 1900);
check(crowd.extra.filter((P) => P.on).length === 0, 'hidden 0.6 s after his last message');
F.foesMsg(['E', copy[1]], 2000, 0, 0); F.foesStep(0.016, true, 2010);
const hats = []; F.foesDraw((P, w) => hats.push(['gun', w]), (P, h) => hats.push(['hat', h]));
check(hats.length === 1 && hats[0][0] === 'gun' && hats[0][1] === 2, 'a live crew member: his gun drawn, no cap');
F.foesOff();
check(crowd.extra.filter((P) => P.on).length === 0, 'off: all hidden');
F.foesMsg(['E'], 2100, 0, 0);
check(crowd.extra.length - n0 === 8, 'an empty list makes nothing');
// 3) (0.69.0) a police call's suspect in cuffs: sent though not hostile, marked not fighting, drawn with cuffs
for (const A of agents.list) A.on = false;
agents.list[6].on = true; agents.list[6].hostile = false; agents.list[6].sus = { st: 'cuffed' };
const ES = F.foesOut(0, 0), es = ES && ES[1];
check(es && es[0] === 7 && es[12] === F.SUS.indexOf('cuffed') && (es[8] & 4) === 4, 'a suspect goes out with his state and the not-fighting bit');
F.foesMsg(JSON.parse(JSON.stringify(ES)), 3000, 0, 0); F.foesStep(0.016, true, 3010);
const sp = crowd.extra.find((P) => P.on && P.ghost === 7);
check(sp && !sp.threat, 'a suspect who is not fighting is no target');
const cuffed = []; F.foesDraw(() => {}, () => {}, (P) => cuffed.push(P));
check(cuffed.length === 1 && cuffed[0] === sp, 'drawn with cuffs');
F.foesOff();
console.log(ok + ' ok, ' + fail + ' failed');
fs.rmSync(TMP, { recursive: true, force: true });
if (fail) process.exit(1); else console.log('all passed');
