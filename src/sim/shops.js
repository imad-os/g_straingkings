// Places to spend money (Phase 3, DESIGN.md 13.2): safehouses (save, sleep: heal and pass the time; one to buy), a gun dealer
// (weapons, ammo, a vest) and respray garages (drive in while wanted: a new colour, and the police lose him if they did not see
// it). Every business is fictional; they stand at real streets, snapped at load onto the pavement (on foot) or the street
// (drive-in). Near one, A / OK opens its screen (src/ui/menu.js 'shop'). Markers: a coloured pin over the door within 60 m,
// and on the minimap / city map.
import { world, nearestRoad, streetHeading, onStreet, heightAt } from '../world/world.js';
import { PAINTS } from '../world/car.js';
import { player } from './player.js';
import { drive, setCondition } from './drive.js';
import { arms, WEAPONS } from './combat.js';
import { heat } from './police.js';
import { game } from './state.js';

// kind: safe / guns / respray; x, z: near where it stands; price: a safehouse to buy (0: his from the start)
const RING_X = 410, RING_Z = -852;                                   // the fight club's ring (an empty lot behind the port's gate)
export const SHOPS = [
    { id: 'home', kind: 'safe', x: -656, z: -812, price: 0, name: 'Ilyas' },
    { id: 'fes', kind: 'safe', x: 60, z: 420, price: 30000, name: 'Rue de Fès' },
    { id: 'hakim', kind: 'guns', x: -1095, z: 1772, name: 'Hakim' },
    { id: 'mourad', kind: 'respray', x: 326, z: -470, price: 400, name: 'Mourad' },
    { id: 'atlas', kind: 'respray', x: -650, z: 3240, price: 400, name: 'Atlas' },
    { id: 'colis', kind: 'courier', x: 40, z: 75, name: 'Colis Rapide' },                    // side jobs (src/sim/jobs.js)
    { id: 'corniche', kind: 'race', x: 650, z: 80, fx: 2600, fz: 900 },
    { id: 'montagne', kind: 'race', x: -1500, z: -540, fx: 120, fz: 1100 },
    { id: 'ring', kind: 'fight', x: RING_X, z: RING_Z }                                       // the fight club: x, z the ring's centre
];
// the gun dealer's goods: weapon (index in WEAPONS) or ammo / armour, price (DH), how many rounds
export const GOODS = [
    { id: 'bat', w: 1, price: 150 }, { id: 'pistol', w: 2, price: 1200, rounds: 24 }, { id: 'pammo', w: 2, ammo: 24, price: 120 },
    { id: 'smg', w: 3, price: 4500, rounds: 60 }, { id: 'sammo', w: 3, ammo: 60, price: 300 },
    { id: 'knife', w: 4, price: 250 }, { id: 'shotgun', w: 5, price: 6500, rounds: 18 }, { id: 'shells', w: 5, ammo: 12, price: 240 },   // Phase 4
    { id: 'rifle', w: 6, price: 12000, rounds: 90 }, { id: 'rammo', w: 6, ammo: 60, price: 420 }, { id: 'molotov', w: 7, bottles: 3, price: 360 },
    { id: 'vest', armour: 100, price: 600 }
];
export const shops = { near: null, owned: { home: true }, ready: false };
let env0 = { state: () => 0 };                       // the side jobs' states (src/main.js: the export list, courier, races)
export function setShopEnv(e) { env0 = e; }
const TMP = new Float32Array(4);

