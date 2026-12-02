// Brings the game's one-shot recordings to one loudness scale (0.10.11, owner 2026-12-01: "all audio files at the same level,
// or as fits: an explosion louder than the rest"). Each source is trimmed (silence at the start, a fade at the end), set so its
// loudest 400 ms reach the target below (dB RMS), held under -1 dBFS by a limiter, and written as Ogg Vorbis into
// assets/audio/. The fire loop is set by its average loudness (LUFS) instead. Needs ffmpeg.
//   node tools/audio-level.mjs [source folder]   (sources: the owner's uploads, named as below; the game's own are re-levelled
//   from git's first copy in raw/audio-orig/, made once by this tool)
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const SRC = process.argv[2] || 'raw/owner-audio';
const ORIG = 'raw/audio-orig';
// [source, out (under assets/audio), target dB (max 400 ms RMS) or LUFS for loops, fade-out s, max length s]
const LIST = [
    [SRC + '/knife.mp3', 'sfx/knife.ogg', -14, 0.05, 1],
    [SRC + '/rifle.mp3', 'sfx/rifle.ogg', -8, 0.3, 1.9],
    [SRC + '/shotgun.mp3', 'sfx/shotgun.ogg', -6, 0.6, 3],
    [SRC + '/petrol_bomb.mp3', 'sfx/blast.ogg', -4, 0.3, 2.2],
    [SRC + '/fire.mp3', 'loop/fire.ogg', 'L-26', 0.04, 30],   // (looped: 30 s, a short fade at both ends against a click)
    // (0.16.4) the phone's ringtones and notification sounds, a car alarm (the owner's recordings): calm levels, the phone's under
    // the guns', the alarm loud (it is heard from the street, fading with the distance)
    [SRC + '/ringtone1.mp3', 'sfx/ring_1.ogg', -18, 0.05, 11], [SRC + '/ringtone2.mp3', 'sfx/ring_2.ogg', -18, 0.05, 9],
    [SRC + '/notification1.mp3', 'sfx/note_1.ogg', -18, 0.1, 3.1], [SRC + '/notification2.mp3', 'sfx/note_2.ogg', -18, 0.1, 2.5],
    [SRC + '/car_alarm.mp3', 'sfx/car_alarm.ogg', -12, 0.05, 5],
    [ORIG + '/pistol_0.ogg', 'sfx/pistol_0.ogg', -10, 0, 0], [ORIG + '/pistol_1.ogg', 'sfx/pistol_1.ogg', -10, 0, 0], [ORIG + '/pistol_2.ogg', 'sfx/pistol_2.ogg', -10, 0, 0],
    [ORIG + '/smg_0.ogg', 'sfx/smg_0.ogg', -10, 0, 0], [ORIG + '/smg_1.ogg', 'sfx/smg_1.ogg', -10, 0, 0], [ORIG + '/smg_2.ogg', 'sfx/smg_2.ogg', -10, 0, 0],
];
fs.mkdirSync(ORIG, { recursive: true });
for (const n of ['pistol_0', 'pistol_1', 'pistol_2', 'smg_0', 'smg_1', 'smg_2']) {           // the first copies, once
    const f = ORIG + '/' + n + '.ogg'; if (!fs.existsSync(f)) fs.copyFileSync('assets/audio/sfx/' + n + '.ogg', f);
}
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const ffErr = (args) => String(spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' }).stderr);   // (what ffmpeg prints: the measures)
function maxRms(file) {                                   // the loudest 400 ms (dB RMS)
    const out = ffErr(['-i', file, '-af', 'apad=pad_dur=0.5,astats=metadata=1:reset=0:length=0.4,ametadata=print:key=lavfi.astats.Overall.RMS_level', '-f', 'null', '-']);
    const v = [...out.matchAll(/RMS_level=(-?[\d.]+)/g)].map(m => +m[1]); return Math.max(...v);
}
function lufs(file) { const out = ffErr(['-i', file, '-af', 'ebur128', '-f', 'null', '-']); const m = [...out.matchAll(/I:\s+(-?[\d.]+) LUFS/g)]; return +m[m.length - 1][1]; }
const tmp = 'raw/audio-tmp.wav';
for (const [src, out, target, fade, maxLen] of LIST) {
    if (process.env.ONLY && !out.includes(process.env.ONLY)) continue;   // (ONLY=ring: just those)
    if (!fs.existsSync(src)) { console.log('missing', src); continue; }
    const pre = ['silenceremove=start_periods=1:start_threshold=-50dB'];
    if (maxLen) pre.push('atrim=0:' + maxLen);
    ff(['-i', src, '-af', pre.join(','), tmp]);
    const len = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp], { encoding: 'utf8' });
    const loop = typeof target === 'string';
    const now = loop ? lufs(tmp) : maxRms(tmp), want = loop ? +target.slice(1) : target;
    let gain = want - now, got = 0;
    fs.mkdirSync(path.dirname('assets/audio/' + out), { recursive: true });
    for (let k = 0; k < 4; k++) {                          // (the limiter holds the peaks down: more gain until the target is met)
        const af = ['volume=' + gain.toFixed(2) + 'dB', 'alimiter=limit=0.89:level=disabled'];
        if (fade) af.push('afade=t=out:st=' + Math.max(0, len - fade).toFixed(3) + ':d=' + fade);
        if (loop) af.push('afade=t=in:d=0.04');
        ff(['-i', tmp, '-af', af.join(','), '-c:a', 'libvorbis', '-q:a', '4', 'assets/audio/' + out]);
        got = loop ? lufs('assets/audio/' + out) : maxRms('assets/audio/' + out);
        if (Math.abs(got - want) < 0.5) break;
        gain += want - got;
    }
    console.log(out.padEnd(18), (loop ? 'LUFS ' : 'max RMS ') + now.toFixed(1) + ' -> ' + got.toFixed(1), '(' + len.toFixed(2) + ' s, ' + (fs.statSync('assets/audio/' + out).size / 1024).toFixed(0) + ' KB)');
}
fs.rmSync(tmp, { force: true });

