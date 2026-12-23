// The police helicopter (0.8.4, wanted levels 4 and 5; src/world/heli.js its shape, src/sim/police.js calls heliStep). It comes
// in from far away at 4 stars, flies 35-45 m over the streets circling where he is (seen) or where he was last seen (a search
// pattern round that point), and sweeps its searchlight on the ground: inside the light, with nothing between, he is seen (the
// stars stop flashing, the units on the ground learn where he is). At 5 stars it is the army's and a marksman fires from its
// door: short bursts, harder to dodge in the open. When the stars drop below 4 it flies away. No allocation per step.
// (No sound yet: owner rule, recordings only; a helicopter recording is wanted.)
import { heightAt, sightBlocked, groundAt } from '../world/world.js';
import { fx, SPN } from '../world/fx.js';
import { weather } from '../world/rain.js';
import { hurtPlayer } from './agents.js';
import { spawnFx } from '../world/fx.js';
import { gunshot } from '../audio/sound.js';
import { rng } from '../engine/math.js';

const R = rng(4242);
export const heli = { on: false, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, pitch: 0, roll: 0, rot: 0, lx: 0, lz: 0, ly: 0, sees: false, seeT: 0,
    army: false, leaving: false, orbit: 0, fireT: 0, burst: 0, sweep: 0, spot: 0 };
