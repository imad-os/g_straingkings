// (0.55.1) two owner bugs, logic only (no browser): "driving back even slowly, A gets me out only seconds later" and "first person in a
// vehicle and aiming with the pistol show a white foggy screen" (a NaN in the camera draws only the sky).
//   1 the car's physics (src/sim/vehicle.js) as src/main.js steps it while he gets out: brake held, out of reverse each step
//   2 the springs' clamp (src/sim/suspension.js) turns a NaN into 0
//   3 the aim assist's tests (src/sim/combat.js) written so a person with a NaN place is never the target
// node tests/view-exit.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Vehicle, SPECS } = await import(pathToFileURL(path.join(ROOT, 'src/sim/vehicle.js')).href);
let fails = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) fails++; };
// a flat ground
const track = { query(x, z, hint, q) { q.y = 0; q.nx = 0; q.ny = 1; q.nz = 0; q.i = 0; q.off = 0; q.s = 0; q.d = 0; return q; } }, Q = { y: 0, i: 0, off: 0, s: 0, d: 0 };
const W2 = 0.88, WB = 2.6, r = 0.31;
const dims = { w: 1.76, l: 4.1, h: 1.45, cg: 0.55, wheels: [{ x: W2 - 0.12, y: r, z: WB / 2 - 0.05, r }, { x: -W2 + 0.12, y: r, z: WB / 2 - 0.05, r }, { x: W2 - 0.12, y: r, z: -WB / 2 - 0.05, r }, { x: -W2 + 0.12, y: r, z: -WB / 2 - 0.05, r }] };
function reversing(speed) {                      // backing up at about `speed` m/s
    const v = new Vehicle(SPECS.hatch, dims); v.setPose(0, 0.9, 0, 0);
    for (let i = 0; i < 60; i++) v.step(1 / 60, track, Q);
    const I = v.input; I.throttle = 0; I.steer = 0; I.handbrake = 0; I.brake = 1;
    for (let i = 0; i < 600 && !(v.reverse && v.fwdSpeed < -speed); i++) v.step(1 / 60, track, Q);
    I.brake = 0.3; for (let i = 0; i < 600 && v.fwdSpeed < -speed * 1.2; i++) v.step(1 / 60, track, Q);
    return v;
}
// what getting out does each step: stepCar(dt, 0, 0, 1, 0) until |fwd| < 1.2 (src/sim/enter.js stepExit), fixed (0.55.1) or as before
function exitTime(v, fixed) {
    let t = 0; const I = v.input;
    while (t < 3) {
        if (fixed && v.reverse) { v.reverse = false; v.stopT = 0; }
        I.throttle = 0; I.steer = 0; I.brake = 1; I.handbrake = 0; v.step(1 / 60, track, Q); t += 1 / 60;
        if (fixed && v.stopT) v.stopT = 0;
        if (Math.abs(v.fwdSpeed) < 1.2) return t;
    }
    return t;
}
for (const sp of [2, 4]) {
    const a = reversing(sp); ok(a.reverse && a.fwdSpeed < -1.5, 'backing up at ' + (-a.fwdSpeed * 3.6).toFixed(0) + ' km/h in reverse');
    const before = exitTime(a, false);
    const b = reversing(sp), after = exitTime(b, true);
    ok(before >= 2.9, 'as before: the brake was the reverse pedal, out after ' + before.toFixed(2) + ' s (the 3 s limit)');
    ok(after < 0.5 && !b.reverse, 'now: stopped and out after ' + after.toFixed(2) + ' s');
}
{ const v = new Vehicle(SPECS.hatch, dims); v.setPose(0, 0.9, 0, 0); for (let i = 0; i < 60; i++) v.step(1 / 60, track, Q);
  v.input.throttle = 1; for (let i = 0; i < 90; i++) v.step(1 / 60, track, Q); const kmh = v.fwdSpeed * 3.6, t = exitTime(v, true); ok(kmh > 10 && t < 1.5, 'going forward at ' + kmh.toFixed(0) + ' km/h it still stops and gets out (' + t.toFixed(2) + ' s)'); }
// 2 the springs
const sus = fs.readFileSync(path.join(ROOT, 'src/sim/suspension.js'), 'utf8'), m = sus.match(/function clamp\(v, a\) \{[^\n]*?\}/);
const clamp = new Function('return ' + m[0])();
ok(clamp(NaN, 0.1) === 0 && clamp(0.5, 0.1) === 0.1 && clamp(-0.5, 0.1) === -0.1 && clamp(0.05, 0.1) === 0.05, 'the springs: a NaN reads 0, the limits hold');
// 3 the aim assist's tests: a person with a NaN place (or none) is turned away
const cb = fs.readFileSync(path.join(ROOT, 'src/sim/combat.js'), 'utf8');
ok(/if \(!\(t >= 1 && t <= range \+ 4\)\) continue;/.test(cb) && /if \(!\(a < bs\)\) continue;/.test(cb) && /if \(!\(d <= range\) \|\| d < 0\.3\) continue;/.test(cb), 'aim assist and lock-on: written so a NaN fails');
{ const t = NaN, range = 35, a = NaN, bs = 0.05; ok(!(t >= 1 && t <= range + 4) && !(a < bs), 'a NaN distance and angle are skipped'); }
ok(/if \(isFinite\(ey \+ ep \+ k\)\)/.test(cb), "the aim's pull never writes a NaN into the camera");
const mj = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8').replace(/\r\n/g, '\n');
ok(/\n    camGuard\(\);\n\}\n/.test(mj) && /function camGuard\(\)/.test(mj), 'the camera net runs at the end of every camera update');
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
