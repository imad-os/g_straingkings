// A two-wheeler's physics (Phase 3): the scooter and the motorbike he rides (src/world/bike.js shapes them). Not the car's
// four-spring body (src/sim/vehicle.js) but a rider's bike: it goes where its front wheel points (a little slide when
// thrown sideways), turns as hard as its tyres hold (the lean follows the turn: up to ~40°), accelerates by its engine's
// power (a scooter's variator, the motorbike's five gears), brakes hard on both wheels (the rear alone on the handbrake),
// rolls backwards slowly when he paddles it with the brake held at a stop, follows the ground under both wheels (pitch on
// the hills, a hop off a kerb) and flies off a drop. It shows the car's surface to the rest of the game (position, velocity,
// rotation R and its quaternion, yaw(), speed, impulse(), invMassAt(), the engine's rpm), so the walls, the parked cars, the
// police, the camera and the sound treat it like any vehicle. Units: metres, seconds, kilograms. No allocation per step.
const G = 9.81;

export const BIKE_SPECS = {
    scooter: { mass: 205, power: 6.5, top: 22, grip: 0.82, steer: 0.62, cvt: true, rpm: 8500 },        // a 125 cc scooter: ~80 km/h
    moto:    { mass: 245, power: 18, top: 36, grip: 0.92, steer: 0.55, cvt: false, rpm: 10500,          // a 250 cc naked: ~130 km/h
        gears: [8, 14, 20, 26, 31, 36] },
    pmoto:   { mass: 300, power: 52, top: 52, grip: 0.96, steer: 0.5, cvt: false, rpm: 8500,            // (0.57.0) the police's 1250 tourer: ~185 km/h
        gears: [11, 19, 27, 35, 43, 52] }
};

