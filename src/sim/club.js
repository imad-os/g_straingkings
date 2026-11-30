// Going into Le Phare and out again (0.8.1; the room: src/world/interior.js). At the club's door (his, once bought) A / OK
// fades to black, puts him inside by the door and fades back; inside, A / OK at the door takes him out the same way, at the safe
// in the office it opens the club's screen (the takings, the improvements: src/sim/shops.js). The people in it are placed when
// he comes in, by the time: at night the DJ, the barman, a bouncer, dancers on the floor, people in the booths, Ilyas in his
// office; by day the barman and Ilyas. No fighting inside (the bouncer's rule). Nothing allocated per step once built.
import { club, buildRoom, roomCollide, roomCamera, toWorld, distTo, DEPTH } from '../world/interior.js';
import { player, placePlayer, room } from './player.js';
import { crowd, clipOf, newPerson, dress } from '../world/people.js';
import { heightAt } from '../world/world.js';
import { fx } from '../world/fx.js';
import { rng } from '../engine/math.js';

export const inside = { fade: 0, dir: 0, then: 0, near: '', toast: '' };   // fade 0..1 (black); then: 1 go in, 2 go out
const W2 = new Float32Array(2);
const R = rng(9091);
// the people: [local x, z, heading (rad, 0 = into the room), clip, night only, sex: -1 any, 0 man, 1 woman, rate]
const CAST = [
    [-7.6, 7.5, -Math.PI / 2, 'idle', 0, 0, 1], [-7.6, 11.2, -Math.PI / 2, 'talk', 1, 1, 1],                 // the barmen
    [0.5, 16.4, Math.PI, 'dance', 1, 0, 0.7],                                                                   // the DJ
    [1.3, 1.6, Math.PI, 'idle', 1, 0, 1],                                                                       // the bouncer by the door
    [6.3, 21.0, 0, 'sit', 0, 0, 1],                                                                             // Ilyas at his desk
    [-6.3, 6.9, Math.PI / 2, 'sitTalk', 1, -1, 1], [-6.3, 9.2, Math.PI / 2, 'sit', 1, -1, 1],                 // at the bar
    [7.75, 4.0, -Math.PI / 2, 'sitTalk', 1, -1, 1], [7.75, 5.4, -Math.PI / 2, 'sit', 1, -1, 1], [7.75, 9.0, -Math.PI / 2, 'sitTalk', 1, -1, 1],
    [7.75, 13.0, -Math.PI / 2, 'sit', 1, -1, 1], [7.75, 14.3, -Math.PI / 2, 'sitTalk', 1, -1, 1]
];
for (let k = 0; k < 12; k++) {                                       // the dancers, on the floor
    const a = k * 2.399, d = 0.8 + (k % 4) * 0.75;
    CAST.push([0.5 + Math.cos(a) * d * 1.1, 10.5 + Math.sin(a) * d, a + 2 + R() * 2, 'dance', 1, -1, 0.85 + R() * 0.35]);
}
const PEOPLE = [];
function cast() {
    if (PEOPLE.length) return;
    for (let i = 0; i < CAST.length; i++) {
        const P = newPerson(); let tries = 0;
        do dress(P, R); while (CAST[i][5] >= 0 && P.body !== CAST[i][5] && ++tries < 20);
        P.on = false; P.stand = true; P.inRoom = true; P.rider = true;          // (not targets: src/sim/combat.js skips riders)
        crowd.extra.push(P); PEOPLE.push(P);
    }
}
// his club's door: in (fade, place him by the inside of the door)
export function enterClub(S, night) {
    if (inside.dir) return;
    if (!club.built) buildRoom(S, heightAt(S.px, S.pz));
    club.night = night; inside.dir = 1; inside.then = 1;
}
export function leaveClub() { if (!inside.dir && room.on) { inside.dir = 1; inside.then = 2; } }
// each step: the fade, the swap at black, the people's animation, the lights; near: what A / OK would do here
export function clubStep(dt) {
    if (inside.dir) {
        inside.fade += inside.dir * dt / 0.4;
        if (inside.dir > 0 && inside.fade >= 1) { inside.fade = 1; swap(); inside.dir = -1; }
        else if (inside.dir < 0 && inside.fade <= 0) { inside.fade = 0; inside.dir = 0; }
    }
    inside.near = '';
    if (!room.on) return;
    club.t += dt;
    for (let i = 0; i < PEOPLE.length; i++) {
        const P = PEOPLE[i]; if (!P.on) continue;
        P.frame += dt * 30 * CAST[i][6]; if (P.frame >= P.clip.n - 1) P.frame = P.clip.loop ? P.frame % (P.clip.n - 1) : P.clip.n - 1.01;
    }
    if (player.on) {
        if (distTo(player.x, player.z, club.exit[0], club.exit[1]) < 1.3) inside.near = 'exit';
        else if (distTo(player.x, player.z, club.safe[0], club.safe[1]) < 1.3) inside.near = 'safe';
    }
    lights();
}
function swap() {
    const S = club.S;
    if (inside.then === 1) {                                         // in: by the door, facing into the room
        room.on = true; room.y = club.oy; room.collide = roomCollide; room.camera = roomCamera;
        toWorld(0, 1.6, W2); placePlayer(W2[0], W2[1], club.h); player.y = club.oy; player.camYaw = club.h; player.camInit = false;
        cast(); crowd.only = true;
        for (let i = 0; i < PEOPLE.length; i++) {
            const P = PEOPLE[i], C = CAST[i], on = club.night || !C[4];
            P.on = on; if (!on) continue;
            toWorld(C[0], C[1], W2); P.x = P.rx = W2[0]; P.z = P.rz = W2[1]; P.y = club.oy + (C[3] === 'dance' && C[1] > 15 ? 0.4 : 0);
            P.h = P.rh = club.h + C[2]; P.clip = clipOf(C[3]); P.frame = R() * (P.clip.n - 1); P.w2 = 0; P.lean = 0; P.down = 0;
        }
    } else {                                                         // out: on the pavement at the door, facing the street
        room.on = false; crowd.only = false;
        for (let i = 0; i < PEOPLE.length; i++) PEOPLE[i].on = false;
        placePlayer(S.px, S.pz, club.h + Math.PI); player.camYaw = club.h + Math.PI; player.camInit = false;
    }
}
// moving coloured lights on the dance floor (by night), a warm one over the bar and the desk (fx.glow: after the fires')
const GL = [[1.4, 0.3, 1.2], [0.3, 1.2, 1.3], [1.4, 0.9, 0.25], [0.6, 0.3, 1.5]];
function lights() {
    const t = club.t, add = (lx, lz, size, r, g, b) => {
        if (fx.glowN >= 8) return;
        toWorld(lx, lz, W2); const o = fx.glowN * 8;
        fx.glow[o] = W2[0]; fx.glow[o + 1] = club.oy + 0.02; fx.glow[o + 2] = W2[1]; fx.glow[o + 3] = size; fx.glow[o + 4] = r; fx.glow[o + 5] = g; fx.glow[o + 6] = b; fx.glowN++;
    };
    if (club.night) for (let k = 0; k < 4; k++) {
        const a = t * (0.5 + k * 0.17) + k * 1.6, c = GL[k], p = 0.65 + 0.35 * Math.sin(t * 2.1 + k);
        add(0.5 + Math.cos(a) * 2.6, 10.5 + Math.sin(a * 1.3) * 2.6, 3.4, c[0] * p, c[1] * p, c[2] * p);
    }
    add(-7.4, 9, 7, 0.55, 0.36, 0.16); add(6.6, 21, 4.5, 0.6, 0.42, 0.2);
}
export { DEPTH };
