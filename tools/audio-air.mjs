// (0.28.0) The airplane's and the RC vehicles' motors: four CC0 recordings from Freesound (their previews, kept in
// raw/freesound/<id>.ogg, none over 2 MB; credited in assets/LICENSES/freesound.txt): a small propeller plane, a Parrot
// drone, a model airplane's motor, a toy RC car. Cut, looped (the end cross-faded into the start), levelled; nothing is
// generated.   node tools/audio-air.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const tmp = 'raw/audio-tmp.wav';
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', '-loglevel', 'error', ...args]);
const lufs = (f) => { const m = [...String(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr).matchAll(/I:\s+(-?[\d.]+) LUFS/g)]; return +m[m.length - 1][1]; };
for (const [id, name, at, len, level] of [['403316', 'air_plane', 5.2, 5, -18], ['246351', 'air_quad', 8, 10, -19], ['675746', 'air_rcplane', 14, 12, -19], ['455105', 'air_rccar', 14.5, 9, -21]]) {
    const X = 1.5, fc = `[0]aformat=channel_layouts=mono,highpass=f=35,atrim=${at}:${at + len + X},asetpts=PTS-STARTPTS,asplit=3[a][b][c];` +
        `[a]atrim=0:${X},asetpts=PTS-STARTPTS,afade=t=in:d=${X}:curve=qsin[h];[b]atrim=${len}:${len + X},asetpts=PTS-STARTPTS,afade=t=out:d=${X}:curve=qsin[t];` +
        `[h][t]amix=inputs=2:normalize=0[x];[c]atrim=${X}:${len},asetpts=PTS-STARTPTS[m];[x][m]concat=n=2:v=0:a=1[o]`;
    ff(['-i', 'raw/freesound/' + id + '.ogg', '-filter_complex', fc, '-map', '[o]', '-ar', '32000', tmp]);
    const out = 'assets/audio/loop/' + name + '.ogg', now = lufs(tmp); let gain = level - now, got = now;
    for (let k = 0; k < 4; k++) { ff(['-i', tmp, '-af', 'volume=' + gain.toFixed(2) + 'dB,alimiter=limit=0.89:level=disabled', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '2', out]); got = lufs(out); if (Math.abs(got - level) < 0.6) break; gain += level - got; }
    const size = fs.statSync(out).size; if (size > 2e6) throw new Error(out + ' is over 2 MB');
    console.log(out, now.toFixed(1), '->', got.toFixed(1), (size / 1024).toFixed(0), 'KB');
}
fs.rmSync(tmp, { force: true });
