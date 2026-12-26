// Comercial e mundo vivo (docs/CONTRATO.md, seção 16): o que muda nos contratos quando sai uma lei e quando a torcida faz confusão.
// Quem chama é o módulo de mundo. Nada aqui gasta state.rng.
import { chance, createRng } from './rng.js';
import { addNews, brl } from './util.js';
import { BRANDS, RULES, SECTORS, SLOTS, TheBrand } from './commercial-data.js';
import { allDeals, joinText, moveCredit, removeDeal, roundPay, syncOwnSponsor } from './commercial-sponsors.js';

// Semanas que a proibição ainda vale, pelo evento de mundo que a criou; sem ele, um prazo curto de decreto.
export const lawWeeks = (state, sector) => Math.max(1, state.world?.active?.find((e) => e.effects?.bannedSectors?.includes(sector))?.weeksLeft ?? RULES.lawWeeks);

/* Regras mudaram: before e after são o state.world.rules de antes e de depois (o de depois já no lugar).
   Setor proibido: as propostas saem da mesa, a marca é coberta, o pagamento para e a decisão entra na fila de pendingEvent (lawEvent).
   Setor liberado: quem esperou coberto volta a aparecer e a pagar. Devolve { lines }, sem criar notícia: o evento de mundo já tem a dele. */
export function commercialOnRules(state, before, after) {
  const lines = [];
  if (!state.sponsors) return { lines };
  const old = before?.bannedSectors ?? [];
  const now = after?.bannedSectors ?? [];
  const lifted = old.filter((s) => !now.includes(s));
  const added = now.filter((s) => !old.includes(s));
  const memo = state.sim.commercial;

  const back = allDeals(state).filter((d) => d.covered && lifted.includes(d.brand.sector));
  for (const deal of back) {
    delete deal.covered;
    deal.suspended = 0;
  }
  if (back.length) lines.push(`Fim da proibição: ${joinText(back.map((d) => d.brand.name))} ${back.length === 1 ? 'volta a aparecer e a pagar' : 'voltam a aparecer e a pagar'}.`);
  if (lifted.includes(memo.law)) memo.law = null;

  for (const sector of added) {
    state.sponsors.offers = state.sponsors.offers.filter((o) => o.brand.sector !== sector);
    const hit = allDeals(state).filter((d) => d.brand.sector === sector);
    for (const deal of hit) {
      deal.covered = true;
      deal.suspended = Math.max(deal.suspended ?? 0, lawWeeks(state, sector));
    }
    if (hit.length) {
      memo.law = sector;
      lines.push(`${joinText(hit.map((d) => d.brand.name))} fora da vitrine: a lei proibiu patrocínio de ${SECTORS[sector].label.toLowerCase()}, e o pagamento parou.`);
    }
    // Os outros clubes também perdem o máster até a próxima temporada.
    for (const team of state.teams) {
      if (!team.isPlayer && team.sponsor && BRANDS.some((b) => b.sector === sector && b.name === team.sponsor.name)) team.sponsor = null;
    }
  }
  if (back.length || added.length) syncOwnSponsor(state);
  return { lines };
}

// Peso de cada confusão para a imagem do clube quando severity não vem: 0 nada, 1 leve, 2 média, 3 grave.
const WEIGHT = { 'crowd:brawl': 3, 'crowd:invasion': 2, 'crowd:objects': 2, 'crowd:chant': 1, 'crowd:flares': 1 };

/* Confusão de torcida no jogo do clube: { kind, severity }, com severity de 0 a 3. O desgaste soma e passa com o tempo
   (0,25 por semana); ao chegar a 3, a marca com cláusula de imagem que paga mais sai ou desconta. Devolve { lines }. */
export function commercialOnIncident(state, { kind, severity } = {}) {
  const lines = [];
  if (!state.sponsors) return { lines };
  const memo = state.sim.commercial;
  const weight = Math.min(3, Math.max(0, Number.isFinite(severity) ? severity : WEIGHT[kind] ?? 0));
  if (!weight) return { lines };
  memo.strain = Math.min(6, memo.strain + weight);
  if (weight >= 3) moveCredit(state, -2);
  if (memo.strain < 3) return { lines };
  const shy = allDeals(state).filter((d) => d.clauses.includes('image') && !d.covered && d.weekly > 0).sort((a, b) => b.weekly - a.weekly)[0];
  if (!shy) return { lines };
  memo.strain = 0;
  const rng = createRng(`${state.sim.seed}:imagem:${state.season.number}:${state.season.round}:${kind}`);
  let line;
  if (chance(rng, weight >= 3 ? 0.45 : 0.25)) {
    removeDeal(state, shy.id);
    line = `${TheBrand(shy.brand)} não quer a marca perto de confusão, aciona a cláusula de imagem e deixa o clube.`;
  } else {
    shy.weekly = roundPay(shy.weekly * RULES.imageCut);
    line = `${TheBrand(shy.brand)} usa a cláusula de imagem por causa da confusão e passa a pagar ${brl(shy.weekly)} por semana. Espaço: ${SLOTS[shy.slot].label.toLowerCase()}.`;
  }
  lines.push(line);
  addNews(state, 'finance', line);
  return { lines };
}
