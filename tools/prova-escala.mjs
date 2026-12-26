// Prova da escala (docs/ESCALA.md): confere a régua e o que o diretor faz com ela, nas duas proporções, sem navegador.
//   node tools/prova-escala.mjs                      roda a antiga e a real (cada uma num processo: a chave é lida na carga) e mostra lado a lado
//   node tools/prova-escala.mjs --so=real            só uma delas (--so=antiga)
//   node tools/prova-escala.mjs --base=/tmp/antes    compara a proporção antiga com outra árvore do projeto (uma cópia de antes da mudança): tem de dar a mesma saída, byte a byte
//   opções: --lances=3 (repetições de cada lance)  --solto=180 (segundos de jogo corrido)  --detalhe
// Confere: medidas oficiais na régua; pontes da grade antiga; ninguém corre acima do teto; bola dentro dos limites; todo lance termina com o desfecho certo;
// e mostra o ritmo (segundos até o gol ou o fim do lance) antes e depois. Termina com código 1 se alguma conferência falhar.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), flag = (k, d) => { const a = process.argv.find((x) => x === '--' + k || x.startsWith('--' + k + '=')); return a === undefined ? d : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true; };
const med = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0), f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '-');

// ---------------------------------------------------------------- filho: uma proporção, uma árvore
async function filho() {
  const raiz = flag('raiz', ROOT), url = (p) => pathToFileURL(path.join(raiz, p)).href, N = +flag('lances', 3), solto = +flag('solto', 180), dt = 1 / 30, falhas = [], ok = (c, t) => { if (!c) falhas.push(t); return c; };
  const S = await import(url('js/scene/director/selftest.js')), K = await import(url('js/scene/director/const.js')), Z = await import(url('js/scene/scale.js')).catch(() => null), real = !!Z?.scale?.real;
  if (flag('resumo', false)) { const o = S.runAll({ seeds: 2, live: 240 }); process.stdout.write(JSON.stringify({ resumo: createHash('sha1').update(JSON.stringify(o)).digest('hex'), lances: o.plays, erros: o.errors.length }) + '\n'); return; }
  // 1. A régua
  const perto = (a, b, t, e = 1e-9) => ok(Math.abs(a - b) <= e, `${t}: ${a} em vez de ${b}`), C = Z.CAMPO;
  if (real) {
    perto(C.a * 2, 105, 'comprimento do gramado'); perto(C.b * 2, 68, 'largura do gramado'); perto(C.box.z * 2, 40.32, 'largura da grande área'); perto(C.box.d, 16.5, 'fundo da grande área'); perto(C.six.z * 2, 18.32, 'largura da pequena área'); perto(C.six.d, 5.5, 'fundo da pequena área');
    perto(C.spot.d, 11, 'marca do pênalti'); perto(C.circle, 9.15, 'círculo central'); perto(C.arc.r, 9.15, 'meia-lua'); perto(C.corner, 1, 'quarto de círculo'); perto(C.goal.a * 2, 7.32, 'largura do gol'); perto(C.goal.h, 2.44, 'altura do gol'); perto(C.flag.h, 1.5, 'bandeirinha'); perto(C.g, 9.8, 'gravidade');
    ok(C.ball >= 0.11 && C.ball <= 0.11 * 4 / 3 + 1e-9, `raio da bola ${C.ball}: fora de 0,11 a 0,147`); ok(C.v.sprint <= 8.5 + 1e-9, `arranque ${C.v.sprint} acima de 8,5 m/s`); ok(C.v.jog >= 3 && C.v.jog <= 5, `trote ${C.v.jog} fora de 3 a 5 m/s`);
    for (const [v, w, t] of [[2.9, 9.15, 'círculo'], [11.1, 36, 'grande área'], [12.6, 41.5, 'marca'], [14.2, 47, 'pequena área'], [16, 52.5, 'linha de fundo']]) perto(Z.fx(v), w, `ponte fx(${v}), ${t}`, 1e-9);
    for (const [v, w, t] of [[2.5, 3.66, 'trave'], [3.3, 9.16, 'pequena área'], [6, 20.16, 'grande área'], [10.5, 34, 'lateral']]) perto(Z.fzg(v), w, `ponte fzg(${v}), ${t}`, 1e-9);
    perto(Z.fz(10.5), 34, 'ponte fz(10.5)', 1e-9); perto(Z.fy(2.05), 2.44, 'ponte fy(2.05)', 1e-9); for (const v of [1, 7.3, 12, 15.5, -9]) { perto(Z.fxi(Z.fx(v)), v, `ida e volta de fx(${v})`, 1e-9); perto(Z.fz(-v), -Z.fz(v), `fz ímpar em ${v}`, 1e-9); }
  } else {
    ok(C === Z.ANTIGA, 'sem a chave, CAMPO tem de ser ANTIGA'); for (const [a, b, t] of [[C.a, 16, 'a'], [C.b, 10.5, 'b'], [C.goal.a, 2.5, 'gol'], [C.goal.h, 2.05, 'altura do gol'], [C.ball, 0.2, 'bola'], [C.box.x, 11.1, 'área'], [C.spot.x, 12.6, 'marca'], [C.v.sprint, 6.3, 'arranque'], [C.g, 11, 'gravidade']]) ok(a === b, `proporção antiga mudou: ${t} = ${a}, era ${b}`);
    for (const v of [0.3, 2.9, 7.77, 12.6, 15.99, -4.2]) ok(Z.fx(v) === v && Z.fz(v) === v && Z.fzg(v) === v && Z.fy(v) === v && Z.fl(v) === v, `sem a chave as pontes têm de devolver o próprio número (${v})`);
  }
  ok(Z.MAQUETE === Z.ANTIGA, 'a maquete do clube é sempre a miniatura'); ok(K.GX === C.a && K.BZ === C.b && K.GW === C.goal.a && K.GH === C.goal.h && K.R === C.ball && K.SPOT === C.spot.x && K.BOX_X === C.box.x && K.V.sprint === C.v.sprint && K.G === C.g, 'director/const.js não acompanha a régua');
  // 2. O diretor: bola e gente. Cada saída de bola é anotada no instante em que deixa o pé; os chutes a gol são os voos que o diretor marca em D.shot (plays.js, loose).
  const bola = { rasteiro: [], toque: [], voos: [] }, tiros = new Set();
  const espia = (D) => { const B = D.ball, roll = B.roll.bind(B), fly = B.fly.bind(B); let visto = null;
    B.roll = (x, z, va, o) => { const l = Math.hypot(x - B.x, z - B.z), T = roll(x, z, va, o); (l < 4 ? bola.toque : bola.rasteiro).push(Math.hypot(B.vx, B.vz)); return T; };
    B.fly = (x, y, z, T, o = {}) => { const r = fly(x, y, z, T, o); if (!o.back) bola.voos.push({ v: Math.hypot(B.vx, B.vy, B.vz), t: D.t, D }); return r; };
    return () => { if (D.shot && D.shot !== visto) { visto = D.shot; for (const q of bola.voos) if (q.D === D && Math.abs(q.t - D.shot.t) < 1e-9) tiros.add(q); } }; };
  const T = S.makeTest(7), { D, cues } = T, W = S.watcher(D), olha = espia(D); D.want = [0.55, 0.45]; D.begin(1);
  for (let k = 0; k < solto / dt; k++) { D.step(dt); W.check(dt); olha(); }
  const c = (t) => cues.filter((q) => q.type === t).length, corrido = { passesMin: +(c('kick') / solto * 60).toFixed(1), desarmes: c('tackle'), posse: D.info().share, gente: +W.vmax.toFixed(2), rapidos: W.fast, fora: W.outside, sobrepostos: +(W.overlap / W.steps * 100).toFixed(2), cortes: W.cuts || 0 };
  ok(W.fast === 0, `jogo corrido: ${W.fast} passos acima do teto de ${K.VMAX} (máx ${W.vmax.toFixed(2)})`); ok(W.outside === 0, `jogo corrido: ${W.outside} passos com jogador fora do campo`); ok(corrido.passesMin >= 8 && corrido.passesMin <= 40, `jogo corrido: ${corrido.passesMin} passes por minuto`);
  const dur = {}, cortes = {}, erros = []; let genteLance = 0, rapidosLance = 0;
  for (let s = 1; s <= N; s++) {
    const T2 = S.makeTest(s), D2 = T2.D, W2 = S.watcher(D2), olha2 = espia(D2), check = W2.check; W2.check = (q) => { check(q); olha2(); }; D2.begin(1 + (s % 2)); for (let k = 0; k < 300 + s * 37; k++) D2.step(dt);
    for (const type in S.KINDS) for (const kind of S.KINDS[type]) {
      if (!kind) continue; if (D2.sides.some((L) => L.filter((p) => !p.out).length < 9)) { for (const p of D2.P) if (p.i < 22) p.out = false; D2.begin(1 + (s % 2)); for (let k = 0; k < 120; k++) D2.step(dt); }
      W2.reset(); const c0 = D2.cam.cut || 0, r = S.runPlay(T2, W2, type, kind, s % 2 ? 'home' : 'away', null, dt); (dur[`${type}/${kind}`] ||= []).push(r.toGoal ?? r.dur); (cortes[`${type}/${kind}`] ||= []).push((D2.cam.cut || 0) - c0); if (r.errs.length) erros.push(`${type}/${kind} semente ${s}: ${r.errs}`); for (let k = 0; k < 40 + (s * 13) % 50; k++) { D2.step(dt); W2.check(dt); }
    }
    genteLance = Math.max(genteLance, W2.vmax); rapidosLance += W2.fast;
  }
  const chutes = [...tiros].map((q) => q.v), alto = bola.voos.filter((q) => !tiros.has(q)).map((q) => q.v);
  ok(!erros.length, `lances com desfecho errado: ${erros.slice(0, 6).join(' | ')}`); ok(genteLance <= K.VMAX * 1.03, `lances: gente a ${genteLance.toFixed(2)}, acima do teto de ${K.VMAX} com folga de 3% para o embalo de um gesto (${rapidosLance} passos)`);
  const faixa = (a) => (a.length ? [Math.min(...a), med(a), Math.max(...a)].map((v) => +v.toFixed(1)) : null), R = { rasteiro: faixa(bola.rasteiro), alto: faixa(alto), chute: faixa(chutes) };
  if (real) { const L = Z.LIMITES, dentro = (a, lo, hi) => a.filter((v) => v >= lo && v <= hi).length / (a.length || 1);
    ok(Math.max(0, ...bola.rasteiro, ...alto, ...chutes) <= L.bola + 0.5, `bola acima de ${L.bola} m/s: ${Math.max(0, ...bola.rasteiro, ...alto, ...chutes).toFixed(1)}`);
    ok(dentro(bola.rasteiro, L.passe[0] - 0.5, L.passe[1] + 0.5) >= 0.95, `passe rasteiro fora de ${L.passe} m/s em ${Math.round((1 - dentro(bola.rasteiro, L.passe[0] - 0.5, L.passe[1] + 0.5)) * 100)}% dos passes (faixa ${R.rasteiro})`);
    ok(med(chutes) >= L.chute[0] - 0.5 && med(chutes) <= L.chute[1] + 0.5, `chute típico fora de ${L.chute} m/s: mediana ${med(chutes).toFixed(1)}`); }
  const ataque = Object.entries(dur).filter(([k]) => /^(goal|save|miss)\//.test(k) && !/penalty|free-kick/.test(k)).flatMap(([, a]) => a);
  process.stdout.write(JSON.stringify({ real, falhas, corrido, bola: R, gente: { corrido: +W.vmax.toFixed(2), lances: +genteLance.toFixed(2), teto: K.VMAX }, ritmo: Object.fromEntries(Object.entries(dur).map(([k, a]) => [k, [+med(a).toFixed(1), +Math.min(...a).toFixed(1), +Math.max(...a).toFixed(1), Math.max(...cortes[k])]])), ataque: +med(ataque).toFixed(1), lances: Object.values(dur).reduce((n, a) => n + a.length, 0) }) + '\n');
}

// ---------------------------------------------------------------- pai: as duas proporções, lado a lado
function roda(escala, extra = []) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--filho', ...process.argv.slice(2).filter((a) => !a.startsWith('--so') && !a.startsWith('--base')), ...extra], { env: { ...process.env, ESCALA: escala }, encoding: 'utf8', maxBuffer: 64 << 20 });
  const linha = (r.stdout || '').trim().split('\n').filter((l) => l.startsWith('{')).pop(); if (!linha) { console.error(`proporção ${escala}: o processo não respondeu.\n${(r.stderr || '').slice(0, 1500)}`); return null; } return JSON.parse(linha);
}
function pai() {
  const so = flag('so', ''), base = flag('base', ''), A = so === 'real' ? null : roda('antiga'), B = so === 'antiga' ? null : roda('real'); let ruim = 0;
  for (const [nome, o] of [['ANTIGA', A], ['REAL', B]]) {
    if (!o) { if ((nome === 'ANTIGA') === (so !== 'real')) ruim++; continue; }
    console.log(`\n== Proporção ${nome}: ${o.lances} lances`); console.log(`jogo corrido: ${o.corrido.passesMin} passes por minuto, ${o.corrido.desarmes} desarmes, posse ${o.corrido.posse}, ${o.corrido.cortes} cortes`);
    console.log(`gente: máxima ${o.gente.corrido} no jogo corrido e ${o.gente.lances} nos lances (teto ${o.gente.teto})`); console.log(`bola ao sair do pé, mínima · mediana · máxima: rasteiro ${o.bola.rasteiro?.join(' · ')} | pelo alto ${o.bola.alto?.join(' · ')} | chute ${o.bola.chute?.join(' · ')}`);
    console.log(o.falhas.length ? `FALHAS (${o.falhas.length}):\n  ${o.falhas.join('\n  ')}` : 'conferências: todas certas'); ruim += o.falhas.length;
  }
  if (A && B) { console.log('\n== Ritmo dos lances, em segundos até o gol (ou até o fim): mediana antiga → real (cortes na real)'); for (const k of Object.keys(A.ritmo)) console.log(`${k.padEnd(24)} ${f1(A.ritmo[k][0]).padStart(5)} → ${f1(B.ritmo[k]?.[0]).padStart(5)}   (${B.ritmo[k]?.[3] ?? '-'})`); console.log(`lances de ataque com a bola rolando: ${A.ataque} → ${B.ataque}`); }
  if (base) { const a = roda('antiga', ['--resumo']), b = roda('antiga', ['--resumo', '--raiz=' + path.resolve(base)]); const igual = a && b && a.resumo === b.resumo; console.log(`\n== Proporção antiga contra ${base}: ${igual ? `IDÊNTICA (${a.lances} lances e 480 s de jogo corrido, mesma saída byte a byte)` : `DIFERENTE (${a?.resumo} × ${b?.resumo})`}`); if (!igual) ruim++; }
  console.log(ruim ? `\nprova-escala: ${ruim} problema(s)` : '\nprova-escala: tudo certo'); process.exit(ruim ? 1 : 0);
}
if (flag('filho', false)) await filho(); else pai();
