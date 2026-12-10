// The city's places, many of a kind (0.11.0, owner 2026-12-01: "the club: make 20; businesses 10; two gun dealers; the side-job
// spots tripled; every place an interior; each type the same model with its own settings: colours, what it offers, its
// people; what they offer differs by one item only"). This adds the places to src/sim/shops.js SHOPS at load, spread over the
// city's real streets (deterministic: the same city gives the same places), and gives every place (the old ones too):
//  - tpl: its interior's template (src/world/interior.js TPL), pal: its colours, seed: its furniture's little differences
//  - name: { big, small } (its sign: fictional, French + Arabic as Tangier's signs are), music: its track (clubs, cafés)
//  - offer: what it sells (a chain: each place one item more or less than the one before it, never fewer than min)
//  - crowd: how full it gets (0.6-1), open / close: its hours (minutes of the day)
import { world } from '../world/world.js';
import { ageHidden } from './age.js';
import { CUTS } from './clothes.js';

// ---------------------------------------------------------------- what is on offer (ids: src/i18n-places.js n_ / p_)
export const MENU = {
    cafe: [['tea', 12, 15], ['coffee', 10, 10], ['juice', 15, 20], ['msemen', 8, 30], ['pastry', 12, 25], ['harira', 18, 40]],   // [id, DH, health]
    club: [['water', 10, 5], ['juice', 25, 15], ['soda', 20, 10], ['mocktail', 45, 20], ['energy', 35, 10]]
};
// the gun dealers' products (a weapon and its rounds count as one): GOODS ids (src/sim/shops.js)
export const GUN_PRODUCTS = [['bat'], ['pistol', 'pammo'], ['smg', 'sammo'], ['knife'], ['shotgun', 'shells'], ['rifle', 'rammo'], ['molotov'], ['vest']];

// ---------------------------------------------------------------- names (fictional)
const CLUB_NAMES = [['NOX', 'نوكس'], ['AZUR', 'أزور'], ['ZÉNITH', 'زينيت'], ['VELOURS', 'فولور'], ['SIROCCO', 'سيروكو'], ['LE DÉTROIT', 'المضيق'],
    ['MIRAGE', 'سراب'], ['OASIS NOIR', 'الواحة السوداء'], ["L'ÉTOILE", 'النجمة'], ['KASBAH BEAT', 'إيقاع القصبة'], ['NEPTUNE', 'نبتون'], ['CAPRI', 'كابري'],
    ['LUNA', 'لونا'], ['BLUE MOON', 'القمر الأزرق'], ['ATLANTIS', 'أطلانتس'], ['COBALT', 'كوبالت'], ["L'ALBATROS", 'القطرس'], ['PALMERAIE', 'النخيل'], ['LA VAGUE', 'الموجة']];
const CAFE_NAMES = [['RIAD', 'رياض'], ['MARHABA', 'مرحبا'], ['OUARDA', 'وردة'], ['CHAMAL', 'الشمال'], ['YASMINE', 'ياسمين'], ['SAHEL', 'الساحل'], ['BAB EL BAHR', 'باب البحر'], ['EL FATH', 'الفتح']];
// (0.12.1) the fight halls: Le Hangar (0.4.7's, now indoors) + 19
const FIGHT_NAMES = [['LA FOSSE', 'الحفرة'], ['LE DOCK', 'الرصيف'], ["L'ARÈNE", 'الحلبة'], ['LE SOUS-SOL', 'القبو'], ['LA CAGE', 'القفص'], ['LE DÉPÔT', 'المستودع'],
    ['LE GARAGE NOIR', 'المرآب الأسود'], ['LA CHAUDIÈRE', 'المرجل'], ['LE BUNKER', 'المخبأ'], ['LA TANNERIE', 'المدبغة'], ['LE QUAI 7', 'الرصيف 7'], ['LA FORGE', 'الحدادة'],
    ['LE SILO', 'الصومعة'], ["L'ATELIER", 'الورشة'], ['LE CHANTIER', 'الورش'], ['LA CITERNE', 'الخزان'], ['LE TUNNEL', 'النفق'], ['LA FABRIQUE', 'المصنع'], ['LA SCIERIE', 'المنشرة']];
