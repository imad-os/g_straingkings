// Camera shake and recoil (0.10.11, owner 2026-12-01: "the explosion shakes the screen, more the nearer it is; the shotgun and
// the rifle have an impact on the screen, so he feels the power"). A trauma value 0..1 (added by events, falling 1.4 a
// second); the camera moves by trauma squared (small knocks barely show, big ones shake hard) along smooth noise (sums of
// sines at unrelated rates: no randomness per frame, no allocation). Recoil: a kick that lifts the view and falls back in
// ~0.15 s. Applied only to the drawn camera (shakeApply before drawing, shakeRestore after): the aim and the game logic never
// see it.
export const shake = { trauma: 0, peak: 0, kick: 0, t: 0, on: true, eye: new Float32Array(3) };   // (eye: the camera, set by main.js each frame)
const SAVE = new Float32Array(6);
// (0.73.0) felt(strong, weak, ms): the controller's vibration, set by main.js (src/rumble.js)
export const feel = { fn: null };
export function shakeAdd(a) { shake.trauma = Math.min(1, shake.trauma + a); if (shake.trauma > shake.peak) shake.peak = shake.trauma; }   // (peak: for the checks)
// an explosion or a blast of power p at (x, y, z): full trauma within ~6 m of the camera, none past r m
export function shakeAt(x, y, z, p, r) {
    const eye = shake.eye;
    const d = Math.sqrt((x - eye[0]) ** 2 + (y - eye[1]) ** 2 + (z - eye[2]) ** 2), k = Math.max(0, 1 - Math.max(0, d - 6) / (r - 6));
    if (k > 0) { shakeAdd(p * k * k); if (feel.fn && k > 0.15) feel.fn(k * k, k, 180 + 320 * k); }
}
export function shakeKick(rad, trauma) { if (feel.fn) feel.fn(Math.min(1, trauma * 2.3), Math.min(1, 0.3 + trauma * 1.6), 55 + trauma * 330); shake.kick = Math.min(0.12, shake.kick + rad); shakeAdd(trauma); }
export function shakeStep(dt) {
    shake.t += dt;
    shake.trauma = Math.max(0, shake.trauma - dt * 1.4);
    shake.kick *= Math.exp(-dt * 16);
}
function noise(t, a, b, c) { return (Math.sin(t * a) + Math.sin(t * b + 1.7) * 0.6 + Math.sin(t * c + 4.1) * 0.35) / 1.95; }
// the camera moved for drawing (eye, look: Float32Array(3) each); shakeRestore puts them back
export function shakeApply(eye, look) {
    SAVE[0] = eye[0]; SAVE[1] = eye[1]; SAVE[2] = eye[2]; SAVE[3] = look[0]; SAVE[4] = look[1]; SAVE[5] = look[2];
    if (!shake.on) return;
    const s = shake.trauma * shake.trauma, t = shake.t;
    if (s < 1e-4 && shake.kick < 1e-4) return;
    const fx = look[0] - eye[0], fy = look[1] - eye[1], fz = look[2] - eye[2], fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
    const px = 0.28 * s * noise(t, 37, 53, 71), py = 0.22 * s * noise(t, 43, 61, 29), pz = 0.28 * s * noise(t, 47, 31, 67);
    eye[0] += px; eye[1] += py; eye[2] += pz;
    // the look point: the same move plus a turn (yaw / pitch by trauma) and the recoil's lift, scaled by the distance to it
    const yaw = 0.035 * s * noise(t, 23, 41, 13), pitch = 0.03 * s * noise(t, 19, 37, 59) + shake.kick;
    const rx = -fz / Math.sqrt(fx * fx + fz * fz || 1), rz = fx / Math.sqrt(fx * fx + fz * fz || 1);
    look[0] += px + rx * yaw * fl; look[1] += py + pitch * fl; look[2] += pz + rz * yaw * fl;
}
export function shakeRestore(eye, look) { eye[0] = SAVE[0]; eye[1] = SAVE[1]; eye[2] = SAVE[2]; look[0] = SAVE[3]; look[1] = SAVE[4]; look[2] = SAVE[5]; }
