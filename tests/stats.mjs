// Prints where the triangles go (dev): base (ground, curbs, paint, lamps, palms), simple and detailed buildings, far city.
//   SDK=/path/to/mypc-sdk.js node tests/stats.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SDK = process.env.SDK;
const server = await new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200); fs.createReadStream(f).pipe(r); }).listen(0, () => res(s)); });
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route('**/mypc-sdk.js', r => r.fulfill({ path: SDK, contentType: 'text/javascript' }));
await page.goto(`http://localhost:${server.address().port}/index.html?dev&cam=0`);
await page.waitForFunction(() => window.SK && window.SK.world.chunks.length, null, { timeout: 120000 });
await page.waitForTimeout(3000);
const r = await page.evaluate(() => {
    const w = window.SK.world, o = { base: 0, baseA: 0, lod1: 0, m0: 0, m0a: 0, m0chunks: 0, far: 0, chunks: w.chunks.length, lots: 0 };
    for (const c of w.chunks) { o.base += (c.mBase ? c.mBase.tris : 0) + (c.mProp ? c.mProp.tris : 0); o.baseA += c.mBaseA ? c.mBaseA.tris : 0; o.lod1 += c.lod1 ? c.lod1.tris : 0; if (c.m0) { o.m0 += c.m0.tris; o.m0chunks++; o.lots += c.lots.length; } o.m0a += c.m0a ? c.m0a.tris : 0; }
    for (const m of w.far) o.far += m ? m.tris : 0;
    o.perLotLOD0 = Math.round(o.m0 / Math.max(1, o.lots)); o.perChunkBase = Math.round(o.base / o.chunks);
    return o;
});
console.log(JSON.stringify(r));
await browser.close(); server.close();
