// O Node 22 trata `node --test tests/` como módulo; este índice carrega TODAS as suítes da pasta.
// Sem lista à mão: ela já deixou dez suítes de fora da bateria sem ninguém perceber (26/12/2026).
import { readdirSync } from 'node:fs';

const suites = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.mjs')).sort();
for (const f of suites) await import(new URL(f, import.meta.url).href);