// the fighters' first names (Latin, Arabic) and how many nicknames there are (their words: t.nicks, four languages)
export const FIRST = [['Anouar', 'أنور'], ['Badr', 'بدر'], ['Chakib', 'شكيب'], ['Fouad', 'فؤاد'], ['Hicham', 'هشام'], ['Ismail', 'إسماعيل'], ['Jamal', 'جمال'], ['Khalid', 'خالد'],
    ['Larbi', 'العربي'], ['Mounir', 'منير'], ['Nabil', 'نبيل'], ['Othmane', 'عثمان'], ['Rachid', 'رشيد'], ['Samir', 'سمير'], ['Tarik', 'طارق'], ['Walid', 'وليد'],
    ['Yassir', 'ياسر'], ['Zakaria', 'زكرياء'], ['Mehdi', 'مهدي'], ['Soufiane', 'سفيان'], ['Reda', 'رضا'], ['Amine', 'أمين'], ['Hassan', 'حسن'], ['Adil', 'عادل']];
export const NICKS_N = 20;
// (0.16.27) the clothes shops: fictional chains (French + Arabic, as Tangier's signs are) and what each sells most
const BOUT_NAMES = [['NOVA', 'نوفا', 'PRÊT-À-PORTER · HOMME'], ['LE VESTIAIRE', 'الخزانة', 'MODE · ACCESSOIRES'], ['MEDINA MODE', 'موضة المدينة', 'MODE · TRADITION'],
    ['SAFRAN', 'زعفران', 'MODE HOMME'], ['BOULEVARD', 'البوليفار', 'PRÊT-À-PORTER'], ['ÉLÉGANCE', 'أناقة', 'COSTUMES · CHEMISES'], ['URBAN DÉTROIT', 'أوربان المضيق', 'STREETWEAR'],
    ['RIF & CO', 'ريف وشركاه', 'MODE · CHAUSSURES'], ['MAISON AMAL', 'دار أمل', 'DJELLABAS · MODE'], ['SPORT CITY', 'سبور سيتي', 'SPORTSWEAR'], ['LE DRESSING', 'الدريسينغ', 'MODE · LUNETTES'],
    ['TISSAGE DU NORD', 'نسيج الشمال', 'DJELLABAS · TRADITION']];
const CAFE_SMALL = ['THÉ · CAFÉ', 'CAFÉ · PÂTISSERIE', 'THÉ À LA MENTHE', 'CAFÉ · SNACK', 'SALON DE THÉ', 'CAFÉ · GLACIER', 'CAFÉ · TERRASSE', 'CAFÉ · HARIRA'];

