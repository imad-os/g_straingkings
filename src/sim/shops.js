// Places to spend money (Phase 3, DESIGN.md 13.2): safehouses (save, sleep: heal and pass the time; one to buy), a gun dealer
// (weapons, ammo, a vest) and respray garages (drive in while wanted: a new colour, and the police lose him if they did not see
// it). Every business is fictional; they stand at real streets, snapped at load onto the pavement (on foot) or the street
// (drive-in). Near one, A / OK opens its screen (src/ui/menu.js 'shop'). Markers: a coloured pin over the door within 60 m,
// and on the minimap / city map.
import { UNITS } from './uniforms.js';   // (0.42.0)
import { why } from './bank.js';
import { world, nearestRoad, streetHeading, onStreet, heightAt } from '../world/world.js';
import { PAINTS, ACCENTS } from '../world/car.js';
import { player } from './player.js';
import { drive, setCondition, setUpgrades, upLevel, setFuel, fuelFree, TANK_L } from './drive.js';
import { bayAt, bayX, bayZ, BAY_D, OWN_BAYS } from '../world/bays.js';
import { PARKS, parkAt } from '../world/parkings.js';
import { garage, regState, regCar, storeAt, takeOut, spacesAt, usedAt, GAR_UP, PARK_MAX } from './garage.js';
import { arms, WEAPONS } from './combat.js';
import { heat } from './police.js';
import { game } from './state.js';
import { stats } from './focus.js';
import { setupPlaces, MENU } from './places.js';
import { repairCost } from './econ.js';
import { career, PATROL } from './career.js';
import { UNTRACK } from './tesla.js';
import { clock } from './clock.js';   // (0.47.0 trySleep)

