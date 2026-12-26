// Confere o pacote: node tools/integ/confere-dist.mjs /home/claude/lfc-release/dist
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2];
const walk = (d, pre = '') => readdirSync(join(DIST, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(join(d, f.name), `${pre}${f.name}/`) : [`${pre}${f.name}`]));
const files = walk('').sort();
const bad = [], note = [];
const size = files.reduce((n, f) => n + statSync(join(DIST, f)).size, 0);
console.log(`arquivos: ${files.length}; bytes: ${size} (${(size / 1e6).toFixed(2)} MB)`);
const byDir = {}; for (const f of files) { const d = f.includes('/') ? f.split('/').slice(0, 2).join('/').replace(/\/[^/]*\.[a-z0-9]+$/i, '') : '.'; byDir[d] = (byDir[d] || 0) + 1; }
console.log('por pasta:', JSON.stringify(byDir));

// CNAME
const cname = existsSync(join(DIST, 'CNAME')) ? readFileSync(join(DIST, 'CNAME'), 'utf8') : null;
console.log('CNAME:', JSON.stringify(cname));
if (cname !== 'legacyfc.rodriguesengsoftware.com\n') bad.push('CNAME ausente ou diferente');

// versao.json
let v = null; try { v = JSON.parse(readFileSync(join(DIST, 'versao.json'), 'utf8')); } catch (e) { bad.push('versao.json: ' + e.message); }
console.log('versao.json:', JSON.stringify(v));
if (v && v.arquivos !== files.length - 1) note.push(`versao.json diz ${v.arquivos} arquivos; no disco há ${files.length} (com o próprio versao.json)`);

// service worker
const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
const grab = (name) => { const m = sw.match(new RegExp(`^const ${name} = ([^;]*);`, 'm')); return m ? JSON.parse(m[1]) : null; };
const VERSION = grab('VERSION'), FILES = grab('FILES'), LIBS = grab('LIBS');
console.log('sw VERSION:', VERSION, '| FILES:', FILES && Object.keys(FILES).length, '| LIBS:', JSON.stringify(LIBS));
if (v && VERSION !== v.versao) bad.push('versão do sw.js diferente de versao.json');
const pwa = readFileSync(join(DIST, 'js/pwa.js'), 'utf8').match(/^const VERSION = ([^;]*);/m);
if (!pwa || JSON.parse(pwa[1]) !== VERSION) bad.push('versão de js/pwa.js diferente da do sw.js');
const listed = new Set(Object.keys(FILES || {}).map((p) => (p === './' ? 'index.html' : p)));
const missing = [...listed].filter((p) => !files.includes(p));
if (missing.length) bad.push('na lista do sw e fora do pacote: ' + missing.join(', '));
const sum = (data) => createHash('sha256').update(data).digest('hex').slice(0, 16);
let wrong = 0;
for (const [p, h] of Object.entries(FILES || {})) { const f = p === './' ? 'index.html' : p; if (files.includes(f) && f !== 'js/pwa.js' && sum(readFileSync(join(DIST, f))) !== h) { wrong++; if (wrong < 6) note.push(`resumo diferente do arquivo gravado: ${f}`); } }
console.log('resumos conferidos; diferentes (fora js/pwa.js, carimbado depois):', wrong);
const outside = files.filter((f) => !listed.has(f));
console.log('no pacote e fora da lista sem internet:', outside.join(', '));
const expected = /^(sw\.js|404\.html|robots\.txt|\.nojekyll|CNAME|versao\.json|icons\/(icon-512|maskable-\d+|apple-touch-icon)\.png)$/;
const unexpected = outside.filter((f) => !expected.test(f));
if (unexpected.length) bad.push('fora da lista sem internet sem motivo: ' + unexpected.join(', '));

// o que não pode ir
const banned = files.filter((f) => /^(dev|tests|tools|docs|out)\//.test(f) || /\.md$/i.test(f) || /selftest/.test(f) || /\.(map|py|pyc)$/.test(f) || /(^|\/)\./.test(f) && f !== '.nojekyll');
if (banned.length) bad.push('não deveria ir ao ar: ' + banned.join(', '));
console.log('proibidos no pacote:', banned.length);

// referências do index.html
const html = readFileSync(join(DIST, 'index.html'), 'utf8');
for (const [, link] of html.matchAll(/\b(?:href|src)="([^"#]+)"/g)) { if (/^https?:/.test(link)) { console.log('externo no index.html:', link); continue; } if (!files.includes(link)) bad.push('index.html pede ' + link); }
// maiores arquivos
console.log('maiores:', files.map((f) => [statSync(join(DIST, f)).size, f]).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([n, f]) => `${f} ${(n / 1024).toFixed(0)} KB`).join('; '));
for (const n of note) console.log('nota:', n);
console.log(bad.length ? 'PROBLEMAS:\n- ' + bad.join('\n- ') : 'PACOTE OK');
process.exit(bad.length ? 1 : 0);
