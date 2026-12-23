// (step 8 of docs/XBOX_TV_PLAN.md, group 6) the ground's height for the land the game does not have yet: Cap Spartel, the Caves of Hercules, Achakar, Parc Perdicaris, the Grand Stade.
// data/osm/ground-west.bin, the same format as data/taxi/ground.bin (f32 x0, z0, cell, nx, nz in g_taxi's frame, then int16 decimetres). Runs in GitHub Actions: .github/workflows/ground-west.yml
import fs from 'node:fs'; import { heightAt } from './lib/terrarium.mjs'; import { toXY, ORIGIN } from './lib/city-common.mjs';
const [ax, az] = toXY(35, -6), [bx, bz] = toXY(36, -5), toLL = (x, z) => [35 + (z - az) / (bz - az), -6 + (x - ax) / (bx - ax)];      // (the frame is linear in both)
const C = 12, X0 = -13400 + ORIGIN[0], Z0 = -4900 + ORIGIN[1], NX = 900, NZ = 1108, H = new Int16Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const [lat, lon] = toLL(X0 + i * C, Z0 + j * C); H[j * NX + i] = Math.round(Math.max(-50, await heightAt(lat, lon)) * 10); }
fs.writeFileSync('data/osm/ground-west.bin', Buffer.concat([Buffer.from(new Float32Array([X0, Z0, C, NX, NZ]).buffer), Buffer.from(H.buffer)])); console.log('ground', NX, 'x', NZ);
