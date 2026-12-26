// Confere a ligação entre os módulos do jogo sem abrir o navegador.
//
// Para cada arquivo .js de js/ (e sw.js), lê os `import` e os `export` e aponta:
//   ERRO   arquivo importado que não existe
//   ERRO   nome importado que o outro módulo não exporta (quebra a página inteira)
//   ERRO   chamada `ns.nome(...)` num `import * as ns` em que `nome` não é exportado
//   aviso  leitura `ns.nome` (sem chamada) de nome não exportado
//
// Uso: node tools/check-imports.mjs [--avisos] [pasta ...]
// Sai com código 1 se houver ERRO. Não executa nenhum módulo: é só leitura de texto.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const showWarnings = args.includes('--avisos');
const roots = args.filter((a) => !a.startsWith('--'));
const START = (roots.length ? roots : ['js', 'sw.js']).map((p) => resolve(ROOT, p));

function walk(p, out = []) {
  if (!existsSync(p)) return out;
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const name of readdirSync(p)) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      walk(join(p, name), out);
    }
  } else if (/\.(js|mjs)$/.test(p)) out.push(p);
  return out;
}

// Tira comentários e o conteúdo dos textos com crase (inclusive crase dentro de ${ }), preservando o código.
function strip(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  const stack = []; // contextos abertos: { tpl: true } ou { expr: true, depth }
  const top = () => stack[stack.length - 1];
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    const ctx = top();
    if (ctx && ctx.tpl) {
      if (c === '\\') { out += src[i + 1] === '\n' ? ' \n' : '  '; i += 2; continue; }
      if (c === '`') { out += '`'; stack.pop(); i++; continue; }
      if (c === '$' && d === '{') { out += '  '; stack.push({ expr: true, depth: 0 }); i += 2; continue; }
      out += c === '\n' ? '\n' : ' ';
      i++;
      continue;
    }
    if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? n : end + 2;
      out += src.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
    } else if (c === '/' && d === '/') {
      const end = src.indexOf('\n', i);
      const stop = end < 0 ? n : end;
      out += ' '.repeat(stop - i);
      i = stop;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      out += src.slice(i, Math.min(j + 1, n));
      i = j + 1;
    } else if (c === '`') {
      out += '`';
      stack.push({ tpl: true });
      i++;
    } else if (ctx && ctx.expr && c === '{') {
      ctx.depth++; out += c; i++;
    } else if (ctx && ctx.expr && c === '}') {
      if (ctx.depth === 0) { stack.pop(); out += ' '; } else { ctx.depth--; out += c; }
      i++;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

const cache = new Map();

function parse(file) {
  if (cache.has(file)) return cache.get(file);
  const raw = readFileSync(file, 'utf8');
  const src = strip(raw);
  const info = { file, imports: [], exports: new Set(), stars: [], open: false, namespaces: [], dynamic: [], src };
  cache.set(file, info);

  const lineOf = (idx) => src.slice(0, idx).split('\n').length;

  // import ... from '...'
  const reImport = /(^|[\n;])\s*import\s+([^'"`;]*?)\s*from\s*(['"])([^'"]+)\3/g;
  let m;
  while ((m = reImport.exec(src))) {
    const clause = m[2].trim();
    const spec = m[4];
    const item = { spec, line: lineOf(m.index + Math.max(0, m[0].search(/import|export/))), names: [], ns: null, def: null };
    let rest = clause;
    const brace = rest.match(/\{([\s\S]*?)\}/);
    if (brace) {
      for (const part of brace[1].split(',')) {
        const p = part.trim();
        if (!p) continue;
        const [orig] = p.split(/\s+as\s+/);
        item.names.push(orig.trim());
      }
      rest = rest.replace(brace[0], '');
    }
    const star = rest.match(/\*\s*as\s+([\w$]+)/);
    if (star) { item.ns = star[1]; rest = rest.replace(star[0], ''); }
    const def = rest.replace(/,/g, ' ').trim();
    if (def) item.def = def;
    info.imports.push(item);
    if (item.ns) info.namespaces.push({ ns: item.ns, spec });
  }
  // import '...'
  const reSide = /(^|[\n;])\s*import\s*(['"])([^'"]+)\2/g;
  while ((m = reSide.exec(src))) info.imports.push({ spec: m[3], line: lineOf(m.index + Math.max(0, m[0].search(/import|export/))), names: [], ns: null, def: null });
  // import('...')
  const reDyn = /\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g;
  while ((m = reDyn.exec(src))) info.dynamic.push({ spec: m[2], line: lineOf(m.index) });

  // export * from / export * as ns from
  const reStar = /(^|[\n;])\s*export\s*\*\s*(?:as\s+([\w$]+)\s+)?from\s*(['"])([^'"]+)\3/g;
  while ((m = reStar.exec(src))) {
    if (m[2]) info.exports.add(m[2]);
    else info.stars.push({ spec: m[4], line: lineOf(m.index + Math.max(0, m[0].search(/import|export/))) });
  }
  // export { a, b as c } [from '...']
  const reList = /(^|[\n;])\s*export\s*\{([\s\S]*?)\}\s*(?:from\s*(['"])([^'"]+)\3)?/g;
  while ((m = reList.exec(src))) {
    const from = m[4] || null;
    const origs = [];
    for (const part of m[2].split(',')) {
      const p = part.trim();
      if (!p) continue;
      const bits = p.split(/\s+as\s+/);
      info.exports.add((bits[1] || bits[0]).trim());
      origs.push(bits[0].trim());
    }
    if (from) info.imports.push({ spec: from, line: lineOf(m.index + Math.max(0, m[0].search(/import|export/))), names: origs.filter((x) => x !== 'default'), ns: null, def: null, reexport: true });
  }
  // export const/let/var com um ou mais declaradores: `export const A = 1, B = 2;` e desestruturação.
  const bare = src.replace(/(['"])(?:\\.|(?!\1)[^\\\n])*\1/g, (t) => t[0] + ' '.repeat(Math.max(0, t.length - 2)) + t[0]);
  info.bare = bare;
  const reDecl = /(^|[\n;}])\s*export\s+(?:const|let|var)\s+/g;
  while ((m = reDecl.exec(bare))) {
    let i = m.index + m[0].length;
    let depth = 0;
    let start = i;
    const parts = [];
    const CONT = /[,=+\-*/(\[{?:&|<>!~^%]$/;
    for (; i < bare.length; i++) {
      const ch = bare[i];
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') { if (depth === 0) break; depth--; }
      else if (ch === ',' && depth === 0) { parts.push(bare.slice(start, i)); start = i + 1; }
      else if (ch === ';' && depth === 0) break;
      else if (ch === '\n' && depth === 0) {
        const sofar = bare.slice(start, i).trimEnd();
        const next = bare.slice(i).match(/^\s*(\S)/);
        const nextCh = next ? next[1] : '';
        if (sofar && !CONT.test(sofar) && !/[,.?:+\-*/&|=)\]}]/.test(nextCh)) break;
      }
    }
    parts.push(bare.slice(start, i));
    for (const part of parts) {
      const head = part.trim();
      if (!head) continue;
      if (head.startsWith('{') || head.startsWith('[')) {
        const close = head.startsWith('{') ? '}' : ']';
        const inner = head.slice(1, head.indexOf(close));
        for (const piece of inner.split(',')) {
          const q = piece.trim();
          if (!q) continue;
          const bits = q.split(':');
          const nm = (bits[1] || bits[0]).split('=')[0].replace(/^\.\.\./, '').trim();
          if (/^[\w$]+$/.test(nm)) info.exports.add(nm);
        }
      } else {
        const nm = head.split(/[\s=:]/)[0];
        if (/^[\w$]+$/.test(nm)) info.exports.add(nm);
      }
    }
  }
  // export function / async function / function* / class
  const reFn = /(^|[\n;}])\s*export\s+(?:async\s+)?(?:function\s*\*?|class)\s+([\w$]+)/g;
  while ((m = reFn.exec(src))) info.exports.add(m[2]);
  if (/(^|[\n;}])\s*export\s+default\b/.test(src)) info.exports.add('default');
  return info;
}

function resolveSpec(fromFile, spec) {
  if (/^(https?:)?\/\//.test(spec)) return { external: true };
  if (!spec.startsWith('.') && !spec.startsWith('/')) return { external: true }; // node:..., pacote
  const target = spec.startsWith('/') ? join(ROOT, spec) : resolve(dirname(fromFile), spec);
  return { file: target.split('?')[0] };
}

// Conjunto de nomes exportados, seguindo `export *`. `open` = reexporta de fora (CDN): qualquer nome vale.
function exportsOf(file, seen = new Set()) {
  if (seen.has(file)) return { names: new Set(), open: false };
  seen.add(file);
  const info = parse(file);
  const names = new Set(info.exports);
  let open = false;
  for (const s of info.stars) {
    const r = resolveSpec(file, s.spec);
    if (r.external) { open = true; continue; }
    if (!existsSync(r.file)) continue;
    const sub = exportsOf(r.file, seen);
    for (const nm of sub.names) if (nm !== 'default') names.add(nm);
    open = open || sub.open;
  }
  return { names, open };
}

const files = START.flatMap((p) => walk(p));
const errors = [];
const warnings = [];
const rel = (f) => relative(ROOT, f);

for (const file of files) {
  const info = parse(file);
  const all = [...info.imports, ...info.stars.map((s) => ({ ...s, names: [] })), ...info.dynamic.map((d) => ({ ...d, names: [], dyn: true }))];
  for (const imp of all) {
    const r = resolveSpec(file, imp.spec);
    if (r.external) continue;
    if (!existsSync(r.file)) {
      errors.push(`${rel(file)}:${imp.line}  importa "${imp.spec}", que não existe`);
      continue;
    }
    if (!/\.(js|mjs)$/.test(r.file)) continue;
    const ex = exportsOf(r.file);
    if (ex.open) continue;
    for (const nm of imp.names || []) {
      if (!ex.names.has(nm)) errors.push(`${rel(file)}:${imp.line}  importa { ${nm} } de "${imp.spec}", que não exporta esse nome`);
    }
    if (imp.def && !ex.names.has('default')) errors.push(`${rel(file)}:${imp.line}  importa o padrão de "${imp.spec}", que não tem export default`);
  }
  // usos de namespaces
  for (const { ns, spec } of info.namespaces) {
    const r = resolveSpec(file, spec);
    if (r.external || !existsSync(r.file)) continue;
    const ex = exportsOf(r.file);
    if (ex.open) continue;
    const re = new RegExp(`(?<![\\w$.])${ns.replace(/\$/g, '\\$')}\\.([A-Za-z_$][\\w$]*)(\\s*\\()?`, 'g');
    let m;
    const seen = new Set();
    while ((m = re.exec(info.bare))) {
      const name = m[1];
      if (ex.names.has(name) || seen.has(name + (m[2] ? '(' : ''))) continue;
      seen.add(name + (m[2] ? '(' : ''));
      const line = info.bare.slice(0, m.index).split('\n').length;
      const msg = `${rel(file)}:${line}  usa ${ns}.${name}${m[2] ? '()' : ''}, que "${spec}" não exporta`;
      if (m[2]) errors.push(msg); else warnings.push(msg);
    }
  }
}

if (errors.length) {
  console.log(`ERROS (${errors.length}):`);
  for (const e of errors) console.log('  ' + e);
}
if (warnings.length) {
  console.log(`avisos (${warnings.length})${showWarnings ? ':' : ' — rode com --avisos para listar'}`);
  if (showWarnings) for (const w of warnings) console.log('  ' + w);
}
console.log(`${files.length} arquivos conferidos; ${errors.length} erro(s), ${warnings.length} aviso(s).`);
process.exit(errors.length ? 1 : 0);
