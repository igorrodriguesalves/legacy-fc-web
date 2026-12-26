// Confere a sintaxe de cada .js do jogo COMO MÓDULO, que é como o navegador lê.
// `node --check` lê como script e já deixou passar erro que derrubava a cena inteira (comentário engolindo um `catch`).
//   node --experimental-vm-modules --no-warnings tools/check-syntax.mjs [pastas...]     (padrão: js)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const roots = process.argv.slice(2).length ? process.argv.slice(2) : ['js'];
let n = 0, bad = 0;
function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f), s = statSync(p);
    if (s.isDirectory()) { if (f !== 'node_modules') walk(p); continue; }
    if (!p.endsWith('.js') && !p.endsWith('.mjs')) continue;
    n++;
    try { new vm.SourceTextModule(readFileSync(p, 'utf8'), { identifier: p }); }
    catch (e) { bad++; console.log(`x ${p}: ${e.message}`); }
  }
}
function one(p) {
  n++;
  try { new vm.SourceTextModule(readFileSync(p, 'utf8'), { identifier: p }); }
  catch (e) { bad++; console.log(`x ${p}: ${e.message}`); }
}
for (const r of roots) { if (statSync(r).isDirectory()) walk(r); else one(r); }
console.log(`${n} arquivos lidos como módulo; ${bad} com erro de sintaxe.`);
process.exit(bad ? 1 : 0);
