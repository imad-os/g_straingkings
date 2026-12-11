// Going into a place and out again (0.8.1 Le Phare; 0.11.0 every place: src/sim/places.js, the rooms src/world/interior.js).
// At a place's door A / OK fades to black, puts him inside by the door and fades back; inside, A / OK at the door takes him out
// the same way, at the room's other spots (the bar, the counter, the bed, the dealer's table...) it does that spot's thing
// (src/main.js roomInteract). The respray garage is driven into: he stays in his car, which stands in the paint booth (seen
// from the workshop), the garage's screen opens, and closing it drives him back out. The people in a room are placed when he
// comes in, by the time and by how full the place gets (its crowd). No fighting inside. Nothing allocated per step once built.
import { club, buildRoom, roomCollide, roomCamera, toWorld, distTo, DEPTH, RING_C } from '../world/interior.js';
import { ringLeave } from './jobs.js';
import { player, placePlayer, room } from './player.js';
import { crowd, clipOf, newPerson, dress, partyDress } from '../world/people.js';
import { heightAt } from '../world/world.js';
import { fx } from '../world/fx.js';
import { rng } from '../engine/math.js';

export const inside = { fade: 0, dir: 0, then: 0, near: '', toast: '', music: '', garage: false, garageT: 0, cover: false };   // cover: the loading screen now (main.js)   // fade 0..1 (black); then: 1 in, 2 out
const W2 = new Float32Array(2);
const R = rng(9091);
// the people of each template: [local x, z, heading (0 = into the room), clip, when (0 always, 1 night only, 2 not late), sex
// (-1 any, 0 man, 1 woman), rate, a guest (fewer when the place is quieter: its crowd)]
const P2 = Math.PI / 2, PI = Math.PI;
const CASTS = {
    club: [
        [-7.6, 7.5, -P2, 'idle', 0, 0, 1, 0], [-7.6, 11.2, -P2, 'talk', 1, 1, 1, 0], [0.5, 16.4, PI, 'dance', 1, 0, 0.7, 0], [1.3, 1.6, PI, 'idle', 1, 0, 1, 0, 'door'],
        // (0.15.0, a club night) the VIP's doorman at the rope's opening, the go-go dancers on their podiums (role: index 8)
        [4.4, 13.5, P2, 'idle', 1, 0, 1, 0, 'vip'], [-2.3, 13.3, PI, 'dance', 1, 1, 0.95, 0, 'pod'], [3.3, 13.3, PI, 'dance', 1, 1, 1.08, 0, 'pod'],
        [6.3, 21.0, 0, 'sit', 0, 0, 1, 0],
        [-6.3, 6.9, P2, 'sitTalk', 1, -1, 1, 1], [-6.3, 9.2, P2, 'sit', 1, -1, 1, 1],
        [7.75, 4.0, -P2, 'sitTalk', 1, -1, 1, 1], [7.75, 5.4, -P2, 'sit', 1, -1, 1, 1], [7.75, 9.0, -P2, 'sitTalk', 1, -1, 1, 1],
        [7.75, 13.0, -P2, 'sit', 1, -1, 1, 1], [7.75, 14.3, -P2, 'sitTalk', 1, -1, 1, 1]
    ],
    cafe: [[1.8, 12.75, PI, 'idle', 0, 0, 1, 0], [-2.4, 9.6, -2.2, 'idle', 0, 0, 1, 0], [-1.2, 10.5, 0.3, 'talk', 2, 0, 1, 1], [-0.5, 10.6, -0.4, 'talk', 2, -1, 1, 1],
        [5.55, 4, -P2, 'sitTalk', 0, -1, 1, 1], [5.55, 5, -P2, 'sit', 2, -1, 1, 1], [-5.55, 7.5, P2, 'sit', 0, -1, 1, 1]],
    guns: [[0, 6.45, PI, 'idle', 0, 0, 1, 0], [0, 12.3, PI, 'idle', 0, 0, 1, 0], [3.4, 9.6, -2.4, 'idle', 0, 0, 1, 0]],
    hobby: [[0.6, 8.8, PI, 'idle', 0, -1, 1, 0], [-3.4, 7.0, -P2, 'idle', 0, -1, 1, 1], [3.3, 2.4, 2.2, 'idle', 0, 0, 1, 1]],
    office: [[0, 5.9, PI, 'idle', 0, -1, 1, 0], [3.0, 2.6, -0.8, 'talk', 0, 0, 1, 1], [3.6, 3.1, -2.6, 'talk', 0, -1, 1, 1], [-3.2, 6, -P2, 'idle', 0, 0, 1, 1]],
    flat: [],
    garage: [[-3.6, 5.2, 0.9, 'idle', 0, 0, 1, 0], [2.9, 8.2, -1.7, 'idle', 0, 0, 1, 0], [-4.2, 13.6, 2.6, 'talk', 0, 0, 1, 1]],
    // (0.12.1) the fight hall: the promoter behind his table, two at the door, the crowd round the pit (the way in from the door kept clear)
    fight: [[-6, 3.9, PI, 'idle', 0, 0, 1, 0], [2.2, 1.6, -2.4, 'idle', 0, 0, 1, 0], [-7.6, 4.6, 2.6, 'talk', 0, 0, 1, 1]],
    // (0.16.27) the clothes shop: the shop assistant at the till, people looking along the rails and the shelves, two at a table,
    // the two mannequins on their plinths by the door (role 'mq': people standing still, white, in the shop's clothes)
    boutique: [[3.9, 11.6, PI, 'idle', 0, -1, 1, 0], [-4.1, 4.6, -P2, 'idle', 0, -1, 1, 1], [-4.1, 8.4, -P2, 'talk', 0, -1, 1, 1], [4.15, 6.0, P2, 'idle', 0, -1, 1, 1],
        [0.0, 5.6, 0.4, 'talk', 2, -1, 1, 1], [-3.0, 1.7, PI, 'idle', 0, 0, 0, 0, 'mq'], [3.0, 1.7, PI, 'idle', 0, 1, 0, 0, 'mq']]
};
for (let k = 0; k < 26; k++) {                                       // the fight crowd: two rows round the pit, facing it, cheering (the dance's bounce) or talking
    const a = k / 26 * 6.2832 + 0.12, r = 7.5 + (k % 2) * 1.0, x = RING_C[0] + Math.sin(a) * r, z = RING_C[1] + Math.cos(a) * r;
    if (Math.cos(a) < -0.86 || x < -9.4 || x > 9.4 || z > 23.4) continue;          // (the way in from the door; inside the walls)
    CASTS.fight.push([x, z, a + PI, k % 3 === 0 ? 'talk' : k % 3 === 1 ? 'dance' : 'idle', 0, k % 5 === 0 ? -1 : 0, 0.7 + R() * 0.5, k % 4 ? 1 : 0]);
}
for (let k = 0; k < 12; k++) {                                       // the night clubs' dancers
    const a = k * 2.399, d = 0.8 + (k % 4) * 0.75;
    CASTS.club.push([0.5 + Math.cos(a) * d * 1.1, 10.5 + Math.sin(a) * d, a + 2 + R() * 2, 'dance', 1, -1, 0.85 + R() * 0.35, 1]);
}
for (const [x, z] of [[-3, 3.4], [0, 3.4], [3, 3.4], [-3, 7], [0, 7], [3, 7]]) {   // the cafés' tables: two or three round each
    CASTS.cafe.push([x - 0.85, z, P2, 'sitTalk', 0, -1, 1, 1], [x + 0.85, z, -P2, 'sit', 2, -1, 1, 1], [x, z + 0.85, PI, 'sitTalk', 2, -1, 1, 1]);
}
const PEOPLE = [];
let CAST = CASTS.club;
function pool(n) {                                                   // enough people for the biggest cast, made once
    while (PEOPLE.length < n) {
        const P = newPerson(); P.on = false; P.stand = true; P.inRoom = true; P.rider = true;   // (not targets: src/sim/combat.js skips riders)
        crowd.extra.push(P); PEOPLE.push(P);
    }
}
// a place's door: in (fade, place him by the inside of the door; a garage: his car in the booth)
export function enterClub(S, night) {
    if (inside.dir) return;
    if (!club.built || club.S !== S) buildRoom(S, heightAt(S.px, S.pz));
    club.night = night; inside.dir = 1; inside.then = 1; inside.garage = S.tpl === 'garage';
}
export function leaveClub() { if (!inside.dir && room.on) { inside.dir = 1; inside.then = 2; } }
// each step: the fade, the swap at black, the people's animation, the lights; near: what A / OK would do here
export function clubStep(dt, minute) {
    if (inside.dir) {
        inside.fade += inside.dir * dt / 0.4;
        if (inside.dir > 0 && inside.fade >= 1) { inside.fade = 1; swap(minute); inside.dir = -1; inside.cover = true; }   // (0.12.0: in or out behind the loading screen)
        else if (inside.dir < 0 && inside.fade <= 0) { inside.fade = 0; inside.dir = 0; }
    }
    inside.near = '';
    if (!room.on) { inside.music = ''; return; }
    club.t += dt; inside.garageT += dt;
    for (let i = 0; i < PEOPLE.length; i++) {
        const P = PEOPLE[i]; if (!P.on) continue;
        P.frame += dt * 30 * P.crate; if (P.frame >= P.clip.n - 1) P.frame = P.clip.loop ? P.frame % (P.clip.n - 1) : P.clip.n - 1.01;
    }
    if (player.on && club.T) {
        if (distTo(player.x, player.z, club.exit[0], club.exit[1]) < 1.3) inside.near = 'exit';
        else for (const u of club.T.uses) if (distTo(player.x, player.z, u[0], u[1]) < 1.3) { inside.near = u[2]; break; }
    }
    lights();
}
function swap(minute) {
    const S = club.S, T = club.T;
    if (inside.then === 1) {                                         // in
        room.on = true; room.y = club.oy; room.collide = roomCollide; room.camera = roomCamera; club.vipOpen = false;
        if (!inside.garage) { toWorld(0, 3.0, W2);   // (3 m in: the camera behind him has room even in the small rooms)
            placePlayer(W2[0], W2[1], club.h); player.y = club.oy; player.camYaw = club.h; player.camInit = false; }
        else { const B = T.bay; toWorld(B[0], B[1], W2); club.cars.length = 0; club.cars.push({ x: W2[0], y: club.oy, z: W2[1], h: club.h + B[2], c: [0.5, 0.5, 0.5] }); inside.garageT = 0; }
        CAST = CASTS[S.tpl] || [];
        if (S.tpl === 'flat' && S.id === 'home') CAST = [[-3.6, 2.05, 0, 'sit', 0, 0, 1, 0]];   // (Ilyas on his sofa)
        pool(CAST.length); crowd.only = true;
        const late = minute >= 23 * 60 || minute < 6 * 60, PR = rng((S.seed || 1) * 31 + Math.floor(minute / 120));
        for (let i = 0; i < PEOPLE.length; i++) {
            const P = PEOPLE[i], C = CAST[i];
            let on = !!C && (club.night || C[4] !== 1) && !(late && C[4] === 2) && !(C[7] && PR() > (S.crowd || 1));
            P.on = on; if (!on) continue;
            let tries = 0; do dress(P, PR); while (C[5] >= 0 && P.body !== C[5] && ++tries < 20);
            if (S.tpl === 'club' && club.night) partyDress(P, PR, C[8] || '');   // (0.15.0: dressed for the night out)
            if (C[8] === 'mq') mannequin(P, PR);
            P.role = C[8] || '';
            toWorld(C[0], C[1], W2); P.x = P.rx = W2[0]; P.z = P.rz = W2[1]; P.y = club.oy + (C[3] === 'dance' && C[1] > 15 ? 0.4 : C[8] === 'pod' ? 0.55 : C[8] === 'mq' ? 0.12 : 0);
            P.h = P.rh = club.h + C[2]; P.clip = clipOf(C[3]); P.frame = PR() * (P.clip.n - 1); P.w2 = 0; P.lean = 0; P.down = 0; P.crate = C[6];
        }
        inside.music = S.music || '';
        if (S.tpl === 'fight') { toWorld(RING_C[0], RING_C[1], W2); S.cx = W2[0]; S.cz = W2[1]; S.a0 = club.h; toWorld(-6, 1.8, W2); S.fx = W2[0]; S.fz = W2[1]; }   // (the pit in the world, the way in from the promoter)
    } else {                                                         // out: on the pavement at the door, facing the street
        if (S.tpl === 'fight') ringLeave();                          // (a fight still on is lost; its fighters sent home)
        room.on = false; crowd.only = false; club.cars.length = 0; inside.music = '';
        for (let i = 0; i < PEOPLE.length; i++) PEOPLE[i].on = false;
        if (!inside.garage) { placePlayer(S.px, S.pz, club.h + Math.PI); player.camYaw = club.h + Math.PI; player.camInit = false; }
        inside.garage = false;
    }
}
// (0.16.27) a clothes shop's mannequin: white all over (no hair, the brows the skin's colour), in a T-shirt or a shirt and trousers
// in the shop's colours (the garments' kinds: src/sim/clothes.js)
const MQ = [[236, 234, 228], [30, 30, 34], [40, 52, 86], [150, 30, 34], [196, 176, 140], [80, 92, 56], [70, 110, 170]];
function mannequin(P, R) {
    const c = P.col, pick = () => MQ[Math.floor(R() * MQ.length)], set = (k, v, a) => { c[k * 4] = v[0]; c[k * 4 + 1] = v[1]; c[k * 4 + 2] = v[2]; if (a !== undefined) c[k * 4 + 3] = a; };
    P.west = false; P.fstyle = 0;
    set(0, [226, 226, 230]); set(4, [226, 226, 230], 60); set(1, pick(), R() < 0.5 ? 1 : 0); set(2, pick(), 0); set(3, R() < 0.5 ? [236, 236, 232] : [40, 30, 24]); set(5, [236, 234, 228]);
    c[23] = 16 + [0, 1, 2, 3, 5][Math.floor(R() * 5)] + 8 * [0, 1][Math.floor(R() * 2)];
}
// (0.15.0) the VIP opened (paid at the rope): the doorman steps aside, the opening lets him through (src/world/interior.js vipGap)
export function vipOpen() {
    club.vipOpen = true;
    for (let i = 0; i < PEOPLE.length; i++) { const P = PEOPLE[i]; if (P.on && P.role === 'vip') { toWorld(4.2, 12.45, W2); P.x = P.rx = W2[0]; P.z = P.rz = W2[1]; P.h = P.rh = club.h + P2 - 0.6; } }
}
// the garage: the camera in the workshop's corner, looking at his car in the booth, drifting slowly (eye, look: world)
export function garageView(eye, look) {
    const t = inside.garageT, a = -0.55 + Math.sin(t * 0.25) * 0.12;
    toWorld(Math.sin(a) * 6.2, 9.5 - Math.cos(a) * 6.2, W2); eye[0] = W2[0]; eye[1] = club.oy + 2.2; eye[2] = W2[1];
    toWorld(0, 9.5, W2); look[0] = W2[0]; look[1] = club.oy + 0.7; look[2] = W2[1];
}
// the room's moving lights (fx.glow: after the fires'): a club's coloured floor lights by night, warm pools over the bar,
// the café's tables, the dealer's lamp; the garage's booth
// (0.47.0) one function and fixed lists, not a closure and new lists each step
function add(lx, lz, size, r, g, b) {
    if (fx.glowN >= 8) return;
    toWorld(lx, lz, W2); const o = fx.glowN * 8;
    fx.glow[o] = W2[0]; fx.glow[o + 1] = club.oy + 0.02; fx.glow[o + 2] = W2[1]; fx.glow[o + 3] = size; fx.glow[o + 4] = r; fx.glow[o + 5] = g; fx.glow[o + 6] = b; fx.glowN++;
}
const CAFE_L = [-3, 3.4, 0, 3.4, 3, 3.4, -3, 7, 0, 7, 3, 7], FIGHT_L = [-8.6, 14, 8.6, 10, -3.5, 21.6, 3.5, 21.6];   // (x, z pairs)
function lights() {
    const t = club.t, P = club.S.pal, T = club.S.tpl;
    if (T === 'club') {
        if (club.night) for (let k = 0; k < 4; k++) {
            const a = t * (0.5 + k * 0.17) + k * 1.6, c = P.tiles[k], p = (0.65 + 0.35 * Math.sin(t * 2.1 + k)) / 110;
            add(0.5 + Math.cos(a) * 2.6, 10.5 + Math.sin(a * 1.3) * 2.6, 3.4, c[0] * p * 1.4, c[1] * p * 1.4, c[2] * p * 1.4);
        }
        add(-7.4, 9, 7, 0.55, 0.36, 0.16); add(6.6, 21, 4.5, 0.6, 0.42, 0.2);
    } else if (T === 'cafe') { for (let i = 0; i < CAFE_L.length; i += 2) add(CAFE_L[i], CAFE_L[i + 1], 3.2, 0.42, 0.3, 0.16); add(0, 11.8, 6, 0.4, 0.3, 0.18); }
    else if (T === 'guns') { add(0, 11.1, 4.5, 0.55, 0.38, 0.18); add(0, 3.5, 6, 0.3, 0.27, 0.2); }
    else if (T === 'office') { add(0, 4.5, 7, 0.32, 0.33, 0.36); }
    else if (T === 'hobby') { add(0, 4.2, 7, 0.34, 0.37, 0.42); add(0, 8.6, 4, 0.3, 0.3, 0.32); }
    else if (T === 'flat') { add(-0.8, 12.6, 3.5, 0.5, 0.36, 0.2); add(0, 3, 6, 0.3, 0.25, 0.18); }
    else if (T === 'fight') { add(RING_C[0], RING_C[1], 11, 0.6, 0.5, 0.34); for (let i = 0; i < FIGHT_L.length; i += 2) add(FIGHT_L[i], FIGHT_L[i + 1], 3, 0.55 + Math.sin(t * 9 + FIGHT_L[i]) * 0.08, 0.3, 0.1); }
    else if (T === 'boutique') { add(0, 5.5, 7.5, 0.34, 0.32, 0.29); add(-1.4, 9.7, 3.6, 0.42, 0.4, 0.36); add(4, 11.5, 3.5, 0.32, 0.28, 0.22); }
    else if (T === 'garage') { add(0, 9.5, 8, 0.36, 0.38, 0.42); add(0, 3, 6, 0.25, 0.26, 0.28); }
}
export { DEPTH };
