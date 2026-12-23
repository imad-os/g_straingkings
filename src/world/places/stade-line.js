// The Grand Stade's plan: a rounded oblong round the pitch (its middle and its line from OpenStreetMap), read by the builder (its solid outline) and by the game (stade.js).
export const PITCH = { x: -4184.5, z: 4391, ux: 0.262, uz: 0.965, l: 105, w: 68 };      // (ux, uz: along the pitch)
const HL = 151, HW = 124, P = 2.6;                      // half its length and width; how square it is (2: an ellipse)
// the ring at `k` of its size, in n points, clockwise on the map
export function STADE(k, n) { const o = []; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.283185, c = Math.cos(a), s = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** (2 / P) * HL * k, v = Math.sign(s) * Math.abs(s) ** (2 / P) * HW * k; o.push([PITCH.x + PITCH.ux * u - PITCH.uz * v, PITCH.z + PITCH.uz * u + PITCH.ux * v]); } return o; }
