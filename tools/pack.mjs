// Monta dist/: só o que vai ao ar, pronto para qualquer hospedagem de arquivos estáticos (raiz de um domínio ou subpasta).
//
//   node tools/pack.mjs                    # monta em dist/
//   node tools/pack.mjs --saida /tmp/jogo  # monta em outra pasta
//   node tools/pack.mjs --sem-dominio      # sem o arquivo CNAME, para hospedar em outro endereço
//
// dist/ é o conteúdo exato do ramo gh-pages, que o GitHub Pages publica (tools/publish-pages.sh prepara o ramo).
//
// As pastas css/, js/, assets/ e icons/ entram inteiras: arquivo novo vai ao ar e para a cópia sem internet sem mexer aqui.
//
// O código é copiado como está. Três coisas são gravadas no pacote: a versão em sw.js e js/pwa.js, a lista de arquivos com
// o resumo de cada um em sw.js (para o jogo abrir sem internet) e versao.json (para conferir o que está no ar).
// A versão sai do conteúdo: empacotar de novo sem mudar nada dá a mesma versão, e ninguém recebe aviso à toa.
// Antes de gravar, confere a sintaxe, os arquivos importados e os caminhos. Com qualquer problema, termina com código 1.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = process.argv.indexOf('--saida');
const OUT = resolve(at > 0 ? process.argv[at + 1] : join(ROOT, 'dist'));

const DOMAIN = 'legacyfc.rodriguesengsoftware.com';

const SINGLE = ['index.html', '404.html', 'robots.txt', '.nojekyll', 'manifest.webmanifest', 'sw.js'];
const FOLDERS = ['css', 'js', 'assets', 'icons'];
const LEAVE = [/(^|\/)\./, /\.(md|map|py|txt)$/, /^icons\/icone/, /(^|\/)selftest\.js$/];      // rascunho, fonte dos ícones e teste não vão ao ar
// fora da cópia que abre sem internet: não são o jogo, ou são imagens que só o instalador usa
const ONLINE_ONLY = [/^sw\.js$/, /^404\.html$/, /^robots\.txt$/, /^\.nojekyll$/, /^icons\/(icon-512|maskable-\d+|apple-touch-icon)\.png$/];

const sum = (data, size = 16) => createHash('sha256').update(data).digest('hex').slice(0, size);
const problems = [];

// ---------- o que entra ----------
function walk(dir) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${dir}/${f.name}`) : f.isFile() ? [`${dir}/${f.name}`] : []));
}
const files = new Map();      // caminho → conteúdo
for (const path of [...SINGLE, ...FOLDERS.flatMap((d) => walk(d).filter((p) => !LEAVE.some((r) => r.test(p))))].sort()) {
  if (existsSync(join(ROOT, path))) files.set(path, readFileSync(join(ROOT, path)));
  else problems.push(`falta ${path}`);
}
const text = (path) => files.get(path).toString('utf8');
const scripts = [...files.keys()].filter((p) => p.endsWith('.js'));

// ---------- conferência ----------
const libs = new Set();
const uncommented = (code) => code.replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
for (const path of [...scripts.filter((p) => p !== 'sw.js'), 'index.html', ...[...files.keys()].filter((p) => p.endsWith('.css'))]) {
  const code = uncommented(text(path)), here = posix.dirname(path);
  for (const [url] of code.matchAll(/https:\/\/cdn\.jsdelivr\.net\/npm\/[^\s'"`)]+/g)) libs.add(url);
  const links = path.endsWith('.js')
    ? [...code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)]
    : [...code.matchAll(path.endsWith('.css') ? /url\(\s*['"]?(?!data:|#)([^'")]+)/g : /\b(?:href|src)="([^"#]+)"/g)];
  for (const [, link] of links) {
    if (/^https?:/.test(link)) continue;
    if (link.startsWith('/')) problems.push(`${path}: "${link}" começa na raiz do domínio e quebra numa subpasta`);
    else if (!files.has(posix.normalize(posix.join(here, link)))) problems.push(`${path} pede ${link}, que não existe`);
  }
  if (/['"`(]\/(css|js|assets|icons)\//.test(code)) problems.push(`${path}: caminho que começa na raiz do domínio quebra numa subpasta`);
}
if (files.has('manifest.webmanifest')) {
  try {
    for (const { src } of JSON.parse(text('manifest.webmanifest')).icons) if (!files.has(src)) problems.push(`manifesto pede ${src}, que não existe`);
  } catch (err) { problems.push(`manifest.webmanifest: ${err.message}`); }
}
const queue = [...scripts];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const path = queue.shift();
    await new Promise((done) => {
      execFile(process.execPath, ['--check', join(ROOT, path)], (err, _, stderr) => { if (err) problems.push(`${path} com erro de sintaxe:\n${String(stderr).trim()}`); done(); });
    });
  }
}));

// ---------- versão ----------
const version = sum([...files].map(([p, data]) => p + sum(data)).join('\n'), 10);
const built = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date());
function stamp(path, name, value) {
  if (!files.has(path)) return;
  const line = new RegExp(`^const ${name} = [^;]*;`, 'm'), code = text(path);
  if (!line.test(code)) { problems.push(`${path} não tem a linha "const ${name} = …;" para gravar a versão`); return; }
  files.set(path, Buffer.from(code.replace(line, () => `const ${name} = ${JSON.stringify(value)};`)));
}
stamp('js/pwa.js', 'VERSION', version);
stamp('js/pwa.js', 'BUILT', built);
const offline = Object.fromEntries([...files].filter(([p]) => !ONLINE_ONLY.some((r) => r.test(p))).map(([p, data]) => [p === 'index.html' ? './' : p, sum(data)]));
stamp('sw.js', 'VERSION', version);
stamp('sw.js', 'FILES', offline);
stamp('sw.js', 'LIBS', [...libs].sort());

if (problems.length) {
  console.error('O pacote não foi gravado:\n- ' + problems.join('\n- '));
  process.exit(1);
}

// ---------- gravação ----------
if (!process.argv.includes('--sem-dominio')) files.set('CNAME', Buffer.from(DOMAIN + '\n'));
if (existsSync(OUT) && readdirSync(OUT).length) {
  if (!existsSync(join(OUT, 'versao.json'))) { console.error(`${OUT} já tem coisas que este programa não criou. Escolha outra pasta com --saida.`); process.exit(1); }
  rmSync(OUT, { recursive: true });
}
const total = [...files.values()].reduce((n, data) => n + data.length, 0);
files.set('versao.json', Buffer.from(JSON.stringify({ versao: version, montado: built, arquivos: files.size, bytes: total }, null, 2) + '\n'));
for (const [path, data] of files) {
  mkdirSync(dirname(join(OUT, path)), { recursive: true });
  writeFileSync(join(OUT, path), data);
}
console.log(`Versão ${version}, montada em ${built}: ${files.size} arquivos, ${(total / 1e6).toFixed(1)} MB em ${OUT}`);
console.log(`Sem internet: ${Object.keys(offline).length} arquivos e ${libs.size} bibliotecas da CDN.`);
