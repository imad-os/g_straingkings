// (step 8 of docs/XBOX_TV_PLAN.md) The popular places of Tangier: the list of them (one file each in src/world/places) and what the world asks of them. A landmark
// is a lot of its tile (tools/lib/real-places.mjs `own`: its number is drawn by the place that has it), so it is solid, streamed and lit like any house: near with
// every detail, far (lod 1) in photo materials only. Its painted panels are on its place's sheet (src/world/sheets.js).
// A place: { id, box [x0, z0, x1, z1] of what stands on it, draw { number: fn(b, bA, lot, lod, ground) } (numbers are one list for all places: see each file), things [what, x, z, turn],
// posts(here, P), chunk(b, bA, sb, ux, uz, ground, here) (walls and paving: sb = the chunk's own mesh, seen as far as its streets), gates(lots, ux, uz, ground), lively [street names] in livelyBox, lamp(x, z) (true: the square's lantern, or a lamp's own function), setts(x, z) }
import { K } from './materials.js';
import { table, chair } from './terrace.js';
import { PARKS, parkClear } from './parkings.js';
import { palm, tree } from './props.js';
import { tallPalm, araucaria, lantern, flagPole, bench, cannon, planter, bronzeCannon, ficus, cypress, bush, bowl, streetLantern } from './placekit.js';
import { isleChunk, isleLots } from './places/isles.js';
import { socco } from './places/socco.js';
import { pasteur } from './places/pasteur.js';
import { mohammed5 } from './places/mohammed5.js';
import { ramparts } from './places/ramparts.js';
import { kasbah } from './places/kasbah.js';
import { medina } from './places/medina.js';
import gare from './places/gare.js';
import port from './places/port.js';
import marina from './places/marina.js';
import corniche from './places/corniche.js';
import marchan from './places/marchan.js';
import iberia from './places/iberia.js';
import mosques from './places/mosques.js';
import malabata from './places/malabata.js';
import suburbs from './places/suburbs.js';
import spartel from './places/cape.js';
import caves from './places/caves.js';
import perdicaris from './places/perdicaris.js';
import stade from './places/stade.js';
import achakar from './places/achakar.js';
import { camel } from './camel.js';

