// The map icons (0.16.22, owner: "the icons must be clear and easy to recognise, each type its own colour; on the minimap and on
// the city map I choose which to show"). One badge per kind of place: a coloured disc with a dark rim and a white glyph drawn
// in paths (no font, no image), the same on the minimap, the city map and the legend. Which kinds show on which map:
// mapShow (bits: 1 the minimap, 2 the city map), saved with the HUD's options (src/ui/theme.js hudOpt.mapi).
import { hudOpt } from './theme.js';

// [id, colour, the text key of its name]
export const MAP_CATS = [
    ['home', '#2fbf5f', 'mi_home'],          // safehouses
    ['guns', '#e2433a', 'mi_guns'],          // gun dealers
    ['respray', '#3b82f6', 'mi_respray'],    // respray garages
    ['club', '#e0479e', 'mi_club'],          // night clubs
    ['cafe', '#b9783a', 'mi_cafe'],          // cafés (his businesses get a $ badge)
    ['fight', '#8b5cf6', 'mi_fight'],        // fight halls
    ['race', '#f1f1ef', 'mi_race'],          // street races
    ['courier', '#f59e0b', 'mi_courier'],    // couriers
    ['mission', '#facc15', 'mi_mission'],    // the next story mission
    ['clothes', '#22c3e6', 'mi_clothes'],    // clothes shops (0.16.27)
    ['drones', '#0d9488', 'mi_drones'],      // drone shops (0.36.0)
    ['parking', '#1d5fd1', 'mi_parking'],    // car parks (0.39.0)
    ['garage', '#3f7d58', 'mi_garage'],      // his garages, to buy (0.39.0)
    ['circuit', '#f97316', 'mi_circuit'],     // the drone circuits (0.39.3): the parks' quadcopter courses, the avenues' plane courses
    ['station', '#1e4fd8', 'mi_station'],    // (0.40.0) the police station (the police career only)
    ['fuel', '#f08a1c', 'mi_fuel'],          // (0.58.0) the fuel stations
    ['bus', '#2bb3ea', 'mi_bus']             // (0.58.0) the bus station (intercity coaches)
];
export const CAT_N = MAP_CATS.length;
const IDX = {}; MAP_CATS.forEach((c, i) => { IDX[c[0]] = i; });
export function catIndex(id) { return IDX[id] != null ? IDX[id] : -1; }
// the kind of a place (src/sim/shops.js SHOPS)
export function catOf(S) {
    if (S.kind === 'safe') return 0; if (S.kind === 'guns') return 1; if (S.kind === 'respray') return 2;
    if (S.kind === 'club' || S.id === 'phare') return 3; if (S.kind === 'biz') return 4; if (S.kind === 'fight') return 5;
    if (S.kind === 'race') return 6; if (S.kind === 'courier') return 7; if (S.kind === 'clothes') return 9; if (S.kind === 'drones') return 10; if (S.kind === 'parking') return 11; if (S.kind === 'garage') return 12; if (S.kind === 'station') return 14; if (S.kind === 'fuel') return 15; if (S.kind === 'bus') return 16; return -1;
}
// shown on the minimap (map 1) / the city map (map 2)?
// (0.58.0: two bits a kind in a 32-bit number: kinds 0-14 in mapi, from 15 on in mapj)
export function mapShow(cat, map) { if (cat < 0) return false; return !!(mapState(cat) & map); }
// what a kind's row shows in Settings: 3 both, 1 minimap only, 2 city map only, 0 off
export function mapState(cat) { return cat >= 15 ? (hudOpt.mapj >> ((cat - 15) * 2)) & 3 : (hudOpt.mapi >> (cat * 2)) & 3; }
export function setMapState(cat, s) {
    if (cat >= 15) { const b = (cat - 15) * 2; hudOpt.mapj = (hudOpt.mapj & ~(3 << b)) | ((s & 3) << b); return; }
    hudOpt.mapi = (hudOpt.mapi & ~(3 << (cat * 2))) | ((s & 3) << (cat * 2));
}
export function toggleMap(cat, map) { setMapState(cat, mapState(cat) ^ map); }

