// His photos (0.14.0, owner's phone plan section 8, docs/phone_funcs.md 2.6): taken with the phone's camera (src/main.js
// camera mode), kept on the TV's USB drive through MyPC.files (guide section 26: the game's own folder, seen as `/`):
//   /photos/<id>.jpg (960x540), /photos/<id>_t.jpg (a thumbnail 240x135), /photos/index.json (place, time, which camera).
// No drive (standalone, a browser, no USB stick): kept for the session only, and the camera says so. The pictures are
// Blobs turned into object URLs only when shown (the gallery, a message, a post); nothing here runs per frame.
export const photos = { list: [], ver: 0, store: 'none', ready: false, next: 1, err: '' };   // store: 'usb' | 'session'
const URLS = {};                                                   // id + (t: thumbnail) -> object URL
const BLOBS = {};                                                  // session store: id + t -> Blob
function F() { try { return typeof MyPC !== 'undefined' && MyPC.apiLevel >= 28 && MyPC.info && MyPC.info().bridges && MyPC.info().bridges.files ? MyPC.files : null; } catch (e) { return null; } }
export async function photosInit() {
    const f = F();
    try {
        if (f && await f.available()) {
            const idx = await f.readJson('/photos/index.json', null);
            photos.list = Array.isArray(idx) ? idx.filter(p => p && p.id > 0).slice(-200) : [];
            photos.next = photos.list.reduce((m, p) => Math.max(m, p.id + 1), 1);
            photos.store = 'usb';
        } else photos.store = 'session';
    } catch (e) { photos.store = 'session'; photos.err = e && e.code || 'io'; }
    photos.ready = true; photos.ver++;
}
// a new photo: big, thumb = JPEG Blobs; meta = { t: game minute, day, place, x, z, cam: 'back' | 'selfie' }
export async function photoAdd(big, thumb, meta) {
    const p = Object.assign({ id: photos.next++ }, meta);
    photos.list.push(p); if (photos.list.length > 200) forget(photos.list.shift().id);   // (0.47.0: the oldest one's pictures freed too)
    BLOBS[p.id] = big; BLOBS[p.id + 't'] = thumb;                    // (shown at once, written meanwhile)
    photos.ver++;
    const f = F();
    if (photos.store === 'usb' && f) {
        try {
            await f.write('/photos/' + p.id + '.jpg', big); await f.write('/photos/' + p.id + '_t.jpg', thumb);
            await f.writeJson('/photos/index.json', photos.list);
            delete BLOBS[p.id]; p.usb = 1;                           // (the big one read back from the drive when opened; the thumb stays at hand)
        } catch (e) { photos.err = e && e.code || 'io'; if (photos.err === 'nousb') photos.store = 'session'; }
        photos.ver++;
    }
    return p;
}
export async function photoDelete(id) {
    const i = photos.list.findIndex(p => p.id === id); if (i < 0) return;
    photos.list.splice(i, 1);
    for (const k of [id, id + 't']) { if (URLS[k]) { URL.revokeObjectURL(URLS[k]); delete URLS[k]; } delete BLOBS[k]; }
    photos.ver++;
    const f = F();
    if (photos.store === 'usb' && f) { try { await f.remove('/photos/' + id + '.jpg'); await f.remove('/photos/' + id + '_t.jpg'); await f.writeJson('/photos/index.json', photos.list); } catch (e) { photos.err = e && e.code || 'io'; } }
}
// (0.47.0) a photo's pictures out of memory (its URLs revoked, its Blobs dropped)
function forget(id) { for (const k of [id, id + 't']) { if (URLS[k]) { URL.revokeObjectURL(URLS[k]); delete URLS[k]; } delete BLOBS[k]; delete USB[k]; } }
const USB = {};                                                    // (0.47.0) id + t -> 1: a Blob read back from the drive (read again when needed)
// the object URL of photo id (thumb: its thumbnail), or '' while it is read from the drive (photos.ver changes when ready)
const LOADING = {};
export function photoUrl(id, thumb) {
    const k = thumb ? id + 't' : '' + id; if (URLS[k]) return URLS[k];
    if (BLOBS[k]) return (URLS[k] = URL.createObjectURL(BLOBS[k]));
    const f = F(); if (!f || LOADING[k]) return '';
    LOADING[k] = 1;
    f.read('/photos/' + id + (thumb ? '_t' : '') + '.jpg').then((buf) => { BLOBS[k] = new Blob([buf], { type: 'image/jpeg' }); USB[k] = 1; delete LOADING[k]; photos.ver++; }).catch(() => { delete LOADING[k]; });   // (0.47.0 USB: freed on release)
    return '';
}
export function photoById(id) { return photos.list.find(p => p.id === id) || null; }
// frees the big pictures' URLs (the gallery closed): thumbnails stay
export function photoRelease() { for (const k in URLS) if (k.slice(-1) !== 't') { URL.revokeObjectURL(URLS[k]); delete URLS[k]; } for (const k in USB) if (k.slice(-1) !== 't') { delete BLOBS[k]; delete USB[k]; } }   // (0.47.0: the big pictures read from the drive dropped too: every one opened stayed in memory)
