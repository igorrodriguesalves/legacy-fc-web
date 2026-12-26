import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../js/sim/index.js';
import { clubIn } from './world-harness.mjs';

const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test('extrato: o saldo do relatório é o caixa do clube em toda rodada, com e sem multa', () => {
  for (const d of [0, 1, 3, 5]) {
    let fined = 0;
    let clean = 0;
    let extras = 0;
    for (let k = 0; k < 6 && !(fined && clean && extras && k); k++) {
      const s = clubIn(d, `caixa${d}:${k}`);
      s.finance.history = [];
      while (!s.season.over) {
        // Processo que vira multa nesta rodada, uma vez por temporada, para o caso existir em toda divisão.
        if (s.season.round === 5) s.discipline.pending.push({ id: 'prova', kind: 'crowd:objects', text: 'Prova', round: 5, season: s.season.number, stage: 'sentence', week: s.sim.week + 1, where: 'home', derby: false, minute: 0, named: false, appealed: true, sentence: { fine: 150, closedDoors: 0, sectorBan: 0, awayBan: 0, touchlineBan: 0 } });
        if (s.pendingEvent) for (const o of [0, 1]) if (sim.resolveEvent(s, o).ok) break;
        const start = s.finance.history.length ? s.finance.history[0].balance : null;
        sim.autoLineup(s);
        const played = sim.quickSim(s);
        assert.ok(played.ok, played.reason);
        const { report } = played;
        const { week } = report;
        assert.equal(week.balance, s.club.money, `divisão ${d}, rodada ${week.round}`);
        assert.equal(week.net, total(week.income) - total(week.expense));
        if (start !== null) assert.equal(week.balance, start + week.net, 'a conta da semana explica o saldo');
        assert.deepEqual(s.finance.history[0], week);
        assert.equal(total(s.sim.ledger), 0, 'nada fica para a semana seguinte');
        if (week.round === 6) assert.ok(week.expense.fines >= 150, 'a multa sai na semana em que é paga');
        if (week.expense.fines) fined += 1; else clean += 1;
        if (week.income.extras) extras += 1;
      }
    }
    assert.ok(fined && clean, `divisão ${d}: ${fined} com multa, ${clean} sem`);
  }
});

test('extrato: save antigo ganha as linhas novas sem mudar o total, e jogo novo passa intacto', () => {
  const s = sim.newGame({ clubName: 'Velho FC', seed: 'livro' });
  assert.deepEqual(sim.migrate(JSON.parse(JSON.stringify(s))), s);
  sim.quickSim(s);
  const [w] = s.finance.history;
  delete w.income.extras; delete w.expense.fines; delete w.expense.misc; delete s.sim.ledger.fines;
  sim.migrate(s);
  assert.deepEqual([w.income.extras, w.expense.fines, w.expense.misc, s.sim.ledger.fines], [0, 0, 0, 0]);
});
