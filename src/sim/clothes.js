import { dressUniform, hatColOf } from './uniforms.js';   // (0.42.0)
// His clothes (0.16.27, owner 2026-12-03: "add clothes shops where I can buy and try clothes, ~30 in the city; jeans, shirts,
// shorts, sleeved tops... all types and colours; glasses, hats, all types; watches and phone cases"). The catalogue, what he owns,
// what he wears, and how it is put on him: the garments are drawn by the people's shaders (src/engine/shaders.js PEOPLE_VS / FS:
// the colours, the sleeves, the shorts, the djellaba, and the garment's kind in the scarf's fourth byte = 16 + top + 8 x bottom,
// its second colour in the scarf's colour); the hats, the glasses and the watch are small meshes on his head / left wrist
// (src/world/weapons.js accPose, drawn with the cars' shader); the phone case is the colour of his phone's back.
// Saved with the game (src/sim/save.js 'cl'). Nothing here runs per frame.

// ---------------------------------------------------------------- colours (0..1) and their names (t.cl_c[key])
export const COL = {
    white: [0.93, 0.93, 0.91], black: [0.08, 0.08, 0.09], grey: [0.45, 0.46, 0.48], charcoal: [0.2, 0.2, 0.22], navy: [0.12, 0.16, 0.3],
    blue: [0.2, 0.36, 0.66], sky: [0.55, 0.7, 0.86], red: [0.66, 0.1, 0.12], burgundy: [0.4, 0.08, 0.12], green: [0.12, 0.42, 0.24],
    olive: [0.36, 0.38, 0.22], beige: [0.74, 0.66, 0.5], brown: [0.36, 0.24, 0.15], tan: [0.62, 0.44, 0.28], yellow: [0.92, 0.76, 0.2],
    orange: [0.9, 0.45, 0.12], pink: [0.9, 0.6, 0.68], purple: [0.4, 0.25, 0.55], cream: [0.88, 0.84, 0.74], ddenim: [0.16, 0.24, 0.42],
    denim: [0.28, 0.39, 0.58], ldenim: [0.45, 0.56, 0.72], gold: [0.85, 0.66, 0.25], silver: [0.75, 0.76, 0.78], teal: [0.1, 0.45, 0.48]
};
// ---------------------------------------------------------------- the kinds (cuts). cat: 0 tops, 1 bottoms, 2 shoes, 3 traditional,
// 4 hats, 5 glasses, 6 watches, 7 phone cases. t / b: the shader's kind; long: long sleeves; shorts; robe; hood; acc: the mesh
// (src/world/weapons.js ACC); sec: its second colour (a colour key, or 'auto': white on dark, navy on light)
export const CUTS = [
    { id: 'tee', cat: 0, t: 0, price: 150, cols: ['white', 'black', 'grey', 'navy', 'red', 'olive', 'sky', 'yellow', 'burgundy', 'green', 'pink', 'orange'] },
    { id: 'stripe', cat: 0, t: 3, price: 190, sec: 'auto', cols: ['navy', 'black', 'red', 'green', 'grey', 'white'] },
    { id: 'polo', cat: 0, t: 2, price: 260, sec: 'white', cols: ['white', 'navy', 'black', 'green', 'red', 'sky', 'beige'] },
    { id: 'shirts', cat: 0, t: 1, price: 280, sec: 'white', cols: ['white', 'sky', 'pink', 'beige', 'olive', 'black'] },
    { id: 'long', cat: 0, t: 0, long: 1, price: 220, cols: ['black', 'white', 'grey', 'navy', 'charcoal', 'beige', 'brown', 'olive', 'burgundy'] },
    { id: 'shirt', cat: 0, t: 1, long: 1, price: 340, sec: 'white', cols: ['white', 'sky', 'blue', 'black', 'navy', 'pink', 'burgundy', 'olive', 'denim'] },
    { id: 'hoodie', cat: 0, t: 4, long: 1, price: 420, sec: 'white', cols: ['black', 'grey', 'navy', 'charcoal', 'burgundy', 'olive', 'cream', 'red', 'teal'] },
    { id: 'jacket', cat: 0, t: 5, long: 1, price: 890, sec: 'auto', cols: ['black', 'brown', 'tan', 'navy', 'olive', 'charcoal', 'ddenim'] },
    { id: 'track', cat: 0, t: 6, long: 1, price: 380, sec: 'white', cols: ['black', 'navy', 'red', 'green', 'grey', 'blue'] },
    { id: 'jeans', cat: 1, b: 1, price: 420, cols: ['ddenim', 'denim', 'ldenim', 'black', 'grey', 'white'] },
    { id: 'chinos', cat: 1, b: 0, price: 360, cols: ['beige', 'black', 'grey', 'olive', 'navy', 'brown', 'white'] },
    { id: 'joggers', cat: 1, b: 2, price: 300, sec: 'white', cols: ['black', 'grey', 'navy', 'charcoal', 'olive'] },
    { id: 'cargo', cat: 1, b: 3, price: 390, cols: ['olive', 'beige', 'black', 'charcoal', 'tan'] },
    { id: 'shorts', cat: 1, b: 0, shorts: 1, price: 220, cols: ['beige', 'navy', 'black', 'olive', 'grey', 'white', 'red'] },
    { id: 'dshorts', cat: 1, b: 1, shorts: 1, price: 260, cols: ['denim', 'ldenim', 'ddenim', 'black'] },
    { id: 'cshorts', cat: 1, b: 3, shorts: 1, price: 280, cols: ['olive', 'beige', 'black', 'tan'] },
    { id: 'sneakers', cat: 2, price: 650, cols: ['white', 'black', 'grey', 'red', 'navy', 'beige'] },
    { id: 'runners', cat: 2, price: 820, cols: ['blue', 'orange', 'green', 'pink', 'yellow', 'charcoal'] },
    { id: 'leather', cat: 2, price: 890, cols: ['brown', 'black', 'tan'] },
    { id: 'djellaba', cat: 3, robe: 1, price: 1400, cols: ['cream', 'brown', 'grey', 'white', 'navy', 'charcoal', 'beige'] },
    { id: 'djhood', cat: 3, robe: 1, hood: 1, price: 1500, cols: ['brown', 'grey', 'cream', 'charcoal'] },
    { id: 'cap', cat: 4, acc: 0, price: 180, cols: ['black', 'white', 'navy', 'red', 'beige', 'olive', 'green'] },
    { id: 'beanie', cat: 4, acc: 1, price: 150, cols: ['black', 'grey', 'navy', 'burgundy', 'olive', 'orange', 'cream'] },
    { id: 'bucket', cat: 4, acc: 2, price: 220, cols: ['beige', 'black', 'olive', 'white', 'denim'] },
    { id: 'fedora', cat: 4, acc: 3, price: 480, cols: ['black', 'brown', 'grey', 'beige', 'navy'] },
    { id: 'sun', cat: 5, acc: 4, price: 350, cols: ['black', 'tan', 'white', 'red'] },
    { id: 'aviator', cat: 5, acc: 5, price: 690, cols: ['gold', 'silver', 'black'] },
    { id: 'specs', cat: 5, acc: 6, price: 420, cols: ['black', 'brown', 'silver', 'navy'] },
    { id: 'wsport', cat: 6, acc: 7, price: 450, cols: ['black', 'blue', 'red', 'olive', 'white'] },
    { id: 'wsteel', cat: 6, acc: 7, price: 1900, cols: ['silver', 'black'] },
    { id: 'wgold', cat: 6, acc: 7, price: 5200, cols: ['gold'] },
    { id: 'wleather', cat: 6, acc: 7, price: 1200, cols: ['brown', 'black', 'tan'] },
    { id: 'case', cat: 7, price: 120, cols: ['black', 'white', 'red', 'navy', 'pink', 'green', 'purple', 'yellow', 'teal', 'gold'] }
];
export const CATS = ['tops', 'bottoms', 'shoes', 'trad', 'hats', 'glasses', 'watches', 'cases'];
const CUT = {}; CUTS.forEach(c => { CUT[c.id] = c; });
export function cutOf(id) { return CUT[id.slice(0, id.indexOf('.'))]; }
export function colOf(id) { return id.slice(id.indexOf('.') + 1); }
export function priceOf(id, S) { const c = cutOf(id); return c ? Math.round(c.price * (S && S.mult || 1) / 10) * 10 : 0; }
function secOf(c, col) {
    if (!c.sec) return null;
    if (c.sec !== 'auto') return COL[c.sec];
    const v = COL[col], l = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11; return l < 0.35 ? COL.white : COL.navy;
}
// what a shop sells: its cuts (S.offer, src/sim/places.js), every colour of each, in the catalogue's order, by category
export function itemsOf(S, cat) {
    const out = [];
    for (const c of CUTS) if (c.cat === cat && (!S || !S.offer || S.offer.includes(c.id))) for (const k of c.cols) out.push(c.id + '.' + k);
    return out;
}
// ---------------------------------------------------------------- what he owns and wears. wear: one per category ('' none; the
// traditional robe goes over the top and the bottoms: wearing it takes them off, and back)
export const DEFAULT = { tops: 'long.charcoal', bottoms: 'jeans.ddenim', shoes: 'sneakers.white', trad: '', hats: '', glasses: '', watches: '', cases: 'case.black' };
export const clo = { own: {}, wear: Object.assign({}, DEFAULT), ver: 0, uni: -1 };   // uni (0.42.0): the police unit whose uniform he wears over them (-1 none)
export function resetClothes() { clo.own = {}; for (const k in DEFAULT) if (DEFAULT[k]) clo.own[DEFAULT[k]] = 1; clo.wear = Object.assign({}, DEFAULT); clo.ver++; }
resetClothes();
export function clothesSave() { return { o: Object.keys(clo.own), w: CATS.map(k => clo.wear[k] || '') }; }
export function clothesLoad(v) {
    resetClothes();
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v.o)) for (const id of v.o) if (typeof id === 'string' && cutOf(id)) clo.own[id] = 1;
    if (Array.isArray(v.w)) CATS.forEach((k, i) => { const id = v.w[i]; if (id === '' || (typeof id === 'string' && clo.own[id] && cutOf(id) && cutOf(id).cat === i)) clo.wear[k] = id; });
    clo.ver++;
}
// put an outfit on P (his person): w = { tops, bottoms, ... } (the worn one, or one being tried on). His face stays: the skin, the
// beard, the hair's colour; under a hat no hair shows (it would come through the crown)
const BASE = { hair: 1, beard: 8 };
export const look = { acc: [-1, -1, -1], accCol: [null, null, null], caseCol: [0.08, 0.08, 0.09], ver: 0 };   // acc: hat, glasses, watch (mesh index, -1 none)
function put(col, k, rgb, a) { col[k * 4] = Math.round(rgb[0] * 255); col[k * 4 + 1] = Math.round(rgb[1] * 255); col[k * 4 + 2] = Math.round(rgb[2] * 255); if (a !== undefined) col[k * 4 + 3] = a; }
export function applyOutfit(P, w) {
    if (!P) return;
    const own = !w || w === clo.wear;
    w = w || clo.wear; const c = P.col;
    const top = w.tops && cutOf(w.tops), bot = w.bottoms && cutOf(w.bottoms), robe = w.trad && cutOf(w.trad);
    const hat = w.hats && cutOf(w.hats);
    if (robe) {
        const rc = COL[colOf(w.trad)];
        put(c, 1, rc, BASE.beard | 16 | 64 | 1 | (robe.hood ? 32 : 0)); put(c, 2, rc, hat ? 0 : BASE.hair); c[23] = 0;
    } else {
        const tc = top ? COL[colOf(w.tops)] : COL.white, bc = bot ? COL[colOf(w.bottoms)] : COL.ddenim;
        put(c, 1, tc, BASE.beard | (top && top.long ? 1 : 0) | (bot && bot.shorts ? 2 : 0));
        put(c, 2, bc, hat ? 0 : BASE.hair);
        const sec = (top && secOf(top, colOf(w.tops))) || (bot && secOf(bot, colOf(w.bottoms))) || COL.white;
        put(c, 5, sec); c[23] = 16 + (top ? top.t || 0 : 0) + 8 * (bot ? bot.b || 0 : 0);
    }
    put(c, 3, w.shoes ? COL[colOf(w.shoes)] : COL.white);
    const A = look.acc, AC = look.accCol;
    for (let i = 0; i < 3; i++) { const id = w[['hats', 'glasses', 'watches'][i]], q = id && cutOf(id); A[i] = q ? q.acc : -1; AC[i] = q ? COL[colOf(id)] : null; }
    look.watch = w.watches ? cutOf(w.watches).id : '';
    if (own && clo.uni >= 0) { A[0] = dressUniform(c, clo.uni, BASE.beard, c[15]); AC[0] = hatColOf(clo.uni); A[1] = -1; }   // (0.42.0 the police career: his unit's uniform)
    const cc = w.cases ? COL[colOf(w.cases)] : COL.black; look.caseCol[0] = cc[0]; look.caseCol[1] = cc[1]; look.caseCol[2] = cc[2];
    try { document.documentElement.style.setProperty('--phcase', 'rgb(' + Math.round(cc[0] * 255) + ',' + Math.round(cc[1] * 255) + ',' + Math.round(cc[2] * 255) + ')'); } catch (e) { }   // (the phone in first person: src/ui/phone.js)
    look.ver++;
}
// a shop's screen: buy (money taken by the caller) and wear; wear what he owns
export function wearItem(id) {
    const q = cutOf(id); if (!q) return;
    const k = CATS[q.cat];
    clo.wear[k] = clo.wear[k] === id && q.cat >= 3 ? '' : id;           // (a hat, glasses, a watch, the robe: again takes it off)
    if (q.cat === 3 && clo.wear.trad) { }                                // (the robe over the rest: they stay chosen underneath)
    else if (q.cat <= 1 && clo.wear.trad) clo.wear.trad = '';             // (a top or trousers: the robe comes off)
    clo.ver++;
}
export function tryOn(id) {                                            // the outfit with this one item put on (not kept)
    const w = Object.assign({}, clo.wear), q = cutOf(id); if (!q) return w;
    const k = CATS[q.cat]; w[k] = id; if (q.cat <= 1) w.trad = '';
    return w;
}