export class Bike {
    constructor(spec, dims) {
        this.spec = spec; this.dims = dims; this.bike = true;
        this.mass = spec.mass + 75; this.invMass = 1 / this.mass; this.Iy = this.mass * dims.wb * dims.wb / 10;   // with its rider
        // (every number field a double from the start, 0.5, then set: one shape, no number boxed when written)
        this.px = 0.5; this.py = 0.5; this.pz = 0.5; this.vx = 0.5; this.vy = 0.5; this.vz = 0.5; this.wx = 0.5; this.wy = 0.5; this.wz = 0.5;
        this.ox = 0.5; this.oy = 0.5; this.oz = 0.5;          // the origin: the ground between the wheels
        this.yawA = 0.5; this.lean = 0.5; this.pitch = 0.5; this.steerNow = 0.5; this.wTurn = 0.5; this.wHit = 0.5;
        this.speed = 0.5; this.fwdSpeed = 0.5; this.cgZ = 0; this.air = false; this.airT = 0.5;
        this.R = new Float32Array(9); this.qx = 0.5; this.qy = 0.5; this.qz = 0.5; this.qw = 0.5;
        this.input = { steer: 0.5, throttle: 0.5, brake: 0.5, handbrake: 0, nitro: 0 };
        this.rpm = 1500.5; this.gear = 1; this.shiftT = 0.5; this.skid = 0.5;
        this.wheels = [{ front: true, contact: true, travel: 0.25, spinAngle: 0.5 }, { front: false, contact: true, travel: 0.25, spinAngle: 0.5 }];
        this.px = this.py = this.pz = this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = this.ox = this.oy = this.oz = 0;
        this.yawA = this.lean = this.pitch = this.steerNow = this.wTurn = this.wHit = this.speed = this.fwdSpeed = this.airT = 0;
        this.qx = this.qy = this.qz = 0; this.qw = 1; this.input.steer = this.input.throttle = this.input.brake = 0; this.rpm = 1500; this.shiftT = this.skid = 0;
        this.wheels[0].spinAngle = this.wheels[1].spinAngle = 0;
        this.hint = 0; this.fuelCut = false; this.stalled = false;   // (0.47.0: set from src/sim/drive.js: declared here, one shape)
    }
    yaw() { return this.yawA; }
    setPose(x, y, z, yaw) {
        this.ox = x; this.oz = z; this.oy = y - this.dims.cg - 0.35; this.yawA = yaw;
        this.vx = this.vy = this.vz = 0; this.wy = this.wTurn = this.wHit = 0; this.lean = 0; this.pitch = 0; this.steerNow = 0; this.air = false;
        this.pose();
    }
    // a push at r (from the centre of mass): the velocity and the turn it gives (a point mass with a yaw inertia)
    invMassAt(rx, ry, rz, nx, ny, nz) { const t = rz * nx - rx * nz; return this.invMass + t * t / this.Iy; }
    impulse(jx, jy, jz, rx, ry, rz) {
        this.vx += jx * this.invMass; this.vz += jz * this.invMass; this.vy += jy * this.invMass;
        this.wHit += (rz * jx - rx * jz) / this.Iy; this.wy = this.wTurn + this.wHit;
    }
    // the rotation: heading, then pitch (the slope under the wheels), then the lean; R = its three axes (x, up, forward)
    pose() {
        const h = this.yawA * 0.5, p = -this.pitch * 0.5, l = this.lean * 0.5;
        const sy = Math.sin(h), cy = Math.cos(h), sp = Math.sin(p), cp = Math.cos(p), sl = Math.sin(l), cl = Math.cos(l);
        // q = yaw(y) * pitch(x) * roll(z)
        const ax = cy * sp, ay = sy * cp, az = -sy * sp, aw = cy * cp;                 // yaw * pitch
        this.qx = ax * cl + ay * sl; this.qy = ay * cl - ax * sl; this.qz = aw * sl + az * cl; this.qw = aw * cl - az * sl;
        const x = this.qx, y = this.qy, z = this.qz, w = this.qw, R = this.R;
        R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + z * w); R[2] = 2 * (x * z - y * w);
        R[3] = 2 * (x * y - z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + x * w);
        R[6] = 2 * (x * z + y * w); R[7] = 2 * (y * z - x * w); R[8] = 1 - 2 * (x * x + y * y);
        const cg = this.dims.cg;
        this.px = this.ox + R[3] * cg; this.py = this.oy + R[4] * cg; this.pz = this.oz + R[5] * cg;
    }
    step(dt, track, q) {
        const S = this.spec, D = this.dims, I = this.input, cg = D.cg;
        // where the walls and the cars pushed it (they move px / pz): back to the origin
        this.ox = this.px - this.R[3] * cg; this.oz = this.pz - this.R[5] * cg;
        const fx = Math.sin(this.yawA), fz = Math.cos(this.yawA), lx = fz, lz = -fx;     // ahead, and its left (+x)
        let fs = this.vx * fx + this.vz * fz, ls = this.vx * lx + this.vz * lz;
        // the ground under each wheel
        const hw = D.wb / 2;
        track.query(this.ox + fx * hw, this.oz + fz * hw, 0, q); const yF = q.y, offF = q.off;
        track.query(this.ox - fx * hw, this.oz - fz * hw, 0, q); const yR = q.y, offR = q.off;
        const ground = (yF + yR) / 2, slope = (yF - yR) / D.wb;
        // on the ground it follows the ground (up a kerb smoothly, down a slope at once); only a sudden drop at speed (a kerb's
        // edge, the top of a ramp) throws it into the air, where it falls until it lands
        if (this.air) {
            this.vy -= G * dt; this.oy += this.vy * dt; this.airT += dt;
            if (this.oy <= ground) { this.oy = ground; this.vy = 0; this.air = false; this.airT = 0; }
        } else {
            const drop = this.oy - ground;
            if (drop > Math.max(0.07, -this.vy * dt + 0.5 * G * dt * dt + 0.04) && Math.abs(fs) > 4) { this.air = true; this.vy -= G * dt; this.oy += this.vy * dt; }
            else { const ny = ground > this.oy ? this.oy + (ground - this.oy) * Math.min(1, dt * 22) : ground; this.vy = (ny - this.oy) / dt; this.oy = ny; }
        }
        this.pitch += (Math.atan(slope) - this.pitch) * Math.min(1, dt * (this.air ? 2 : 12));
        // the engine: its power over the speed, held to what the tyre can push; the drag of the air and the rolling
        const grip = S.grip * (offF && offR ? 0.75 : 1), v = Math.abs(fs);
        let a = 0;
        if (!this.air) {
            if (I.throttle > 0.02 && !this.fuelCut) a += I.throttle * Math.min(G * grip * 0.6, S.power * 1000 / this.mass / Math.max(v, 3)) * (fs < -0.5 ? 0 : 1);
            const drag = (S.power * 1000 / S.top) / (S.top * S.top) * v * v / this.mass + 0.15;   // so full power holds the top speed
            a -= Math.sign(fs) * Math.min(v / dt, drag);
            if (I.brake > 0.02 && fs > 0.4) a -= I.brake * G * grip * 0.95;
            else if (I.brake > 0.5 && I.throttle < 0.05 && fs < 0.4) a += (-0.9 - fs) * 3;      // paddled backwards at a stop (walking pace)
            if (I.handbrake > 0.5 && v > 0.3) a -= Math.sign(fs) * G * grip * 0.45;
            fs += a * dt;
            if (I.brake > 0.02 && fs > 0 && fs < 0.4 && I.throttle < 0.05 && I.brake <= 0.5) fs = Math.max(0, fs - dt);
        }
        // turning: as tight as the front wheel allows when slow, as the tyres hold when fast; the bike leans into it
        // (0.13.1, owner: "the steering by the stick's angle: a little = a slight curve, all the way = a circle") the stick asks for
        // its share of the sharpest turn possible now (the front wheel's lock when slow, the tyres' grip when fast), so 10 % of
        // the stick is 10 % of it at any speed (before, past ~5 % the grip capped it: a touch turned as hard as full)
        const steer = I.steer, lim = G * grip * 0.68 / Math.max(v, 1.5), kinMax = Math.abs(fs * Math.tan(S.steer) / D.wb);
        const want = this.air ? 0 : steer * Math.min(lim, kinMax) * Math.sign(fs || 1) * (I.handbrake > 0.5 && v > 4 ? 1.25 : 1);
        this.wTurn += (want - this.wTurn) * Math.min(1, dt * (v < 4 ? 9 : 5));
        this.wHit *= Math.exp(-dt * 5);
        this.wy = this.wTurn + this.wHit;
        this.yawA += this.wy * dt;
        // a little slide sideways when thrown (a wall, a car, the rear brake in a turn); the tyres take it out
        ls *= Math.exp(-dt * (I.handbrake > 0.5 && v > 4 ? 3 : this.air ? 0.3 : 12 * grip));
        this.skid = Math.min(1, Math.abs(ls) / 3 + (I.handbrake > 0.5 && v > 4 ? 0.6 : 0) + (I.brake > 0.9 && v > 8 ? 0.4 : 0));
        const nfx = Math.sin(this.yawA), nfz = Math.cos(this.yawA);
        this.vx = nfx * fs + nfz * ls; this.vz = nfz * fs - nfx * ls;
        this.ox += this.vx * dt; this.oz += this.vz * dt;
        this.fwdSpeed = fs; this.speed = Math.sqrt(this.vx * this.vx + this.vz * this.vz);
        // the lean that balances the turn (and the bars' angle for the picture)
        const lean = this.air ? this.lean * 0.98 : -Math.atan(fs * this.wTurn / G);
        this.lean += (Math.max(-0.75, Math.min(0.75, lean)) - this.lean) * Math.min(1, dt * 7);
        this.steerNow += ((v > 0.2 ? Math.atan(this.wTurn * D.wb / Math.max(v, 0.6)) * Math.sign(fs || 1) : S.steer * steer) - this.steerNow) * Math.min(1, dt * 10);
        // the wheels, the engine (the variator holds the revs; the gears step them)
        for (let k = 0; k < 2; k++) { const W = this.wheels[k]; W.spinAngle = (W.spinAngle + fs / D.r * dt) % 12.566370614359172; W.contact = !this.air; }   // (0.47.0: wrapped at 4 pi, branchless: it grew without end)
        const top = S.top;
        if (S.cvt) this.rpm += ((1500 + (S.rpm - 2000) * Math.min(1, Math.max(I.throttle * 0.75, v / top))) - this.rpm) * Math.min(1, dt * 6);
        else {
            const Gs = S.gears; let g = 1; while (g < Gs.length && v > Gs[g - 1] * 0.92) g++;
            if (g !== this.gear) { this.gear = g; this.shiftT = 0.18; }
            const lo = g > 1 ? Gs[g - 2] * 0.92 : 0, hi = Gs[g - 1];
            this.rpm += ((1500 + (S.rpm - 1500) * Math.min(1, (v - lo * 0.6) / Math.max(1, hi - lo * 0.6)) * (0.55 + 0.45 * Math.max(I.throttle, 0.3))) - this.rpm) * Math.min(1, dt * 8);
        }
        if (this.shiftT > 0) this.shiftT -= dt;
        this.pose();
    }
}
