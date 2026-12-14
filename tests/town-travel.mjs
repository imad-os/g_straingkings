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
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'travel-')), OUT = path.join(TMP, 'bundle.mjs');
await build({ stdin: { contents: ['engine/gl.js', 'world/world.js', 'world/people.js', 'sim/route.js', 'sim/shops.js', 'sim/region.js'].map((f, i) => `export * as M${i} from './src/${f}';`).join('\n'), resolveDir: ROOT },
    bundle: true, format: 'esm', platform: 'neutral', outfile: OUT, logLevel: 'error' });
globalThis.fetch = async (u) => {
    const p = path.join(ROOT, String(u).replace(/\?.*$/, '')), ok = fs.existsSync(p), b = ok ? fs.readFileSync(p) : Buffer.alloc(0);
    return { ok, status: ok ? 200 : 404, json: async () => { if (!ok) throw new Error('404 ' + u); return JSON.parse(b.toString()); }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
};
const glStub = new Proxy({}, { get: (t, k) => k === 'getExtension' ? () => null : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? 1 : () => ({}) });
const { M0: G, M1: W, M2: P, M3: R, M4: S, M5: RG } = await import(pathToFileURL(OUT).href);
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
    } catch (e) { ok(false, id + ': ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}
fs.rmSync(TMP, { recursive: true, force: true });
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
