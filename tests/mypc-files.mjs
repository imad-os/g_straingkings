// (0.71.0) the app's file count stays under My PC's limit for the USB copy (GUIDE section 27: a whole-app zip of more than 4000
// files, or more than 1 GB unpacked, is refused; a TV that missed the last 10 versions then never updates: owner 2026-12-16,
// "every time I open the game it starts to update from 0.55.2"). Counts what .github/workflows/mypc-zip.yml zips: every file
// of the repository but dot files / folders (git's own and .github). Keeps a margin: 3800 files, 900 MB.   node tests/mypc-files.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const all = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: ROOT, maxBuffer: 1 << 28 }).toString().split('\0');
const files = [...new Set(all)].filter((p) => p && !/(^|\/)\./.test(p) && p !== 'mypc-app.zip' && fs.existsSync(path.join(ROOT, p)));
const bytes = files.reduce((s, p) => s + fs.statSync(path.join(ROOT, p)).size, 0);
const dirs = new Set(); for (const p of files) { const d = p.split('/'); for (let k = 1; k < d.length; k++) dirs.add(d.slice(0, k).join('/')); }
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
ok(files.length + dirs.size <= 3800, files.length + ' files + ' + dirs.size + ' folders in the zip (My PC takes 4000 at most; kept under 3800)');
ok(bytes <= 900 * 1048576, (bytes / 1048576).toFixed(0) + ' MB unpacked (My PC takes 1 GB at most)');
const big = new Map(); for (const p of files) { const d = path.dirname(p); big.set(d, (big.get(d) || 0) + 1); }
console.log('most files: ' + [...big].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([d, n]) => d + ' ' + n).join(', '));
process.exit(fails ? 1 : 0);
