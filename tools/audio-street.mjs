// (0.20.0) The crash sounds and the places' backgrounds, made from CC0 recordings on Freesound (their previews, kept in
// raw/freesound/<id>.mp3, none over 2 MB: the owner's rule; credited in assets/LICENSES/freesound.txt). Cut, levelled and
// encoded to Ogg Vorbis mono; nothing is generated. Needs ffmpeg.     node tools/audio-street.mjs [source folder]
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
const SRC = process.argv[2] || 'raw/freesound', tmp = 'raw/audio-tmp.wav', MAX = 2e6;
fs.mkdirSync('raw', { recursive: true });
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', '-loglevel', 'error', ...args]);
const ffErr = (args) => String(spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' }).stderr);
const maxRms = (f) => Math.max(...[...ffErr(['-i', f, '-af', 'apad=pad_dur=0.5,astats=metadata=1:reset=0:length=0.4,ametadata=print:key=lavfi.astats.Overall.RMS_level', '-f', 'null', '-']).matchAll(/RMS_level=(-?[\d.]+)/g)].map((m) => +m[1]));
const lufs = (f) => { const m = [...ffErr(['-i', f, '-af', 'ebur128', '-f', 'null', '-']).matchAll(/I:\s+(-?[\d.]+) LUFS/g)]; return +m[m.length - 1][1]; };
const secs = (f) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' });
function save(out, want, measure, extra) {
    const now = measure(tmp); let gain = want - now, got = now;
    for (let k = 0; k < 4; k++) {                                 // (the limiter holds the peaks: more gain until the level is met)
        ff(['-i', tmp, '-af', ['volume=' + gain.toFixed(2) + 'dB', 'alimiter=limit=0.89:level=disabled', ...extra].join(','), '-ac', '1', '-c:a', 'libvorbis', '-q:a', '2', out]);
        got = measure(out); if (Math.abs(got - want) < 0.6) break; gain += want - got;
    }
    const size = fs.statSync(out).size; if (size > MAX) throw new Error(out + ' is over 2 MB');
    console.log(out.padEnd(34), now.toFixed(1), '->', got.toFixed(1), '(' + secs(out).toFixed(2) + ' s, ' + (size / 1024).toFixed(0) + ' KB)');
}
// one-shots: [id, name, from s, to s, level (loudest 400 ms, dB RMS), fade-out s]
for (const [id, name, a, b, level, fade] of [
    ['237375', 'crash_0', 0.38, 2.3, -9, 0.5],          // a car crash
    ['592388', 'crash_1', 0, 2.4, -10, 0.5],            // a car crash with glass
    ['699587', 'crash_light', 0, 1.1, -13, 0.4],        // a ring of struck metal: a light knock between cars
    ['321477', 'hit_wall', 0, 0.8, -11, 0.2],           // concrete
    ['697758', 'scrape', 0.25, 2.2, -16, 0.4],          // metal dragged along
    ['587928', 'glass', 0, 1.3, -12, 0.2],              // a car window breaking
    ['276600', 'hit_body', 0.22, 0.62, -12, 0.08],      // a body struck
    ['534161', 'hit_bike', 0, 1.35, -11, 0.3],          // a bicycle going down
    ['774265', 'skid', 0, 1.5, -17, 0.25],              // tyres sliding
]) {
    ff(['-i', SRC + '/' + id + '.mp3', '-af', `atrim=${a}:${b},asetpts=PTS-STARTPTS,silenceremove=start_periods=1:start_threshold=-45dB`, '-ac', '1', tmp]);
    save('assets/audio/sfx/' + name + '.ogg', level, maxRms, ['afade=t=out:st=' + Math.max(0, secs(tmp) - fade).toFixed(3) + ':d=' + fade]);
}
// the backgrounds: [id, name, from s, length s, loudness (LUFS), cleaning]; the end cross-faded over 3 s into the start
// (no gap, no click). (A night recording was tried and left out: little but a hum and hiss.)
for (const [id, name, at, len, level, clean] of [
    ['451118', 'amb_city', 6, 33, -24, 'highpass=f=45'],       // a busy street in Casablanca: traffic, mopeds, no music (kyles; 0.23.0: the
    //                                                          Tangier one, 451117, had a radio all through it; 6-42 s: before a steady whine)
    ['520236', 'amb_medina', 20, 56, -27, 'highpass=f=80,afftdn=nr=14:nf=-62:tn=1'],    // an alley of the old town (Marrakesh): its recorder's hiss taken down
    ['561815', 'amb_harbour', 30, 56, -24, 'highpass=f=60,afftdn=nr=8:nf=-62:tn=1'],   // a harbour
]) {
    const X = 3;
    const fc = `[0]aformat=channel_layouts=mono,${clean},atrim=${at}:${at + len + X},asetpts=PTS-STARTPTS,asplit=3[a][b][c];` +
        `[a]atrim=0:${X},asetpts=PTS-STARTPTS,afade=t=in:d=${X}:curve=qsin[h];[b]atrim=${len}:${len + X},asetpts=PTS-STARTPTS,afade=t=out:d=${X}:curve=qsin[t];` +
        `[h][t]amix=inputs=2:normalize=0[x];[c]atrim=${X}:${len},asetpts=PTS-STARTPTS[m];[x][m]concat=n=2:v=0:a=1[o]`;
    ff(['-i', SRC + '/' + id + '.mp3', '-filter_complex', fc, '-map', '[o]', '-ar', '32000', tmp]);
    save('assets/audio/loop/' + name + '.ogg', level, lufs, []);
}
fs.rmSync(tmp, { force: true });