export { lantern };
export const PLACES = [socco, pasteur, mohammed5, ramparts, kasbah, medina, gare, port, marina, corniche, marchan, iberia, mosques, malabata, suburbs, spartel, caves, perdicaris, stade, achakar];
const DRAW = new Map();
export const THINGS = [];
for (const P of PLACES) { for (const k in P.draw) { if (DRAW.has(+k)) throw new Error('landmark twice: ' + k); DRAW.set(+k, P.draw[k]); } for (const t of P.things) THINGS.push(t); P.names = new Set(P.lively || []); }
export function landmark(b, bA, lot, lod, id) { const f = DRAW.get(id); if (f) f(b, bA, lot, lod, lot.fy && lot.fy.length ? lot.fy[0] : lot.y + 0.75); }
// (0.85.0) slips: boxes [x0, z0, x1, z1] whose nameless one-way lanes join such a street to an avenue
const inBox = (r, B) => r.x0 > B[0] && r.z0 > B[1] && r.x1 < B[2] && r.z1 < B[3];
export const lively = (r) => r.cls === 5 && !r.lane && !r.steps && !r.name && r.one && PLACES.some(P => P.slips && P.slips.some(B => inBox(r, B))) || r.cls === 5 && r.hw >= 2.9 && !r.lane && !r.steps && PLACES.some(P => { const B = P.livelyBox; return B && P.names.has(r.name) && r.x0 > B[0] && r.z0 > B[1] && r.x1 < B[2] && r.z1 < B[3]; });
// the lamp that stands at this spot in this place (its own kind), or null: the city's
export function placeLamp(x, z) { for (const P of PLACES) { const l = P.lamp && P.lamp(x, z); if (l) return l === true ? lantern : l; } return null; }
export const settsAt = (x, z) => PLACES.some(P => P.setts && P.setts(x, z));
// what stands on a place: how each kind is made, and how wide it is to walk into
const KIT = {
    p: (b, bA, x, y, z, a, i) => { tallPalm(b, bA, x, y, z, i + 1); return 0.3; }, a: (b, bA, x, y, z, a, i) => { araucaria(b, bA, x, y, z, i + 1); return 0.3; },
    l: (b, bA, x, y, z, a, i, glow) => { lantern(b, x, y, z, Math.cos(a), Math.sin(a), glow); return 0.3; }, f: (b, bA, x, y, z, a) => { flagPole(b, x, y, z, a); return 0.15; },
    L: (b, bA, x, y, z, a, i, glow) => { streetLantern(b, x, y, z, Math.cos(a), Math.sin(a), glow); return 0.3; },
    b: (b, bA, x, y, z, a) => { bench(b, x, y, z, a); return 0.6; }, c: (b, bA, x, y, z, a) => { cannon(b, x, y, z, a); return 1.0; }, j: (b, bA, x, y, z, a, i) => { planter(b, bA, x, y, z, a, i); return 0.75; },
    P: (b, bA, x, y, z, a, i) => { palm(b, bA, x, y, z, i + 1); return 0.36; }, T: (b, bA, x, y, z, a, i) => { tree(b, bA, x, y, z, i + 1, 3.4); return 0.22; }, y: (b, bA, x, y, z, a, i) => { cypress(b, bA, x, y, z, i + 1); return 0.3; },
    F: (b, bA, x, y, z, a, i) => { ficus(b, bA, x, y, z, i + 1); return 0.3; }, g: (b, bA, x, y, z, a, i) => { bush(b, bA, x, y, z, i + 1, a ? [196, 44, 132] : null); return 0.7; },
    o: (b, bA, x, y, z, a, i) => { bowl(b, bA, x, y, z, a, i); return 0.95; }, C: (b, bA, x, y, z, a) => { bronzeCannon(b, x, y, z, a); return 1.0; },
    m: (b, bA, x, y, z, a, i) => { camel(b, x, y, z, a, i, false); return 0.8; }, M: (b, bA, x, y, z, a, i) => { camel(b, x, y, z, a, i, true); return 0.95; },
    t: (b, bA, x, y, z, a, i, glow, d) => { table(b, x, y, z, 1, 0, 0, 1, [196, 44, 40], K.paint); for (const s of [-1, 1]) { chair(b, x + 0.72 * s, y, z, -s, 0, [150, 40, 36], K.paint); if (d.seats) d.seats.push(x + 0.72 * s, y, z, Math.atan2(-s, 0), 0); } return 0.4; }
};
// with a tile's ground (world.js): what stands on the places in this chunk (its corner ux, uz; 64 m)
export function placeChunk(b, bA, d, ux, uz, ground, glow, posts, sb) {
    const here = (x, z) => x >= ux && x < ux + 64 && z >= uz && z < uz + 64;
    for (const P of PLACES) {
        const B = P.box; if (ux >= B[2] || ux + 64 <= B[0] || uz >= B[3] || uz + 64 <= B[1]) continue;
        for (let i = 0; i < P.things.length; i++) {
            const [k, x, z, a] = P.things[i]; if (!here(x, z) || PARKS.some(Q => parkClear(Q, x, z))) continue;
            posts.push(x, z, (P.kit && P.kit[k] || KIT[k])(b, bA, x, ground(x, z), z, a, i, glow, d));
        }
        if (P.chunk) P.chunk(b, bA, sb, ux, uz, ground, here);
        if (P.posts) P.posts(here, posts);
    }
    isleChunk(b, bA, ground, here, glow, posts, d);                              // (0.85.0) the roundabouts' islands
}
// lots that stand in no block (a gate over a street): pushed when the tile is read
export function gateLots(lots, ux, uz, ground) { for (const P of PLACES) if (P.gates) P.gates(lots, ux, uz, ground); isleLots(lots, ux, uz, ground); }
