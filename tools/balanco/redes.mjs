// Quantas vezes cada rede de proteção e cada degrau da dívida aparece, por 100 temporadas.
//   tools/vez.sh node tools/balanco/redes.mjs [dir=.] [campanhas=12] [temporadas=12] [perfis=básico,parado,dedicado,gastador]
import path from 'node:path';

const [dir = '.', n = '12', seasons = '12', list = 'básico,parado,dedicado,gastador'] = process.argv.slice(2);
const root = path.resolve(dir);
const sim = await import(`file://${root}/js/sim/index.js`);
const { MANAGERS } = await import(`file://${root}/tests/managers.mjs`);

const KINDS = [
  ['abraço da torcida (jogos em casa contra a queda)', null],
  ['empréstimo de emergência oferecido', null],
  ['empréstimo aceito', / chega emprestado pel/],
  ['faixa de ocasião', / por uma faixa de ocasião no alambrado/],
  ['aviso da diretoria', /^A diretoria avisa: a dívida/],
  ['vaquinha', /^Vaquinha da torcida cobre/],
  ['venda forçada', /a diretoria vendeu /],
  ['perda de pontos', /^Dívida fora de controle/],
];
console.log(`# Redes de proteção e degraus da dívida por 100 temporadas (${n} campanhas x ${seasons} temporadas, pasta ${dir})\n`);
console.log(`| perfil | temporadas | ${KINDS.map(([label]) => label).join(' | ')} |`);
console.log(`| --- | --- | ${KINDS.map(() => '---').join(' | ')} |`);
for (const profile of list.split(',')) {
  const boss = MANAGERS[profile];
  const count = KINDS.map(() => 0);
  let total = 0;
  for (let i = 0; i < Number(n); i++) {
    const s = sim.newGame({ clubName: 'Redes FC', seed: `r${i}` });
    for (let k = 0; k < Number(seasons); k++) {
      while (!s.season.over) {
        const stakes = sim.matchStakes(s);
        if (stakes?.decisive === 'relegation' && sim.nextFixture(s)?.isHome) count[0] += 1;
        const news = s.news.length ? s.news[0] : null;
        const r = boss.week(s);
        if (!r.ok) throw new Error(`travou (${profile}, r${i}): ${r.reason}`);
        if (s.pendingEvent?.id === 'emergencyLoan') count[1] += 1;
        // O aceite do empréstimo sai como notícia de história na semana seguinte; as outras linhas saem no relatório da rodada.
        const fresh = [...r.report.lines, ...s.news.slice(0, Math.max(0, s.news.indexOf(news))).map((x) => x.text)];
        KINDS.forEach(([, test], j) => { if (test && fresh.some((line) => test.test(line))) count[j] += 1; });
      }
      total += 1;
      boss.turn?.(s);
      sim.startNextSeason(s);
    }
  }
  console.log(`| ${profile} | ${total} | ${count.map((c) => ((100 * c) / total).toFixed(0)).join(' | ')} |`);
}
