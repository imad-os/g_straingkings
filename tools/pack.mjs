// (0.71.0) packs the many small files the USB copy cannot take one by one (tools/lib/pack.mjs):
//   node tools/pack.mjs voices          assets/audio/voice/talk/*.ogg -> talk/p/*.bin (after tools/voices.py)
//   node tools/pack.mjs towns [id ...]  assets/towns/<id>/t/*.bin -> p/*.bin (tools/build-town.mjs does it itself)
import fs from 'node:fs';
import path from 'node:path';
import { packTalk, packTown } from './lib/pack.mjs';

const [what, ...ids] = process.argv.slice(2);
if (what === 'voices') {
    const r = packTalk('assets/audio/voice');
    console.log('voices: ' + r.lines + ' lines in ' + r.packs + ' packs');
} else if (what === 'towns') {
    const all = fs.readdirSync('assets/towns').filter((d) => fs.existsSync(path.join('assets/towns', d, 't')));
    for (const id of ids.length ? ids : all) {
        const r = packTown(path.join('assets/towns', id));
        console.log(id + ': ' + r.tiles + ' tiles in ' + r.packs + ' packs');
    }
} else {
    console.log('node tools/pack.mjs voices | towns [id ...]');
    process.exit(1);
}
