// The police helicopter (0.8.4, wanted levels 4 and 5; src/world/heli.js its shape, src/sim/police.js calls heliStep). It comes
// in from far away at 4 stars, flies 35-45 m over the streets circling where he is (seen) or where he was last seen (a search
// pattern round that point), and sweeps its searchlight on the ground: inside the light, with nothing between, he is seen (the
// stars stop flashing, the units on the ground learn where he is). At 5 stars it is the army's and a marksman fires from its
// door: short bursts, harder to dodge in the open. When the stars drop below 4 it flies away. No allocation per step.
// (No sound yet: owner rule, recordings only; a helicopter recording is wanted.)
import { heightAt, sightBlocked } from '../world/world.js';
import { fx } from '../world/fx.js';
import { hurtPlayer } from './agents.js';
import { spawnFx } from '../world/fx.js';
import { gunshot } from '../audio/sound.js';
import { rng } from '../engine/math.js';

const R = rng(4242);
export const heli = { on: false, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, pitch: 0, roll: 0, rot: 0, lx: 0, lz: 0, ly: 0, sees: false, seeT: 0,
    army: false, leaving: false, orbit: 0, fireT: 0, burst: 0, sweep: 0, spot: 0 };
// T: him (x, y, z, speed); seenNow: a unit on the ground sees him; cx, cz: where he was last seen; level: the stars; night 0..1
export function heliStep(dt, T, onMap, seenNow, cx, cz, level, night) {
    const H = heli;
    if (level >= 4 && onMap && !H.on) {                          // in from ~280 m away, high
        const a = R() * 6.2832; H.on = true; H.leaving = false; H.x = T[0] + Math.sin(a) * 280; H.z = T[2] + Math.cos(a) * 280;
        H.y = heightAt(H.x, H.z) + 70; H.vx = H.vz = 0; H.h = a + Math.PI; H.lx = cx; H.lz = cz; H.sees = false; H.orbit = R() * 6.2832; H.fireT = 3;
    }
    if (!H.on) return;
    H.army = level >= 5;
    if (level < 4 || !onMap) H.leaving = true;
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
    const sx = known ? T[0] : cx + Math.sin(H.sweep) * 22 + Math.sin(H.sweep * 2.3) * 9, sz = known ? T[2] : cz + Math.cos(H.sweep * 0.8) * 22;
    const lx = sx - H.lx, lz = sz - H.lz, ll = Math.sqrt(lx * lx + lz * lz), lm = (known ? 24 : 14) * dt;
    if (ll > lm) { H.lx += lx / ll * lm; H.lz += lz / ll * lm; } else { H.lx = sx; H.lz = sz; }
    H.ly = heightAt(H.lx, H.lz);
    // does it see him: within the light (wider by day, the crew's eyes), nothing between
    if ((H.seeT -= dt) <= 0) {
        H.seeT = 0.3;
        const ex = T[0] - H.lx, ez = T[2] - H.lz, inLight = ex * ex + ez * ez < (night > 0.5 ? 13 * 13 : 17 * 17);
        H.sees = !H.leaving && inLight && !sightBlocked(H.x, H.y - 1, H.z, T[0], T[1] + 1.2, T[2]);
    }
    // the light on the ground (a flat glow: src/world/fx.js), bright at night
    if (!H.leaving && fx.glowN < 8) {
        const o = fx.glowN * 8, g = 0.3 + 1.7 * night;
        fx.glow[o] = H.lx; fx.glow[o + 1] = H.ly + 0.05; fx.glow[o + 2] = H.lz; fx.glow[o + 3] = 17; fx.glow[o + 4] = 1.1 * g; fx.glow[o + 5] = 1.05 * g; fx.glow[o + 6] = 0.95 * g; fx.glowN++;
    }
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
export function heliOff() { heli.on = false; heli.sees = false; heli.leaving = false; }
// the body's rotation as a quaternion (yaw, then pitch about its x, roll about its z) into q[0..3] (x, y, z, w)
export function heliQuat(q, extraYaw) {
    const H = heli, hy = (H.h + (extraYaw || 0)) * 0.5, hp = H.pitch * 0.5, hr = H.roll * 0.5;
    const cy = Math.cos(hy), sy = Math.sin(hy), cp = Math.cos(hp), sp = Math.sin(hp), cr = Math.cos(hr), sr = Math.sin(hr);
    // q = qYaw(Y) * qPitch(X) * qRoll(Z)
    const x1 = cy * sp, y1 = sy * cp, z1 = -sy * sp, w1 = cy * cp;
    q[0] = x1 * cr + y1 * sr; q[1] = y1 * cr - x1 * sr; q[2] = w1 * sr + z1 * cr; q[3] = w1 * cr - z1 * sr;
}
