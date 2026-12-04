// A small reader for binary FBX (7.x) animation files, as Mixamo exports them (COMBAT.md Stage 2: the owner's Mixamo clips):
// the skeleton (Model nodes, their Lcl translation / rotation / PreRotation, parents) and the animation curves, evaluated into
// each bone's world matrix at any time. Enough for Mixamo's files (rotation order XYZ, no pivots); not a general FBX loader.
import fs from 'node:fs';
import zlib from 'node:zlib';

function parse(buf) {
    if (buf.toString('latin1', 0, 18) !== 'Kaydara FBX Binary') throw new Error('not a binary FBX');
    const ver = buf.readUInt32LE(23), big = ver >= 7500;
    let o = 27;
    const rd = () => { const v = big ? Number(buf.readBigUInt64LE(o)) : buf.readUInt32LE(o); o += big ? 8 : 4; return v; };
    function arr(t) {
        const n = buf.readUInt32LE(o), enc = buf.readUInt32LE(o + 4), len = buf.readUInt32LE(o + 8); o += 12;
        let b = buf.subarray(o, o + len); o += len; if (enc) b = zlib.inflateSync(b);
        const r = [];
        for (let i = 0; i < n; i++) r.push(t === 'd' ? b.readDoubleLE(i * 8) : t === 'f' ? b.readFloatLE(i * 4) : t === 'l' ? Number(b.readBigInt64LE(i * 8)) : t === 'i' ? b.readInt32LE(i * 4) : b[i]);
        return r;
    }
    function node() {
        const end = rd(), np = rd(); rd(); const nl = buf[o]; o++;
        if (end === 0) return null;
        const name = buf.toString('latin1', o, o + nl); o += nl;
        const props = [];
        for (let i = 0; i < np; i++) {
            const t = String.fromCharCode(buf[o]); o++;
            if (t === 'Y') { props.push(buf.readInt16LE(o)); o += 2; }
            else if (t === 'C') { props.push(!!buf[o]); o += 1; }
            else if (t === 'I') { props.push(buf.readInt32LE(o)); o += 4; }
            else if (t === 'F') { props.push(buf.readFloatLE(o)); o += 4; }
            else if (t === 'D') { props.push(buf.readDoubleLE(o)); o += 8; }
            else if (t === 'L') { props.push(Number(buf.readBigInt64LE(o))); o += 8; }
            else if ('fdlib'.includes(t)) props.push(arr(t));
            else if (t === 'S' || t === 'R') { const n = buf.readUInt32LE(o); o += 4; props.push(t === 'S' ? buf.toString('latin1', o, o + n) : buf.subarray(o, o + n)); o += n; }
            else throw new Error('fbx prop ' + t);
        }
        const kids = [];
        while (o < end) { const k = node(); if (!k) break; kids.push(k); }
        o = end;
        return { name, props, kids };
    }
    const top = [];
    while (o < buf.length - 160) { const n = node(); if (!n) break; top.push(n); }
    return top;
}
const kid = (n, name) => n && n.kids.find(k => k.name === name);
function p70(n) {
    const P = {}, b = kid(n, 'Properties70'); if (!b) return P;
    for (const p of b.kids) P[p.props[0]] = p.props.slice(4);
    return P;
}
// 4x4 column-major helpers
const I4 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mm(a, b) { const r = new Array(16); for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + rr] * b[c * 4 + k]; r[c * 4 + rr] = s; } return r; }
function eulerXYZ(d) {   // FBX eEulerXYZ: R = Rz * Ry * Rx (x applied first), degrees
    const [x, y, z] = d.map(v => v * Math.PI / 180), cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    const Rx = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1], Ry = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1], Rz = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    return mm(Rz, mm(Ry, Rx));
}
const TICK = 46186158000;

export function readFbx(file) {
    const top = parse(fs.readFileSync(file));
    const objs = kid(top.find(n => n.name === 'Objects'), 'Model') ? top.find(n => n.name === 'Objects') : null;
    const conns = top.find(n => n.name === 'Connections');
    const settings = p70(kid(top.find(n => n.name === 'GlobalSettings'), 'Properties70') ? top.find(n => n.name === 'GlobalSettings') : null);
    const unit = settings.UnitScaleFactor ? settings.UnitScaleFactor[0] : 1;   // (cm: 1)
    const byId = new Map(), models = [], curves = new Map(), cnodes = new Map();
    for (const n of objs.kids) {
        const id = n.props[0], nm = String(n.props[1] || '').split('\0')[0];
        if (n.name === 'Model') { const P = p70(n); const m = { id, name: nm, P, parent: null, kids: [], anim: {} }; models.push(m); byId.set(id, m); }
        else if (n.name === 'AnimationCurve') curves.set(id, { t: kid(n, 'KeyTime').props[0].map(v => v / TICK), v: kid(n, 'KeyValueFloat').props[0] });
        else if (n.name === 'AnimationCurveNode') cnodes.set(id, { name: nm, P: p70(n), ch: {} });
    }
    for (const c of conns.kids) {
        const [type, a, b, prop] = c.props;
        if (type === 'OO' && byId.has(a) && byId.has(b)) { byId.get(a).parent = byId.get(b); byId.get(b).kids.push(byId.get(a)); }
        else if (type === 'OP' && curves.has(a) && cnodes.has(b)) cnodes.get(b).ch[prop] = curves.get(a);    // d|X ...
        else if (type === 'OP' && cnodes.has(a) && byId.has(b)) byId.get(b).anim[prop] = cnodes.get(a);    // Lcl Rotation ...
    }
    let dur = 0; for (const c of curves.values()) dur = Math.max(dur, c.t[c.t.length - 1]);
    function sampleC(c, t, def) {
        if (!c) return def; const T = c.t, V = c.v; if (t <= T[0]) return V[0]; if (t >= T[T.length - 1]) return V[V.length - 1];
        let i = 1; while (T[i] < t) i++; const f = (t - T[i - 1]) / (T[i] - T[i - 1]); return V[i - 1] + (V[i] - V[i - 1]) * f;
    }
    function lcl(m, prop, t, def) {
        const base = m.P[prop] ? m.P[prop].slice(0, 3) : def, cn = m.anim[prop]; if (!cn) return base;
        return ['d|X', 'd|Y', 'd|Z'].map((k, i) => sampleC(cn.ch[k], t, base[i]));
    }
    function local(m, t) {   // T * Rpre * R * S (Mixamo: no pivots, no post-rotation)
        const T = lcl(m, 'Lcl Translation', t, [0, 0, 0]), R = lcl(m, 'Lcl Rotation', t, [0, 0, 0]), S = lcl(m, 'Lcl Scaling', t, [1, 1, 1]);
        const pre = m.P.PreRotation ? eulerXYZ(m.P.PreRotation.slice(0, 3)) : I4();
        let M = mm(pre, eulerXYZ(R)); M = mm(M, [S[0], 0, 0, 0, 0, S[1], 0, 0, 0, 0, S[2], 0, 0, 0, 0, 1]);
        M[12] = T[0]; M[13] = T[1]; M[14] = T[2]; return M;
    }
    // world matrices of every model at time t (rest = the models' own properties, no animation)
    function world(t, rest) {
        const W = new Map();
        const go = (m, pw) => { const L = rest ? (() => { const s = m.anim; m.anim = {}; const r = local(m, 0); m.anim = s; return r; })() : local(m, t); const w = pw ? mm(pw, L) : L; W.set(m.name, w); for (const k of m.kids) go(k, w); };
        for (const m of models) if (!m.parent) go(m, null);
        return W;
    }
    return { models, dur, unit, world, names: models.map(m => m.name) };
}
