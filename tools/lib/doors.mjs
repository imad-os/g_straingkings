// Where the doors of the game's own places (clubs, cafes, shops, dealers ...) come to stand in a built city: the game's own code (src/sim/shops.js, src/world/shopfront.js frontFor) run in node on the
// city's houses. gameDoors(folder) -> { doors: [[id, kind, x, z, nx, nz, how far from its spot]] (the middle of the door on its wall, the wall's direction out), none: [ids without a wall], signs: [[x, z, name, width]] of the places made by hand }
import fs from 'node:fs'; import path from 'node:path'; import * as esbuild from 'esbuild'; import { readLots } from './read-lots.mjs';
export async function gameDoors(DIR) {
    DIR = path.resolve(DIR); const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
    const src = `export { world, loadCity } from './src/world/world.js'; export { SHOPS, setupShops } from './src/sim/shops.js'; export { frontFor } from './src/world/shopfront.js'; export { SHEETS } from './src/world/sheets.js'; import './src/world/landmarks.js';`;
    const r = await esbuild.build({ stdin: { contents: src, resolveDir: root }, bundle: true, write: false, format: 'esm', platform: 'node', define: { __VERSION__: '"0"' }, logLevel: 'error' });
    // no page and no graphics chip here: a stand-in that answers everything
    const any = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, apply: () => any, construct: () => any, set: () => true }), G = globalThis;
    G.document ??= any; G.window ??= G; G.location ??= { search: '', hostname: '' }; G.localStorage ??= any; const was = G.fetch;
    G.fetch = async (u) => { const b = fs.readFileSync(path.join(DIR, String(u).replace(/^city\//, '').replace(/\?.*$/, ''))); return { ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
    const M = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text.replace(/^(var|let) gl = null;/m, '$1 gl = globalThis.document;')).toString('base64'));
    await M.loadCity('city/', ''); M.setupShops(); G.fetch = was;
    // the houses, in one box a 256 m square as the game's chunks have them
    const C = new Map(); for (const l of readLots(DIR)) { const p = l.p.flat(), X = l.p.map(q => q[0]), Z = l.p.map(q => q[1]), o = { p, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }, k = Math.floor((o.x0 + o.x1) / 512) + ',' + Math.floor((o.z0 + o.z1) / 512);
        let c = C.get(k); if (!c) C.set(k, c = { lots: [], lx0: 1e9, lx1: -1e9, lz0: 1e9, lz1: -1e9 }); c.lots.push(o); c.lx0 = Math.min(c.lx0, o.x0); c.lx1 = Math.max(c.lx1, o.x1); c.lz0 = Math.min(c.lz0, o.z0); c.lz1 = Math.max(c.lz1, o.z1); }
    M.world.chunks.length = 0; M.world.chunks.push(...C.values()); for (const t of M.world.tiles.values()) t.st = 4;
    const doors = [], none = [];
    for (const S of M.SHOPS) { if (['race', 'fuel', 'respray', 'garage', 'parking', 'bus'].includes(S.kind)) continue; const x = S.px, z = S.pz, F = M.frontFor(S, M.SHOPS); if (!F) { none.push(S.id); continue; } S.front = { x: F.ax, z: F.az }; doors.push([S.id, S.kind, F.ax, F.az, F.nx, F.nz, Math.hypot(F.ax - x, F.az - z)]); }
    const signs = []; for (const s of M.SHEETS) for (const q of s.shops) signs.push([q[0], q[1], q[2], q[3] || 3]);
    return { doors, none, signs };
}
