// Puts the version of mypc-app.json on every own file index.html loads (?v=...), on the stylesheet's url()s (fonts) and on
// the VERSION in the code, so TVs never open old cached files (My PC guide, section 10). `--check` only checks.
import fs from 'node:fs';
const v = JSON.parse(fs.readFileSync('mypc-app.json', 'utf8')).version;
const check = process.argv.includes('--check');
let bad = 0;
function fix(file, re, to) {
    const s = fs.readFileSync(file, 'utf8'), n = s.replace(re, to);
    if (n !== s) { if (check) { console.log('not stamped: ' + file); bad++; } else fs.writeFileSync(file, n); }
}
for (const f of ['index.html', 'probe/index.html']) fix(f, /(src|href)="((?!https?:)[^"?]+)\?v=[^"]*"/g, (m, a, f) => `${a}="${f}?v=${v}"`);
fix('css/game.css', /url\((?!https?:|data:)([^)?]+)(\?v=[^)]*)?\)/g, (m, f) => `url(${f}?v=${v})`);   // the fonts
fix('probe/probe.js', /var VERSION = '[^']*';/, `var VERSION = '${v}';`);
if (check && bad) process.exit(1);
console.log((check ? 'checked ' : 'stamped ') + v);
