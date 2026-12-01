// The phone's Fitness app (0.10.5, owner 2026-12-01: "the character screen as a fitness app: health, steps, sprinting, km"):
// his distances on foot (walking / jogging, sprinting) and at the wheel, and his steps (the distance over his stride), for
// today (the game's day: reset when the clock passes midnight) and all time. Counted each game step from his real speed;
// numbers only, nothing allocated. Saved with the phone.
export const fit = { walk: 0, sprint: 0, drive: 0, steps: 0, dWalk: 0, dSprint: 0, dDrive: 0, dSteps: 0, lastMin: -1, ver: 0 };
export function fitStep(dt, onFoot, speed, air, driving, carSpeed, min) {
    if (fit.lastMin >= 0 && min < fit.lastMin - 600) { fit.dWalk = fit.dSprint = fit.dDrive = fit.dSteps = 0; fit.ver++; }   // (midnight)
    fit.lastMin = min;
    if (onFoot && !air && speed > 0.3) {
        const d = speed * dt, sprint = speed > 5.2, st = d / (sprint ? 1.45 : speed > 2.6 ? 1.05 : 0.72);   // (a stride: walking, jogging, sprinting)
        if (sprint) { fit.sprint += d; fit.dSprint += d; } else { fit.walk += d; fit.dWalk += d; }
        fit.steps += st; fit.dSteps += st;
    } else if (driving && carSpeed > 0.5) { const d = carSpeed * dt; fit.drive += d; fit.dDrive += d; }
}
export function fitSaveData() { return [Math.round(fit.walk), Math.round(fit.sprint), Math.round(fit.drive), Math.round(fit.steps), Math.round(fit.dWalk), Math.round(fit.dSprint), Math.round(fit.dDrive), Math.round(fit.dSteps)]; }
export function fitLoad(a) { if (!Array.isArray(a) || a.length < 8) return; fit.walk = +a[0] || 0; fit.sprint = +a[1] || 0; fit.drive = +a[2] || 0; fit.steps = +a[3] || 0; fit.dWalk = +a[4] || 0; fit.dSprint = +a[5] || 0; fit.dDrive = +a[6] || 0; fit.dSteps = +a[7] || 0; }
