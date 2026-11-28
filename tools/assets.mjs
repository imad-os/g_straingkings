// Downloads the game's photo materials (Poly Haven, CC0) and packs them into GPU-compressed texture arrays:
//   assets/tex/albedo.ktx2  (sRGB-ish colour, 1024 x 1024 per layer)   assets/tex/normal.ktx2 (512 x 512 per layer)
// KTX2 / Basis UASTC with mipmaps: the game turns them into ASTC / ETC2 on TVs and BC7 on PCs (DESIGN.md 9).
// Raw downloads go to raw/polyhaven/ (not committed). Credits: assets/LICENSES/polyhaven.txt.
//   node tools/assets.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

// the layer order is the material id used by the shaders (src/world/materials.js)
export const LAYERS = [
    ['plaster', 'painted_plaster_wall'],   // 0 facades (tinted per building)
    ['plaster2', 'grey_plaster_02'],       // 1 back and courtyard walls
    ['stone', 'large_sandstone_blocks'],   // 2 ground-floor stone base
    ['roof', 'concrete_floor_01'],         // 3 flat roofs, terraces
    ['rolling', 'painted_metal_shutter'],  // 4 shops' rolling shutters
    ['shutter', 'wood_shutter'],           // 5 window shutters (tinted blue / green / white)
    ['asphalt', 'asphalt_02'],             // 6 streets
    ['paving', 'granite_tile'],            // 7 sidewalks
    ['curb', 'brushed_concrete'],          // 8 curbs, yards, poles' bases
    ['cobble', 'cobblestone_floor_08'],    // 9 the medina's lanes
    ['grass', 'leafy_grass'],              // 10 parks, gardens
    ['sand', 'sand_01']                    // 11 beaches
];
const RAW = 'raw/polyhaven', OUT = 'assets/tex', BASISU = 'node_modules/basis_universal/bin/basisu';
fs.mkdirSync(RAW, { recursive: true }); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync('assets/LICENSES', { recursive: true });

async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r; }
const credits = [];
for (const [key, id] of LAYERS) {
    const info = await (await get('https://api.polyhaven.com/info/' + id)).json();
    const files = await (await get('https://api.polyhaven.com/files/' + id)).json();
    credits.push(`${key}: "${info.name}" (${id}) by ${Object.keys(info.authors || {}).join(', ')}, https://polyhaven.com/a/${id}, CC0`);
    for (const [map, want] of [['diff', 'Diffuse'], ['nor', 'nor_gl']]) {
        const f = path.join(RAW, `${id}_${map}_1k.jpg`);
        if (fs.existsSync(f)) continue;
        const url = files[want] && files[want]['1k'] && files[want]['1k'].jpg && files[want]['1k'].jpg.url;
        if (!url) throw new Error('no ' + want + ' for ' + id);
        fs.writeFileSync(f, Buffer.from(await (await get(url)).arrayBuffer()));
        console.log('downloaded', f);
    }
}
fs.writeFileSync('assets/LICENSES/polyhaven.txt', 'Photo materials from Poly Haven (https://polyhaven.com), CC0 1.0 (public domain).\n\n' + credits.join('\n') + '\n');

// resize (and make tileable sizes square), then pack as 2D arrays
const tmp = path.join(RAW, 'png'); fs.mkdirSync(tmp, { recursive: true });
async function prep(map, size) {
    const out = [];
    for (const [key, id] of LAYERS) {
        const f = path.join(tmp, `${key}_${map}_${size}.png`);
        await sharp(path.join(RAW, `${id}_${map}_1k.jpg`)).resize(size, size, { fit: 'fill' }).png().toFile(f);
        out.push(f);
    }
    return out;
}
// ETC1S at the highest quality: ~0.2 MB per 1024² layer (UASTC was ~1.1 MB: far over the download budget).
// Normal maps keep X in the colour and Y in alpha (-separate_rg_to_color_alpha): the shader rebuilds Z.
function pack(files, file, normal) {
    const args = ['-ktx2', '-q', '255', '-comp_level', '2', '-mipmap', '-tex_type', '2darray', '-y_flip'];
    if (normal) args.push('-normal_map', '-separate_rg_to_color_alpha');
    args.push(...files, '-output_file', file);
    execFileSync(BASISU, args, { stdio: ['ignore', 'ignore', 'inherit'] });
    console.log(file, (fs.statSync(file).size / 1024).toFixed(0) + ' KB');
}
pack(await prep('diff', 1024), path.join(OUT, 'albedo.ktx2'), false);
pack(await prep('nor', 512), path.join(OUT, 'normal.ktx2'), true);
// the Basis transcoder (three.js r170 copy, Apache-2.0) next to them, loaded at run time with ?v=
fs.copyFileSync('node_modules/three/examples/jsm/libs/basis/basis_transcoder.js', path.join(OUT, 'basis_transcoder.js'));
fs.copyFileSync('node_modules/three/examples/jsm/libs/basis/basis_transcoder.wasm', path.join(OUT, 'basis_transcoder.wasm'));
fs.writeFileSync('assets/LICENSES/basis.txt', 'basis_transcoder.js / .wasm: Basis Universal (Binomial LLC), Apache License 2.0, via three.js r170.\n');