export const RESPRAY = 2500;                                        // (0.39.1, owner: lower; was 6500) a respray
// kind: safe / guns / respray; x, z: near where it stands; price: a safehouse to buy (0: his from the start)
const RING_X = 289, RING_Z = -907;                                   // Le Hangar: on the port road, in a row of old houses (0.82.0: the real port has no house left where it was, 410, -852)
export const SHOPS = [
    { id: 'home', kind: 'safe', x: -656, z: -812, price: 0, name: 'Ilyas' },
    { id: 'fes', kind: 'safe', x: 60, z: 420, price: 950000, name: 'Rue de Fès' },
    { id: 'hakim', kind: 'guns', x: -1095, z: 1772, name: 'Hakim' },
    { id: 'mourad', kind: 'respray', x: 326, z: -470, price: RESPRAY, name: 'Mourad' },
    { id: 'atlas', kind: 'respray', x: -650, z: 3240, price: RESPRAY, name: 'Atlas' },
    { id: 'iberia', kind: 'respray', x: -728, z: -255, price: RESPRAY, name: 'Iberia' },      // (0.32.0: five more workshops; src/world/bays.js)
    { id: 'marchan', kind: 'respray', x: -1305, z: -522, price: RESPRAY, name: 'Marchan' },
    { id: 'souani', kind: 'respray', x: 369, z: 708, price: RESPRAY, name: 'Souani' },
    { id: 'benimakada', kind: 'respray', x: -216, z: 1478, price: RESPRAY, name: 'Beni Makada' },
    { id: 'malabata', kind: 'respray', x: 2332, z: 544, price: RESPRAY, name: 'Malabata' },
    { id: 'colis', kind: 'courier', x: 40, z: 75, name: 'Colis Rapide' },                    // side jobs (src/sim/jobs.js)
    { id: 'corniche', kind: 'race', x: 650, z: 80, fx: 2600, fz: 900 },
    { id: 'montagne', kind: 'race', x: -1500, z: -540, fx: 120, fz: 1100 },
    { id: 'ring', kind: 'fight', x: RING_X, z: RING_Z },                                      // the fight club: x, z the ring's centre
    // businesses (0.7.2): bought once, they pay every day into their safe (src/sim/shops.js bizStep); land: the side away from the sea
    { id: 'phare', kind: 'biz', x: 1906, z: 593, land: true, cash: 0.5, up: 0 },               // the club on the Corniche (Act 2)
    { id: 'zarqa', kind: 'biz', x: -760, z: -860, land: false, cash: 0.5, up: 0 },             // a café over the strait, Marchan
    { id: 'nejma', kind: 'biz', x: 150, z: 160, land: false, cash: 0.5, up: 0 }                // a café in the Centre-ville
];
// what each business costs, pays a day (DH) and its two improvements [id, price, more income]; act: from which act it is sold
// (Le Phare: after Act 1, until Act 2's first mission gives it)
// (0.39.0, owner 2026-12-09: "buying a business for 3500 DH is not realistic") prices as in Tangier today: a café on a good
// street 300-450 thousand, a night club on the Corniche over a million and a half; a day's takings in proportion
// (0.39.0) his garages to buy (src/world/bays.js OWN_BAYS) and the city's car parks, spots rented (src/world/parkings.js)
for (const B of OWN_BAYS) SHOPS.push({ id: B.id, kind: 'garage', x: B.x, z: B.z, price: GAR_UP[1], name: { nm: B.name, ar: B.ar, big: 'GARAGE', small: B.name + '  ·  ' + B.ar, bg: ['#2c6b4a', '#17402b'], ink: '#ffffff' } });
// (0.40.0) the police station, Marchan (where an arrest already brings him): only in the police career (careerHidden)
for (const P of [[-690, -600, ''], [-2880, 1180, '2'], [3700, 1100, '3']]) SHOPS.push({ id: 'police' + P[2], kind: 'station', x: P[0], z: P[1], name: { nm: 'Commissariat', ar: 'مفوضية الشرطة', big: 'POLICE', small: 'POLICE  ·  الشرطة', bg: ['#1e4fd8', '#0b2a6e'], ink: '#ffffff' } });   // (0.41.0: three, where an arrest already brings him)
for (const P of PARKS) SHOPS.push({ id: P.id, kind: 'parking', x: P.x, z: P.z, price: P.price, name: { nm: P.name, ar: P.ar, big: 'PARKING', small: P.name, bg: ['#1d5fd1', '#123c86'], ink: '#ffffff' } });
export const BIZ = {
    phare: { price: 1600000, day: 60000, ups: [['sound', 140000, 0.35], ['vip', 260000, 0.5]], act: 2 },
    zarqa: { price: 380000, day: 14000, ups: [['terrace', 55000, 0.4], ['espresso', 32000, 0.25]], act: 1 },
    nejma: { price: 320000, day: 12000, ups: [['terrace', 48000, 0.4], ['pastry', 28000, 0.3]], act: 1 }
};
export const BIZ_DAY = 1200;            // seconds of play for one day's takings (sleeping counts a day); the safe holds three days
export const biz = { full: '', got: 0 };        // full: the id of a business whose safe has just filled (src/main.js tells him)
// the gun dealer's goods: weapon (index in WEAPONS) or ammo / armour, price (DH), how many rounds
// (0.39.0: black-market prices, in step with what the jobs now pay)
export const GOODS = [
    { id: 'bat', w: 1, price: 300 }, { id: 'pistol', w: 2, price: 9000, rounds: 24 }, { id: 'pammo', w: 2, ammo: 24, price: 600 },
    { id: 'smg', w: 3, price: 28000, rounds: 60 }, { id: 'sammo', w: 3, ammo: 60, price: 1200 },
    { id: 'knife', w: 4, price: 400 }, { id: 'shotgun', w: 5, price: 22000, rounds: 18 }, { id: 'shells', w: 5, ammo: 12, price: 900 },   // Phase 4
    { id: 'rifle', w: 6, price: 55000, rounds: 90 }, { id: 'rammo', w: 6, ammo: 60, price: 1800 }, { id: 'molotov', w: 7, bottles: 3, price: 600 },
    { id: 'vest', armour: 100, price: 7500 }
];
export const shops = { near: null, owned: { home: true }, ready: false };
// (0.36.0) the RC vehicles are bought at the drone shops (kept with what he owns: 'rc0' quadcopter, 'rc1' plane, 'rc2' car).
// all: every one his (the older checks; src/main.js)
export const rcShop = { all: false, lend: false, price: [8500, 12000, 2500] };   // (0.39.0: a camera quadcopter, a fixed-wing FPV plane, a hobby RC car as sold today)
export const rcOwned = (k) => rcShop.all || (rcShop.lend && k === 0) || !!shops.owned['rc' + k] || (k <= 1 && career.id === 'badge');   // (0.43.0: the police drone comes with the patrol car) (0.52.0: the quadcopter and the RC plane)
let env0 = { state: () => 0, act: () => 1 };                       // the side jobs' states (src/main.js: the export list, courier, races)
export function setShopEnv(e) { env0 = e; }
const TMP = new Float32Array(4);

