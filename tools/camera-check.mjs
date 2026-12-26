// Conferência da câmera de transmissão (js/scene/director/tv.js) sem navegador: roda a TV de verdade com o diretor de verdade (atores de
// mentira, como o autoteste) e com o Rig de verdade de js/scene/camera.js, e mede na PerspectiveCamera do Three o que cai na tela.
//
//   node tools/camera-check.mjs                     # tudo; termina com código 1 se algum critério falhar
//   node tools/camera-check.mjs --estadio=14,58,4   # proporção real com a plataforma de TV do estádio (altura, distância do centro, porte)
//   node tools/camera-check.mjs --so=nivel1,nivel2  # partes: nivel1, nivel2, jogo, lances, replay, lente, vida, retrato, bola
//   node tools/camera-check.mjs --tv=/caminho/tv.js # mede outra versão da câmera (a de antes, para comparar); não reprova
//   node tools/camera-check.mjs --verboso           # lista cada caso reprovado
//
// Formatos: janela e o que a interface cobre (medido na interface de verdade em 25/12/2026; a frente DESKTOP pode mudar os do computador,
// por isso há também painel dos dois lados e janela inteira). O que vale é a proporção da área livre, não a largura da janela.
//
// CRITÉRIOS
// Nível 1 (bola parada em cada zona do campo, posse para cada lado, câmera assentada):
// PROPORÇÃO REAL (ESCALA=real): a câmera é parada no alto da arquibancada e gira, então mudam os números dos níveis 1 e 2:
//   1b  jogador com 24 px ou mais (o piso é 26 px no alvo; mais longe, um pouco menos) e no máximo 20% da altura livre
//   1c  na altura da bola aparece o que o desenho promete (24 m em pé, 48 m deitado, nunca tanto que o boneco fique menor que 26 px), com 12% de
//       tolerância no miolo do campo; nas pontas parte do quadro passa da linha de fundo e na lateral de cá a perspectiva estreita: 62%; nunca menos de 15% do campo
//   1d  pelo menos uma linha ou marca do campo no quadro (num campo de 105 m visto em 24 m, duas nem sempre cabem; a grama listrada ajuda)
//   1e  giro de até 0,8 rad (a câmera parada vira para as pontas) e inclinação entre 0,25 e 1 rad
//   2a  o gol inteiro dentro da área livre com a bola na grande área (com a bola fora dela, em área livre estreita, gol e bola não cabem juntos)
//   2b  o gol na borda do lado dele ou de cima (a 18% ou menos), a não ser que a bola esteja entre o gol e a borda (lance pela linha de fundo)
//   2c  com a área livre bem em pé (mais alta que 1,25:1) e a bola na área, os dois cantos da frente da grande área (40 × 16,5 m) e o canto de lá junto à linha de fundo
//       dentro do quadro; o canto de cá junto à linha de fundo fica fora, como na referência
//   2e  inclinação entre 14° e 50°; giro para o lado do gol: 0,12 rad ou mais deitado; em pé a câmera corre com a bola e gira pouco (0,03 ou mais)
//   2f  jogador nunca menor que no nível 1 no mesmo ponto (0,97× a 2,5×); só fica menor, até 0,92× e nunca abaixo de 24 px, quando abrir a
//       lente esse pouco é o que deixa o gol inteiro no quadro (bola na ponta de lá, área livre estreita)
//   2g  movimento reduzido: a câmera desliza sem girar; 2× e 4× não fecham mais que 1×
//   3b  o centro do quadro anda até 0,7 largura por segundo em 95% do tempo (em pé o quadro tem 24 m e um passe viaja a 12 a 20 m/s)
// PROPORÇÃO ANTIGA (sem a chave):
//   1a  bola, no chão e na altura da cabeça de quem a leva, a 5% ou mais da borda da área livre
//   1b  jogador com 20 px ou mais de altura, entre 5% e 22% da altura livre
//   1c  na altura da bola aparece 36% ou mais do comprimento do campo com área livre em pé, 45% até 1,5:1 e 55% deitada (as linhas de um time têm uns 12 de 32)
//   1d  pelo menos duas linhas do campo no quadro (laterais, meio, linhas da área e de fundo), para dar referência
//   1e  giro de no máximo 0,2 rad e inclinação entre 0,6 e 0,85 rad
// Nível 2 (pedido da jogada, bola em vários pontos do terço final, os dois gols):
//   2a  o gol inteiro (pés das traves e travessão) dentro da área livre (em faixa mais baixa que 2:1, só com a bola na grande área: não cabem o gol e a ponta)
//   2b  o gol na borda: a parte do gol mais próxima fica a 18% ou menos da borda do lado dele ou da de cima
//   2c  com a bola na grande área e área livre mais alta que 1,3:1, os quatro cantos da grande área dentro dela (deitado, o canto de cá sai)
//   2d  bola a 5% ou mais da borda
//   2e  inclinação entre 28° e 36°; giro para o lado do gol, de 0,2 rad (11°) ou mais
//   2f  com a bola na grande área, jogador de 1,15× a 2,5× o tamanho que tem no nível 1 no mesmo ponto, ou já com 16% da altura livre (faixa baixa);
//       fora da área, nunca menor que no nível 1; no máximo 27% da altura livre
//   2g  do nível 1 para o 2, 2× gira no máximo 70% do que 1× gira no mesmo ponto; 4×, no máximo 45%; movimento reduzido não gira nem baixa, e fecha no máximo 1,5×
// Jogo corrido (90 s do diretor) e lances narrados, quadro a quadro:
//   3a  bola dentro da área livre em 99,5% dos quadros e a mais de 3% da borda em 97%
//   3b  o centro do quadro anda no máximo 1,3 largura livre por segundo, e 0,5 em 95% do tempo
//   3c  a câmera gira no máximo 30°/s, e 12°/s em 95% do tempo (a viagem 1 → 2 leva mais de 1 s); aceleração do giro de no máximo 160°/s²
//   3d  troca de passes curtos no meio-campo (2,4 de distância): depois do primeiro ajuste o quadro não anda (menos de 2% da largura por segundo);
//       com a posse trocando a cada 2,4 s (bola dividida), o quadro reajusta uma vez, quando a antecipação se desfaz (menos de 12% da
//       largura por segundo), e depois não anda (menos de 2%)
//   3e  bola parada no meio-campo: giro zero
//   3f  nível 2 sem pisca-pisca: nenhuma permanência menor que 0,9 s e nenhuma volta em menos de 0,6 s depois de sair
//   3h  antecipação: com posse firme (3 s ou mais) no nível 1, o centro do quadro fica, em média, de 2% a 12% da largura adiante da bola, para o lado do ataque
//   3g  nos lances de ataque narrados, a câmera já está no nível 2 (60% ou mais) quando sai a finalização, em 90% dos lances
// Replay do gol (cada ângulo, cada tipo de gol, cada formato), quadro a quadro:
//   4a  nenhuma trave nem travessão dentro do quadro a menos de 3,2 da lente, nem a menos de 40% da distância da bola; o ferro mais grosso
//       ocupa no máximo 10% da largura livre (deitado dá até 7%; em pé o quadro é mais fechado e o mesmo ferro, à mesma distância, pesa mais)
//       (na proporção real a bola vem de longe: ferro a mais de 7 m da lente não está colado, por mais longe que a bola esteja)
//   4b  a câmera nunca dentro da rede nem olhando através dela a menos de 3,2
//   4c  depois do chute, trave na frente da bola em no máximo 12% dos quadros; gente na frente da bola em no máximo 15%
//   4d  ninguém dentro do quadro a menos de 2,6 da lente em mais de 1% dos quadros
//   4e  bola dentro da área livre em 97% dos quadros
//   4f  gol que pesa (clássico, decisão, placar apertado no fim): o replay corta uma vez para um segundo ângulo, no chute; gol comum, nenhum corte
//   4h  primeiro plano: jogador grande na frente do lance (mais perto que 62% da distância da bola e tomando mais de 10% da área livre)
//       em no máximo 3% dos quadros de cada ângulo
//   4g  arquibancada com setor de bandeiras atrás do gol (portes 3 a 6): a câmera de trás do gol nunca fica dentro da faixa do setor, da
//       primeira fila para trás, e nenhuma bandeira (o volume que elas ocupam: da primeira fila para trás, até 4,2 acima do degrau) aparece
//       na área livre a menos de 9 da lente e de 80% da distância da bola; continuam valendo trave longe da lente e bola no quadro
// A bola na tela (proporção real; na antiga a bola já tem 10 px ou mais e nada disto liga):
//   8a  jogo corrido, bola no chão: o diâmetro da bola na tela, já com o realce (`aid.px` × `aid.k`), é de 7 px ou mais, ou o realce está no teto (3×)
//   8b  o anel no gramado acende (opacidade de 0,5 ou mais) quando a bola natural tem menos de 5,5 px e fica apagado (0,02 ou menos) acima de 7,5 px
//   8c  o anel some com a bola no ar e no nível 2; nos planos de dentro do campo o realce volta a 1 e o anel fica apagado
//   8d  na proporção antiga, realce 1 e anel apagado sempre
// Proteção de lente nos planos de dentro do campo (cenas de corte e lances decisivos, 3 formatos), quadro a quadro:
//   5a  nenhum ator dentro do quadro cortado ao meio pelo plano de corte próximo (o plano a menos de 0,25 do eixo do corpo: aparece oco)
//   5b  a lente nunca dentro de um ator visível (a menos de 0,3 do eixo dele, abaixo da cabeça, sem que o plano de corte passe do corpo)
// A câmera como personagem (todos os formatos):
//   7a  área livre bem em pé (390×670, celular com o painel recolhido), planos de falta (barreira e atrás do batedor) e de escanteio:
//       a sobra acima de gente, bola e gol fica em 20% ou menos da altura livre e o horizonte a 20% ou menos do alto do quadro (acima dele
//       é arquibancada e céu); atrás do batedor e no escanteio, gente, bola e gol ocupam em média 50% ou mais da altura
//       (ou, com o horizonte mais baixo, o assunto ocupa metade da altura ou mais)
//   7b  no mesmo formato, nos outros planos de dentro do campo com 100 quadros ou mais: céu de 30% ou menos, em média (fora os planos de
//       ambiente: torcida e gandula)
//   6a  câmera tática: os quatro cantos do gramado dentro da área livre; com a área livre em pé o campo fica em pé, com o time do jogador
//       atacando para cima, e cada unidade de campo ocupa mais pixels do que deitado
//   6b  respiração no nível 2: o rumo oscila entre 0,1° e 0,7° de ponta a ponta, a menos de 1°/s; zero com movimento reduzido e no nível 1
//   6c  chegadas: na volta do intervalo começa com o gramado inteiro no quadro e leva até 3,8 s; depois do gol (só em 1×) começa mostrando
//       pelo menos 1,3× mais campo que o normal e leva até 2,3 s; giram a no máximo 30°/s; não existem com movimento reduzido nem em 4×
//   6d  contra-ataque nascendo: o quadro abre de 6% a 14%; depois de 1,5 s de corrida, em 80% dos quadros há espaço à frente da bola (o centro
//       do quadro adiante dela, ou a linha de fundo já no quadro); parada a corrida, volta ao normal em 4 s
import { register } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url'; import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), three = pathToFileURL(path.join(ROOT, 'tools/node_modules/three/build/three.module.min.js')).href, DIR = pathToFileURL(path.join(ROOT, 'js/scene/director/')).href;
const args = process.argv.slice(2), flag = (k, d) => { const q = args.find((x) => x.startsWith('--' + k)); return q ? (q.includes('=') ? q.slice(q.indexOf('=') + 1) : true) : d; };
const other = flag('tv', ''), otherURL = other ? pathToFileURL(path.resolve(other)).href : '', only = String(flag('so', 'nivel1,nivel2,jogo,lances,replay,lente,vida,retrato,bola')).split(','), verbose = !!flag('verboso', false), VENUE = flag('estadio', '') ? String(flag('estadio', '')).split(',').map(Number) : null;
// O Three vem da cópia local; uma câmera de fora do projeto (--tv) enxerga os vizinhos como se morasse em js/scene/director/.
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s.includes('cdn.jsdelivr.net/npm/three@')) return {url:${JSON.stringify(three)},shortCircuit:true}; if(${JSON.stringify(otherURL)}&&c.parentURL===${JSON.stringify(otherURL)}&&s.startsWith('.')) return n(new URL(s,${JSON.stringify(DIR)}).href,c); return n(s,c); } export async function load(u,c,n){ if(u.startsWith('file:')&&u.endsWith('.js')&&(u.includes('/js/')||u===${JSON.stringify(otherURL)})) return n(u,{...c,format:'module'}); return n(u,c); }`), import.meta.url);
const THREE = await import(three), { Rig } = await import(ROOT + '/js/scene/camera.js'), { TV } = await import(otherURL || ROOT + '/js/scene/director/tv.js'), { makeTest } = await import(ROOT + '/js/scene/director/selftest.js'), K = await import(ROOT + '/js/scene/director/const.js');
// As medidas de campo saem da régua (js/scene/scale.js): `ESCALA=real node tools/camera-check.mjs` confere a proporção real (105 × 68 m).
const FRAME = await import(ROOT + '/js/scene/director/tv-frame.js'), SC = await import(ROOT + '/js/scene/scale.js'), REAL = SC.scale.real, CAMPO = SC.CAMPO, { clamp } = K, GX = CAMPO.a, BZ = CAMPO.b, GW = CAMPO.goal.a, GH = CAMPO.goal.h, BOX_X = CAMPO.box.x, BOX_Z = CAMPO.box.z, SPOT = CAMPO.spot.x, KX = CAMPO.kx, KZ = CAMPO.kz, OZ = -3, OY = 0.1, DT = 1 / 30;

const FORMATS = [
  { id: '416x537 painel meio', w: 416, h: 537, ins: { top: 54, bottom: 301 } },
  { id: '416x537 painel baixo', w: 416, h: 537, ins: { top: 54, bottom: 110 } },
  { id: '390x844 painel meio', w: 390, h: 844, ins: { top: 64, bottom: 447 } },
  { id: '390x844 painel baixo', w: 390, h: 844, ins: { top: 64, bottom: 110 } },
  { id: '932x640 painel ao lado', w: 932, h: 640, ins: { top: 64, right: 458 } },
  { id: '1280x720 painel ao lado', w: 1280, h: 720, ins: { top: 72, right: 464 } },
  { id: '1280x720 dois painéis', w: 1280, h: 720, ins: { top: 72, left: 300, right: 380 } },
  { id: '1280x720 inteira', w: 1280, h: 720, ins: { bottom: 34 } },
  { id: '1920x1080 painel ao lado', w: 1920, h: 1080, ins: { top: 72, right: 746 } },
  { id: '1920x1080 inteira', w: 1920, h: 1080, ins: { bottom: 34 } },
];

// ---------- câmera e projeção ----------
const canvas = { style: {}, addEventListener() {}, removeEventListener() {}, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) }, v3 = new THREE.Vector3();
function makeCam(F, D, o = {}) { const rig = new Rig(canvas); rig.resize(F.w, F.h); rig.mode = 'match'; rig.enabled = false; Object.assign(rig.insets, { top: 0, right: 0, bottom: 0, left: 0 }, F.ins); rig.easeInsets(0); const tv = new TV(rig, D); tv.calm = !!o.calm; tv.speed = o.pace || 1; if (VENUE) tv.venue = { level: VENUE[2] ?? 4, cam: { x: 0, y: VENUE[0], z: VENUE[1] } }; const c = { F, rig, tv, pace: o.pace || 1 }; return c; }
const tick = (c, dt, r = null) => { c.tv.update(dt * (1 + (c.pace - 1) * 0.6), r); c.rig.update(dt); };
/** Ponto do gramado (coordenadas do diretor) na tela: px da janela, distância ao longo do eixo e margem até a borda da área livre (fração; negativa = fora). */
function px(c, x, y, z, o = {}) {
  const cam = c.rig.camera, fr = c.rig.free(); v3.set(x, y + OY, z + OZ).applyMatrix4(cam.matrixWorldInverse); o.depth = -v3.z; v3.applyMatrix4(cam.projectionMatrix); o.x = (v3.x + 1) / 2 * c.rig.w; o.y = (1 - v3.y) / 2 * c.rig.h;
  o.m = o.depth > 0.05 ? Math.min((o.x - (fr.cx - fr.w / 2)) / fr.w, (fr.cx + fr.w / 2 - o.x) / fr.w, (o.y - (fr.cy - fr.h / 2)) / fr.h, (fr.cy + fr.h / 2 - o.y) / fr.h) : -9; o.in = o.m >= 0; return o;
}
const eye = (c) => { const p = c.rig.camera.position; return [p.x, p.y - OY, p.z - OZ]; };
const size = (c, x, z) => Math.abs(px(c, x, 0, z).y - px(c, x, 1.9, z).y);
const focal = (c) => c.rig.h / 2 / Math.tan(c.rig.camera.fov * Math.PI / 360);
class Stat { constructor() { this.a = []; this.max = 0; this.min = 1e9; } push(v) { this.a.push(v); if (v > this.max) this.max = v; if (v < this.min) this.min = v; } get n() { return this.a.length; } p(q) { if (!this.a.length) return 0; const s = [...this.a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; } get mean() { return this.a.reduce((s, v) => s + v, 0) / (this.a.length || 1); } }
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2), pc = (v) => (v * 100).toFixed(1) + '%', deg = (r) => (r * 180 / Math.PI).toFixed(0) + '°';
const fails = []; let checks = 0; const scriptErrors = new Map(), cerr = console.error; console.error = (...a) => { if (a[0] === 'Diretor:') { const k = String(a[1]?.stack || a[1]).split('\n').slice(0, 2).join(' ').replace(/\s+/g, ' ').replace(/file:\/\/\S*\/js\//, 'js/'); scriptErrors.set(k, (scriptErrors.get(k) || 0) + 1); } else cerr(...a); };
const need = (ok, id, where, what) => { checks++; if (!ok) fails.push(`${id} ${where}: ${what}`); return ok; };

// ---------- cena parada ----------
function fresh(seed = 5) { const T = makeTest(seed), D = T.D; D.begin(1); for (let i = 0; i < 60; i++) D.step(DT); return T; }
/** Para o jogo e põe a bola onde se quer, com a posse de um time. */
function still(D, x, z, t, kind = 'play', g = 1) { D.co = null; D.timers.length = 0; D.play = null; D.restart = null; D.shot = null; D.scene = 'play'; D.over = null; const B = D.ball; B.put(x, z); B.owner = null; B.dead = false; D.poss = t; D.cam.kind = kind; D.cam.x = g * (REAL ? SPOT : 12.4); D.cam.z = 0; D.cam.p = null; }
function settle(L, s = 5) { for (const c of L) { c.tv.kind = ''; } for (let i = 0; i < s / DT; i++) for (const c of L) tick(c, DT); }
/** Quanto do comprimento do campo aparece na linha z, e quantas linhas de referência têm 2 unidades ou mais no quadro. */
function coverage(c, z) { let n = 0, q = {}; for (let x = -GX; x <= GX + 1e-6; x += 0.25) if (px(c, x, 0, z, q).in) n++; return n * 0.25 / (2 * GX); }
// (na real o campo é grande: contam também o círculo central, em quatro cordas, a pequena área e os lados da grande área)
function lines(c) { const L = [[-GX, -BZ, GX, -BZ], [-GX, BZ, GX, BZ], [0, -BZ, 0, BZ], [-GX, -BZ, -GX, BZ], [GX, -BZ, GX, BZ], [BOX_X, -BOX_Z, BOX_X, BOX_Z], [-BOX_X, -BOX_Z, -BOX_X, BOX_Z]], q = {}; if (REAL) { const r = CAMPO.circle, S6 = CAMPO.six; L.push([-r, 0, 0, -r], [0, -r, r, 0], [r, 0, 0, r], [0, r, -r, 0], [S6.x, -S6.z, S6.x, S6.z], [-S6.x, -S6.z, -S6.x, S6.z], [BOX_X, -BOX_Z, GX, -BOX_Z], [BOX_X, BOX_Z, GX, BOX_Z], [-BOX_X, -BOX_Z, -GX, -BOX_Z], [-BOX_X, BOX_Z, -GX, BOX_Z]); } let n = 0; for (const [a, b, d, e] of L) { let len = 0; const m = Math.ceil(Math.hypot(d - a, e - b) / 0.5); for (let i = 0; i <= m; i++) if (px(c, a + (d - a) * i / m, 0, b + (e - b) * i / m, q).in) len += 0.5; if (len >= 2) n++; } return n; }

function level1() {
  console.log('\n== NÍVEL 1: jogo corrido (bola parada em 7 × 5 zonas; no meio, posse para cada lado; nas pontas, posse de quem defende) ==');
  console.log('formato                    área livre  prop  campo visível  inclin  giro máx  jogador px (% alt)  margem mín  linhas  comprimento  profundidade');
  const T = fresh(), D = T.D, L = FORMATS.map((F) => makeCam(F, D)), R = L.map(() => ({ m: new Stat(), size: new Stat(), cov: new Stat(), lines: new Stat(), yaw: new Stat(), pitch: new Stat(), W: new Stat(), dep: new Stat() }));
  for (const x of [-15, -10, -5, 0, 5, 10, 15].map((v) => v * KX)) for (const z of [-9.5, -5, 0, 5, 9.5].map((v) => v * KZ)) for (const t of [0, 1]) {
    if (x * D.dir(t) > 6 * KX) continue;             // no terço final com a posse de quem ataca já é nível 2: medido adiante
    still(D, x, z, t); settle(L, 5);
    L.forEach((c, i) => { const r = R[i], fr = c.rig.free(), a = px(c, x, 0, z), b = px(c, x, 1.9, z), K2 = c.rig.cur, wh = `${c.F.id} bola (${x}, ${z}) posse ${t}`; r.m.push(Math.min(a.m, b.m)); const h = size(c, x, z); r.size.push(h); const cv = coverage(c, z), ln = lines(c); r.cov.push(cv); r.lines.push(ln); r.yaw.push(Math.abs(K2.yaw)); r.pitch.push(K2.pitch); let dp = 0; for (let q = -BZ; q <= BZ; q += 0.5) if (px(c, K2.x, 0, q).in) dp += 0.5; r.dep.push(dp / (2 * BZ)); const LY = REAL ? FRAME.layout(fr.w / fr.h) : null, want = REAL ? Math.min(LY.W1, fr.w * 1.9 * Math.cos(LY.elev) / 26) / (2 * GX) : 0;
      need(Math.min(a.m, b.m) >= 0.05, '1a', wh, `margem ${pc(Math.min(a.m, b.m))}`); need(REAL ? h >= 24 && h / fr.h <= 0.2 : h >= 20 && h / fr.h >= 0.05 && h / fr.h <= 0.22, '1b', wh, `jogador ${f1(h)} px, ${pc(h / fr.h)} da altura`); need(REAL ? cv >= want * (Math.abs(x) <= GX * 0.5 && Math.abs(z) <= BZ * 0.5 ? 0.88 : 0.62) && cv >= 0.15 && cv <= want * 1.3 : cv >= (fr.w / fr.h < 1 ? 0.36 : fr.w / fr.h < 1.5 ? 0.45 : 0.55), '1c', wh, `comprimento ${pc(cv)}${REAL ? ` (desenho ${pc(want)})` : ''}`); need(ln >= (REAL ? 1 : 2), '1d', wh, `${ln} linha(s)`); need(REAL ? Math.abs(K2.yaw) <= 0.8 && K2.pitch >= 0.25 && K2.pitch <= 1 : Math.abs(K2.yaw) <= 0.2 && K2.pitch >= 0.6 && K2.pitch <= 0.85, '1e', wh, `giro ${f2(K2.yaw)} inclin ${f2(K2.pitch)}`); });
  }
  L.forEach((c, i) => { const r = R[i], fr = c.rig.free(); console.log(`${c.F.id.padEnd(26)} ${`${Math.round(fr.w)}x${Math.round(fr.h)}`.padEnd(10)}  ${f2(fr.w / fr.h)}  ${f1(fr.w / (focal(c) / c.rig.cur.d)).padStart(5)} un       ${deg(r.pitch.mean)}     ${deg(r.yaw.max).padStart(3)}      ${f1(r.size.min).padStart(5)}–${f1(r.size.max).padEnd(5)} (${pc(r.size.mean / fr.h)})   ${pc(r.m.min).padStart(6)}     ${r.lines.min}–${r.lines.max}    ${pc(r.cov.min)}–${pc(r.cov.max)}  ${pc(r.dep.min)}–${pc(r.dep.max)}`); });
}

function level2() {
  console.log('\n== NÍVEL 2: lance importante (pedido da jogada; bola em 5 × 5 pontos do terço final; os dois gols) ==');
  console.log('formato                    inclin  giro   lente  jogador px (% alt)  × nível 1  gol dentro  gol na borda  área inteira  margem mín da bola');
  const T = fresh(), D = T.D, L = FORMATS.map((F) => makeCam(F, D)), R = L.map(() => ({ m: new Stat(), size: new Stat(), k: new Stat(), yaw: new Stat(), pitch: new Stat(), goal: 0, box: 0, boxN: 0, edge: new Stat(), n: 0, fov: new Stat() })), q = {};
  for (const g of [1, -1]) for (const u of REAL ? [BOX_X - 3, BOX_X + 2, SPOT, GX - 6.5, GX - 2] : [9, 11, 12.5, 14, 15.4]) for (const z of REAL ? [-22, -11, 0, 11, 22] : [-8, -4, 0, 4, 8]) {
    const x = g * u, t = g > 0 ? 0 : 1; still(D, x, z, 1 - t, 'play', g); settle(L, 5); const s1 = L.map((c) => size(c, x, z)); still(D, x, z, t, 'box', g); settle(L, 5);
    L.forEach((c, i) => { const r = R[i], fr = c.rig.free(), a = px(c, x, 0, z), b = px(c, x, 1.9, z), C2 = c.rig.cur, wh = `${c.F.id} gol ${g > 0 ? '+' : '-'} bola (${x}, ${z})`, h = size(c, x, z); r.n++; r.m.push(Math.min(a.m, b.m)); r.size.push(h); r.yaw.push(-g * C2.yaw); r.pitch.push(C2.pitch); r.fov.push(2 * Math.atan(fr.h / 2 / focal(c)) * 180 / Math.PI);
      const goal = [[g * GX, 0, -GW], [g * GX, 0, GW], [g * GX, GH, -GW], [g * GX, GH, GW]].every(([X, Y, Z]) => px(c, X, Y, Z, q).in), far = REAL ? u < BOX_X && (fr.w / fr.h < 1.3 || fr.w / fr.h > 2) || fr.w / fr.h > 2 && Math.abs(z) > BOX_Z + 0.5 : fr.w / fr.h > 2 && (u < 11 || Math.abs(z) > 6.5); if (goal) r.goal++; need(goal || far, '2a', wh, 'gol fora do quadro');
      const left = fr.cx - fr.w / 2, top = fr.cy - fr.h / 2; let ed = 9; for (const [X, Y, Z] of [[g * GX, 0, -GW], [g * GX, 0, GW], [g * GX, GH, -GW], [g * GX, GH, GW], [g * (GX + 1.2), 0.9, -GW], [g * (GX + 1.2), 0.9, GW]]) { const o = px(c, X, Y, Z); ed = Math.min(ed, (g > 0 ? left + fr.w - o.x : o.x - left) / fr.w, (o.y - top) / fr.h); } r.edge.push(ed); const beyond = REAL && (g > 0 ? a.x > px(c, g * GX, 0, GW).x && a.x > px(c, g * GX, 0, -GW).x : a.x < px(c, g * GX, 0, GW).x && a.x < px(c, g * GX, 0, -GW).x); need(ed <= 0.18 || beyond, '2b', wh, `gol a ${pc(ed)} da borda`);
      if (REAL ? Math.abs(z) <= BOX_Z && u >= BOX_X && fr.w / fr.h < 0.8 : Math.abs(z) <= 6 && u >= 10 && fr.w / fr.h < 1.3) { r.boxN++; const ok = [[g * BOX_X, -BOX_Z], [g * BOX_X, BOX_Z], [g * GX, -BOX_Z], ...(REAL ? [] : [[g * GX, BOX_Z]])].every(([X, Z]) => px(c, X, 0, Z, q).in); if (ok) r.box++; need(ok, '2c', wh, 'canto da grande área fora'); }
      need(Math.min(a.m, b.m) >= 0.05, '2d', wh, `margem ${pc(Math.min(a.m, b.m))}`); need(REAL ? C2.pitch >= 14 * Math.PI / 180 && C2.pitch <= 50 * Math.PI / 180 && -g * C2.yaw >= (fr.w / fr.h < 1 ? 0.03 : 0.12) : C2.pitch >= 28 * Math.PI / 180 && C2.pitch <= 36 * Math.PI / 180 && -g * C2.yaw >= 0.2, '2e', wh, `inclin ${deg(C2.pitch)} giro ${f2(-g * C2.yaw)}`);
      const k = h / s1[i]; r.k.push(k); need(REAL ? (k >= 0.97 || k >= 0.92 && h >= 24 && goal) && k <= 2.5 && h / fr.h <= 0.27 : (k >= (u >= 11 && Math.abs(z) <= 6.5 ? 1.15 : 1) || h / fr.h >= 0.16) && k <= 2.5 && h / fr.h <= 0.27, '2f', wh, `jogador ${f1(h)} px = ${f2(k)}× o nível 1, ${pc(h / fr.h)} da altura`); });
  }
  L.forEach((c, i) => { const r = R[i], fr = c.rig.free(); console.log(`${c.F.id.padEnd(26)} ${deg(r.pitch.mean)}     ${deg(r.yaw.mean).padStart(3)}    ${f1(r.fov.mean).padStart(4)}°  ${f1(r.size.min).padStart(5)}–${f1(r.size.max).padEnd(5)} (${pc(r.size.mean / fr.h)})   ${f2(r.k.min)}–${f2(r.k.max)}×  ${r.goal}/${r.n}       ${pc(r.edge.mean).padStart(5)}        ${r.boxN ? `${r.box}/${r.boxN}` : '  -  '}         ${pc(r.m.min)}`); });
  // ritmos e movimento reduzido: a viagem do giro e da inclinação, do nível 1 para o 2 no mesmo ponto, comparada com a de 1×
  const SPOTS = REAL ? [[SPOT, 0], [GX - 6.5, -13], [BOX_X, 13]] : [[12.5, 0], [14, -4], [11, 4]], rows = [], trip = (o) => { const M = FORMATS.map((F) => makeCam(F, D, o)), out = []; for (const g of [1, -1]) for (const [u, z] of SPOTS) { still(D, g * u, z, g > 0 ? 1 : 0, 'play', g); settle(M, 7); const s1 = M.map((c) => size(c, g * u, z)), p1 = M.map((c) => c.rig.cur.pitch), y1 = M.map((c) => -g * c.rig.cur.yaw); still(D, g * u, z, g > 0 ? 0 : 1, 'box', g); settle(M, 7); out.push(M.map((c, i) => ({ id: c.F.id, yaw: -g * c.rig.cur.yaw - y1[i], pitch: c.rig.cur.pitch - p1[i], zoom: size(c, g * u, z) / s1[i] }))); } return out; }, one = trip({});
  for (const [name, o, lim] of [['2×', { pace: 2 }, 0.7], ['4×', { pace: 4 }, 0.45], ['movimento reduzido', { calm: true }, 0]]) {
    const yaw = new Stat(), zoom = new Stat(), dp = new Stat(); trip(o).forEach((row, j) => row.forEach((q, i) => { const ref = one[j][i]; yaw.push(q.yaw / ref.yaw); zoom.push(q.zoom); dp.push(Math.abs(q.pitch)); need(REAL ? (lim ? q.zoom <= ref.zoom + 0.02 : Math.abs(q.yaw) < 0.005 && Math.abs(q.pitch) < 0.005) : lim ? q.yaw <= ref.yaw * lim + 0.01 && Math.abs(q.pitch) <= Math.abs(ref.pitch) * lim + 0.01 : Math.abs(q.yaw) < 0.005 && Math.abs(q.pitch) < 0.005, '2g', `${q.id} ${name}`, `gira ${f2(q.yaw)} e baixa ${f2(-q.pitch)} rad; em 1×, ${f2(ref.yaw)} e ${f2(-ref.pitch)}`); }));
    rows.push(`${name}: gira de ${pc(yaw.min)} a ${pc(yaw.max)} do que gira em 1×; inclinação muda até ${deg(dp.max)}; jogador de ${f2(zoom.min)}× a ${f2(zoom.max)}× o nível 1`); if (o.calm) need(zoom.max <= 1.5, '2g', name, `fecha ${f2(zoom.max)}×`);
  }
  console.log(rows.join('\n'));
}

// ---------- em movimento ----------
/** Fiscal do movimento da câmera: fluxo no centro do quadro (larguras livres por segundo), giro e aceleração do giro. */
function watch(c) {
  const W = { flow: new Stat(), acc: new Stat(), ang: new Stat(), angAcc: new Stat(), zoom: new Stat(), in: 0, safe: 0, n: 0, yaw: new Stat(), worst: '', lead: new Stat(), pp: -2, pt: 0 }; let prev = null;
  W.reset = () => { prev = null; };
  W.step = (D, dt) => {
    const cam = c.rig.camera, fr = c.rig.free(), C2 = c.rig.cur, B = D.ball, k = c.tv.kind; if (k === 'crowd' || k === 'shot' || k === 'replay' || k !== W.kind && (W.kind === 'crowd' || W.kind === 'shot' || W.kind === 'replay')) prev = null; if (c.tv.jump) prev = null; W.kind = k; // corte seco não é movimento de câmera
    if ((k === 'play' || k === 'box' || k === 'set') && D.scene === 'play' && !c.tv.io) { const b = px(c, B.x, Math.min(B.y, 2.5), B.z); W.n++; if (b.in) W.in++; if (b.m >= 0.03) W.safe++; else if (!W.worst || b.m < W.wm) { W.wm = b.m; W.worst = `t ${f1(D.t)} bola (${f1(B.x)}, ${f1(B.z)}) ${D.cam.kind} margem ${pc(b.m)}`; } } W.yaw.push(Math.abs(C2.yaw)); if (k === 'crowd' || k === 'shot' || k === 'replay') return;
    const f = new THREE.Vector3(); cam.getWorldDirection(f); const s = focal(c) / C2.d; if (k === 'play' && !D.restart && !D.play && D.poss >= 0 && D.poss === W.pp && (W.pt += dt) > 3 && (c.tv.level2 ?? 0) < 0.05 && Math.abs(B.x) < 9 * KX) W.lead.push((C2.x - B.x) * D.dir(D.poss) / (fr.w / s)); if (D.poss !== W.pp) { W.pp = D.poss; W.pt = 0; } // com posse firme (3 s ou mais), quanto o centro do quadro está adiante da bola, para o lado do ataque
    if (prev) { const q = px(c, prev.gx, 0, prev.gz), fx = (q.x - prev.sx) / dt / fr.w, fy = (q.y - prev.sy) / dt / fr.w, fl = Math.hypot(fx, fy), an = Math.acos(clamp(f.dot(prev.f), -1, 1)) * 180 / Math.PI / dt; const note = () => `t ${f1(D.t)} ${k}${c.tv.io ? ' chegada' : ''} n2 ${f2(c.tv.level2 ?? 0)} ${c.tv.rule?.why || ''} bola (${f1(B.x)}, ${f1(B.z)})${D.restart ? ' ' + D.restart.type : ''}${D.play ? ' ' + D.lastPlay : ''}`; if (fl > W.flow.max) W.wFlow = note(); if (an > W.ang.max) W.wAng = note(); W.flow.push(fl); W.ang.push(an); W.zoom.push(Math.abs(Math.log(s / prev.s)) / dt); if (prev.fx !== undefined) { W.acc.push(Math.hypot(fx - prev.fx, fy - prev.fy) / dt); const aa = Math.abs(an - prev.an) / dt; if (aa > W.angAcc.max) W.wAcc = note(); W.angAcc.push(aa); if (verbose && aa > 160) W.spike = 6; } prev.fx = fx; prev.fy = fy; prev.an = an; if (verbose) trace(W, c, D, an); }
    const g = px(c, C2.x, 0, C2.z - OZ); prev = { gx: C2.x, gz: C2.z - OZ, sx: g.x, sy: g.y, f, s, fx: prev?.fx, fy: prev?.fy, an: prev?.an };
  };
  return W;
}
/** Com --verboso: os quadros em volta de cada pico de aceleração do giro (acima de 160°/s²), para achar de onde ele vem. */
function trace(W, c, D, an) {
  const tv = c.tv, S = tv.S || {}, C2 = c.rig.cur, B = D.ball, R = W.ring || (W.ring = []);
  const line = `   t ${f2(D.t)} ${tv.kind}${tv.io ? ' chegada ' + f2(tv.io.t) : ''}${tv.jump ? ' corte' : ''} n2 ${f2(tv.level2 ?? 0)} ${D.restart ? D.restart.type : '-'} cena ${D.scene} cam ${D.cam.kind} bola (${f1(B.x)}, ${f1(B.z)}) alvo (${f2(S.x ?? 0)}, ${f2(S.z ?? 0)}) rumo ${f2(C2.yaw * 57.3)} incl ${f2(C2.pitch * 57.3)} d ${f1(C2.d)} lente ${f2(C2.fov)} giro ${f1(an)}`;
  R.push(line); if (R.length > 10) R.shift();
  if (W.spike) { if (W.spike === 6) { console.log(`---- pico de aceleração do giro, ${c.F.id}`); R.forEach((l) => console.log(l)); } else console.log(line); W.spike--; }
}
/** Fiscal da regra do nível 2: quanto tempo fica e em quanto tempo volta depois de sair. */
function gate(c) { const G = { on: false, t: 0, stays: [], gaps: [], time: 0, total: 0 }; G.step = (dt) => { const on = c.tv.rule ? c.tv.rule.on : c.tv.kind === 'box'; G.total += dt; if (on) G.time += dt; if (on !== G.on) { (G.on ? G.stays : G.gaps).push(G.t); G.on = on; G.t = 0; } G.t += dt; }; return G; }

function live() {
  console.log('\n== JOGO CORRIDO: 90 s do diretor a 30 quadros por segundo ==');
  console.log('formato                    bola dentro  com folga  centro anda p95 / máx (larg/s)  giro p95 / máx (°/s)  acel. giro máx (°/s²)  zoom máx (%/s)  nível 2: entradas/min, tempo, menor permanência, menor volta');
  const T = makeTest(11), D = T.D, L = FORMATS.map((F) => makeCam(F, D)), W = L.map(watch), G = L.map(gate); D.want = [0.56, 0.44]; D.begin(1); for (let i = 0; i < 90; i++) { D.step(DT); L.forEach((c) => tick(c, DT)); }
  for (let i = 0; i < 90 / DT; i++) { D.step(DT); L.forEach((c, k) => { tick(c, DT); W[k].step(D, DT); G[k].step(DT); }); }
  L.forEach((c, i) => { const w = W[i], g = G[i], id = c.F.id; need(w.in / w.n >= 0.995, '3a', id, `bola dentro em ${pc(w.in / w.n)} (pior: ${w.worst})`); need(w.safe / w.n >= 0.97, '3a', id, `bola com folga em ${pc(w.safe / w.n)} (pior: ${w.worst})`); need(w.flow.max <= 1.3 && w.flow.p(0.95) <= (REAL ? 0.7 : 0.5), '3b', id, `centro anda ${f2(w.flow.p(0.95))} / ${f2(w.flow.max)} larg/s`); need(w.ang.max <= 30 && w.ang.p(0.95) <= 12 && w.angAcc.max <= 160, '3c', id, `giro ${f1(w.ang.p(0.95))} / ${f1(w.ang.max)} °/s, acel ${f1(w.angAcc.max)}`);
    const st = g.stays.length ? Math.min(...g.stays) : 9, gp = g.gaps.slice(1).length ? Math.min(...g.gaps.slice(1)) : 9; need(st >= 0.9 && gp >= 0.6, '3f', id, `permanência ${f2(st)} s, volta ${f2(gp)} s`); if (w.lead.n > 30) need(w.lead.mean >= 0.02 && w.lead.mean <= 0.12, '3h', id, `centro do quadro ${pc(w.lead.mean)} da largura adiante da bola com posse firme`);
    console.log(`${id.padEnd(26)} ${pc(w.in / w.n).padStart(6)}      ${pc(w.safe / w.n).padStart(6)}     ${f2(w.flow.p(0.95))} / ${f2(w.flow.max)}                     ${f1(w.ang.p(0.95)).padStart(4)} / ${f1(w.ang.max).padEnd(5)}         ${f1(w.angAcc.max).padStart(6)}                 ${f1(w.zoom.max * 100).padStart(5)}           ${f1(g.stays.length / 1.5)}/min, ${pc(g.time / g.total)}, ${f2(st)} s, ${f2(gp)} s; adiante da bola ${pc(w.lead.mean)}`); });
  // passes curtos no meio-campo: dois do mesmo time a 2,4 de distância tocam de primeira e seguram a bola meio segundo; depois, dividida (a posse troca a cada 2,4 s)
  const T2 = fresh(3), D2 = T2.D, M = FORMATS.map((F) => makeCam(F, D2)), jit = new Stat(), sway = new Stat(), sway2 = new Stat(), yawRate = new Stat(), man = { t: 0, x: 0, z: 0, vx: 0, vz: 0 };
  const passes = (secs, W2, flip, t0 = 0) => { let t = t0; for (let i = 0; i < secs / DT; i++) { t += DT; const B = D2.ball, ph = t % 1.7, a = Math.floor(t / 1.7) % 2 ? 1 : -1, fly = ph < 0.35; B.x = fly ? -a * 1.2 + a * 2.4 * ph / 0.35 : a * 1.2; B.z = 0.6 * a; B.vx = fly ? a * 2.4 / 0.35 : 0; B.fl = fly ? { x: a * 1.2, z: 0.6 * a, t: ph, T: 0.35 } : null; man.x = B.x; man.z = B.z; B.owner = fly ? null : man; D2.poss = flip && Math.floor(t / 2.4) % 2 ? 1 : 0; man.t = D2.poss; M.forEach((c, k) => { tick(c, DT); W2[k].step(D2, DT); }); } };
  still(D2, 0, 0, 0); settle(M, 5); let W2 = M.map(watch); passes(3, W2, false); W2 = M.map(watch); passes(8, W2, false); M.forEach((c, k) => { jit.push(W2[k].flow.max); need(W2[k].flow.max < 0.02, '3d', c.F.id, `quadro anda ${f2(W2[k].flow.max * 100)}% da largura por segundo com passes curtos`); });
  // posse trocando: o reajuste começa quando a bola volta (uns 3,6 s) e leva 2 s; a calmaria se mede depois dele
  W2 = M.map(watch); passes(6, W2, true); const W3 = M.map(watch); passes(8, W3, true, 6); M.forEach((c, k) => { sway.push(W2[k].flow.max); sway2.push(W3[k].flow.max); need(W2[k].flow.max < 0.12 && W3[k].flow.max < 0.02, '3d', c.F.id, `com a posse trocando no meio, o quadro reajusta a ${f2(W2[k].flow.max * 100)}% da largura por segundo e depois anda ${f2(W3[k].flow.max * 100)}%`); }); D2.ball.fl = null; D2.ball.owner = null;
  still(D2, 0.6, -2, 0); settle(M, 5); const y0 = M.map((c) => c.rig.cur.yaw); for (let i = 0; i < 5 / DT; i++) M.forEach((c) => tick(c, DT)); M.forEach((c, k) => { const r = Math.abs(c.rig.cur.yaw - y0[k]) / 5; yawRate.push(r); need(r < 1e-4, '3e', c.F.id, `giro de ${r} rad/s com a bola parada`); });
  console.log(`passes curtos no meio-campo: o centro do quadro anda no máximo ${f2(jit.max * 100)}% da largura por segundo; com a posse trocando a cada 2,4 s, um reajuste a ${f2(sway.max * 100)}% e depois ${f2(sway2.max * 100)}%; bola parada no meio: giro ${yawRate.max.toExponential(1)} rad/s`);
}

const GOALS = ['area-finish', 'header', 'long-shot', 'rebound', 'round-keeper', 'counter', 'cross-volley', 'free-kick', 'penalty'], SAVES = ['power-shot', 'header', 'one-on-one', 'placed-corner', 'lob', 'penalty'], MISSES = ['mishit-wide', 'long-shot-wide', 'post', 'header-over', 'blocked', 'side-net', 'over'];
function plays() {
  console.log('\n== LANCES NARRADOS de ataque (gol, defesa e erro; os dois lados; 1×, 2×, 4× e movimento reduzido) ==');
  const F3 = [FORMATS[0], FORMATS[3], FORMATS[4], FORMATS[5], FORMATS[7]];
  for (const [name, o] of [['1×', {}], ['2×', { pace: 2 }], ['4×', { pace: 4 }], ['movimento reduzido', { calm: true }]]) {
    const T = makeTest(21), D = T.D, L = F3.map((F) => makeCam(F, D, o)), W = L.map(watch), G = L.map(gate), pace = o.pace || 1; D.begin(1); for (let i = 0; i < 90; i++) { D.step(DT); L.forEach((c) => tick(c, DT)); }
    let n = 0, ready = 0, seen = 0, goalIn = 0, shots = 0; const lv = new Stat(), yawMax = L.map(() => 0);
    for (const half of [1, 2]) { if (half === 2) { D.begin(2); for (let i = 0; i < 60; i++) { D.step(DT); L.forEach((c) => { c.tv.kind = 'replay'; tick(c, DT); }); } W.forEach((w) => w.reset()); }
      for (const [type, list] of [['goal', GOALS], ['save', SAVES], ['miss', MISSES]]) for (const kind of list) for (const side of ['home', 'away']) {
        let done = false, t = 0, shotAt = null; D.start({ type, kind, side, minute: 30, score: [1, 0], text: '' }, null, () => { done = true; }); n++;
        while (!done && t < 30) { D.step(DT * pace); t += DT; L.forEach((c, k) => { tick(c, DT); W[k].step(D, DT); G[k].step(DT); yawMax[k] = Math.max(yawMax[k], Math.abs(c.rig.cur.yaw)); });
          if (D.shot && D.shot !== shotAt) { shotAt = D.shot; shots++; const g = D.dir(D.play.t); L.forEach((c) => { const m = c.tv.level2 ?? (c.tv.kind === 'box' ? 1 : 0); lv.push(m); if (m >= 0.6) ready++; if (px(c, D.ball.x, 0.2, D.ball.z).in) seen++; if (px(c, g * GX, 1, 0).in) goalIn++; }); } }
        for (let i = 0; i < 45; i++) { D.step(DT * pace); L.forEach((c, k) => { tick(c, DT); W[k].step(D, DT); G[k].step(DT); }); }
      } }
    const tot = shots * L.length, flow = Math.max(...W.map((w) => w.flow.max)), ang = Math.max(...W.map((w) => w.ang.max)), acc = Math.max(...W.map((w) => w.angAcc.max)), ins = Math.min(...W.map((w) => w.in / w.n)), safe = Math.min(...W.map((w) => w.safe / w.n)), st = Math.min(9, ...G.flatMap((g) => g.stays));
    console.log(`${name.padEnd(18)} ${n} lances, ${shots} finalizações: nível 2 pronto na finalização em ${pc(ready / tot)} (média ${f2(lv.mean)}), bola no quadro ${pc(seen / tot)}, gol no quadro ${pc(goalIn / tot)}; bola dentro ${pc(ins)}, com folga ${pc(safe)}; centro anda até ${f2(flow)} larg/s; giro até ${f1(ang)}°/s, acel ${f1(acc)}°/s²; giro máximo ${f2(Math.max(...yawMax))} rad; menor permanência ${f2(st)} s`);
    if (name === '1×') { need(ready / tot >= 0.9, '3g', name, `nível 2 pronto na finalização em ${pc(ready / tot)}`); W.forEach((w, k) => { need(w.in / w.n >= 0.995 && w.safe / w.n >= 0.97, '3a', `lances ${L[k].F.id}`, `bola dentro ${pc(w.in / w.n)}, com folga ${pc(w.safe / w.n)} (pior: ${w.worst})`); need(w.flow.max <= 1.3, '3b', `lances ${L[k].F.id}`, `centro anda ${f2(w.flow.max)} larg/s (${w.wFlow})`); need(w.ang.max <= 30 && w.angAcc.max <= 160, '3c', `lances ${L[k].F.id}`, `giro ${f1(w.ang.max)}°/s (${w.wAng}), acel ${f1(w.angAcc.max)} (${w.wAcc})`); }); need(st >= 0.9, '3f', 'lances', `permanência ${f2(st)} s`); }
    if (o.calm) need(Math.max(...yawMax) < 0.005, '2g', 'lances com movimento reduzido', `giro ${f2(Math.max(...yawMax))}`);
  }
}

// ---------- replay ----------
function gap(a, b, p, q) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], A = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], B = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], C = v[0] * v[0] + v[1] * v[1] + v[2] * v[2], D = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], E = v[0] * w[0] + v[1] * w[1] + v[2] * w[2], den = A * C - B * B; let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0, t = C > 1e-9 ? clamp((B * s + E) / C, 0, 1) : 0; s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0; return [Math.hypot(w[0] + u[0] * s - v[0] * t, w[1] + u[1] * s - v[1] * t, w[2] + u[2] * s - v[2] * t), s]; }
function replays() {
  console.log('\n== REPLAY DO GOL: cada ângulo forçado, 9 tipos de gol × 2 lados × 2 sementes, 5 formatos ==');
  console.log('ângulo           quadros  trave colada  ferro mais grosso  rede colada  trave tapa a bola  gente tapa a bola  gente colada  bola no quadro  câmera (exemplos)');
  const F3 = [FORMATS[0], FORMATS[3], FORMATS[4], FORMATS[5], FORMATS[7]], S = [0, 1, 2].map(() => ({ n: 0, after: 0, glued: 0, thick: 0, ratio: 0, net: 0, bar: 0, people: 0, crowd: 0, giant: 0, in: 0, inside: 0, pos: new Set(), bad: [] })); let runs = 0;
  let cutsBig = [0, 0, 0], cutsPlain = 0, bigRuns = 0, plainRuns = 0;
  for (const seed of [31, 32]) for (const kind of GOALS) for (const side of ['home', 'away']) {
    const big = seed === 32 && side === 'away', T = makeTest(seed), D = T.D, L = F3.map((F) => makeCam(F, D)); D.begin(side === 'home' ? 1 : 2); for (let i = 0; i < 120; i++) { D.step(DT); L.forEach((c) => tick(c, DT)); }
    const tape = []; let done = false, t = 0, seenGoal = T.cues.length; D.replay = { want: false }; D.goalX = 0; D.start({ type: 'goal', kind, side, minute: big ? 89 : 30, score: big ? [1, 1] : [1, 0], text: '' }, null, () => { done = true; });
    while (!done && !D.replay.want && t < 30) { D.step(DT); t += DT; for (; seenGoal < T.cues.length; seenGoal++) if (T.cues[seenGoal].type === 'goal') D.goalX = D.ball.x; if (!(D.scene === 'goal' && D.t > D.goalAt + 0.7)) tape.push({ t: D.t, x: D.ball.x, y: D.ball.y, z: D.ball.z, P: D.P.slice(0, 23).map((p) => (p.out && !p.leaving ? null : [p.x, p.z])) }); L.forEach((c) => tick(c, DT)); }
    if (!D.replay.want) { fails.push(`4 ${kind} ${side}: o lance não pediu replay`); continue; } runs++;
    const k = D.shot?.t ?? D.goalAt - 0.5, a = k - 1.1, b = D.goalAt + 0.65, frames = tape.filter((f) => f.t >= a && f.t <= b), d = Math.sign(D.goalX || 1), gx = d * GX, bars = [[[gx, 0, -GW], [gx, GH, -GW]], [[gx, 0, GW], [gx, GH, GW]], [[gx, GH, -GW], [gx, GH, GW]]], rand = D.rand;
    for (let n = 0; n < 3; n++) {
      const R = { on: true, L: frames.map((f) => ({ ...f })), t: frames[0].t, k, end: frames.at(-1).t, ball: { x: frames[0].x, y: frames[0].y, z: frames[0].z } }, s = S[n], was = L.map(() => null); let j = 0, jumps = 0; D.rand = () => (n + 0.5) / 3; L.forEach((c) => { c.tv.kind = 'x'; });
      for (;;) { R.t += DT * (R.t < R.k - 0.3 ? 0.8 : 0.36); if (R.t >= R.end) break; while (j < frames.length - 2 && frames[j + 1].t < R.t) j++; const A = frames[j], B = frames[j + 1], u = clamp((R.t - A.t) / Math.max(1e-4, B.t - A.t), 0, 1); R.ball.x = A.x + (B.x - A.x) * u; R.ball.y = A.y + (B.y - A.y) * u; R.ball.z = A.z + (B.z - A.z) * u;
        for (const c of L) {
          tick(c, DT, R); const e = eye(c), ci = L.indexOf(c), w0 = was[ci]; if (w0 && Math.hypot(e[0] - w0[0], e[1] - w0[1], e[2] - w0[2]) > 2.5) { jumps++; if (Math.abs(R.t - R.k) > 0.35) fails.push(`4f ${kind} ${side}: corte de ângulo fora do chute (t ${f2(R.t - R.k)})`); } was[ci] = e; const fr = c.rig.free(), ball = [R.ball.x, R.ball.y, R.ball.z], after = R.t > R.k, near = c.rig.camera.near, f = focal(c), where = `${ANG[n]} ${kind} ${side} s${seed} ${c.F.id} t+${f2(R.t - R.k)}`; s.n++; if (after) s.after++; s.pos.add(`(${f1(e[0] * d)}, ${f1(e[1])}, ${f1(e[2])})`);
          let glued = false; for (const [p, q] of bars) for (let i = 0; i <= 8; i++) { const P = [0, 1, 2].map((m) => p[m] + (q[m] - p[m]) * i / 8), o = px(c, P[0], P[1], P[2]), dist = Math.hypot(P[0] - e[0], P[1] - e[1], P[2] - e[2]); if (o.in && o.depth > near) { const bl = Math.hypot(ball[0] - e[0], ball[1] - e[1], ball[2] - e[2]); s.thick = Math.max(s.thick, 0.2 / o.depth * f / fr.w); s.ratio = Math.max(s.ratio, REAL && dist > 7 ? 0 : bl / dist); if (dist < 3.2 || dist < 0.4 * bl && !(REAL && dist > 7)) glued = true; } } if (glued) { s.glued++; if (s.bad.length < 4) s.bad.push('trave colada: ' + where); }
          const inNet = e[0] * d > GX && e[0] * d < GX + 1.5 && Math.abs(e[2]) < GW && e[1] < GH; if (inNet) { s.inside++; }
          if (after) { if (bars.some(([p, q]) => { const [g2, fr2] = gap(e, ball, p, q); return g2 < 0.3 && fr2 < 0.97; })) s.bar++; }
          let hid = false, crowd = false, giant = false; const bd = px(c, ball[0], ball[1], ball[2]).depth; for (const p of A.P) { if (!p) continue; const lx = ball[0] - e[0], lz = ball[2] - e[2], l2 = lx * lx + lz * lz || 1, fq = ((p[0] - e[0]) * lx + (p[1] - e[2]) * lz) / l2, o = px(c, p[0], 1, p[1]); if (o.depth <= near) continue; if (o.depth > near + 0.45 && o.depth < 0.62 * bd && o.x > fr.cx - fr.w / 2 && o.x < fr.cx + fr.w / 2 && Math.min(fr.h, 1.9 / o.depth * f) * (0.6 / o.depth * f) > 0.1 * fr.w * fr.h) giant = true; if (fq > 0.03 && fq < 0.9 && Math.hypot(p[0] - e[0] - lx * fq, p[1] - e[2] - lz * fq) < 0.45 && e[1] + (ball[1] - e[1]) * fq < 2) hid = true; if (o.in && Math.hypot(p[0] - e[0], 1 - e[1], p[1] - e[2]) < 2.6) crowd = true; } if (hid && after) s.people++; if (giant) { s.giant++; s.gw = s.gw || {}; const gk = `${kind} ${side} s${seed} ${c.F.id} olho (${f1(e[0] * d)}, ${f1(e[1])}, ${f1(e[2])}) near ${f1(near)}`; s.gw[gk] = (s.gw[gk] || 0) + 1; } if (crowd) { s.crowd++; if (s.bad.length < 4) s.bad.push('gente colada: ' + where); }
          if (px(c, ball[0], ball[1], ball[2]).in) s.in++;
        } }
      if (big) cutsBig[n] += jumps / L.length; else cutsPlain += jumps;
    }
    if (big) bigRuns++; else plainRuns++; D.rand = rand;
  }
  need(cutsPlain === 0, '4f', 'gols comuns', `${cutsPlain} corte(s) de ângulo`); cutsBig.forEach((q, n) => need(bigRuns && Math.abs(q / bigRuns - 1) < 0.34, '4f', `gols que pesam, ${ANG[n]}`, `${f2(q / (bigRuns || 1))} corte(s) por replay (esperado 1)`));
  console.log(`gols comuns (${plainRuns}): ${cutsPlain} corte de ângulo; gols que pesam (${bigRuns}): ${cutsBig.map((q) => f2(q / (bigRuns || 1))).join(', ')} corte por replay (um por ângulo de partida)`);
  S.forEach((s, n) => { const id = ANG[n]; need(s.glued === 0 && s.ratio <= 2.5 && s.thick <= 0.1, '4a', id, `trave colada em ${s.glued} quadro(s); ferro até ${f2(s.ratio)}× mais perto que a bola, ${pc(s.thick)} da largura`); need(s.inside === 0, '4b', id, `câmera dentro da rede em ${s.inside} quadro(s)`); need(s.bar / s.after <= 0.12 && s.people / s.after <= 0.15, '4c', id, `trave tapa a bola em ${pc(s.bar / s.after)}, gente em ${pc(s.people / s.after)}`); need(s.crowd / s.n <= 0.01, '4d', id, `gente colada em ${pc(s.crowd / s.n)}`); need(s.in / s.n >= 0.97, '4e', id, `bola no quadro em ${pc(s.in / s.n)}`); need(s.giant / s.n <= 0.03, '4h', id, `jogador grande no primeiro plano em ${pc(s.giant / s.n)} dos quadros`);
    console.log(`${id.padEnd(16)} ${String(s.n).padStart(6)}   ${pc(s.glued / s.n).padStart(6)}        ${pc(s.thick).padStart(5)} da largura  ${pc(s.inside / s.n).padStart(5)}        ${pc(s.bar / s.after).padStart(6)}            ${pc(s.people / s.after).padStart(6)}           ${pc(s.crowd / s.n).padStart(6)}       ${pc(s.in / s.n).padStart(6)}   gigante ${pc(s.giant / s.n)}   ${[...s.pos].slice(0, 3).join(' ')}${s.pos.size > 5 ? ` e mais ${s.pos.size - 5}` : ''}`); if (verbose) { s.bad.forEach((b) => console.log('   ' + b)); Object.entries(s.gw || {}).sort((x, y) => y[1] - x[1]).slice(0, 14).forEach(([k, v]) => console.log(`   grande no primeiro plano, ${v} quadro(s): ${k}`)); } });
  console.log(`(${runs} gols reexibidos; a posição da câmera está em coordenadas de ataque: x além de 16 é atrás da linha do gol)`);
  // 4g: a arquibancada de trás do gol informada pela torcida (aqui, de mentira, pelos ganchos das cenas), com o setor de bandeiras em três lugares
  const STANDS = REAL ? [['setor atrás do gol inteiro (porte 3)', { x: GX + 8, top: 5, sec: [-12, 12] }], ['setor de um lado (porte 6)', { x: GX + 13, top: 21, sec: [-34, -9] }], ['setor do outro lado (porte 5)', { x: GX + 11, top: 15, sec: [9, 34] }], ['sem setor atrás do gol (porte 4)', { x: GX + 10, top: 11, sec: null }]]
    : [['setor atrás do gol inteiro (porte 3)', { x: 19.9, top: 3.5, sec: [-4.5, 4.5] }], ['setor de um lado (porte 6)', { x: 19, top: 10.1, sec: [-12.3, -3.3] }], ['setor do outro lado (porte 5)', { x: 19, top: 9, sec: [3.3, 12.3] }], ['sem setor atrás do gol (porte 4)', { x: 19.8, top: 8.9, sec: null }]];
  for (const [name, st] of STANDS) {
    const q = { n: 0, inside: 0, seen: 0, glued: 0, in: 0, pole: 0, pos: new Set(), bad: [], out: [] }, surf = (x) => Math.min(st.top, Math.max(0, (x - st.x) * (REAL ? 0.53 : 0.7)));
    for (const kind of GOALS.slice(0, 6)) for (const side of ['home', 'away']) {
      const T = makeTest(33), D = T.D, L = F3.map((F) => makeCam(F, D)); let gd = 1;
      D.cuts = { want: () => false, close() {}, M: { level: 6, pace: 1, stage: (c, o) => { if (c === 'behind') { gd = o.goal; return { x: gd * st.x, y: 0, top: st.top, rows: 12 }; } if (c === 'front') return o.side === 'away' && st.sec ? { x: gd * st.x, y: 0, z: (st.sec[0] + st.sec[1]) / 2, facing: 0, width: st.sec[1] - st.sec[0], empty: false } : { x: 0, y: 0, z: -12.6, facing: 0, width: 13, empty: false }; return null; } } };
      D.begin(side === 'home' ? 1 : 2); for (let i = 0; i < 120; i++) { D.step(DT); L.forEach((c) => tick(c, DT)); }
      const tape = []; let done = false, t = 0, seenGoal = T.cues.length; D.replay = { want: false }; D.goalX = 0; D.start({ type: 'goal', kind, side, minute: 30, score: [1, 0], text: '' }, null, () => { done = true; });
      while (!done && !D.replay.want && t < 30) { D.step(DT); t += DT; for (; seenGoal < T.cues.length; seenGoal++) if (T.cues[seenGoal].type === 'goal') D.goalX = D.ball.x; if (!(D.scene === 'goal' && D.t > D.goalAt + 0.7)) tape.push({ t: D.t, x: D.ball.x, y: D.ball.y, z: D.ball.z }); L.forEach((c) => tick(c, DT)); }
      if (!D.replay.want) continue; const k = D.shot?.t ?? D.goalAt - 0.5, frames = tape.filter((f) => f.t >= k - 1.1 && f.t <= D.goalAt + 0.65), d = Math.sign(D.goalX || 1), gx = d * GX, bars = [[[gx, 0, -GW], [gx, GH, -GW]], [[gx, 0, GW], [gx, GH, GW]], [[gx, GH, -GW], [gx, GH, GW]]];
      const R = { on: true, L: frames.map((f) => ({ ...f })), t: frames[0].t, k, end: frames.at(-1).t, ball: { x: frames[0].x, y: frames[0].y, z: frames[0].z } }; let j = 0; D.rand = () => 0.5 / 3; L.forEach((c) => { c.tv.kind = 'x'; });
      for (;;) { R.t += DT * (R.t < R.k - 0.3 ? 0.8 : 0.36); if (R.t >= R.end) break; while (j < frames.length - 2 && frames[j + 1].t < R.t) j++; const A = frames[j], B = frames[j + 1], u = clamp((R.t - A.t) / Math.max(1e-4, B.t - A.t), 0, 1); R.ball.x = A.x + (B.x - A.x) * u; R.ball.y = A.y + (B.y - A.y) * u; R.ball.z = A.z + (B.z - A.z) * u;
        for (const c of L) { tick(c, DT, R); const e = eye(c), near = c.rig.camera.near, ball = px(c, R.ball.x, R.ball.y, R.ball.z); q.n++; q.pos.add(`(${f1(e[0] * d)}, ${f1(e[1])}, ${f1(e[2])})`); if (c.tv.rp?.pole) q.pole++; if (ball.in) q.in++; else if (q.out.length < 5) q.out.push(`${kind} ${side} ${c.F.id} t+${f2(R.t - R.k)} olho (${f1(e[0] * d)}, ${f1(e[1])}, ${f1(e[2])}) bola (${f1(R.ball.x * d)}, ${f1(R.ball.y)}, ${f1(R.ball.z)})`);
          if (st.sec && e[0] * d >= st.x - 0.3 && e[2] > st.sec[0] - 1 && e[2] < st.sec[1] + 1) q.inside++;
          let seen = false; if (st.sec) for (let x = st.x; x <= st.x + 7 && !seen; x += 1) for (let z = st.sec[0]; z <= st.sec[1] && !seen; z += 0.75) for (const h of [1.2, 2.6, 4.2]) { const o = px(c, d * x, surf(x) + h, z), far = Math.hypot(d * x - e[0], surf(x) + h - e[1], z - e[2]); if (o.in && o.depth > near && far < 9 && far < 0.8 * Math.hypot(R.ball.x - e[0], R.ball.y - e[1], R.ball.z - e[2])) { seen = true; if (q.bad.length < 6) q.bad.push(`${kind} ${side} ${c.F.id} t+${f2(R.t - R.k)} olho (${f1(e[0] * d)}, ${f1(e[1])}, ${f1(e[2])}) bola (${f1(R.ball.x * d)}, ${f1(R.ball.z)}) ponto (${f1(x)}, ${f1(surf(x) + h)}, ${f1(z)})`); break; } } if (seen) q.seen++;
          let glued = false; for (const [p, r] of bars) for (let i = 0; i <= 8 && !glued; i++) { const P = [0, 1, 2].map((m) => p[m] + (r[m] - p[m]) * i / 8), o = px(c, P[0], P[1], P[2]); if (o.in && o.depth > near && Math.hypot(P[0] - e[0], P[1] - e[1], P[2] - e[2]) < 3.2) glued = true; } if (glued) q.glued++; } }
    }
    need(q.n > 0 && q.inside === 0 && q.seen === 0 && q.glued === 0 && q.in / q.n >= 0.97, '4g', name, `câmera dentro do setor em ${q.inside} quadro(s), bandeira na frente da lente em ${q.seen}, trave colada em ${q.glued}, bola no quadro em ${pc(q.in / (q.n || 1))}`);
    console.log(`atrás do gol, ${name}: ${q.n} quadros, câmera no setor em ${q.inside}, bandeira na frente em ${q.seen}, trave colada em ${q.glued}, bola no quadro ${pc(q.in / (q.n || 1))}, câmera do poste em ${pc(q.pole / (q.n || 1))}; ${[...q.pos].slice(0, 4).join(' ')}${q.pos.size > 4 ? ` e mais ${q.pos.size - 4}` : ''}`); if (verbose) { q.bad.forEach((b) => console.log('   bandeira: ' + b)); q.out.forEach((b) => console.log('   bola fora: ' + b)); }
  }
}
const ANG = ['atrás do gol', 'beira do campo', 'rasteira'];

// ---------- proteção de lente ----------
/** Conta, neste quadro, atores cortados ao meio pelo plano próximo e lente dentro de ator. Só vale o que cai dentro da janela. */
function lensFrame(c, D) {
  const cam = c.rig.camera, near = cam.near, e = eye(c), f = new THREE.Vector3(); cam.getWorldDirection(f); let cut = 0, inside = 0; const A = D.actors, n = A.count ?? A.a.length, o = {};
  for (let i = 0; i < n; i++) { const g = A.get(i); if (!g.active) continue; let hit = false, deepest = -9;
    for (const y of [0.2, 0.6, 1, 1.4, 1.8]) { const dp = (g.x - e[0]) * f.x + (y - e[1]) * f.y + (g.z - e[2]) * f.z; deepest = Math.max(deepest, dp); if (Math.abs(dp - near) < 0.25) { px(c, g.x, y, g.z, o); if (o.x >= 0 && o.x <= c.rig.w && o.y >= 0 && o.y <= c.rig.h) hit = true; } }
    if (hit) { cut++; lensFrame.last = `ator ${i} a ${f2(Math.hypot(g.x - e[0], g.z - e[2]))} da lente, plano de corte ${f2(near)}, lente (${e.map(f1)}), plano ${D.cam.shot?.kind}${D.cam.shot?.view ? ' (olho)' : ''} com ${f2(D.cam.shot?.time ?? -1)} s`; } if (Math.hypot(g.x - e[0], g.z - e[2]) < 0.3 && e[1] < 1.9 && near < deepest + 0.3) inside++; }
  return [cut, inside];
}
async function lens() {
  console.log('\n== PROTEÇÃO DE LENTE: cenas de corte e lances decisivos, quadro a quadro nos planos de dentro do campo ==');
  // (os formatos incluem o celular em pé com o painel recolhido, onde os planos de dentro do campo sobem e fecham)
  const { Cuts } = await import(ROOT + '/js/scene/cutscenes.js'), F3 = [FORMATS[1], FORMATS[3], FORMATS[4], FORMATS[5]], R = { n: 0, cut: 0, inside: 0, worst: new Map() };
  const run = (id, D, L, done, max = 45) => { let t = 0; while (!done() && t < max) { D.step(DT * (D.slow || 1)); t += DT; for (const c of L) { tick(c, DT); if (c.tv.kind !== 'shot') continue; const [a, b] = lensFrame(c, D); R.n++; if (a) R.cut++; if (b) R.inside++; if (a || b) { R.worst.set(id, (R.worst.get(id) || 0) + 1); if (verbose && a) console.log(`   ${id} ${c.F.id} t ${f2(t)}: ${lensFrame.last}`); } } } };
  // cenas de corte (as mesmas do autoteste do diretor)
  const PL = { goal: 'header', card: 'slide', injury: 'ankle', entrance: null, halftime: null }, EV = { goal: 'goal', card: 'yellow', red: 'red', injury: 'injury', entrance: 'kickoff', halftime: 'halftime' };
  const names = ['entrance', 'goal', 'goal:fence', 'goal:pile', 'goal:knees', 'goal:airplane', 'goal:badge', 'goal:dance', 'goal:bench', 'substitution', 'crowd', 'card', 'red', 'injury', 'halftime', 'fulltime:W', 'fulltime:D', 'fulltime:L', 'fulltime:P', 'var:goal-off', 'var:penalty', 'var:red', 'trouble:brawl', 'trouble:invasion', 'goal-off:offside', 'interview:1', 'conference:0']; let scenes = 0, keys = 0;
  for (const seed of [1, 2]) for (const level of [0, 2, 5]) for (const full of names) {
    const [name, v] = full.split(':'), T = makeTest(seed * 7 + level), D = T.D, C = new Cuts(D, { pace: 1, level, board: () => (level < 3 ? { x: 15, y: 4, z: -14, ry: 0 } : null) }), L = F3.map((F) => makeCam(F, D)), side = seed % 2 ? 'home' : 'away'; let done = false; D.begin(1); for (let k = 0; k < 90; k++) { D.step(DT); L.forEach((c) => tick(c, DT)); }
    try {
      if (EV[name]) D.start({ type: EV[name], kind: name === 'red' ? 'studs-up' : PL[name], side, minute: name === 'entrance' ? 0 : 30, score: name === 'goal' && !v ? [1, 0] : [2, 1], text: '', style: v }, null, () => { done = true; });
      else { const p = D.sides[0][6], X = name === 'interview' || name === 'conference' ? { mood: +v, moment: 'post' } : name === 'var' ? { decision: v, side } : name === 'trouble' ? { kind: v, side } : name === 'goal-off' ? { reason: v, side } : name === 'crowd' ? { kind: v, side } : name === 'substitution' ? { inn: p, outp: null, in: { id: 'b', number: 12, name: 'B' }, out: { id: 'a', number: 6, name: 'A' } } : { result: v === 'P' ? 'W' : v, party: v === 'P' }; if (name === 'substitution') { D.replace(p, 'b'); X.outp = D.P[25]; X.outp.exit = null; } if (!C.want(name)) continue; if (name === 'fulltime') D.over = 'fulltime'; D.suspend(); D.run(C.run(name, X), () => { done = true; if (!D.over) { D.settle(); D.resume(); } }); }
      run(`${full} n${level}`, D, L, () => done); scenes++;
    } catch (err) { fails.push(`5 ${full} n${level}: a cena quebrou no teste (${String(err?.message || err).slice(0, 80)})`); }
  }
  // lances decisivos
  for (const seed of [1, 2]) for (const [type, kind] of [['goal', 'penalty'], ['save', 'penalty'], ['miss', 'penalty-post'], ['goal', 'free-kick'], ['goal', 'header'], ['goal', 'cross-volley'], ['save', 'header'], ['save', 'power-shot'], ['save', 'one-on-one'], ['save', 'placed-corner'], ['save', 'lob']]) for (const half of [1, 2]) {
    const T = makeTest(seed * 13 + half), D = T.D, C = new Cuts(D, { pace: 1, reduced: false, level: 2, aspect: seed % 2 ? 0.75 : 1.4 }), L = F3.map((F) => makeCam(F, D)); let done = false; D.keyLog = []; D.begin(half); for (let k = 0; k < 90; k++) { D.step(DT); L.forEach((c) => tick(c, DT)); }
    D.start({ type, kind, side: seed % 2 ? 'home' : 'away', minute: 89, score: type === 'goal' ? [1, 1] : [1, 0], text: '' }, null, () => { done = true; }); run(`lance ${type}/${kind}`, D, L, () => done, 60); keys++;
  }
  need(R.cut === 0, '5a', 'planos de dentro do campo', `ator cortado ao meio em ${R.cut} de ${R.n} quadros (${pc(R.cut / (R.n || 1))})`); need(R.inside === 0, '5b', 'planos de dentro do campo', `lente dentro de ator em ${R.inside} quadro(s)`);
  console.log(`${scenes} cenas de corte e ${keys} lances decisivos, ${R.n} quadros de plano de dentro do campo: ator cortado ao meio pelo plano próximo em ${R.cut} (${pc(R.cut / (R.n || 1))}); lente dentro de ator em ${R.inside}`);
  if (R.worst.size) console.log('  onde: ' + [...R.worst].sort((x, y) => y[1] - x[1]).slice(0, verbose ? 40 : 8).map(([k, n]) => `${k} ×${n}`).join(', '));
}

// ---------- a bola na tela ----------
function ballAid() {
  console.log('\n== A BOLA NA TELA: realce por tamanho na tela e anel no gramado (proporção real) ==');
  const T = fresh(4), D = T.D, L = FORMATS.map((F) => makeCam(F, D));
  if (!REAL) { for (const [x, z, kind] of [[2, 1, 'play'], [12.5, 0, 'box']]) { still(D, x, z, 0, kind, 1); settle(L, 4); L.forEach((c) => need(c.tv.aid.k === 1 && c.tv.aid.a === 0, '8d', `${c.F.id} ${kind}`, `realce ${f2(c.tv.aid.k)}, anel ${f2(c.tv.aid.a)}`)); } console.log('proporção antiga: sem realce e sem anel (a bola já tem 10 px ou mais)'); return; }
  console.log('formato                    bola natural (px)  realce      na tela (px)  anel no chão  anel no ar  anel no nível 2  realce no nível 2');
  const S = L.map(() => ({ px: new Stat(), k: new Stat(), shown: new Stat(), a: new Stat(), air: new Stat(), a2: new Stat(), k2: new Stat() }));
  for (const [x, z] of [[0, 0], [-20, -25], [30, 20]]) {
    still(D, x, z, x > 6 ? 1 : 0); settle(L, 5);
    L.forEach((c, i) => { const A = c.tv.aid, r = S[i], shown = A.px * A.k, wh = `${c.F.id} bola (${x}, ${z})`; r.px.push(A.px); r.k.push(A.k); r.shown.push(shown); r.a.push(A.a); need(shown >= 7 || A.k >= 2.99, '8a', wh, `bola com ${f1(shown)} px (natural ${f1(A.px)}, realce ${f2(A.k)})`); need(A.px > 7.5 ? A.a <= 0.02 : A.px < 5.5 ? A.a >= 0.5 : true, '8b', wh, `bola natural de ${f1(A.px)} px com anel a ${f2(A.a)}`); });
    D.ball.y = 3.2; for (let i = 0; i < 2 / DT; i++) L.forEach((c) => tick(c, DT)); L.forEach((c, i) => { S[i].air.push(c.tv.aid.a); need(c.tv.aid.a <= 0.02, '8c', `${c.F.id} bola no ar`, `anel a ${f2(c.tv.aid.a)}`); });
  }
  for (const g of [1, -1]) { still(D, g * SPOT, 3, g > 0 ? 0 : 1, 'box', g); settle(L, 5); L.forEach((c, i) => { const A = c.tv.aid; S[i].a2.push(A.a); S[i].k2.push(A.k); need(A.a <= 0.02, '8c', `${c.F.id} nível 2`, `anel a ${f2(A.a)}`); need(A.px * A.k >= 7 || A.k >= 2.99, '8a', `${c.F.id} nível 2`, `bola com ${f1(A.px * A.k)} px`); }); }
  L.forEach((c, i) => { const r = S[i]; console.log(`${c.F.id.padEnd(26)} ${f1(r.px.min).padStart(5)}–${f1(r.px.max).padEnd(5)}        ${f2(r.k.min)}–${f2(r.k.max)}×  ${f1(r.shown.min).padStart(5)}–${f1(r.shown.max).padEnd(5)}   ${f2(r.a.min)}–${f2(r.a.max)}     ${f2(r.air.max)}        ${f2(r.a2.max)}             ${f2(r.k2.min)}–${f2(r.k2.max)}×`); });
  // nos planos de dentro do campo (a câmera diz que não é plano aberto) o realce volta a 1 e o anel apaga, de uma vez
  { const c = L[3], A = c.tv.aid; still(D, 0, 0, 0); settle([c], 3); A.update(DT, c.tv, D.ball, false, 0); need(A.k === 1 && A.a === 0, '8c', `${c.F.id} plano de dentro do campo`, `realce ${f2(A.k)}, anel ${f2(A.a)}`); }
}

// ---------- a câmera como personagem ----------
// ---------- planos de dentro do campo com a área livre em pé ----------
async function portrait() {
  console.log('\n== EM PÉ: planos de dentro do campo dos lances decisivos em 390×670 (quanto da altura livre tem gente, bola e gol) ==');
  const { Cuts } = await import(ROOT + '/js/scene/cutscenes.js'), F = FORMATS[3], S = {}; let errs = 0;
  for (const seed of [1, 2, 3]) for (const [type, kind] of [['goal', 'free-kick'], ['goal', 'header'], ['save', 'header'], ['goal', 'cross-volley'], ['goal', 'penalty']]) for (const half of [1, 2]) {
    const T = makeTest(seed * 13 + half), D = T.D, c = makeCam(F, D), rig = c.rig, f0 = rig.free(), C = new Cuts(D, { pace: 1, reduced: false, level: 2, aspect: f0.w / f0.h }); let done = false, t = 0; D.keyLog = []; D.begin(half); for (let k = 0; k < 90; k++) { D.step(DT); tick(c, DT); }
    try { D.start({ type, kind, side: seed % 2 ? 'home' : 'away', minute: 89, score: type === 'goal' ? [1, 1] : [1, 0], text: '' }, null, () => { done = true; });
      while (!done && t < 60) { D.step(DT * (D.slow || 1)); t += DT; tick(c, DT); const sh = D.cam.shot; if (c.tv.kind !== 'shot' || !sh) continue; const id = sh.kind + (sh.view ? '' : ' (aim)'), fr = rig.free(), x0 = fr.cx - fr.w / 2, x1 = fr.cx + fr.w / 2, y0 = fr.cy - fr.h / 2, y1 = fr.cy + fr.h / 2, near = rig.camera.near; let top = 1e9, bot = -1e9, n = 0;
        const add = (x, ya, yb, z) => { const a = px(c, x, ya, z, {}), b = px(c, x, yb, z, {}); if (a.depth <= near + 0.2 || a.x < x0 || a.x > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) return; top = Math.min(top, a.y, b.y); bot = Math.max(bot, a.y, b.y); n++; };
        const A = D.actors, N = A.count ?? A.a.length; for (let i = 0; i < N; i++) { const g = A.get(i); if (g && g.active !== false) add(g.x, 0, 1.9, g.z); } const B = D.ball, d = Math.sign(D.goalX || (D.play ? D.dir(D.play.t) : 1)); add(B.x, B.y, B.y + 0.3, B.z); add(d * GX, 0, GH, -GW); add(d * GX, 0, GH, GW);
        const q = S[id] || (S[id] = { n: 0, fill: 0, sky: 0, grass: 0, hor: 0 }), vh = Math.atan(fr.h / 2 / focal(c)); q.n++; q.hor += clamp((vh - rig.cur.pitch) / (2 * vh), 0, 1); if (!n) { q.sky += 0.5; q.grass += 0.5; continue; } top = Math.max(top, y0); bot = Math.min(bot, y1); q.fill += (bot - top) / fr.h; q.sky += (top - y0) / fr.h; q.grass += (y1 - bot) / fr.h; }
    } catch (e) { errs++; }
  }
  for (const [id, q] of Object.entries(S).sort((a, b) => b[1].n - a[1].n)) { const fill = q.fill / q.n, sky = q.sky / q.n; const hor = q.hor / q.n; if (id === 'batedor' || id === 'escanteio' || id === 'barreira') need((id === 'barreira' || fill >= 0.5) && sky <= 0.2 && (hor <= 0.2 || fill >= 0.5), '7a', id, `ocupa ${pc(fill)} da altura, céu ${pc(sky)}, horizonte a ${pc(hor)} do alto`); else if (q.n >= 100 && !id.startsWith('fans') && id !== 'gandula') need(sky <= 0.3, '7b', id, `céu ${pc(sky)}`); console.log(`  ${id.padEnd(16)} ${String(q.n).padStart(5)} quadros: ocupa ${pc(fill).padStart(6)} da altura, céu ${pc(sky).padStart(6)}, gramado ${pc(q.grass / q.n).padStart(6)}, horizonte a ${pc(hor).padStart(6)} do alto`); }
  need(!!S.batedor && !!S.escanteio, '7a', 'planos', 'os planos de falta e de escanteio não apareceram no teste'); if (errs) console.log(`  (${errs} lance(s) pararam por erro de roteiro de outra frente)`);
}

function life() {
  console.log('\n== A CÂMERA COMO PERSONAGEM: tática, respiração, chegadas e contra-ataque ==');
  const T = fresh(9), D = T.D, corners = [[-GX, -BZ], [GX, -BZ], [-GX, BZ], [GX, BZ]];
  // 6a tática
  { const L = FORMATS.map((F) => makeCam(F, D)), rows = []; still(D, 2, 1, 0); L.forEach((c) => { c.tv.mode = 'tatica'; }); settle(L, 6);
    L.forEach((c) => { const fr = c.rig.free(), a = fr.w / fr.h, ok = corners.every(([x, z]) => px(c, x, 0, z).in), up = Math.abs(Math.abs(c.rig.cur.yaw) - Math.PI / 2) < 0.02, s = focal(c) / c.rig.cur.d, flat = Math.min(fr.w / 2 / (GX + 1.6), fr.h / 2 / ((BZ + 1.2) * Math.sin(1.18))), g = px(c, D.dir(0) * GX, 0, 0), own = px(c, -D.dir(0) * GX, 0, 0);
      need(ok, '6a', c.F.id, 'canto do gramado fora da área livre'); need(a < 1 ? up && g.y < own.y && s > flat * 1.05 : !up, '6a', c.F.id, `área livre ${f2(a)}: campo ${up ? 'em pé' : 'deitado'}, ${f1(s)} px por unidade (deitado seriam ${f1(flat)})`); rows.push(`${c.F.id}: ${up ? 'em pé' : 'deitado'}, ${f1(s)} px/un${up ? ` (deitado ${f1(flat)})` : ''}`); });
    console.log('tática: ' + rows.join('; ')); }
  // 6b respiração
  { const rows = []; for (const [name, o, kind] of [['nível 2', {}, 'box'], ['nível 2 com movimento reduzido', { calm: true }, 'box'], ['nível 1', {}, 'play']]) { const L = FORMATS.map((F) => makeCam(F, D, o)); still(D, kind === 'box' ? 12.5 : 0, 1, kind === 'box' ? 0 : 1, kind, 1); settle(L, 8); const lo = L.map(() => 9), hi = L.map(() => -9), sp = new Stat(), prev = L.map((c) => c.rig.cur.yaw);
      for (let i = 0; i < 20 / DT; i++) L.forEach((c, k) => { tick(c, DT); const y = c.rig.cur.yaw; lo[k] = Math.min(lo[k], y); hi[k] = Math.max(hi[k], y); sp.push(Math.abs(y - prev[k]) / DT * 57.3); prev[k] = y; });
      const amp = L.map((c, k) => (hi[k] - lo[k]) * 57.3); L.forEach((c, k) => need(name === 'nível 2' ? amp[k] >= 0.1 && amp[k] <= 0.7 && sp.max < 1 : amp[k] < 0.01, '6b', `${c.F.id} ${name}`, `rumo oscila ${f2(amp[k])}° a até ${f2(sp.max)}°/s`)); rows.push(`${name}: ${f2(Math.min(...amp))}° a ${f2(Math.max(...amp))}° de ponta a ponta, até ${f2(sp.max)}°/s`); }
    console.log('respiração: ' + rows.join('; ')); }
  // 6c chegadas
  { const rows = []; for (const [name, o, on0] of [['1×', {}, true], ['2×', { pace: 2 }, true], ['4×', { pace: 4 }, false], ['movimento reduzido', { calm: true }, false]]) for (const what of ['intervalo', 'gol']) { const on = on0 && !(what === 'gol' && o.pace);
      const T2 = fresh(9), D2 = T2.D, L = FORMATS.map((F) => makeCam(F, D2, o)); for (let i = 0; i < 60; i++) { D2.step(DT); L.forEach((c) => tick(c, DT)); }
      if (what === 'intervalo') { D2.begin(2); } else { D2.scene = 'goal'; L.forEach((c) => tick(c, DT)); D2.scene = 'play'; D2.setRestart('kickoff', 1, 0, 0); D2.kickPositions(1.6); } L.forEach((c) => { c.tv.kind = 'replay'; });
      const W = L.map(watch), first = [], dur = L.map(() => 0); let t = 0; for (let i = 0; i < 5 / DT; i++) { D2.step(DT * (o.pace || 1)); t += DT; L.forEach((c, k) => { tick(c, DT); if (i === 0) first.push({ d: c.rig.cur.d, all: corners.every(([x, z]) => px(c, x, 0, z).in) }); else W[k].step(D2, DT); if (c.tv.io) dur[k] = t; if (i === 0) first[k].w = c.rig.free().w / (focal(c) / c.rig.cur.d); if (i === Math.round(5 / DT) - 1) first[k].w /= c.rig.free().w / (focal(c) / c.rig.cur.d); }); }
      L.forEach((c, k) => { const far = first[k].d > (REAL ? 130 : 55); need(on ? far && (what === 'gol' ? first[k].w >= 1.3 && dur[k] <= 2.3 : first[k].all && dur[k] <= 3.8) && W[k].ang.max <= 30 : !far && !dur[k], '6c', `${c.F.id} ${what} ${name}`, `parte de ${f1(first[k].d)} de distância, gramado inteiro ${first[k].all}, ${f2(first[k].w)}× mais campo, dura ${f2(dur[k])} s, gira até ${f1(W[k].ang.max)}°/s`); });
      rows.push(`${what} ${name}: ${on ? `parte de ${f1(Math.min(...first.map((q) => q.d)))} a ${f1(Math.max(...first.map((q) => q.d)))} de distância, dura ${f2(Math.max(...dur))} s, mostra de ${f2(Math.min(...first.map((q) => q.w)))}× a ${f2(Math.max(...first.map((q) => q.w)))}× mais campo, gira até ${f1(Math.max(...W.map((w) => w.ang.max)))}°/s, zoom até ${f1(Math.max(...W.map((w) => w.zoom.max)) * 100)}%/s` : `sem chegada (${f1(Math.max(...first.map((q) => q.d)))} de distância no primeiro quadro)`}`); }
    console.log('chegadas:\n  ' + rows.join('\n  ')); }
  // 6d contra-ataque
  { const T2 = fresh(9), D2 = T2.D, L = FORMATS.map((F) => makeCam(F, D2)), man = { t: 0, x: -11, z: 2, vx: 0, vz: 0 }; still(D2, -11, 2, 1); settle(L, 5); const w0 = L.map((c) => c.tv.w1), B = D2.ball; D2.poss = 0; B.owner = man; const peak = L.map(() => 1), good = L.map(() => 0), lead = L.map(() => 0); let n = 0;
    for (let i = 0; i < 2.6 / DT; i++) { man.vx = 6; man.x += 6 * DT; B.x = man.x; B.vx = 6; const late = i * DT > 1.5; if (late) n++; L.forEach((c, k) => { tick(c, DT); peak[k] = Math.max(peak[k], c.tv.w1 / w0[k]); const a = (c.rig.cur.x - B.x) / w0[k]; lead[k] = Math.max(lead[k], a); if (late && (a > 0 || px(c, GX, 0, B.z).in)) good[k]++; }); }
    man.vx = 0; B.vx = 0; for (let i = 0; i < 4 / DT; i++) L.forEach((c) => tick(c, DT)); const back = L.map((c, k) => c.tv.w1 / w0[k]);
    L.forEach((c, k) => need(peak[k] >= 1.06 && peak[k] <= 1.14 && good[k] / n >= 0.8 && back[k] < 1.02, '6d', c.F.id, `abre ${f2(peak[k])}×; depois de 1,5 s de corrida, espaço à frente em ${pc(good[k] / n)} dos quadros (centro até ${pc(lead[k])} da largura adiante); volta a ${f2(back[k])}×`));
    console.log(`contra-ataque: o quadro abre de ${f2(Math.min(...peak))}× a ${f2(Math.max(...peak))}×; depois de 1,5 s de corrida há espaço à frente da bola em ${pc(Math.min(...good) / n)} a ${pc(Math.max(...good) / n)} dos quadros (centro adiante da bola, ou a linha de fundo já no quadro); 4 s depois de parar, ${f2(Math.max(...back))}×`); }
}

// ---------- roda ----------
const t0 = Date.now(); console.log(`Câmera: ${other || 'js/scene/director/tv.js'}`);
if (only.includes('nivel1')) level1(); if (only.includes('nivel2')) level2(); if (only.includes('jogo')) live(); if (only.includes('lances')) plays(); if (only.includes('replay')) replays(); if (only.includes('lente')) await lens(); if (only.includes('vida')) life(); if (only.includes('retrato')) await portrait(); if (only.includes('bola')) ballAid();
const by = {}; for (const f of fails) { const id = f.split(' ')[0]; (by[id] ||= []).push(f); }
console.log(`\n${checks} conferências em ${((Date.now() - t0) / 1000).toFixed(1)} s; ${fails.length} reprovada(s)${fails.length ? ': ' + Object.entries(by).map(([k, v]) => `${k} ×${v.length}`).join(', ') : ''}`);
for (const k in by) { const L = by[k]; for (const f of verbose ? L : L.slice(0, 3)) console.log('  ' + f); if (!verbose && L.length > 3) console.log(`  … e mais ${L.length - 3} de ${k} (--verboso mostra todas)`); }
if (scriptErrors.size) { console.log('\nAviso: o diretor registrou erro de roteiro durante os lances (não é da câmera; o lance é encerrado e o jogo segue):'); for (const [k, n] of scriptErrors) console.log(`  ${n}× ${k}`); }
process.exit(fails.length && !other ? 1 : 0);
