// The TV test results the owner sent from the TV ("Send to developer" = MyPC.bug, Firestore `bugs`, public read).
// Saves each one in results/<id>/ (report.json + shot.jpg) and prints a summary, newest first.
//   node tools/results.mjs [count=5] [id]
import fs from 'node:fs';
const KEY = process.env.FIREBASE_KEY || 'AIzaSyBT0nk8uKUofgF5obP11R96lHtXbEVlKtc';   // My PC's public web key (as in g_taxi tools/bugs.mjs)
const DB = 'https://firestore.googleapis.com/v1/projects/tvgames-f984d/databases/(default)/documents';
const [count = '5', only] = process.argv.slice(2);
function plain(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return +v.integerValue;
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('nullValue' in v) return null;
    if ('mapValue' in v) { const o = {}; for (const k in v.mapValue.fields || {}) o[k] = plain(v.mapValue.fields[k]); return o; }
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(plain);
    return null;
}
async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 300)); return r.json(); }
let docs;
if (only) docs = [await get(DB + '/bugs/' + only + '?key=' + KEY)];
else {
    const j = await get(DB + '/bugs?pageSize=300&mask.fieldPaths=app&mask.fieldPaths=at&key=' + KEY);
    const ids = (j.documents || []).filter(d => /strait/.test(plain(d.fields.app) || '')).sort((a, b) => String(plain(b.fields.at)).localeCompare(String(plain(a.fields.at))))
        .slice(0, +count || 5).map(d => d.name.split('/').pop());
    docs = []; for (const id of ids) docs.push(await get(DB + '/bugs/' + id + '?key=' + KEY));
}
const list = docs.map(d => { const o = {}; for (const k in d.fields) o[k] = plain(d.fields[k]); o.id = d.name.split('/').pop(); return o; });
if (!list.length) console.log('no TV test results yet');
for (const b of list) {
    const dir = 'results/' + b.id; fs.mkdirSync(dir, { recursive: true });
    let R = b.data; try { R = JSON.parse(b.data); } catch (e) {}
    fs.writeFileSync(dir + '/report.json', JSON.stringify({ ...b, img: undefined, data: R }, null, 1));
    if (b.img) fs.writeFileSync(dir + '/shot.jpg', Buffer.from(b.img.split(',')[1], 'base64'));
    console.log(`\n${b.at}  ${b.id}  ${b.app} ${b.appv || ''}  ${b.where || ''}/${b.model || ''}  -> ${dir}/`);
    if (R && R.kind) {                     // the look test: "Measure and send" or a bug report (Capture / menu)
        console.log(`  ${R.kind} v${R.v} tier ${R.tier} ${R.w}x${R.h} ${R.mode ? R.mode + ' (' + R.settings + ')' : 'gfx ' + R.gfx} tod ${R.tod} cam ${R.cam} fps ${R.fps} late ${R.late} draws ${R.draws} tris ${R.tris} desync ${R.desync} astc ${R.astc}`);
        console.log(`  eye ${R.eye} look ${R.look}  note: ${b.note || ''}`);
        if (R.extra && R.extra.runs) for (const r of R.extra.runs) console.log(`  run ${r.mode || 'gfx ' + r.gfx}${r.settings ? ' (' + r.settings + ')' : ''} tod ${r.tod}${r.cut ? ' [' + r.cut + ']' : ''}: ${r.fps} fps, late ${Math.round(r.late * 100)}%, worst ${r.worst} ms, ${r.res}, ${r.draws} draws, ${Math.round(r.tris / 1000)}k tris, shadow redraws ${r.shadowRedraws}` +
            (r.people != null ? `, ${r.people} people` : '') + (r.cpu != null ? `, js ${r.cpu} ms (update ${r.upd})` : '') +
            (r.tc ? '\n      k tris: ' + ['ground', 'detailed', 'simple', 'far', 'cars', 'people', 'cutouts', 'shadow'].map((n, i) => n + ' ' + r.tc[i]).join(', ') : ''));
        continue;
    }
    if (!R || !R.dev) { console.log('  (not a TV test report)'); continue; }
    const c = R.city || {}, f = R.fill || {}, line = x => x ? `${x.fps} fps, 1% ${x.low}, worst ${x.worst} ms, cpu ${x.cpu} ms` + (x.gpu != null ? `, chip ${x.gpu} ms (90% ${x.gpu90}), late ${x.late}` : '') : '-';
    console.log(`  device   tier ${R.dev.tier}, Chrome ${R.dev.chrome}, ${R.dev.cores} cores, screen ${R.dev.screen}, window ${R.dev.win} @${R.dev.dpr}, heap ${R.dev.heapLimitMB} MB`);
    console.log(`  gpu      ${R.gl && R.gl.renderer}  (msaa ${R.gl && R.gl.msaa}, vtf ${R.gl && R.gl.vtf}, astc ${R.gl && R.gl.ext && R.gl.ext.WEBGL_compressed_texture_astc}, etc ${R.gl && R.gl.ext && R.gl.ext.WEBGL_compressed_texture_etc})`);
    console.log(`  refresh  ${JSON.stringify(R.refresh)}`);
    if (R.pace) console.log(`  pace     ${JSON.stringify(R.pace)}`);
    console.log(`  draws    ${R.draws && R.draws.max} at full rate (${R.draws && R.draws.cpuPer100} ms cpu / 100)`);
    console.log(`  tris     ${R.tris && R.tris.max}`);
    for (const k of ['draws', 'tris']) if (R[k] && R[k].steps) console.log(`  ${k} steps [level, fps, chip ms, cpu ms]: ${JSON.stringify(R[k].steps)}`);
    for (const k in f) if (f[k].steps) console.log(`  fill ${k} steps: ${JSON.stringify(f[k].steps)}`);
    if (R.upload && R.upload.steps) console.log(`  upload steps: ${JSON.stringify(R.upload.steps)}`);
    console.log(`  fill     ${Object.keys(f).map(k => k + ' x' + f[k].max + (f[k].max ? '' : ' (' + f[k].fps1 + ' fps at 1)')).join('  ')}`);
    console.log(`  upload   buffer ${R.upload && R.upload.buffer} B, texture ${R.upload && R.upload.texture}^2`);
    for (const k of ['A', 'B', 'C', 'D', 'E']) console.log(`  city ${k}   ${c[k] ? c[k].w + 'x' + c[k].h : ''} ${line(c[k])}`);
    console.log(`  shaders  ${JSON.stringify(R.shaders)}`);
    console.log(`  cpu      ${JSON.stringify(R.cpu)}`);
    console.log(`  audio    ${JSON.stringify(R.audio)}`);
    console.log(`  more     ${JSON.stringify(R.more)}`);
    console.log(`  verdict  ${JSON.stringify(R.verdict)}`);
}