// the badge: a disc of radius r at (x, y), its glyph; own: his (a small $ on the rim)
export function mapIcon(c, cat, x, y, r, own) {
    const col = MAP_CATS[cat][1];
    c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = col; c.fill();
    c.lineWidth = Math.max(1.5, r * 0.2); c.strokeStyle = '#05080e'; c.stroke();
    const ink = cat === 6 ? '#111318' : '#ffffff', u = r * 0.62;
    c.save(); c.translate(x, y); c.fillStyle = ink; c.strokeStyle = ink; c.lineCap = 'round'; c.lineJoin = 'round';
    GLYPH[cat](c, u);
    c.restore();
    if (own) {
        const bx = x + r * 0.72, by = y - r * 0.72, br = r * 0.42;
        c.beginPath(); c.arc(bx, by, br, 0, 6.2832); c.fillStyle = '#1fc7a6'; c.fill(); c.lineWidth = Math.max(1, r * 0.12); c.strokeStyle = '#05080e'; c.stroke();
        c.fillStyle = '#05080e'; c.font = '800 ' + Math.round(br * 1.6) + 'px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', bx, by + br * 0.08);
    }
}
function rr(c, x, y, w, h, k) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w - k, y); c.quadraticCurveTo(x + w, y, x + w, y + k); c.lineTo(x + w, y + h - k); c.quadraticCurveTo(x + w, y + h, x + w - k, y + h); c.lineTo(x + k, y + h); c.quadraticCurveTo(x, y + h, x, y + h - k); c.lineTo(x, y + k); c.quadraticCurveTo(x, y, x + k, y); c.closePath(); }
// each glyph in a box of about -u..u
const GLYPH = [
    (c, u) => {                                                     // a house
        c.beginPath(); c.moveTo(-u, -0.05 * u); c.lineTo(0, -u); c.lineTo(u, -0.05 * u); c.closePath(); c.fill();
        c.fillRect(-0.68 * u, -0.1 * u, 1.36 * u, 0.95 * u);
        c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(-0.2 * u, 0.3 * u, 0.4 * u, 0.56 * u); c.restore();
    },
    (c, u) => {                                                     // a pistol
        rr(c, -0.95 * u, -0.55 * u, 1.85 * u, 0.42 * u, 0.08 * u); c.fill();
        c.beginPath(); c.moveTo(0.15 * u, -0.2 * u); c.lineTo(0.75 * u, -0.2 * u); c.lineTo(0.95 * u, 0.85 * u); c.lineTo(0.4 * u, 0.85 * u); c.closePath(); c.fill();
        c.lineWidth = 0.14 * u; c.beginPath(); c.arc(0.05 * u, 0.05 * u, 0.22 * u, 0.2, 3.0); c.stroke();
    },
    (c, u) => {                                                     // a spray can and its mist
        rr(c, -0.55 * u, -0.35 * u, 0.7 * u, 1.25 * u, 0.15 * u); c.fill();
        c.fillRect(-0.35 * u, -0.62 * u, 0.3 * u, 0.3 * u);
        for (const [dx, dy] of [[0.45, -0.75], [0.75, -0.5], [0.6, -0.95], [0.95, -0.8]]) { c.beginPath(); c.arc(dx * u, dy * u, 0.1 * u, 0, 6.2832); c.fill(); }
    },
    (c, u) => {                                                     // a double note
        c.beginPath(); c.ellipse(-0.45 * u, 0.6 * u, 0.3 * u, 0.22 * u, -0.4, 0, 6.2832); c.fill();
        c.beginPath(); c.ellipse(0.55 * u, 0.4 * u, 0.3 * u, 0.22 * u, -0.4, 0, 6.2832); c.fill();
        c.lineWidth = 0.16 * u; c.beginPath(); c.moveTo(-0.2 * u, 0.55 * u); c.lineTo(-0.2 * u, -0.75 * u); c.lineTo(0.8 * u, -0.95 * u); c.lineTo(0.8 * u, 0.35 * u); c.stroke();
        c.lineWidth = 0.26 * u; c.beginPath(); c.moveTo(-0.2 * u, -0.62 * u); c.lineTo(0.8 * u, -0.82 * u); c.stroke();
    },
    (c, u) => {                                                     // a cup and its steam
        c.beginPath(); c.moveTo(-0.75 * u, -0.1 * u); c.lineTo(0.45 * u, -0.1 * u); c.lineTo(0.35 * u, 0.6 * u); c.quadraticCurveTo(-0.15 * u, 0.85 * u, -0.65 * u, 0.6 * u); c.closePath(); c.fill();
        c.lineWidth = 0.15 * u; c.beginPath(); c.arc(0.55 * u, 0.22 * u, 0.22 * u, -1.4, 1.4); c.stroke();
        c.lineWidth = 0.12 * u; c.beginPath(); c.moveTo(-0.35 * u, -0.3 * u); c.quadraticCurveTo(-0.55 * u, -0.6 * u, -0.3 * u, -0.9 * u); c.moveTo(0.05 * u, -0.3 * u); c.quadraticCurveTo(-0.15 * u, -0.6 * u, 0.1 * u, -0.9 * u); c.stroke();
    },
    (c, u) => {                                                     // a boxing glove
        rr(c, -0.7 * u, -0.85 * u, 1.35 * u, 1.15 * u, 0.5 * u); c.fill();
        c.beginPath(); c.ellipse(-0.75 * u, -0.05 * u, 0.28 * u, 0.4 * u, 0.3, 0, 6.2832); c.fill();
        c.fillRect(-0.5 * u, 0.42 * u, 1 * u, 0.45 * u);
    },
    (c, u) => {                                                     // a chequered flag
        c.lineWidth = 0.16 * u; c.beginPath(); c.moveTo(-0.75 * u, -0.95 * u); c.lineTo(-0.75 * u, 0.95 * u); c.stroke();
        const s = 0.36 * u; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) c.fillRect(-0.67 * u + i * s, -0.92 * u + j * s, s, s);
        c.lineWidth = 0.08 * u; c.strokeRect(-0.67 * u, -0.92 * u, 4 * s, 3 * s);
    },
    (c, u) => {                                                     // a parcel
        c.beginPath(); c.moveTo(0, -0.95 * u); c.lineTo(0.85 * u, -0.5 * u); c.lineTo(0.85 * u, 0.5 * u); c.lineTo(0, 0.95 * u); c.lineTo(-0.85 * u, 0.5 * u); c.lineTo(-0.85 * u, -0.5 * u); c.closePath(); c.fill();
        c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 0.13 * u;
        c.beginPath(); c.moveTo(-0.85 * u, -0.5 * u); c.lineTo(0, -0.05 * u); c.lineTo(0.85 * u, -0.5 * u); c.moveTo(0, -0.05 * u); c.lineTo(0, 0.95 * u); c.stroke(); c.restore();
    },
    (c, u) => {                                                     // a star
        c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? 0.42 * u : u; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } c.closePath();
        c.fillStyle = '#05080e'; c.fill();
    },
    (c, u) => {                                                     // a T-shirt (the clothes shops, 0.16.27)
        c.beginPath(); c.moveTo(-0.32 * u, -0.85 * u); c.lineTo(-0.95 * u, -0.5 * u); c.lineTo(-0.7 * u, 0.0); c.lineTo(-0.48 * u, -0.12 * u); c.lineTo(-0.48 * u, 0.85 * u);
        c.lineTo(0.48 * u, 0.85 * u); c.lineTo(0.48 * u, -0.12 * u); c.lineTo(0.7 * u, 0.0); c.lineTo(0.95 * u, -0.5 * u); c.lineTo(0.32 * u, -0.85 * u); c.quadraticCurveTo(0, -0.55 * u, -0.32 * u, -0.85 * u); c.closePath(); c.fill();
    },
    (c, u) => {                                                     // a quadcopter seen from above (the drone shops, 0.36.0)
        c.lineWidth = 0.2 * u; c.beginPath(); c.moveTo(-0.62 * u, -0.62 * u); c.lineTo(0.62 * u, 0.62 * u); c.moveTo(0.62 * u, -0.62 * u); c.lineTo(-0.62 * u, 0.62 * u); c.stroke();
        c.lineWidth = 0.14 * u; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc((i & 1 ? 0.62 : -0.62) * u, (i & 2 ? 0.62 : -0.62) * u, 0.32 * u, 0, 6.2832); c.stroke(); }
        c.beginPath(); c.arc(0, 0, 0.26 * u, 0, 6.2832); c.fill();
    },
    (c, u) => {                                                     // (0.39.0) a P: the car parks
        c.lineWidth = u * 0.36; c.beginPath(); c.moveTo(-0.42 * u, 0.9 * u); c.lineTo(-0.42 * u, -0.85 * u); c.lineTo(0.12 * u, -0.85 * u);
        c.arc(0.12 * u, -0.33 * u, 0.52 * u, -1.5708, 1.5708); c.lineTo(-0.42 * u, 0.19 * u); c.stroke();
    },
    (c, u) => {                                                     // (0.39.0) a garage: a roof over a roller door
        c.beginPath(); c.moveTo(-u, -0.25 * u); c.lineTo(0, -u); c.lineTo(u, -0.25 * u); c.closePath(); c.fill();
        for (let k = 0; k < 4; k++) c.fillRect(-0.68 * u, -0.12 * u + k * 0.27 * u, 1.36 * u, 0.17 * u);
    },
    (c, u) => {                                                     // (0.39.3) a drone circuit: a gate ring and the way through it
        c.lineWidth = 0.2 * u; c.beginPath(); c.arc(0, 0.05 * u, 0.72 * u, 0, 6.2832); c.stroke();
        c.beginPath(); c.moveTo(0, -1.0 * u); c.lineTo(0.42 * u, -0.45 * u); c.lineTo(0.15 * u, -0.45 * u); c.lineTo(0.15 * u, 0.9 * u); c.lineTo(-0.15 * u, 0.9 * u); c.lineTo(-0.15 * u, -0.45 * u); c.lineTo(-0.42 * u, -0.45 * u); c.closePath(); c.fill();
    },
    (c, u) => {                                                     // (0.40.0) a police shield with a star
        c.beginPath(); c.moveTo(0, -u); c.lineTo(0.82 * u, -0.66 * u); c.lineTo(0.72 * u, 0.2 * u); c.quadraticCurveTo(0.5 * u, 0.8 * u, 0, u); c.quadraticCurveTo(-0.5 * u, 0.8 * u, -0.72 * u, 0.2 * u); c.lineTo(-0.82 * u, -0.66 * u); c.closePath(); c.fill();
        c.fillStyle = '#1e4fd8'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 0.2 * u : 0.46 * u; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr - 0.05 * u); } c.closePath(); c.fill();
    },
    (c, u) => {                                                     // (0.58.0) a fuel pump and its hose
        c.fillRect(-0.72 * u, -0.85 * u, 0.9 * u, 1.75 * u);
        c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(-0.55 * u, -0.68 * u, 0.56 * u, 0.42 * u); c.restore();
        c.lineWidth = 0.16 * u; c.beginPath(); c.moveTo(0.18 * u, -0.45 * u); c.lineTo(0.55 * u, -0.45 * u); c.lineTo(0.72 * u, -0.2 * u); c.lineTo(0.72 * u, 0.5 * u); c.stroke();
    },
    (c, u) => {                                                     // (0.58.0) a coach seen from the front
        c.fillRect(-0.85 * u, -0.85 * u, 1.7 * u, 1.5 * u); c.fillRect(-0.78 * u, 0.62 * u, 0.36 * u, 0.3 * u); c.fillRect(0.42 * u, 0.62 * u, 0.36 * u, 0.3 * u);
        c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(-0.68 * u, -0.68 * u, 1.36 * u, 0.62 * u);
        c.beginPath(); c.arc(-0.5 * u, 0.32 * u, 0.15 * u, 0, 6.2832); c.arc(0.5 * u, 0.32 * u, 0.15 * u, 0, 6.2832); c.fill(); c.restore();
    }
];
// (0.39.3) the medal already won on a drone circuit, a small coin on the badge's rim (1 bronze, 2 silver, 3 gold)
const MEDAL_COL = ['', '#c27a3a', '#cfd6df', '#f5c542'];
export function medalTag(c, x, y, r, m) {
    if (!(m > 0)) return;
    const bx = x + r * 0.72, by = y - r * 0.72, br = r * 0.4;
    c.beginPath(); c.arc(bx, by, br, 0, 6.2832); c.fillStyle = MEDAL_COL[m] || MEDAL_COL[1]; c.fill(); c.lineWidth = Math.max(1, r * 0.12); c.strokeStyle = '#05080e'; c.stroke();
}
// the Glovo pick-up / delivery badges (0.16.22): a fork and knife / a basket on Glovo's yellow
export function foodIcon(c, x, y, r, shop) {
    c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = '#ffc244'; c.fill(); c.lineWidth = Math.max(1.5, r * 0.2); c.strokeStyle = '#05080e'; c.stroke();
    const u = r * 0.6; c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = '#00473a'; c.lineCap = 'round';
    if (shop) { c.lineWidth = 0.16 * u; c.beginPath(); c.moveTo(-0.9 * u, -0.25 * u); c.lineTo(0.9 * u, -0.25 * u); c.lineTo(0.6 * u, 0.8 * u); c.lineTo(-0.6 * u, 0.8 * u); c.closePath(); c.fill(); c.beginPath(); c.arc(0, -0.25 * u, 0.55 * u, Math.PI, 0); c.stroke(); }
    else { c.lineWidth = 0.18 * u; c.beginPath(); c.moveTo(-0.45 * u, -0.9 * u); c.lineTo(-0.45 * u, 0.9 * u); c.moveTo(-0.7 * u, -0.9 * u); c.lineTo(-0.7 * u, -0.3 * u); c.moveTo(-0.2 * u, -0.9 * u); c.lineTo(-0.2 * u, -0.3 * u); c.moveTo(-0.7 * u, -0.3 * u); c.lineTo(-0.2 * u, -0.3 * u); c.stroke();
        c.beginPath(); c.moveTo(0.5 * u, 0.9 * u); c.lineTo(0.5 * u, -0.9 * u); c.quadraticCurveTo(0.95 * u, -0.5 * u, 0.5 * u, 0); c.stroke(); }
    c.restore();
}

// (0.30.0) one of his own vehicles: a red car on a white disc ringed red (his C3; no place's badge looks like it)
// (0.46.0) his patrol car: the same tag in police blue and white, a red-blue light bar on top
export function patrolTag(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.arc(0, 0, 11, 0, 6.2832); c.fillStyle = '#0b2a6e'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#f6f7fb'; c.stroke();
    c.fillStyle = '#f6f7fb'; c.fillRect(-7, -1, 14, 5); c.fillRect(-4, -5, 8, 4); c.fillRect(-6, 4, 3, 2); c.fillRect(3, 4, 3, 2);
    c.fillStyle = '#ff3b3b'; c.fillRect(-4, -8, 4, 3); c.fillStyle = '#3b8bff'; c.fillRect(0, -8, 4, 3);
    c.restore();
}
export function ownTag(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.arc(0, 0, 11, 0, 6.2832); c.fillStyle = '#f6f7fb'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#d11f3a'; c.stroke();
    c.fillStyle = '#b5132c'; c.fillRect(-7, -1, 14, 5); c.fillRect(-4, -5, 8, 4); c.fillRect(-6, 4, 3, 2); c.fillRect(3, 4, 3, 2);
    c.restore();
}