// T: him (x, y, z, speed); seenNow: a unit on the ground sees him; cx, cz: where he was last seen; level: the stars; night 0..1
export function heliStep(dt, T, onMap, seenNow, cx, cz, level, night) {
    const H = heli; fx.spot.on = false;                          // (on again below while it flies here: spotGrid)
    if (level >= 4 && onMap && !H.on) {                          // in from ~280 m away, high
        LK.fill(0x7fffffff);                                       // (the lattice measured afresh: the tiles round him may have changed)
        const a = R() * 6.2832; H.on = true; H.leaving = false; H.x = T[0] + Math.sin(a) * 280; H.z = T[2] + Math.cos(a) * 280;
        H.y = heightAt(H.x, H.z) + 70; H.vx = H.vz = 0; H.h = a + Math.PI; H.lx = cx; H.lz = cz; H.sees = false; H.orbit = R() * 6.2832; H.fireT = 3;
    }
    if (!H.on) return;
    H.army = level >= 5;
    H.leaving = level < 4 || !onMap;                             // (0.47.0: back to 4 stars while it flies off: it turns back, no longer stuck leaving)
    // where to be: circling the target (him when known, else the search point), or away when leaving
    const known = seenNow || H.sees, tx = known ? T[0] : cx, tz = known ? T[2] : cz;
    let gx, gz, gy;
    if (H.leaving) { gx = H.x + Math.sin(H.h) * 200; gz = H.z + Math.cos(H.h) * 200; gy = heightAt(H.x, H.z) + 90; }
    else {
        H.orbit += dt * (known ? 0.22 : 0.12);
        const rr = known ? 26 : 55;
        gx = tx + Math.sin(H.orbit) * rr; gz = tz + Math.cos(H.orbit) * rr; gy = heightAt(tx, tz) + (known ? 36 : 44);
    }
    // fly there: an acceleration-limited chase, nose into the way it flies, tilted by its acceleration
    const dx = gx - H.x, dz = gz - H.z, d = Math.sqrt(dx * dx + dz * dz), vmax = H.leaving ? 40 : 28;
    const wx = d > 1 ? dx / d * Math.min(vmax, d * 0.6) : 0, wz = d > 1 ? dz / d * Math.min(vmax, d * 0.6) : 0;
    let ax = wx - H.vx, az = wz - H.vz; const al = Math.sqrt(ax * ax + az * az), am = 7 * dt; if (al > am) { ax *= am / al; az *= am / al; }
    H.vx += ax; H.vz += az; H.x += H.vx * dt; H.z += H.vz * dt;
    H.y += (gy - H.y) * Math.min(1, dt * 0.8);
    const sp = Math.sqrt(H.vx * H.vx + H.vz * H.vz);
    let hy = sp > 3 ? Math.atan2(H.vx, H.vz) : Math.atan2(tx - H.x, tz - H.z), dh = hy - H.h; dh -= Math.round(dh / 6.283185) * 6.283185; H.h += dh * Math.min(1, dt * 1.6);
    const fwd = (H.vx * Math.sin(H.h) + H.vz * Math.cos(H.h)), side = (H.vx * Math.cos(H.h) - H.vz * Math.sin(H.h));
    H.pitch += (Math.max(-0.3, Math.min(0.3, fwd * 0.012 + ax / dt * 0.01)) - H.pitch) * Math.min(1, dt * 2);
    H.roll += (Math.max(-0.3, Math.min(0.3, -side * 0.015)) - H.roll) * Math.min(1, dt * 2);
    H.rot = (H.rot + dt * 38) % 6.283185;
    if (H.leaving && Math.hypot(H.x - T[0], H.z - T[2]) > 400) { H.on = false; H.sees = false; return; }
    // the searchlight: onto him when the crew knows where he is, else sweeping round the search point
    H.sweep += dt * 0.7;
    const sx = known ? T[0] : cx + Math.sin(H.sweep) * 34 + Math.sin(H.sweep * 2.3) * 13, sz = known ? T[2] : cz + Math.cos(H.sweep * 0.8) * 34;
    const lx = sx - H.lx, lz = sz - H.lz, ll = Math.sqrt(lx * lx + lz * lz), lm = (known ? 32 : 22) * dt;
    if (ll > lm) { H.lx += lx / ll * lm; H.lz += lz / ll * lm; } else { H.lx = sx; H.lz = sz; }
    H.ly = heightAt(H.lx, H.lz);
    // does it see him: within the light (wider by day, the crew's eyes), nothing between
    if ((H.seeT -= dt) <= 0) {
        H.seeT = 0.3;
        const ex = T[0] - H.lx, ez = T[2] - H.lz, inLight = ex * ex + ez * ez < (night > 0.5 ? 18 * 18 : 24 * 24);
        H.sees = !H.leaving && inLight && !sightBlocked(H.x, H.y - 1, H.z, T[0], T[1] + 1.2, T[2]);
    }
    // (0.14.5, owner: "weird shaped lights at 4 stars: smooth the edges, make it realistic") the light on the ground: a pool laid
    // on the ground itself (a 15 x 15 grid following the streets, pavements and slopes, so no part sinks into a kerb or a
    // hill), stretched into an ellipse by the beam's slant, a soft rim; at night a faint cone of light from the lamp down to it.
    // Faint by day (a searchlight in the sun), strong at night, stronger still in rain and fog (the beam seen in the air).
    spotGrid(H, night);
    // the army's marksman: bursts at him while seen
    if (H.army && H.sees && (H.fireT -= dt) <= 0) {
        const dd = Math.hypot(T[0] - H.x, T[1] - H.y, T[2] - H.z), moving = Math.min(1, T[3] / 8);
        gunshot(0.9 * Math.max(0.2, 1 - dd / 120), true, 0.9, 'rifle');
        spawnFx(0, H.x + Math.cos(H.h) * 1.1, H.y + 1.2, H.z - Math.sin(H.h) * 1.1, 0, 0, 0, 0.06, 0.2, 0.3, 2.4, 1.7, 0.7, 0);
        if (R() < 0.42 * (1 - moving * 0.45)) hurtPlayer(10, H.x, H.z);
        else spawnFx(0, T[0] + (R() - 0.5) * 3, T[1] + 0.05, T[2] + (R() - 0.5) * 3, (R() - 0.5) * 3, R() * 2.5, (R() - 0.5) * 3, 0.2, 0.04, 0.02, 1.8, 1.4, 0.8, 9);
        if (++H.burst >= 4) { H.burst = 0; H.fireT = 2.2 + R() * 1.4; } else H.fireT = 0.14;
    }
}
export function heliOff() { fx.spot.on = false; heli.on = false; heli.sees = false; heli.leaving = false; }
// the body's rotation as a quaternion (yaw, then pitch about its x, roll about its z) into q[0..3] (x, y, z, w)
export function heliQuat(q, extraYaw) {
    const H = heli, hy = (H.h + (extraYaw || 0)) * 0.5, hp = H.pitch * 0.5, hr = H.roll * 0.5;
    const cy = Math.cos(hy), sy = Math.sin(hy), cp = Math.cos(hp), sp = Math.sin(hp), cr = Math.cos(hr), sr = Math.sin(hr);
    // q = qYaw(Y) * qPitch(X) * qRoll(Z)
    const x1 = cy * sp, y1 = sy * cp, z1 = -sy * sp, w1 = cy * cp;
    q[0] = x1 * cr + y1 * sr; q[1] = y1 * cr - x1 * sr; q[2] = w1 * sr + z1 * cr; q[3] = w1 * cr - z1 * sr;
}