// at load: each on the pavement beside its street (a drive-in garage: on the street's edge)
export function setupShops() {
    for (const S of SHOPS) {
        let x = S.x, z = S.z; if (nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
        const h = streetHeading(x, z), sx = Math.cos(h), sz = -Math.sin(h);
        let o = 0; while (o < 14 && onStreet(x + sx * o, z + sz * o, 0)) o += 0.5;
        const k = S.kind === 'race' ? 0 : S.kind === 'respray' ? Math.max(0, o - 2.5) : o + 1.4;
        S.px = x + sx * k; S.pz = z + sz * k; S.h = h;
        if (S.kind === 'fight') ring(S, x, z);
    }
    shops.ready = true;
}
// the fight club: the ring where it is given, the promoter at its edge on the street's side (a0: the way in from him), three
// cars parked round the far side facing the middle (their lamps on during a fight at night)
function ring(S, rx, rz) {
    S.cx = S.x; S.cz = S.z;
    const dx = rx - S.cx, dz = rz - S.cz, d = Math.hypot(dx, dz) || 1;
    S.px = S.cx + dx / d * 7; S.pz = S.cz + dz / d * 7; S.a0 = Math.atan2(-dx, -dz);
    S.cars = [];
    const ST = ['sedan', 'van', 'hatch'], P = [4, 6, 2];
    for (let i = 0; i < 3; i++) {
        const a = S.a0 + (i - 1) * 0.95, x = S.cx + Math.sin(a) * 10.5, z = S.cz + Math.cos(a) * 10.5;
        const c = { style: ST[i], si: world.cars.styles.indexOf(ST[i]), x, y: heightAt(x, z), z, h: Math.atan2(S.cx - x, S.cz - z), c: PAINTS[P[i]].slice(), lights: 0, lean: 0, mission: '', fixed: true };
        world.cars.left.push(c); S.cars.push(c);
    }
}
// the place he stands at (on foot within 2.5 m; a respray garage in a car within 7 m and slow), or null
export function shopNear() {
    shops.near = null; if (!shops.ready) return null;
    for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i];
        if (S.kind === 'respray' || S.kind === 'race') { if (drive.on && Math.hypot(drive.veh.px - S.px, drive.veh.pz - S.pz) < 7 && drive.veh.speed < 3) shops.near = S; }
        else if (player.on && Math.hypot(player.x - S.px, player.z - S.pz) < (S.kind === 'fight' ? 3 : 2.5)) shops.near = S;
    }
    return shops.near;
}
// the rows of a place's screen: [id, value kind]; buying / using
export function shopRows(S) {
    if (S.kind === 'guns') return GOODS.map(g => g.id);
    if (S.kind === 'respray') return S.id === 'mourad' ? ['respray', 'sell', 'w0', 'w1', 'w2'] : ['respray'];
    if (S.kind === 'courier') return ['courier'];
    if (S.kind === 'race') return ['race'];
    if (S.kind === 'fight') return ['fight'];
    return shops.owned[S.id] ? ['save', 'sleep'] : ['buyhome'];
}
export function goodState(S, id) {                 // 'owned', 'full' or the price
    if (S.kind === 'guns') {
        const g = GOODS.find(q => q.id === id);
        if (g.bottles) return arms.ammo[g.w] + (arms.have[g.w] ? arms.mag[g.w] : 0) >= WEAPONS[g.w].max ? 'full' : g.price;   // (bottles: as many as he can carry)
        if (g.w !== undefined && g.ammo === undefined && arms.have[g.w]) return 'owned';
        if (g.ammo && !arms.have[g.w]) return 'need';
        if (g.armour && (player.armour || 0) >= 100) return 'full';
        return g.price;
    }
    if (id === 'respray') return S.price;
    if (id === 'sell' || (id.length === 2 && id[0] === 'w') || id === 'courier' || id === 'race' || id === 'fight') return env0.state(S, id);
    if (id === 'buyhome') return S.price;
    return 0;
}
// returns the message key (and does it): bought, noMoney, owned, saved, slept, resprayed, notWanted
export function useGood(S, id, env) {
    if (id === 'sell' || id === 'courier' || id === 'race' || id === 'fight') return env.job(S, id);     // side jobs: paid by them, not paying
    if (id.length === 2 && id[0] === 'w') return '';                                    // the export list: information only
    const st = goodState(S, id);
    if (st === 'owned' || st === 'full' || st === 'need') return st;
    const price = typeof st === 'number' ? st : 0;
    if (price > game.money) return 'noMoney';
    if (S.kind === 'guns') {
        const g = GOODS.find(q => q.id === id);
        game.money -= price;
        if (g.armour) player.armour = Math.min(100, (player.armour || 0) + g.armour);
        else if (g.ammo) arms.ammo[g.w] += g.ammo;
        else if (g.bottles) { arms.have[g.w] = true; arms.ammo[g.w] = Math.min(WEAPONS[g.w].max, arms.ammo[g.w] + g.bottles); arms.cur = g.w; }
        else {
            arms.have[g.w] = true; arms.cur = g.w;
            if (g.rounds) { const mg = WEAPONS[g.w].mag, put = Math.min(mg, g.rounds); arms.mag[g.w] = put; arms.ammo[g.w] += g.rounds - put; }
        }
        env.save(); return 'bought';
    }
    if (id === 'respray') {
        game.money -= price;
        drive.paint = env.newPaint(drive.paint);
        if (drive.hp > 0) setCondition(100);                         // a new colour and the body mended (0.7.1)
        if (heat.level && !heat.seen) env.loseHeat();
        env.save(); return 'resprayed';
    }
    if (id === 'buyhome') { game.money -= price; shops.owned[S.id] = true; env.save(); return 'bought'; }
    if (id === 'save') { env.save(); return 'saved'; }
    if (id === 'sleep') { player.hp = 100; env.sleep(); env.save(); return 'slept'; }
    return '';
}