// at load: each on the pavement beside its street (a drive-in garage: on the street's edge)
export function setupShops() {
    setupPlaces(SHOPS, BIZ);                                          // (0.11.0: the clubs, the cafés, the second dealer, more couriers and races)
    for (const S of SHOPS) {
        const B = (S.kind === 'respray' || S.kind === 'garage') && bayAt(S.id);   // (0.32.0: a workshop stands on its own spot)
        if (B && S.kind === 'garage') { S.px = bayX(B, 0, -BAY_D - 1.4); S.pz = bayZ(B, 0, -BAY_D - 1.4); S.h = B.h + Math.PI; continue; }   // (0.39.0: his garage: its door)
        if (B) { S.px = B.x; S.pz = B.z; S.h = B.h; continue; }
        const P = S.kind === 'parking' && parkAt(S.id);
        if (P) { S.px = P.ex; S.pz = P.ez; S.h = P.hd + Math.PI; continue; }   // (0.39.0: a car park: its barrier / booth)
        let x = S.x, z = S.z; if (nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
        let h = streetHeading(x, z), sx = Math.cos(h), sz = -Math.sin(h);
        if (S.land && seaward(x, z, sx, sz) > seaward(x, z, -sx, -sz)) { h += Math.PI; sx = -sx; sz = -sz; }   // (the side of the avenue away from the sea)
        let o = 0; while (o < 14 && onStreet(x + sx * o, z + sz * o, 0)) o += 0.5;

        const k = S.kind === 'race' ? 0 : o + 1.4;
        S.px = x + sx * k; S.pz = z + sz * k; S.h = h;
    }
    shops.ready = true;
}
function seaward(x, z, sx, sz) {                    // how much of the 60 m that way is sea
    let n = 0; for (let d = 10; d <= 60; d += 10) if (heightAt(x + sx * d, z + sz * d) <= world.I.seaY + 0.5) n++;
    return n;
}
// the place he stands at (on foot within 2.5 m; a race or his own garage's door in a car), or null. A workshop is driven
// into (src/sim/bay.js): on foot only Mourad's has anything (his list of wanted cars)
export function shopNear() {
    shops.near = null; if (!shops.ready) return null;
    for (let i = 0; i < SHOPS.length; i++) {
        const S = SHOPS[i];
        if (S.kind === 'respray' && (S.id !== 'mourad' || drive.on)) continue;
        if (S.kind === 'garage' && drive.on) continue;               // (0.39.0: driven into, as a workshop)
        if (S.kind === 'fuel') { if (drive.on && Math.hypot(drive.veh.px - S.px, drive.veh.pz - S.pz) < 11 && drive.veh.speed < 3) shops.near = S; continue; }   // (0.58.0: driven up to the pumps)
        if (S.kind === 'parking') { const d = Math.hypot((drive.on ? drive.veh.px : player.x) - S.px, (drive.on ? drive.veh.pz : player.z) - S.pz); if (drive.on ? d < 8 && drive.veh.speed < 3 : player.on && d < 3) shops.near = S; continue; }
        if (S.kind === 'race' || (S.kind === 'safe' && drive.on && shops.owned[S.id] && !drive.veh.bike)) { if (drive.on && Math.hypot(drive.veh.px - S.px, drive.veh.pz - S.pz) < (S.kind === 'safe' ? 9 : 7) && drive.veh.speed < 3) shops.near = S; }   // (0.14.0: his safehouse's garage, in a car)
        else if (player.on && Math.hypot(player.x - S.px, player.z - S.pz) < (S.kind === 'fight' ? 3 : 2.5)) shops.near = S;
    }
    return shops.near;
}
// the rows of a place's screen: [id, value kind]; buying / using
// at: the spot inside its room where A / OK was pressed (src/sim/club.js: 'menu', 'bar', 'till', 'safe', 'guns', 'job')
// (0.32.0) the colours offered (PAINTS: white, silver, black, blue, red, sand, green) and the upgrades' prices: engine,
// brakes, tyres, armour, three steps each
export const PT = [0, 2, 4, 5, 6, 7, 8];
const UG_PRICE = [[15000, 35000, 70000], [6000, 14000, 28000], [5000, 12000, 24000], [40000, 90000, 180000]];   // (0.39.0: a workshop's real prices)
const sameColour = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 0.02;
export function shopRows(S, at) {
    if (at === 'menu' || at === 'bar') return (S.offer || []).map(id => 'm_' + id);
    if (at === 'till' || at === 'safe') return shops.owned[S.id] ? ['collect', 'up0', 'up1'] : ['buybiz'];
    if (S.kind === 'guns') return GOODS.filter(g => !S.offer || S.offer.includes(g.id)).map(g => g.id);
    if (S.kind === 'courier' && S.offer) return S.offer.map(k => 'c_' + k);
    if (S.kind === 'respray') {                                      // (0.32.0) in a car: repair, colours, upgrades
        const r = [];
        if (drive.on && !drive.own) r.push('reg');                 // (0.39.0: the car made his)
        if (drive.on) { r.push('repair', 'pt0', 'pt1', 'pt2', 'pt3', 'pt4', 'pt5', 'pt6'); if (drive.si === 10) r.push('accent'); r.push('ug0', 'ug1', 'ug2', 'ug3'); }
        if (S.id === 'mourad') { if (drive.on && drive.style === 'tesla' && drive.trk) r.push('untrack'); if (drive.on) r.push('sell'); r.push('w0', 'w1', 'w2'); }   // (0.39.0: the Tesla's tracker taken out)
        return r;
    }   // (0.16.30: a C3's accent colour)
    if (S.kind === 'courier') return ['courier'];
    if (S.kind === 'garage' || S.kind === 'parking') {               // (0.39.0) his garage / a car park: buy, store, take out
        const key = keyOf(S), r = [];
        if (S.kind === 'garage' && !garage.gar[S.id]) return ['gbuy'];
        if (drive.on) { r.push(S.kind === 'garage' ? 'gst' : 'pkst'); if (!drive.own) r.push('reg'); }
        r.push(S.kind === 'garage' ? 'gup' : 'pkbuy');
        if (!drive.on) for (const G of garage.list) if (G.at === key) r.push('ko' + G.id);
        if (S.kind === 'garage' && drive.on) r.push('repair');
        return r;
    }
    if (S.kind === 'station') return [career.shift ? 'shiftEnd' : 'shift', 'uni0', 'uni1', 'uni2', 'uni3', 'uni4', 'uni5', 'uni6', 'uni7', 'civ', 'pv0', 'pv1', 'pv2', 'pv3', 'pv4', 'kit', 'ga_pistol', 'ga_bat', 'ga_armour', 'ga_shotgun', 'ga_smg', 'ga_rifle', 'stats'];   // (0.48.0: one list; the menu groups it: src/sim/shops.js shopMenu)
    if (S.kind === 'drones') return ['dr0', 'dr1', 'dr2', 'sp0', 'sp1', 'sp2', 'sp3'];   // (0.37.0: and the spy contracts)
    if (S.kind === 'race') return ['race'];
    if (S.kind === 'fight') return ['fight'];
    if (S.kind === 'fuel') return ['fill', 'f100', 'f200'];                     // (0.58.0) a full tank, or 100 / 200 DH of it
    if (S.kind === 'bus') return (S.go || []).map(id => 'bt_' + id);             // (0.58.0) a ticket to each town the coaches go to
    if (S.kind === 'biz') return shops.owned[S.id] ? ['collect', 'up0', 'up1'] : ['buybiz'];
    return shops.owned[S.id] ? ['save', 'sleep'] : ['buyhome'];
}
// (0.48.0, owner: "group the long lists into categories") a place's screen as the menu shows it: an id = one row that does
// something; { s } = a section's title (t['ss_' + s]); { g, ids } = one row whose choices (those ids) are listed in the panel
// (its name t['g_' + g]). Built from shopRows, so every id keeps its state and use.
export const isAcc = (id) => id.length === 3 && id[0] === 'a' && id[1] === 'c';
export function shopMenu(S, at) {
    const L = shopRows(S, at), out = [];
    const has = (id) => L.indexOf(id) >= 0;
    const grp = (g, test) => { const ids = L.filter(test); if (ids.length) out.push({ g, ids }); };
    const sec = (s, ids) => { if (ids.length) { out.push({ s }); for (const id of ids) out.push(id); } };
    if (S.kind === 'respray' && !at) {
        if (has('repair')) out.push('repair');
        grp('paint', id => id[0] === 'p' && id[1] === 't');
        if (has('accent')) out.push({ g: 'accent', ids: ['ac0', 'ac1', 'ac2', 'ac3', 'ac4', 'ac5', 'ac6', 'ac7'] });
        grp('ups', id => id[0] === 'u' && id[1] === 'g');
        grp('papers', id => id === 'reg' || id === 'untrack');
        grp('export', id => id === 'sell' || (id.length === 2 && id[0] === 'w'));
        return out;
    }
    if (S.kind === 'station') {
        out.push(L[0]);
        grp('role', id => (id[0] === 'u' && id[1] === 'n') || id === 'civ');
        grp('pcar', id => id[0] === 'p' && id[1] === 'v');
        grp('gear', id => id === 'kit' || (id[0] === 'g' && id[1] === 'a'));
        out.push('stats');
        return out;
    }
    if ((S.kind === 'garage' || S.kind === 'parking') && L[0] !== 'gbuy') {
        for (const id of ['gst', 'pkst']) if (has(id)) out.push(id);
        grp('kept', id => id[0] === 'k' && id[1] === 'o');
        if (has('repair')) out.push('repair');
        grp('papers', id => id === 'reg');
        for (const id of ['gup', 'pkbuy']) if (has(id)) out.push(id);
        return out;
    }
    if (S.kind === 'guns' && !at) {
        const G = (id) => GOODS.find(g => g.id === id) || {};
        sec('weapons', L.filter(id => !G(id).ammo && !G(id).armour)); sec('ammo', L.filter(id => G(id).ammo)); sec('protect', L.filter(id => G(id).armour));
        return out;
    }
    if (S.kind === 'drones') { sec('drones', L.filter(id => id[0] === 'd')); sec('spy', L.filter(id => id[0] === 's')); return out; }
    if (has('collect')) { sec('takings', ['collect']); sec('improve', L.filter(id => id[0] === 'u')); return out; }
    return L;
}
export const ownsPlace = (S) => S.kind === 'biz' ? !!shops.owned[S.id] : S.kind === 'garage' ? !!garage.gar[S.id] : S.kind === 'parking' ? !!garage.spots[S.id] : false;   // (the $ on the maps)
export const keyOf = (S) => (S.kind === 'garage' ? 'g:' : S.kind === 'parking' ? 'pk:' : '') + S.id;
function garState(S, id) {
    if (id === 'reg') return regState();
    if (id === 'gbuy') return S.price;
    if (id === 'gup') { const l = garage.gar[S.id] | 0; return l >= 3 ? 'max' : GAR_UP[l + 1]; }
    if (id === 'pkbuy') return (garage.spots[S.id] | 0) >= PARK_MAX ? 'max' : S.price;
    if (id === 'gst' || id === 'pkst') { const k = keyOf(S); return !drive.own ? 'unreg' : usedAt(k) >= spacesAt(k) ? 'full' : 'store'; }
    if (id[0] === 'k' && id[1] === 'o') return 'take';
    return 0;
}
export const isGarId = (id) => id === 'reg' || id === 'gbuy' || id === 'gup' || id === 'pkbuy' || id === 'gst' || id === 'pkst' || (id[0] === 'k' && id[1] === 'o');
function garUse(S, id, env) {
    const st = garState(S, id);
    if (id === 'reg') { const r = regCar(); if (r === 'registered') env.save(); return r === 'full' ? 'regFull' : r; }
    if (st === 'full') return 'spaceFull';
    if (st === 'max' || st === 'unreg' || st === 'owned' || st === 'police') return st;
    if (id === 'gst' || id === 'pkst') { const r = storeAt(keyOf(S)); if (!r) { env.stored(S); env.save(); return 'storedHere'; } return r === 'full' ? 'spaceFull' : r; }
    if (id[0] === 'k' && id[1] === 'o') {
        const G = garage.list.find(g => g.id === +id.slice(2)); if (!G) return '';
        const P = env.outPos(S); if (takeOut(G, P[0], P[1], P[2])) return 'busy';
        env.save(); return 'takenOut';
    }
    if (typeof st !== 'number') return '';
    if (st > game.money) return 'noMoney';
    if (id === 'gbuy') { why('garage', S.id); game.money -= st; garage.gar[S.id] = 1; garage.ver++; env.save(); return 'garBought'; }
    if (id === 'gup') { why('garage', S.id); game.money -= st; garage.gar[S.id] = (garage.gar[S.id] | 0) + 1; garage.ver++; env.save(); return 'garBigger'; }
    if (id === 'pkbuy') { why('parking', S.id); game.money -= st; garage.spots[S.id] = (garage.spots[S.id] | 0) + 1; garage.ver++; env.save(); return 'spotBought'; }
    return '';
}
// (0.46.1) the police station: the rank a row needs, the armoury (0.48.0: no sections; shopMenu groups its rows)
export const GEAR = { pistol: [2, 0], bat: [1, 0], armour: [-1, 0], shotgun: [5, 2], smg: [3, 3], rifle: [6, 4] };   // [weapon, rank]
export function stationRank(id) {
    if (id[0] === 'u' && id[1] === 'n') return UNITS[+id[3]][8];
    if (id[0] === 'p' && id[1] === 'v') return PATROL[+id[2]][2];
    if (id[0] === 'g' && id[1] === 'a') return GEAR[id.slice(3)][1];
    return 0;
}
export function goodState(S, id) {                 // 'owned', 'full' or the price
    if (S.kind === 'station') {                    // (0.40.0) the police station's rows
        if (id === 'kit') return 'take';
        if (id[0] === 'g' && id[1] === 'a') return career.rank < stationRank(id) ? 'rankLow' : 'issue';
        if (id === 'shift') return 'start';
        if (id === 'shiftEnd') return 'pay';
        if (id === 'stats') return 'info';
        if (id === 'civ') return career.uni < 0 ? 'worn' : 'wear';
        if (id[0] === 'u') return career.uni === +id[3] ? 'worn' : career.rank < UNITS[+id[3]][8] ? 'rankLow' : 'wear';
        if (id[0] === 'p' && id[1] === 'v') return career.rank < PATROL[+id[2]][2] ? 'rankLow' : 'takeCar';
        return 0;
    }
    if (isGarId(id)) return garState(S, id);
    if (S.kind === 'fuel') return fuelState(id);
    if (S.kind === 'bus') return env0.fare ? env0.fare(id.slice(3)) : 0;
    if (id[1] === '_' && id[0] === 'm') { const m = menuItem(S, id.slice(2)); return m ? m[1] : 0; }   // (a café's / a bar's menu)
    if (id[1] === '_' && id[0] === 'c') return env0.state(S, 'courier');
    if (S.kind === 'guns') {
        const g = GOODS.find(q => q.id === id);
        if (g.bottles) return arms.ammo[g.w] + (arms.have[g.w] ? arms.mag[g.w] : 0) >= WEAPONS[g.w].max ? 'full' : g.price;   // (bottles: as many as he can carry)
        if (g.w !== undefined && g.ammo === undefined && arms.have[g.w]) return 'owned';
        if (g.ammo && !arms.have[g.w]) return 'need';
        if (g.armour && (player.armour || 0) >= 100) return 'full';
        return g.price;
    }
    if (id[0] === 's' && id[1] === 'p') return env0.state(S, id);
    if (S.kind === 'drones') return shops.owned['rc' + id[2]] ? 'owned' : rcShop.price[+id[2]];
    if (id === 'respray') return S.price;
    if (id === 'repair') return drive.hp >= 99.5 ? 'full' : repairCost(drive.hp, drive.style);
    if (id === 'untrack') return drive.trk ? UNTRACK : 'owned';
    if (id[0] === 'p' && id[1] === 't') return drive.paint === PAINTS[PT[+id[2]]] || (drive.si === 10 && sameColour(drive.paint, PAINTS[PT[+id[2]]])) ? 'owned' : S.price;
    if (id[0] === 'u' && id[1] === 'g') { const k = +id[2], n = upLevel(drive.up, k); return n >= 3 ? 'max' : UG_PRICE[k][n]; }
    if (id === 'accent') return Math.round(S.price * 0.6);
    if (isAcc(id)) return (drive.paint[3] || 0) === +id[2] ? 'owned' : Math.round(S.price * 0.6);   // (0.48.0 an accent chosen directly)
    if (id === 'sell' || (id.length === 2 && id[0] === 'w') || id === 'courier' || id === 'race' || id === 'fight') return env0.state(S, id);
    if (id === 'buyhome') return S.price;
    if (S.kind === 'biz') {
        const B = BIZ[S.id];
        if (id === 'buybiz') return env0.act() < B.act ? 'locked' : B.price;
        if (id === 'collect') return S.cash >= 1 ? 'cash' : 'empty';
        const k = +id[2]; return S.up & (1 << k) ? 'owned' : B.ups[k][1];
    }
    return 0;
}
// returns the message key (and does it): bought, noMoney, owned, saved, slept, resprayed, notWanted
export function menuItem(S, id) { const L = MENU[S.tpl === 'club' ? 'club' : 'cafe']; for (let i = 0; i < L.length; i++) if (L[i][0] === id) return L[i]; return null; }
export function useGood(S, id, env) {
    if (S.kind === 'station') return env.station(S, id);                                          // (0.40.0 main.js)
    if (S.kind === 'bus') return env.travel(id.slice(3));                                          // (0.58.0 main.js: the coach to another town)
    if (S.kind === 'fuel') {                                                                       // (0.58.0) paid, the tank filled
        const st = fuelState(id); if (typeof st !== 'number') return st;
        if (st > game.money) return 'noMoney';
        const L = TANK_L[drive.style] || 45, add = Math.min(1 - drive.fuel, st / FUEL_DH / L);
        why('fuel', S.id); game.money -= st; setFuel(drive.fuel + add); biz.got = Math.round(add * L); env.save(); return 'fueled';
    }
    if (id[1] === '_' && id[0] === 'c') return env.job(S, 'courier', id.slice(2));                    // (a courier office: its kinds of run)
    if (id[1] === '_' && id[0] === 'm') {                                                        // (a drink, a dish: paid, it heals)
        const m = menuItem(S, id.slice(2)); if (!m) return '';
        if (m[1] > game.money) return 'noMoney';
        why('food', S.id); game.money -= m[1]; player.hp = Math.min(stats.hp, player.hp + m[2]); biz.got = m[2]; env.ate(id.slice(2)); return 'ate';
    }
    if (id[0] === 's' && id[1] === 'p') return env.job(S, id);                                        // (a spy contract)
    if (isGarId(id)) return garUse(S, id, env);                                                     // (0.39.0 his cars' places)
    if (id === 'sell' || id === 'courier' || id === 'race' || id === 'fight') return env.job(S, id);     // side jobs: paid by them, not paying
    if (id.length === 2 && id[0] === 'w') return '';                                    // the export list: information only
    const st = goodState(S, id);
    if (st === 'owned' || st === 'full' || st === 'need' || st === 'locked' || st === 'empty' || st === 'max') return st;
    if (st === 'cash') { const m = Math.floor(S.cash); S.cash -= m; why('takings', S.id); game.money += m; biz.got = m; env.save(); return 'collected'; }
    const price = typeof st === 'number' ? st : 0;
    if (price > game.money) return 'noMoney';
    if (S.kind === 'drones') { why('drones', S.id); game.money -= price; shops.owned['rc' + id[2]] = true; env.save(); return 'droneBought'; }
    if (S.kind === 'guns') {
        const g = GOODS.find(q => q.id === id);
        why('guns', S.id); game.money -= price;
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
        why('respray', S.id); game.money -= price;
        const acc = drive.paint[3] || 0; drive.paint = env.newPaint(drive.paint);
        if (drive.si === 10) drive.paint = [drive.paint[0], drive.paint[1], drive.paint[2], acc];   // (a C3 keeps its accent)
        if (drive.hp > 0) setCondition(100);                         // a new colour and the body mended (0.7.1)
        if (heat.level && !heat.trk && !(env.seen ? env.seen() : heat.seen)) env.loseHeat();
        env.save(); return 'resprayed';
    }
    if (id === 'repair') { why('respray', S.id); game.money -= price; setCondition(100); env.save(); return 'repaired'; }
    if (id === 'untrack') { why('untrack', S.id); game.money -= price; drive.trk = 0; heat.trk = false; const G = drive.own ? garage.list.find(g => g.id === drive.own) : null; if (G) G.trk = 0; env.save(); return 'untracked'; }
    if (id[0] === 'p' && id[1] === 't') {                             // (0.32.0) a colour of his choosing: and the police, if they
        why('respray', S.id); game.money -= price;                    // did not see him drive in, no longer know the car
        const c = PAINTS[PT[+id[2]]];
        drive.paint = drive.si === 10 ? [c[0], c[1], c[2], drive.paint[3] || 0] : c;
        if (heat.level && (heat.trk || (env.seen ? env.seen() : heat.seen))) { env.save(); return 'sawYou'; }
        if (heat.level) { env.loseHeat(); env.save(); return 'shaken'; }
        env.save(); return 'resprayed';
    }
    if (id[0] === 'u' && id[1] === 'g') { const k = +id[2]; why('respray', S.id); game.money -= price; setUpgrades(drive.up + (1 << (k * 2))); env.save(); return 'tuned'; }
    if (id === 'accent') {                                            // (0.16.30) the next accent colour on his C3
        why('respray', S.id); game.money -= price;
        drive.paint = [drive.paint[0], drive.paint[1], drive.paint[2], ((drive.paint[3] || 0) + 1) % ACCENTS];
        env.save(); return 'accent';
    }
    if (isAcc(id)) { why('respray', S.id); game.money -= price; drive.paint = [drive.paint[0], drive.paint[1], drive.paint[2], +id[2]]; env.save(); return 'accent'; }
    if (id === 'buyhome') { why('home', S.id); game.money -= price; shops.owned[S.id] = true; env.save(); return 'bought'; }
    if (id === 'buybiz') { why('biz', S.id); game.money -= price; shops.owned[S.id] = true; S.cash = 0; S.up = 0; env.save(); return 'bizBought'; }
    if (S.kind === 'biz' && id[0] === 'u') { why('upgrade', S.id); game.money -= price; S.up |= 1 << +id[2]; env.save(); return 'upgraded'; }
    if (id === 'save') { env.save(); return 'saved'; }
    if (id === 'sleep') { if (!trySleep()) return 'fx_sleepNo'; player.hp = stats.hp; env.sleep(); bizStep(0, 0.5); env.save(); return 'slept'; }   // (half a day's takings)   // (0.47.0: once a day: it was endless takings)
    return '';
}

// ---------------------------------------------------------------- businesses (0.7.2)
// a day's takings now (the improvements bought add to it)
export function bizIncome(S) {
    const B = BIZ[S.id]; let k = 1;
    for (let i = 0; i < B.ups.length; i++) if (S.up & (1 << i)) k += B.ups[i][2];
    return Math.round(B.day * k * (game.ending === 'stay' ? 1.25 : 1));   // (0.88.0: who stayed runs the city)
}
// (0.47.0) one sleep a day: the game minutes passed (every move of the clock, jumps too, counted in bizStep) since the last
// sleep began; 20 game hours before the next (in memory: after a load he may sleep once)
let clkLast = -1, clkAbs = 0, sleptAt = -1e9;
export function trySleep() { if (clkAbs - sleptAt < 1200) return false; sleptAt = clkAbs; return true; }
// each step: every business he owns fills its safe (up to three days); days: whole days passed at once (sleeping)
export function bizStep(dt, days) {
    if (clkLast >= 0) { let d = clock.min - clkLast; if (d < 0) d += 1440; clkAbs += d; } clkLast = clock.min;   // (0.47.0 the time since the last sleep)
    const HL = homeShops();                                            // (0.58.0: his businesses earn while he is in another town)
    for (let i = 0; i < HL.length; i++) {
        const S = HL[i]; if (S.kind !== 'biz' || !shops.owned[S.id]) continue;
        const day = bizIncome(S), cap = day * 3, was = S.cash;
        S.cash = Math.min(cap, S.cash + day * (dt / BIZ_DAY + (days || 0)));
        if (was < cap && S.cash >= cap) biz.full = S.id;
    }
}
export function bizSave() { const o = []; for (const S of homeShops()) if (S.kind === 'biz' && shops.owned[S.id]) o.push([S.id, Math.floor(S.cash), S.up]); return o; }
export function bizLoad(a) {
    for (const S of homeShops()) if (S.kind === 'biz') { S.cash = 0; S.up = 0; }
    if (!Array.isArray(a)) return;
    for (const r of a) { const S = homeShops().find(q => q.id === r[0]); if (S) { S.cash = +r[1] || 0; S.up = r[2] | 0; } }
}

// ---------------------------------------------------------------- fuel and the coaches (0.58.0, owner 2026-12-14)
// the fuel stations (OpenStreetMap's, src/sim/region.js) sell by the litre at today's price at the pump; in a car only
export const FUEL_DH = 14.5;                                                  // DH a litre (diesel and petrol are near each other)
function fuelState(id) {
    if (!drive.on) return 'driveIn';
    if (fuelFree() || !(TANK_L[drive.style] > 0)) return 'noTank';
    if (drive.fuel >= 0.99) return 'full';
    const need = Math.ceil((1 - drive.fuel) * (TANK_L[drive.style] || 45) * FUEL_DH);
    return id === 'fill' ? need : Math.min(need, id === 'f100' ? 100 : 200);
}
// the places of the region he is in: Tangier's (SHOPS as it was) with its fuel and bus stations, or in another town only the
// town's stations. Tangier's places wait in HOMEL meanwhile (their state kept: the businesses' safes, the owned places)
let HOMEL = null;
export const homeShops = () => HOMEL || SHOPS;
export function useRegion(stops, home) {
    if (home) { if (HOMEL) { SHOPS.length = 0; for (const S of HOMEL) SHOPS.push(S); HOMEL = null; } }
    else if (!HOMEL) { HOMEL = SHOPS.slice(); SHOPS.length = 0; }
    for (let i = SHOPS.length - 1; i >= 0; i--) if (SHOPS[i].rg) SHOPS.splice(i, 1);
    for (const S of stops) { if (S.kind === 'fuel' && !nearestRoad(S.x, S.z, TMP)) continue; placeStop(S); SHOPS.push(S); }   // (0.64.0: a fuel station more than 100 m from any street can't be driven to: left out)
}
// a station by its street: the pumps on the forecourt beside the street, the coach station's door on the pavement
function placeStop(S) {
    let x = S.x, z = S.z; if (nearestRoad(x, z, TMP)) { x = TMP[0]; z = TMP[2]; }
    let h = streetHeading(x, z), sx = Math.cos(h), sz = -Math.sin(h);
    const dx = S.x - x, dz = S.z - z; if (dx * sx + dz * sz < 0) { h += Math.PI; sx = -sx; sz = -sz; }   // (the side it stands on)
    let o = 0; while (o < 14 && onStreet(x + sx * o, z + sz * o, 0)) o += 0.5;
    const k = S.kind === 'fuel' ? o + 5 : o + 1.4;
    S.px = x + sx * k; S.pz = z + sz * k; S.h = h;
}
