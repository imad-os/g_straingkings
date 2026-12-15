// (0.59.2, owner: "I travelled to Sidi Kacem, the world is not rendered, I opened the map and nothing is shown and it stopped
// responding") The coach's path with no browser: src/world/world.js loads Tangier, then every town and Tangier again, each
// after unloadCity(), as switchRegion (src/main.js) calls them (loadCity and preload with no progress function, the cause of
// that bug); then the shops' stops, the bus station on a street, a route from it, streaming, detail and traffic. WebGL is a
// stub (no picture). Must print "all passed".   node tests/town-travel.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { TOWNS, frameOf } from '../tools/lib/towns.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'travel-')), OUT = path.join(TMP, 'bundle.mjs');
await build({ stdin: { contents: ['engine/gl.js', 'world/world.js', 'world/people.js', 'sim/route.js', 'sim/shops.js', 'sim/region.js', 'world/shopfront.js'].map((f, i) => `export * as M${i} from './src/${f}';`).join('\n'), resolveDir: ROOT },
    bundle: true, format: 'esm', platform: 'neutral', outfile: OUT, logLevel: 'error' });
globalThis.fetch = async (u) => {
    const p = path.join(ROOT, String(u).replace(/\?.*$/, '')), ok = fs.existsSync(p), b = ok ? fs.readFileSync(p) : Buffer.alloc(0);
    return { ok, status: ok ? 200 : 404, json: async () => { if (!ok) throw new Error('404 ' + u); return JSON.parse(b.toString()); }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
};
const glStub = new Proxy({}, { get: (t, k) => k === 'getExtension' ? () => null : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? 1 : () => ({}) });
const { M0: G, M1: W, M2: P, M3: R, M4: S, M5: RG, M6: SF } = await import(pathToFileURL(OUT).href);
G.createContext({ getContext: () => glStub });
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const V = '?v=test', world = W.world, tmp = [0, 0, 0];
await RG.loadRegions(V);
const ids = ['tanger'].concat(RG.region.data.towns.map(q => q.id), ['tanger']);
for (let n = 0; n < ids.length; n++) {
    const id = ids[n], base = id === 'tanger' ? 'assets/city/' : 'assets/towns/' + id + '/';
    try {
        if (n) { W.unloadCity(); R.routeReset(); }
        await W.loadCity(base, V);                                       // (no progress: as the coach calls it)
        RG.region.id = id;
        ok(world.area && world.area.roads.length > 10 && (world.town ? world.town.id : 'tanger') === id, id + ': loaded, ' + world.area.roads.length + ' streets, ' + world.tiles.size + ' tiles');
        P.setupCrowd(world.area, 777, W.onStreet);
        S.useRegion(RG.stopsOf(id), id === 'tanger');
        const B = S.SHOPS.find(q => q.kind === 'bus');
        ok(B && Number.isFinite(B.px) && W.nearestRoad(B.px, B.pz, tmp) && Math.hypot(tmp[0] - B.px, tmp[2] - B.pz) < 60, id + ': its bus station is by a street');
        await W.preload(B.px, B.pz, 600, 300);                          // (no progress either)
        ok(world.loadedTiles > 0 && W.nearReady(B.px, B.pz, 300), id + ': the tiles round the bus station built (' + world.loadedTiles + ')');
        for (let i = 0; i < 20; i++) { W.updateStreaming(B.px, B.pz, 600, 50, false); W.updateDetail(B.px, B.pz, 150, 400, 1e9); W.updateCars(0.016, B.px, B.pz); }
        ok(Number.isFinite(W.heightAt(B.px, B.pz)) && world.cars && world.cars.moving.length > 0, id + ': streaming, detail and traffic run');
        ok(R.findRoute(B.px, B.pz, tmp[0] + 200, tmp[2], [], 4000) >= 0, id + ': a route from the bus station');
        // (0.64.0, owner: "in Sidi Kacem's bus station the icon and door are not visible") its door on a wall that looks onto the
        // street, its marker on the pavement in front of it, in no building; and the town's fuel stations by its streets
        { const F = SF.frontFor(B, S.SHOPS), mx = F ? F.ax + F.nx * 1.3 : 0, mz = F ? F.az + F.nz * 1.3 : 0;
          let inside = 0; for (const ch of world.chunks) for (const lt of ch.lots) { const q = lt.p; let c = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > mz) !== (q[j + 1] > mz) && mx < (q[j] - q[i]) * (mz - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; if (c) inside++; }
          ok(F && Math.hypot(mx - B.px, mz - B.pz) < 80 && !inside && !W.onStreet(mx, mz, 0), id + ': the bus station has its door on a building, its marker in front of it' + (F ? ' (' + Math.hypot(mx - B.px, mz - B.pz).toFixed(0) + ' m from the stop)' : '')); }
        { const FU = S.SHOPS.filter(q => q.kind === 'fuel'); let far = 0; for (const q of FU) if (!W.nearestRoad(q.px, q.pz, tmp) || Math.hypot(tmp[0] - q.px, tmp[2] - q.pz) > 40) far++;
          ok(FU.length >= 2 && !far, id + ': ' + FU.length + ' fuel stations, each by a street'); }
        // (0.60.0) the countryside's places inside a town's map (the douar in Sidi Kacem's): a car gets there from the bus station
        const TW = TOWNS.find(q => q.id === id), F = TW && frameOf(TW);
        for (const q of (TW && TW.spots) || []) {
            const [x, z] = F.toXZ(q.c[0], q.c[1]), out = [], n = R.findRoute(B.px, B.pz, x, z, out, 20000);
            let L = 0; for (let k = 2; k < n * 2; k += 2) L += Math.hypot(out[k] - out[k - 2], out[k + 1] - out[k - 1]);
            const end = n ? Math.hypot(out[n * 2 - 2] - x, out[n * 2 - 1] - z) : 1e9;
            ok(n > 0 && end < 60, id + ': ' + q.id + ': the GPS route from the bus station, ' + (L / 1000).toFixed(1) + ' km, ends ' + end.toFixed(0) + ' m from the pin');   // (0.61.0: into the douar on its tracks)
            // and the whole way by street and track (the douar's own lanes are not on the GPS's network): its streets joined end to end
            const RD = world.area.roads.filter(r => r.cls <= 6), cell = new Map(), K = (x, z) => Math.floor(x / 6) * 100000 + Math.floor(z / 6);
            for (const r of RD) for (const k of [0, r.p.length - 3]) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const kk = K(r.p[k], r.p[k + 2]) + a * 100000 + b; let l = cell.get(kk); if (!l) cell.set(kk, l = []); l.push(r); }
            const nearest = (x, z) => { let best = null, bd = 1e9; for (const r of RD) for (let k = 0; k < r.p.length; k += 3) { const d = Math.hypot(r.p[k] - x, r.p[k + 2] - z); if (d < bd) { bd = d; best = r; } } return [best, bd]; };
            const [r0] = nearest(B.px, B.pz), [r1, d1] = nearest(x, z), seen = new Set([r0]), todo = [r0];
            while (todo.length) { const r = todo.pop(); for (const k of [0, r.p.length - 3]) for (const o of cell.get(K(r.p[k], r.p[k + 2])) || []) if (!seen.has(o)) { const e0 = Math.hypot(o.p[0] - r.p[k], o.p[2] - r.p[k + 2]), e1 = Math.hypot(o.p[o.p.length - 3] - r.p[k], o.p[o.p.length - 1] - r.p[k + 2]); if (Math.min(e0, e1) < 4) { seen.add(o); todo.push(o); } } }
            ok(seen.has(r1) && d1 < 60, id + ': ' + q.id + ': streets and tracks join the bus station to it (the nearest ' + d1.toFixed(0) + ' m from the pin)');
            ok((world.I.places || []).some(p => Math.hypot(p[2] - x, p[3] - z) < 50), id + ': ' + q.id + ' is one of its places');
            // (0.61.0, owner: "make the whole village ... the buildings are all one floor") its real houses (Microsoft's outlines), one floor
            await W.preload(x, z, q.r, 300);
            const DI = (world.I.districts || []).indexOf('douar'); let hs = 0, tall = 0, yards = 0;
            for (const ch of world.chunks) for (const lt of ch.lots) { if (lt.d !== DI || Math.hypot((lt.x0 + lt.x1) / 2 - x, (lt.z0 + lt.z1) / 2 - z) > q.r) continue; if (lt.n === 0) yards++; else { hs++; if (lt.n > 1) tall++; } }
            ok(DI > 0 && hs > 200 && !tall, id + ': ' + q.id + ': ' + hs + ' houses of one floor and ' + yards + ' yard walls round its mosque');
            // (0.64.0, owner: "some buildings are high up and others under the ground: they must be at ground level") every house
            // and yard wall stands on the ground drawn under its corners: its foot no higher than the lowest, its floor no lower than the highest
            for (let i = 0; i < 5; i++) { W.updateStreaming(x, z, q.r, 50, false); W.updateDetail(x, z, 150, 400, 1e9); }
            let fl = 0, sk = 0, worst = 0;
            for (const ch of world.chunks) for (const lt of ch.lots) {
                if (lt.d !== DI || Math.hypot((lt.x0 + lt.x1) / 2 - x, (lt.z0 + lt.z1) / 2 - z) > q.r) continue;
                let g0 = 1e9, g1 = -1e9; for (let k = 0; k < lt.p.length; k += 2) { const g = W.groundAt(lt.p[k], lt.p[k + 1]); g0 = Math.min(g0, g); g1 = Math.max(g1, g); }
                const top = lt.fy && lt.fy.length ? Math.max(...lt.fy) : lt.y + 0.75;
                if (lt.y - g0 > 0.3) fl++; if (lt.n && g1 - top > 0.3) sk++; worst = Math.max(worst, lt.y - g0, lt.n ? g1 - top : 0);
            }
            ok(!fl && !sk, id + ': ' + q.id + ': every house on the ground (' + fl + ' above it, ' + sk + ' in it; at worst ' + worst.toFixed(2) + ' m)');
            // (0.62.0, owner: "only one asphalt road through the village, the other routes not asphalt and rarely a vehicle; vehicles
            // very few; no bus and no taxi can go to that village") its lanes are dirt, and out there few cars, none a bus or a taxi
            const inR = (r) => { for (let k = 0; k < r.p.length; k += 3) if (Math.hypot(r.p[k] - x, r.p[k + 2] - z) < q.r) return true; return false; };
            const near = world.area.roads.filter(r => !r.lane && inR(r)), dirt = near.filter(r => r.dirt), paved = near.filter(r => !r.dirt && r.cls >= 4);
            ok(dirt.length >= 8 && paved.length >= 1 && near.every(r => r.rur), id + ': ' + q.id + ': ' + dirt.length + ' dirt lanes and ' + paved.length + ' pieces of its one asphalt road');
            let most = 0, cityCar = 0, onDirt = 0;
            for (let i = 0; i < 2400; i++) {
                W.updateCars(0.05, x, z); let n = 0;
                for (const m of world.cars.moving) { if (m.far) continue; n++; if (m.si === 8 || m.si === 9) cityCar++; if (m.road && m.road.dirt) onDirt++; }
                if (n > most) most = n;
            }
            ok(most <= 4 && most >= 1 && !cityCar, id + ': ' + q.id + ': at most ' + most + ' vehicles about in 2 minutes, no bus or taxi (' + (onDirt * 0.05).toFixed(0) + ' car-seconds on its dirt lanes)');
        }
    } catch (e) { ok(false, id + ': ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}
fs.rmSync(TMP, { recursive: true, force: true });
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
