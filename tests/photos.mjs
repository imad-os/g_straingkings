// 0.14.0 (Step 3: the phone's camera and gallery, docs/phone_funcs.md 2.6): a fake USB drive (MyPC.files, kept in the page)
// appended to the SDK; the Camera app: the HUD hidden, zoom, the selfie, a photo taken: written as /photos/<id>.jpg, a
// thumbnail and index.json (its place); the Photos app: the gallery with the thumbnail, the photo big, sent on WhatUp (the
// contact answers), posted on Snapmatic (his own account), deleted (gone from the drive); no drive: kept for the session.
//   SDK=/path/to/mypc-sdk.js node tests/photos.mjs <out folder>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || 'shots');
const SDK = process.env.SDK || path.resolve(ROOT, '../g/sdk/mypc-sdk.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
fs.mkdirSync(OUT, { recursive: true });
const server = await new Promise(res => {
    const s = http.createServer((q, r) => {
        const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, () => res(s));
});
const browser = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ['--use-gl=angle', '--use-angle=' + (process.env.ANGLE || 'd3d11'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
function check(name, ok, info) { console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(34) + ' ' + (info || '')); if (!ok) fails++; }
const FAKE = `(() => {
    const B = []; for (let i = 0; i < 18; i++) B.push({ pressed: false, touched: false, value: 0 });
    const pad = { id: 'Fake pad (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: B, timestamp: 0 };
    window.__pad = pad;
    window.__press = (i, on) => { B[i].pressed = on; B[i].value = on ? 1 : 0; pad.timestamp++; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad, null, null, null] });
})();`;
const errors = [];
const FAKE_FILES = `
;(function () {
    MyPC.apiLevel = Math.max(MyPC.apiLevel || 0, 28);
    var _info = MyPC.info;
    MyPC.info = function () { var i = _info.apply(MyPC, arguments) || {}; i.bridges = Object.assign({}, i.bridges || {}, { files: 1 }); return i; };
    var D = window.__drive = {};
    function buf(d) { if (d instanceof Blob) return d.arrayBuffer(); if (typeof d === 'string') return Promise.resolve(new TextEncoder().encode(d).buffer); return Promise.resolve(d.buffer ? d.buffer : d); }
    function nf() { var e = new Error('not-found'); e.code = 'not-found'; return e; }
    MyPC.files = {
        available: function () { return Promise.resolve(true); },
        write: function (p, d) { return buf(d).then(function (b) { D[p] = b; return { name: p.split('/').pop(), path: p, dir: false, size: b.byteLength }; }); },
        writeJson: function (p, v) { return MyPC.files.write(p, JSON.stringify(v)); },
        read: function (p) { return D[p] ? Promise.resolve(D[p].slice(0)) : Promise.reject(nf()); },
        readJson: function (p, fb) { return D[p] ? Promise.resolve(JSON.parse(new TextDecoder().decode(D[p]))) : Promise.resolve(fb === undefined ? null : fb); },
        remove: function (p) { delete D[p]; return Promise.resolve(true); },
        list: function () { return Promise.resolve(Object.keys(D).map(function (k) { return { name: k, path: k, dir: false, size: D[k].byteLength }; })); }
    };
})();`;
async function open(locale, q, fake, usb) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale });
    const page = await ctx.newPage();
    if (fake) await page.addInitScript(FAKE);
    const sdk = fs.readFileSync(SDK, 'utf8') + (usb ? FAKE_FILES : '');
    await page.route('**/mypc-sdk.js', r => r.fulfill({ body: sdk, contentType: 'text/javascript' }));
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${server.address().port}/index.html?dev&fresh&nostory&gfx=2&res=5&tod=0&weather=clear&nosound${q || ''}`);
    await page.waitForFunction(() => window.SK && document.querySelector('#hud .title') && window.SK.player.on, null, { polling: 1000, timeout: 300000 });
    await page.waitForFunction(() => !window.SK.streamingBusy(), null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(2000);
    return { page, ctx };
}
const frames = (page, n) => page.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const press = async (page, i) => { await page.evaluate((i) => window.__press(i, true), i); await Promise.all([page.waitForTimeout(150), frames(page, 3)]); await page.evaluate((i) => window.__press(i, false), i); await frames(page, 2); await page.waitForTimeout(150); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.png') });
const ph = (page) => page.evaluate(() => { const K = window.SK, n = K.nav; return { open: K.phone.open, nav: n.on, name: n.name, rn: n.rn, walk: n.walk, left: Math.round(n.left), eta: Math.round(n.eta), turn: n.turn, off: Math.round(n.off), ver: n.ver,
    title: (document.querySelector('.ph-head b') || {}).textContent, rows: Array.from(document.querySelectorAll('.ph-row .tx b')).map(e => e.textContent), f: (document.querySelector('.ph-row.f .tx b') || {}).textContent || '',
    banner: document.querySelector('.ph-nav') && document.querySelector('.ph-nav').style.display !== 'none' ? document.querySelector('.ph-nav').textContent : '', note: (document.querySelector('.ph-note') || {}).textContent || '' }; });
async function pickRow(page, re, max) { for (let i = 0; i < (max || 20); i++) { const s = await ph(page); if (re.test(s.f)) return true; await page.evaluate(() => window.SK.phoneInput('down')); } return false; }
async function simWait(page, sec) { const t0 = await page.evaluate(() => window.SK.world.time); for (let k = 0; k < 400; k++) { await page.waitForTimeout(200); if ((await page.evaluate(() => window.SK.world.time)) - t0 >= sec) break; } }



const drive = (page) => page.evaluate(() => { const D = window.__drive || {}; const o = {}; for (const k in D) o[k] = D[k].byteLength; let idx = null; if (D['/photos/index.json']) idx = JSON.parse(new TextDecoder().decode(D['/photos/index.json'])); return { files: o, idx }; });
{
    const { page, ctx } = await open('en-US', '', true, true);
    await page.waitForFunction(() => !window.SK.LOAD.on && window.SK.photos.ready, null, { polling: 300, timeout: 120000 }).catch(() => {});
    check('the drive found', await page.evaluate(() => window.SK.photos.store) === 'usb');
    // the phone: Camera and Photos on the home screen; the camera from the phone
    await page.evaluate(() => window.SK.openPhone(true)); await page.waitForTimeout(500);
    const apps = await page.evaluate(() => Array.from(document.querySelectorAll('.ph-app span')).map(e => e.textContent));
    check('home: Camera and Photos', apps.indexOf('Camera') >= 0 && apps.indexOf('Photos') >= 0, apps.join(', '));
    await page.evaluate(() => window.SK.openAppId('cam')); await page.waitForTimeout(800);
    const c1 = await page.evaluate(() => ({ on: window.SK.CAM.on, phone: window.SK.phone.open, hud: getComputedStyle(document.getElementById('hud')).visibility, ui: getComputedStyle(document.getElementById('camui')).display }));
    check('camera on, HUD hidden', c1.on && !c1.phone && c1.hud === 'hidden' && c1.ui === 'block', JSON.stringify(c1));
    await shot(page, '01-camera');
    // zoom with the controller's D-pad up, the selfie with X
    await press(page, 12); await press(page, 12);
    const z = await page.evaluate(() => window.SK.CAM.zoom);
    check('zoom', z === 2, 'x' + z);
    await shot(page, '02-zoom');
    await press(page, 13); await press(page, 13); await press(page, 2); await page.waitForTimeout(800);
    check('selfie', await page.evaluate(() => window.SK.CAM.selfie));
    await shot(page, '03-selfie');
    // A: a photo
    await press(page, 0);
    await page.waitForFunction(() => window.SK.photos.list.length === 1 && window.SK.photos.list[0].usb, null, { polling: 200, timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(300); await shot(page, '04-flash');
    const d1 = await drive(page);
    check('photo on the drive', d1.files['/photos/1.jpg'] > 8000 && d1.files['/photos/1_t.jpg'] > 1000 && d1.idx && d1.idx.length === 1 && d1.idx[0].cam === 'selfie' && !!d1.idx[0].place, JSON.stringify({ big: d1.files['/photos/1.jpg'], thumb: d1.files['/photos/1_t.jpg'], place: d1.idx && d1.idx[0].place }));
    await press(page, 2); await press(page, 0);                         // (the back camera, a second photo)
    await page.waitForFunction(() => window.SK.photos.list.length === 2, null, { polling: 200, timeout: 20000 }).catch(() => {});
    await press(page, 1); await page.waitForTimeout(700);              // B: back to the phone
    check('B: back to the phone', await page.evaluate(() => !window.SK.CAM.on && window.SK.phone.open));
    // the gallery
    await page.evaluate(() => window.SK.openAppId('photos')); await page.waitForTimeout(1200);
    const g = await page.evaluate(() => ({ rows: Array.from(document.querySelectorAll('.ph-row .tx b')).map(e => e.textContent), th: Array.from(document.querySelectorAll('.ph-row img.th')).filter(i => i.complete && i.naturalWidth > 0).length }));
    check('gallery: two photos with thumbnails', g.th === 2, g.th + ' thumbnails · ' + g.rows.slice(0, 3).join(' | '));
    await shot(page, '05-gallery');
    await page.evaluate(() => { window.SK.phoneInput('down'); window.SK.phoneInput('confirm'); }); await page.waitForTimeout(1500);
    const big = await page.evaluate(() => { const i = document.querySelector('.ph-card .pic img'); return i ? i.naturalWidth : 0; });
    check('a photo, big', big === 960, big + ' px wide');
    await shot(page, '06-photo');
    // sent on WhatUp: the contact answers
    await page.evaluate(() => window.SK.wuAdd('ilyas', { k: 'wu_later', m: 600 }));
    await page.evaluate(() => { window.SK.phoneInput('confirm'); }); await page.waitForTimeout(500);
    await page.evaluate(() => { window.SK.phoneInput('confirm'); }); await page.waitForTimeout(500);
    const sent = await page.evaluate(() => { const L = window.SK.wu.th.ilyas || []; return L.filter(m => m.k === 'wu_photo').length; });
    await page.waitForFunction(() => (window.SK.wu.th.ilyas || []).some(m => m.k === 'wu_photoR'), null, { polling: 500, timeout: 60000 }).catch(() => {});
    const answered = await page.evaluate(() => (window.SK.wu.th.ilyas || []).some(m => m.k === 'wu_photoR'));
    check('sent on WhatUp, answered', sent === 1 && answered, sent + ' sent, answered ' + answered);
    await page.evaluate(() => window.SK.openAppId('msg')); await page.waitForTimeout(400);
    await page.evaluate(() => { window.SK.phoneInput('confirm'); }); await page.waitForTimeout(1200);
    const inThread = await page.evaluate(() => Array.from(document.querySelectorAll('.ph-row img.th')).filter(i => i.complete && i.naturalWidth > 0).length);
    check('the photo in the thread', inThread >= 1, inThread + ' pictures');
    await shot(page, '07-whatup');
    // posted on Snapmatic, then deleted
    await page.evaluate(() => window.SK.openAppId('photos')); await page.waitForTimeout(600);
    await page.evaluate(() => { window.SK.phoneInput('down'); window.SK.phoneInput('confirm'); }); await page.waitForTimeout(800);
    await page.evaluate(() => { window.SK.phoneInput('down'); window.SK.phoneInput('confirm'); }); await page.waitForTimeout(500);
    const post = await page.evaluate(() => { const P = window.SK.sn.posts[0]; return P ? { u: P.u, ph: P.ph, k: P.k } : null; });
    check('posted on Snapmatic', post && post.u === -1 && post.ph > 0, JSON.stringify(post));
    await page.evaluate(() => window.SK.openAppId('snap')); await page.waitForTimeout(400);
    for (let i = 0; i < 3; i++) await page.evaluate(() => window.SK.phoneInput('down'));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(1500);
    await shot(page, '08-snap-post');
    const id0 = await page.evaluate(() => window.SK.photos.list[0].id);
    await page.evaluate(() => window.SK.openAppId('photos')); await page.waitForTimeout(500);
    for (let i = 0; i < 2; i++) await page.evaluate(() => window.SK.phoneInput('down'));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(600);
    for (let i = 0; i < 3; i++) await page.evaluate(() => window.SK.phoneInput('down'));
    await page.evaluate(() => window.SK.phoneInput('confirm')); await page.waitForTimeout(800);
    const d2 = await drive(page);
    check('deleted from the drive', d2.idx.length === 1 && !d2.files['/photos/' + id0 + '.jpg'], JSON.stringify(d2.idx.map(p => p.id)));
    await page.evaluate(() => window.SK.openPhone(false));
    await ctx.close();
}
{   // no drive: kept for the session, and the camera says so
    const { page, ctx } = await open('en-US', '', true, false);
    await page.waitForFunction(() => !window.SK.LOAD.on && window.SK.photos.ready, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => window.SK.camOpen()); await page.waitForTimeout(600);
    const toast = await page.evaluate(() => { const e = document.querySelector('#hud .toast'); return e ? e.textContent : ''; });
    await press(page, 0);
    await page.waitForFunction(() => window.SK.photos.list.length === 1, null, { polling: 200, timeout: 20000 }).catch(() => {});
    const s = await page.evaluate(() => ({ store: window.SK.photos.store, n: window.SK.photos.list.length }));
    check('no drive: session only', s.store === 'session' && s.n === 1, JSON.stringify(s) + ' · ' + toast);
    await ctx.close();
}
{
    const { page, ctx } = await open('ar', '', true, true);
    await page.waitForFunction(() => !window.SK.LOAD.on, null, { polling: 300, timeout: 120000 }).catch(() => {});
    await page.evaluate(() => window.SK.openAppId('photos')); await page.waitForTimeout(600);
    const s = await ph(page);
    check('arabic', s.title === 'الصور', s.title + ' · ' + s.rows.slice(0, 2).join(' | '));
    await ctx.close();
}
check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