// ---------------------------------------------------------------- palettes
function hsl(h, s, l) {                                              // h 0..360, s / l 0..1 -> [r, g, b] 0..255
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
function rng(seed) { let s = seed | 0 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
// the night clubs: two neon hues far apart on a dark wall; the floor's tiles from both
function clubPal(i) {
    const R = rng(311 + i * 97), h1 = (i * 47 + 180) % 360, h2 = (h1 + 120 + R() * 100) % 360;
    return { wall: hsl(h1, 0.35, 0.14 + R() * 0.06), floor: hsl(h2, 0.15, 0.3), n1: hsl(h1, 0.85, 0.6), n2: hsl(h2, 0.85, 0.55), seat: hsl(h2, 0.7, 0.28),
        wood: hsl(25 + R() * 15, 0.45, 0.28), dwood: hsl(20, 0.4, 0.14), tiles: [hsl(h1, 0.75, 0.38), hsl(h2, 0.75, 0.38), hsl((h1 + 60) % 360, 0.7, 0.36), hsl((h2 + 60) % 360, 0.7, 0.32)], accent: hsl(h1, 0.8, 0.5) };
}
// Le Phare keeps 0.8.1's colours
const PHARE_PAL = { wall: [44, 46, 66], floor: [70, 62, 70], n1: [70, 230, 220], n2: [210, 40, 170], seat: [118, 18, 34], wood: [92, 56, 34], dwood: [52, 32, 20],
    tiles: [[150, 30, 140], [40, 160, 170], [190, 120, 40], [70, 40, 160]], accent: [70, 230, 220] };
// the cafés: zellige in Tangier's colours (blue / green / ochre / red on white), a warm plaster
const ZEL = [[[24, 70, 150], [236, 232, 220], [34, 120, 90]], [[30, 110, 80], [236, 230, 210], [196, 150, 40]], [[170, 40, 36], [238, 232, 220], [30, 30, 34]],
    [[20, 120, 140], [236, 236, 228], [200, 160, 50]], [[60, 40, 120], [234, 228, 214], [30, 110, 120]], [[180, 110, 30], [240, 232, 214], [30, 60, 120]]];
function cafePal(i) {
    const R = rng(733 + i * 61), z = ZEL[i % ZEL.length], wh = 30 + R() * 25;
    return { wall: hsl(wh, 0.35, 0.78 + R() * 0.08), floor: z[1], tiles: z, accent: z[0], seat: hsl(R() * 360, 0.5, 0.35), wood: hsl(28, 0.45, 0.33), dwood: hsl(22, 0.45, 0.18) };
}
// the fight halls: concrete and corrugated steel, the graffiti and the ring's paint in two colours of their own
function fightPal(i) {
    const R = rng(1211 + i * 53), h = (i * 67 + 10) % 360, h2 = (h + 150 + R() * 60) % 360;
    return { wall: hsl(30 + R() * 20, 0.06, 0.2 + R() * 0.06), wall2: hsl(h, 0.12, 0.26 + R() * 0.06), floor: hsl(30, 0.05, 0.34 + R() * 0.06), accent: hsl(h2, 0.75, 0.5), n1: hsl(h, 0.8, 0.55),
        seat: hsl(h, 0.3, 0.3), wood: hsl(28, 0.35, 0.3), dwood: hsl(22, 0.35, 0.17), tiles: [hsl(h, 0.6, 0.4), hsl(h2, 0.6, 0.4), hsl(40, 0.2, 0.5)] };
}
function plainPal(i, accentHue) {
    const R = rng(911 + i * 37), h = accentHue === undefined ? R() * 360 : accentHue;
    return { wall: hsl(35 + R() * 30, 0.18, 0.68 + R() * 0.1), wall2: hsl(R() * 360, 0.25, 0.75), floor: hsl(30, 0.2, 0.45 + R() * 0.1), accent: hsl(h, 0.7, 0.45), seat: hsl((h + 180) % 360, 0.35, 0.4),
        wood: hsl(28, 0.4, 0.35), dwood: hsl(22, 0.4, 0.2), tiles: [hsl(h, 0.6, 0.4), hsl(40, 0.2, 0.85), hsl((h + 40) % 360, 0.5, 0.45)] };
}
// what a place offers: a chain over the list, each place one item more or less than the last one (never fewer than min)
function chain(all, n, min, seed, first) {
    const R = rng(seed), out = [];
    let cur = first ? first.slice() : all.slice();
    for (let k = 0; k < n; k++) {
        if (k) {
            const missing = all.filter(a => !cur.includes(a));
            if (missing.length && (cur.length <= min || R() < 0.5)) cur = cur.concat([missing[Math.floor(R() * missing.length)]]);
            else { const i = Math.floor(R() * cur.length); cur = cur.filter((_, j) => j !== i); }
            cur = all.filter(a => cur.includes(a));                 // (kept in the list's order)
        }
        out.push(cur.slice());
    }
    return out;
}

// ---------------------------------------------------------------- spreading them over the city
// candidate spots: every 40 m along named streets (not avenues, lanes, steps or one-way), in tiles with buildings enough
function candidates() {
    const out = [], R = world.area.roads, W = world;
    for (let i = 0; i < R.length; i++) {
        const r = R[i]; if (r.steps || r.lane || r.one || r.hw > 5.5 || r.hw < 2.5 || !r.name) continue;
        const p = r.p; let acc = 20;
        for (let k = 3; k < p.length; k += 3) {
            const l = Math.hypot(p[k] - p[k - 3], p[k + 2] - p[k - 1]);
            acc += l;
            if (acc < 40) continue; acc = 0;
            const x = p[k], z = p[k + 2], t = W.tiles.get(Math.floor((x - W.bx) / W.T) * 1000 + Math.floor((z - W.bz) / W.T));
            if (!t || t.bytes < 18000) continue;                     // (a thin tile: the edge of town, open land)
            out.push([x, z]);
        }
    }
    return out;
}
// n spots for a kind: each the farthest from the spots already taken (all kinds: at least 140 m from any place; its own kind:
// spread over the whole city), starting near (sx, sz)
function spread(C, taken, n, sx, sz, gap) {
    const g2 = (gap || 140) * (gap || 140);
    const got = [];
    const dMin = (x, z, L) => { let m = 1e18; for (const q of L) { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < m) m = d; } return m; };
    for (let k = 0; k < n; k++) {
        let best = -1, bi = -1;
        for (let i = 0; i < C.length; i++) {
            const c = C[i], dAll = dMin(c[0], c[1], taken); if (dAll < g2) continue;
            const own = got.length ? dMin(c[0], c[1], got) : 1e12 - ((c[0] - sx) ** 2 + (c[1] - sz) ** 2);   // (the first: the nearest to the start)
            if (own > best) { best = own; bi = i; }
        }
        if (bi < 0) break;
        got.push(C[bi]); taken.push(C[bi]);
    }
    return got;
}

// every place gets its settings; the new ones are added to SHOPS (BIZ: the businesses' prices)
export function setupPlaces(SHOPS, BIZ) {
    if (SHOPS.placesDone) return; SHOPS.placesDone = true;
    const C = candidates(), taken = SHOPS.map(S => [S.x, S.z]);
    const add = (o) => { SHOPS.push(o); return o; };
    // the night clubs: Le Phare (a business, 0.7.2) + 19
    const clubs = spread(C, taken, 19, 250, 300);
    clubs.forEach((c, i) => add({ id: 'club' + (i + 2), kind: 'club', x: c[0], z: c[1] }));
    // the cafés: Zarqa, Nejma (0.7.2) + 8 more, all businesses
    const cafes = spread(C, taken, 8, -300, -200);
    cafes.forEach((c, i) => {
        const id = 'cafe' + (i + 3), R = rng(57 + i * 13);
        add({ id, kind: 'biz', x: c[0], z: c[1], land: false, cash: 0, up: 0 });
        // (0.44.2: on the 0.39.0 scale of Zarqa / Nejma; they had been left at the old price, 2 500 DH)
        R();                                                            // (the first draw of a small seed is always ~0: every café was 2 500)
        const price = Math.round((2500 + R() * 2600) * 110 / 1000) * 1000, day = Math.round(price * (0.06 + R() * 0.012) * 0.6 / 100) * 100;
        const U = [['terrace', 0.4], ['espresso', 0.25], ['pastry', 0.3]], skip = i % 3, ups = U.filter((_, j) => j !== skip).map(u => [u[0], Math.round(price * (0.3 + R() * 0.1) * 0.42 / 1000) * 1000, u[1]]);
        BIZ[id] = { price, day, ups, act: 1 };
    });
    // a second gun dealer, two more courier offices, four more street races
    spread(C, taken, 1, 2000, 2500).forEach((c) => add({ id: 'guns2', kind: 'guns', x: c[0], z: c[1], name0: 'DRISS' }));
    spread(C, taken, 2, -1500, 2500).forEach((c, i) => add({ id: 'colis' + (i + 2), kind: 'courier', x: c[0], z: c[1] }));
    const races = spread(C, taken, 4, -3000, 1500);
    races.forEach((c, i) => {                                         // the finish: a spot of the list 2-3.5 km away
        let f = null, bd = 1e18; for (const q of C) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); const s = Math.abs(d - 2800); if (d > 2000 && d < 3600 && s < bd) { bd = s; f = q; } }
        if (f) add({ id: 'race' + (i + 3), kind: 'race', x: c[0], z: c[1], fx: f[0], fz: f[1] });
    });
    spread(C, taken, 19, 900, -700).forEach((c, i) => add({ id: 'ring' + (i + 2), kind: 'fight', x: c[0], z: c[1] }));   // (0.12.1: the fight halls)
    spread(C, taken, 30, 150, 160, 95).forEach((c, i) => add({ id: 'shop' + (i + 1), kind: 'clothes', x: c[0], z: c[1] }));   // (0.16.27: the clothes shops)
    // (0.36.0) two drone shops: one near his home, one in town (spread last, so every older place stays where it was)
    spread(C, taken, 1, -870, -640, 95).forEach((c) => add({ id: 'drones1', kind: 'drones', x: c[0], z: c[1] }));
    spread(C, taken, 1, 700, 250, 95).forEach((c) => add({ id: 'drones2', kind: 'drones', x: c[0], z: c[1] }));
    SHOPS.filter(S => S.kind === 'drones').forEach((S) => {
        const n = S.id === 'drones1' ? ['Aéro Détroit', 'أيرو المضيق', ['#0d6e66', '#084a45']] : ['Pixel RC', 'بيكسل', ['#4a2a8a', '#321b60']];
        S.name = { nm: n[0], ar: n[1], big: n[0].toUpperCase(), small: 'DRONES · MODÉLISME  ·  ' + n[1], bg: n[2], ink: '#eafff9' };
        S.tpl = 'hobby'; S.seed = S.id === 'drones1' ? 1301 : 1302; S.pal = plainPal(S.id === 'drones1' ? 6 : 9, S.id === 'drones1' ? 172 : 262);
        S.open = 9 * 60; S.close = 22 * 60; S.music = 'cafe_1'; S.crowd = 0.8;
    });
    // ---- settings for every place
    const clubL = SHOPS.filter(S => S.kind === 'club' || S.id === 'phare');
    const clubOffers = chain(MENU.club.map(m => m[0]), clubL.length, 3, 41);
    clubL.forEach((S, i) => {
        S.tpl = 'club'; S.seed = 100 + i; S.pal = S.id === 'phare' ? PHARE_PAL : clubPal(i);
        S.name = S.id === 'phare' ? { big: 'LE PHARE', small: 'CLUB · LOUNGE  ·  نادي لو فار', bg: ['#0b1626', '#060c16'], ink: '#5fe3d6' }
            : { nm: cap(CLUB_NAMES[(i - 1) % CLUB_NAMES.length][0]), ar: CLUB_NAMES[(i - 1) % CLUB_NAMES.length][1], big: CLUB_NAMES[(i - 1) % CLUB_NAMES.length][0], small: 'CLUB · DANCING  ·  نادي ' + CLUB_NAMES[(i - 1) % CLUB_NAMES.length][1], bg: rgb2(S.pal.wall, 0.8), ink: rgb2(S.pal.n1, 1)[0] };
        S.music = i % 2 ? 'club_6' : 'club_1';   // (0.16.34, owner: two tracks for the clubs, two for the cafés: a smaller download)
        S.offer = clubOffers[i]; S.crowd = S.id === 'phare' ? 1 : 0.6 + rng(7 + i)() * 0.4; S.open = 20 * 60; S.close = 5 * 60;
    });
    const cafeL = SHOPS.filter(S => S.kind === 'biz' && S.id !== 'phare');
    const cafeOffers = chain(MENU.cafe.map(m => m[0]), cafeL.length, 3, 77);
    const OLD = { zarqa: { big: 'CAFÉ ZARQA', small: 'THÉ · CAFÉ · PANORAMA  ·  مقهى الزرقاء', bg: ['#1d5fa6', '#154a84'], ink: '#f6f1e4' }, nejma: { big: 'CAFÉ NEJMA', small: 'CAFÉ · PÂTISSERIE  ·  مقهى النجمة', bg: ['#efe3c4', '#ddcca2'], ink: '#1f4a35' } };
    cafeL.forEach((S, i) => {
        S.tpl = 'cafe'; S.seed = 300 + i; S.pal = cafePal(i);
        const n = CAFE_NAMES[(i - 2 + CAFE_NAMES.length) % CAFE_NAMES.length];
        S.name = OLD[S.id] || { nm: cap(n[0]), ar: n[1], big: 'CAFÉ ' + n[0], small: CAFE_SMALL[i % CAFE_SMALL.length] + '  ·  مقهى ' + n[1], bg: rgb2(S.pal.accent, 0.9), ink: '#f6f1e4' };
        S.music = i % 2 ? 'cafe_2' : 'cafe_1'; S.offer = cafeOffers[i]; S.crowd = 0.6 + rng(17 + i)() * 0.4; S.open = 6 * 60; S.close = 24 * 60;
    });
    const gunL = SHOPS.filter(S => S.kind === 'guns'), all = GUN_PRODUCTS.map((_, j) => j);
    const gunOffers = chain(all, gunL.length, 6, 5, all);              // (Hakim: everything, as the story knows him)
    gunL.forEach((S, i) => {
        S.tpl = 'guns'; S.seed = 500 + i; S.pal = plainPal(i, 150);
        const nm = S.name0 || 'HAKIM';
        S.name = { nm: cap(nm), ar: nm === 'HAKIM' ? 'حكيم' : 'إدريس', big: nm, small: 'QUINCAILLERIE  ·  خردوات ' + (nm === 'HAKIM' ? 'حكيم' : 'إدريس'), bg: i ? ['#3a1c0e', '#2a1408'] : ['#0e3a2c', '#0a2a20'], ink: '#e9c56a' };
        S.offer = gunOffers[i].reduce((o, j) => o.concat(GUN_PRODUCTS[j]), []); S.open = 0; S.close = 24 * 60;
    });
    const colL = SHOPS.filter(S => S.kind === 'courier'), colOffers = chain(['parcel', 'express', 'fragile'], colL.length, 1, 13, ['parcel']);
    colL.forEach((S, i) => { S.tpl = 'office'; S.seed = 600 + i; S.pal = plainPal(i, 45); S.name = { big: 'COLIS RAPIDE', small: 'LIVRAISON EXPRESS  ·  توصيل سريع', bg: ['#e7b928', '#c99a12'], ink: '#14110a' }; S.offer = colOffers[i]; S.open = 7 * 60; S.close = 22 * 60; });
    SHOPS.filter(S => S.kind === 'fight').forEach((S, i) => {           // the fight halls: each its colours, its five fighters, harder and better paid one after the other
        S.tpl = 'fight'; S.seed = 900 + i; S.pal = fightPal(i); S.music = 'fight_1'; S.open = 20 * 60; S.close = 4 * 60; S.crowd = 0.65 + rng(91 + i)() * 0.35;
        S.lvl = i; S.mult = 1 + i * 0.035;
        const n = i ? FIGHT_NAMES[(i - 1) % FIGHT_NAMES.length] : ['LE HANGAR', 'الحظيرة'];
        S.name = { nm: cap(n[0]), ar: n[1], big: n[0], small: 'FIGHT CLUB  ·  نادي القتال ' + n[1], bg: ['#1a1a1c', '#0c0c0e'], ink: rgb2(S.pal.n1, 1)[0] };
        const R = rng(4001 + i * 31), used = {}; S.roster = [];
        while (S.roster.length < 5) { const f = Math.floor(R() * FIRST.length), k = Math.floor(R() * NICKS_N); if (used['f' + f] || used['n' + k]) continue; used['f' + f] = used['n' + k] = 1; S.roster.push([f, k]); }
    });
    const boutL = SHOPS.filter(S => S.kind === 'clothes');               // (0.16.27) the clothes shops: each its chain's colours, its range, its prices
    const cuts = CUTS.map(c => c.id), boutOffers = chain(cuts, boutL.length, 24, 271);
    boutL.forEach((S, i) => {
        const R = rng(1601 + i * 43), n = BOUT_NAMES[i % BOUT_NAMES.length], h = (i % BOUT_NAMES.length) * 31 % 360;
        S.tpl = 'boutique'; S.seed = 1000 + i; S.pal = { wall: hsl(35 + R() * 20, 0.12, 0.86 + R() * 0.06), floor: R() < 0.5 ? hsl(30, 0.3, 0.55) : hsl(40, 0.06, 0.8), accent: hsl(h, 0.6, 0.38),
            wood: hsl(28, 0.4, 0.42), dwood: hsl(22, 0.35, 0.2), seat: hsl(h, 0.4, 0.3), tiles: [hsl(h, 0.5, 0.4), hsl(40, 0.1, 0.9), hsl((h + 30) % 360, 0.4, 0.5)] };
        S.name = { nm: cap(n[0]), ar: n[1], big: n[0], small: n[2] + '  ·  ' + n[1], bg: rgb2(S.pal.accent, 1), ink: '#f8f4ec' };
        S.offer = boutOffers[i].concat(CUTS.filter(c => c.cat >= 4).map(c => c.id).filter(id => !boutOffers[i].includes(id)));   // (hats, glasses, watches, cases: everywhere)
        if (/DJELLABA/.test(n[2])) for (const id of ['djellaba', 'djhood']) if (!S.offer.includes(id)) S.offer.push(id);
        S.mult = 0.85 + R() * 0.4; S.open = 9 * 60; S.close = 23 * 60; S.music = i % 2 ? 'cafe_2' : 'cafe_1'; S.crowd = 0.6 + R() * 0.4;
    });
    SHOPS.filter(S => S.kind === 'safe').forEach((S, i) => { S.tpl = 'flat'; S.seed = 700 + i; S.pal = plainPal(i + 3); S.name = { big: S.id === 'home' ? 'ILYAS' : 'RUE DE FÈS', small: '', bg: ['#203040', '#101820'], ink: '#e8e0d0' }; S.open = 0; S.close = 24 * 60; });
    SHOPS.filter(S => S.kind === 'respray').forEach((S, i) => {
        const blue = !!(S.id === 'atlas' || i % 2); S.open = 0; S.close = 24 * 60;   // (0.32.0: no room: driven into, src/sim/bay.js)
        const nm = 'Garage ' + (S.id === 'benimakada' ? 'Beni Makada' : S.id[0].toUpperCase() + S.id.slice(1)), AR = { mourad: 'مرآب مراد', atlas: 'مرآب أطلس', iberia: 'مرآب إيبيريا', marchan: 'مرآب مرشان', souani: 'مرآب السواني', benimakada: 'مرآب بني مكادة', malabata: 'مرآب ملاباطا' };
        S.name = { nm, ar: AR[S.id], big: nm.toUpperCase(), small: 'CARROSSERIE · PEINTURE  ·  ' + AR[S.id], bg: blue ? ['#1f4a8e', '#153466'] : ['#8e1f1a', '#661511'], ink: '#fff4e2' };
    });
}
function cap(s) { return s.toLowerCase().replace(/(^|[ '])(\S)/g, (m, a, b) => a + b.toUpperCase()); }
function rgb2(c, k) { const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0'); return ['#' + f(c[0]) + f(c[1]) + f(c[2]), '#' + f(c[0] * 0.75) + f(c[1] * 0.75) + f(c[2] * 0.75)]; }
// open now? (m: the minute of the day)
export function isOpen(S, m) { if (ageHidden(S)) return false; if (S.open === undefined) return true;   // (0.13.0: no night club for children)
    return S.open < S.close ? m >= S.open && m < S.close : m >= S.open || m < S.close; }