// (0.44.3, tests/perfchase.mjs) the pool's ground from a 1 m lattice round it, each lattice point measured once (the drawn ground
// and the street surface, the higher) and kept while the pool is over it: 225 points x 2 ground queries every step were a quarter
// of a chase's JavaScript; now a few new lattice points a step. Between them: bilinear (a kerb's edge within the 0.18 m lift).
const LN = 64, LK = new Int32Array(LN * LN).fill(0x7fffffff), LY = new Float32Array(LN * LN);
function latS(i, j) {                                             // (integers in, a slot out: no number boxed across the call)
    const s = (i & (LN - 1)) * LN + (j & (LN - 1)), key = ((i & 0xffff) << 16) | (j & 0xffff);
    if (LK[s] !== key) { LK[s] = key; const g = groundAt(i, j), h = heightAt(i, j); LY[s] = h > g && h < g + 3 ? h : g; }
    return s;
}
function spotGrid(H, night) {
    const S = fx.spot;
    if (H.leaving || !H.on) { S.on = false; return; }
    const ox = H.x + Math.sin(H.h) * 2, oy = H.y - 1.1, oz = H.z + Math.cos(H.h) * 2;     // the lamp under the nose
    const dx = H.lx - ox, dz = H.lz - oz, hd = Math.sqrt(dx * dx + dz * dz) || 0.001, drop = Math.max(5, oy - H.ly);
    const r = night > 0.5 ? 11 : 13, st = Math.min(1.8, Math.sqrt(hd * hd + drop * drop) / drop);   // (a slanted beam: a longer pool)
    const fxx = dx / hd, fzz = dz / hd, V = S.v, N = SPN;
    let k = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const u = i / (N - 1) * 2 - 1, v = j / (N - 1) * 2 - 1, x = H.lx + fxx * u * r * st - fzz * v * r, z = H.lz + fzz * u * r * st + fxx * v * r;
        const gi = Math.floor(x), gj = Math.floor(z), a = x - gi, b = z - gj;
        const y = (LY[latS(gi, gj)] * (1 - a) + LY[latS(gi + 1, gj)] * a) * (1 - b) + (LY[latS(gi, gj + 1)] * (1 - a) + LY[latS(gi + 1, gj + 1)] * a) * b;
        V[k] = x; V[k + 1] = y + 0.18; V[k + 2] = z; V[k + 3] = u; V[k + 4] = v; k += 5;
    }
    const wet = weather && (weather.kind === 2 || weather.kind === 3) ? 1.6 : 1;
    S.on = true; S.r = r; S.k = 0.12 + 2.6 * night * night; S.kc = 0.07 * night * wet;
    S.ax = ox; S.ay = oy; S.az = oz; S.cx = H.lx; S.cy = H.ly + 0.2; S.cz = H.lz;
}
