// (0.85.0) The room there really is on a roundabout's island: from its middle to the nearest kerb, read from the finished tiles. The ring of the map gives a circle, but many islands are
// ovals or have a street cutting in, and a bed planted by the circle stood on the asphalt. isleRoom(<city folder>, [[x, z, r] ...]) -> the same with r = that room; those without any are left out
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
export function isleRoom(dir, isles) {
    const tri = isles.map(() => []);
    for (const f of fs.readdirSync(path.join(dir, 't'))) {
        const r = fs.readFileSync(path.join(dir, 't', f)), b = r[0] === 0x1f ? zlib.gunzipSync(r) : r, cx = b.readFloatLE(8), cz = b.readFloatLE(12), near = []; isles.forEach((q, i) => { if (Math.abs(q[0] - cx) < 132 + q[2] && Math.abs(q[1] - cz) < 132 + q[2]) near.push(i); }); if (!near.length) continue;
        let k = 16; for (let n = b.readUInt8(k++); n > 0; n--) {
            const kind = b.readUInt8(k), nv = b.readUInt32LE(k + 1), ni = b.readUInt32LE(k + 5); k += 9; const V = i => { const o = k + b.readUInt16LE(k + nv * 6 + i * 2) * 6; return [cx + b.readInt16LE(o) / 100, cz + b.readInt16LE(o + 4) / 100]; };
            if (kind === 0) for (let i = 0; i < ni; i += 3) { const p = [V(i), V(i + 1), V(i + 2)]; for (const j of near) tri[j].push(p); } k += nv * 6 + ni * 2;
        }
    }
    const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0; return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
    return isles.map(([x, z, r], j) => { let m = r; for (const [a, b, c] of tri[j]) { const s = (p, q) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]), u = s(a, b), v = s(b, c), w = s(c, a); m = Math.min(m, u >= 0 && v >= 0 && w >= 0 || u <= 0 && v <= 0 && w <= 0 ? 0 : Math.min(seg(x, z, a, b), seg(x, z, b, c), seg(x, z, c, a))); } return [x, z, Math.floor(m * 10) / 10]; }).filter(q => q[2] >= 1.5);
}
