// (0.82.0) the game's own places (clubs, cafes, shops, fight halls ...: src/sim/spots.js, src/sim/shops.js) on the map as built: each finds a house's wall for its door, by the game's own code
// (tools/lib/doors.mjs), not far from its spot, and no real shop's sign hangs over such a door (a real name is never a business he can buy, nor a dealer's). node tests/spots-fixed.mjs [city] (no browser; ~4 s)
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { gameDoors } from '../tools/lib/doors.mjs'; import { SPOTS } from '../src/sim/spots.js';
const D = process.argv[2] || path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'assets/city'), WANT = { club: 19, cafe: 8, guns: 1, courier: 2, race: 4, fight: 19, clothes: 30, drones: 2 };
let bad = 0; const check = (name, good, more) => { if (!good) bad++; console.log((good ? 'ok   ' : 'FAIL ') + name + (more ? ' (' + more + ')' : '')); };
const r = await gameDoors(D), far = r.doors.filter(d => d[6] > 60).map(d => d[0] + ' ' + d[6].toFixed(0) + ' m');
check('every place is there', Object.keys(WANT).every(q => SPOTS[q] && SPOTS[q].length >= WANT[q]) && r.doors.length + r.none.length >= 90, r.doors.length + r.none.length + ' doors to place');
check('each has a wall for its door', !r.none.length, r.none.join(' '));
check('not far from its spot', !far.length, far.join(' | ') || 'the farthest ' + Math.max(...r.doors.map(d => d[6])).toFixed(0) + ' m');
const over = []; for (const d of r.doors) for (const s of r.signs) { const dx = s[0] - d[2], dz = s[1] - d[3]; if (Math.abs(dx * d[4] + dz * d[5]) < 2 && Math.abs(dz * d[4] - dx * d[5]) < 1.9 + s[3] / 2) over.push(s[2] + ' over ' + d[0]); }
check('no real name over such a door', !over.length && r.signs.length > 100, over.join(' | ') || r.signs.length + ' signs');
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
