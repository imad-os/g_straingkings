// Bundles src/ into one classic script (dist/game.js, IIFE, Chromium 108) and stamps the version everywhere.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as esbuild from 'esbuild';
const v = JSON.parse(fs.readFileSync('mypc-app.json', 'utf8')).version;
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', target: 'chrome108', minify: !process.argv.includes('--dev'),
    sourcemap: false, outfile: 'dist/game.js', define: { __VERSION__: JSON.stringify(v) }, legalComments: 'none' });
console.log('dist/game.js', (fs.statSync('dist/game.js').size / 1024).toFixed(0) + ' KB');
execFileSync('node', ['tools/stamp.mjs'], { stdio: 'inherit' });