// ---------------------------------------------------------------- music (0.11.0: the clubs, the cafés, the fight halls)
// CC0 tracks from Freesound (credited in assets/LICENSES/music.txt), in raw/music/<id>.ogg (their high-quality previews):
// cut to a loop of `len` s from `at` (the end cross-faded over 3 s into the start: no gap, no click), -20 LUFS, ~80 kbps
const MUSIC = [
    ['607313', 'club_1', 0, 88], ['607314', 'club_2', 0, 88], ['607315', 'club_3', 0, 88], ['607316', 'club_4', 0, 88], ['607317', 'club_5', 0, 88],
    ['593834', 'club_6', 0, 60], ['51252', 'club_7', 0, 75],
    ['178443', 'cafe_1', 20, 110], ['160461', 'cafe_2', 0, 70], ['700668', 'cafe_3', 10, 90], ['629174', 'cafe_4', 0, 44], ['425990', 'cafe_5', 10, 100],
    ['701528', 'fight_1', 0, 90],
];
if (fs.existsSync('raw/music') && !process.env.ONLY) {   // (ONLY=...: not the music)
    fs.mkdirSync('assets/audio/music', { recursive: true });
    for (const [id, out, at, len] of MUSIC) {
        const src = 'raw/music/' + id + '.ogg'; if (!fs.existsSync(src)) { console.log('missing', src); continue; }
        const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], { encoding: 'utf8' });
        const N = Math.min(len, dur - at - 3.2), X = 3;
        const fc = `[0]atrim=${at}:${at + N + X},asetpts=PTS-STARTPTS,asplit=3[a][b][c];` +
            `[a]atrim=0:${X},asetpts=PTS-STARTPTS,afade=t=in:d=${X}[h];[b]atrim=${N}:${N + X},asetpts=PTS-STARTPTS,afade=t=out:d=${X}[t];` +
            `[h][t]amix=inputs=2:normalize=0[x];[c]atrim=${X}:${N},asetpts=PTS-STARTPTS[m];[m][x]concat=n=2:v=0:a=1[o]`;
        ff(['-i', src, '-filter_complex', fc, '-map', '[o]', tmp]);
        const now = lufs(tmp), gain = -20 - now;
        ff(['-i', tmp, '-af', 'volume=' + gain.toFixed(2) + 'dB,alimiter=limit=0.89:level=disabled', '-ac', '2', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '1', 'assets/audio/music/' + out + '.ogg']);
        const f = 'assets/audio/music/' + out + '.ogg';
        console.log(('music/' + out).padEnd(18), 'LUFS ' + now.toFixed(1) + ' -> ' + lufs(f).toFixed(1), '(' + N.toFixed(0) + ' s loop, ' + (fs.statSync(f).size / 1024).toFixed(0) + ' KB)');
    }
    fs.rmSync(tmp, { force: true });
}
