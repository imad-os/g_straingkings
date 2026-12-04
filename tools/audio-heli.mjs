// (0.21.0) His helicopter's sound: two CC0 recordings of a Robinson R44 by geoffvt on Freesound (their previews, kept in
// raw/freesound/<id>.mp3, none over 2 MB: the owner's rule; credited in assets/LICENSES/freesound.txt): on the ground with
// the rotor turning, and in flight. Cut, looped (the end cross-faded into the start), levelled; nothing is generated.
//   node tools/audio-heli.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const tmp = 'raw/audio-tmp.wav';
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', '-loglevel', 'error', ...args]);
const lufs = (f) => { const m = [...String(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr).matchAll(/I:\s+(-?[\d.]+) LUFS/g)]; return +m[m.length - 1][1]; };
for (const [id, name, at, len, level] of [['810715', 'fly_idle', 0.6, 7, -20], ['835994', 'fly_run', 63.5, 11, -17]]) {
    const X = 1.5, fc = `[0]aformat=channel_layouts=mono,highpass=f=35,atrim=${at}:${at + len + X},asetpts=PTS-STARTPTS,asplit=3[a][b][c];` +
        `[a]atrim=0:${X},asetpts=PTS-STARTPTS,afade=t=in:d=${X}:curve=qsin[h];[b]atrim=${len}:${len + X},asetpts=PTS-STARTPTS,afade=t=out:d=${X}:curve=qsin[t];` +
        `[h][t]amix=inputs=2:normalize=0[x];[c]atrim=${X}:${len},asetpts=PTS-STARTPTS[m];[x][m]concat=n=2:v=0:a=1[o]`;
    ff(['-i', 'raw/freesound/' + id + '.mp3', '-filter_complex', fc, '-map', '[o]', '-ar', '32000', tmp]);
    const out = 'assets/audio/loop/' + name + '.ogg', now = lufs(tmp); let gain = level - now, got = now;
    for (let k = 0; k < 4; k++) { ff(['-i', tmp, '-af', 'volume=' + gain.toFixed(2) + 'dB,alimiter=limit=0.89:level=disabled', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '2', out]); got = lufs(out); if (Math.abs(got - level) < 0.6) break; gain += level - got; }
    const size = fs.statSync(out).size; if (size > 2e6) throw new Error(out + ' is over 2 MB');
    console.log(out, now.toFixed(1), '->', got.toFixed(1), (size / 1024).toFixed(0), 'KB');
}
fs.rmSync(tmp, { force: true });
