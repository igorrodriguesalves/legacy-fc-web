// A RÉGUA DA PARTIDA: fonte única de medidas do campo, do gol, da bola, da gente e das velocidades. docs/ESCALA.md explica o uso.
// Módulo puro: sem Three.js e sem DOM. Roda no navegador e no node (as provas de tools/ importam daqui).
//
// Duas proporções convivem:
//   ANTIGA  a de futebol de botão que está no ar: gramado de 32 × 21 para um corpo de 1,85. É também, SEMPRE, a da maquete do clube.
//   REAL    campo oficial de 105 × 68 m, gol de 7,32 × 2,44, para o mesmo corpo. Vale só no modo partida, com a chave ligada.
// Nas duas, 1 unidade de cena = 1 metro para tudo que é do tamanho de gente (corpo, degrau, placa, banco). O corpo do ator NÃO muda:
// o que muda é o campo em volta dele. Por isso M = 1 e m(x) = x: servem para marcar no código "isto é medida em metros".
//
// A CHAVE (scale.real) é lida UMA vez, na carga do módulo, nesta ordem: globalThis.__ESCALA ('real' | 'antiga'), ?escala=real (ou =antiga)
// no endereço, a preferência gravada (Ajustes → Tela; vale na próxima carga), ESCALA=real no ambiente do node, e por fim PADRAO.

/** Proporção de quem não escolheu nada. Para virar a chave do jogo publicado, é só aqui. */
const PADRAO = false;
const PREF = 'legacyfc.escala';

function ler() {
  const sim = (v) => (v === 'real' || v === '1' || v === 'on' ? true : v === 'antiga' || v === 'botao' || v === '0' || v === 'off' ? false : null);
  try { const v = sim(globalThis.__ESCALA); if (v !== null) return [v, 'global']; } catch { /* segue */ }
  try { const q = globalThis.location?.search; if (q) { const v = sim(new URLSearchParams(q).get('escala')); if (v !== null) return [v, 'endereço']; } } catch { /* segue */ }
  try { const v = sim(globalThis.localStorage?.getItem(PREF)); if (v !== null) return [v, 'preferência']; } catch { /* armazenamento bloqueado */ }
  try { const v = sim(globalThis.process?.env?.ESCALA); if (v !== null) return [v, 'ambiente']; } catch { /* segue */ }
  return [PADRAO, 'padrão'];
}
const [LIGADA, ORIGEM] = ler();

/** A chave. `real`: a partida desta sessão usa a proporção real. `origem`: de onde veio a decisão. `padrao`: o que vale sem escolha. */
export const scale = Object.freeze({ real: LIGADA, origem: ORIGEM, padrao: PADRAO });
/** Preferência gravada: 'real', 'antiga' ou null (segue o padrão). */
export function escalaPref() { try { const v = globalThis.localStorage?.getItem(PREF); return v === 'real' || v === 'antiga' ? v : null; } catch { return null; } }
/** Grava a preferência (true = real, false = antiga, null = seguir o padrão). Devolve true se a sessão precisa ser recarregada para valer. */
export function setEscala(real) { try { if (real === null || real === undefined) globalThis.localStorage?.removeItem(PREF); else globalThis.localStorage?.setItem(PREF, real ? 'real' : 'antiga'); } catch { return false; } return (real ?? PADRAO) !== LIGADA; }

/** Unidades de cena por metro. O corpo do ator tem 1,85 de altura média (1,77 a 1,92): a unidade já é o metro. */
export const M = 1;
/** Metros → unidades de cena. Use para toda medida do tamanho de gente: m(0.4) de degrau, m(1) de placa, m(2.2) de alambrado. */
export const m = (x) => x * M;

// ---------------------------------------------------------------------------------------------------------------------
// Medidas de um campo. x corre de gol a gol, z de lateral a lateral, origem no centro do gramado (mesmo eixo de sempre).
// A mesma forma nas duas proporções, para o código não precisar de `if`.
// ---------------------------------------------------------------------------------------------------------------------
function campo(o) {
  const { a, b } = o, f = (v) => Object.freeze(v);
  return f({
    real: !!o.real,
    a, b,                                              // MEIA-medida do gramado: a no comprimento (x), b na largura (z)
    kx: a / 16, kz: b / 10.5,                          // quanto este campo é maior que a grade antiga (16 × 10,5), em cada eixo
    box: f({ x: a - o.box[0], z: o.box[1], d: o.box[0] }),   // grande área: x da linha da frente, meia-largura, fundo
    six: f({ x: a - o.six[0], z: o.six[1], d: o.six[0] }),   // pequena área: idem
    spot: f({ x: a - o.spot, d: o.spot, r: o.spotR }),       // marca do pênalti: x, distância da linha de fundo, raio da pinta
    circle: o.circle,                                  // raio do círculo central
    arc: f({ r: o.arc, a: o.arcA }),                   // meia-lua: raio (centro na marca do pênalti) e meio-ângulo que fica fora da área
    corner: o.corner,                                  // raio do quarto de círculo do escanteio
    line: o.line,                                      // largura da linha de cal
    apron: f({ x: o.apron[0], z: o.apron[1] }),        // grama além da linha: atrás do gol e ao lado
    goal: f({ a: o.goal[0], h: o.goal[1], y: o.goal[2], t: o.goal[3], d: o.goal[4], r: o.goal[5] }), // meia-largura, altura, base, fundo em cima, fundo embaixo, raio da trave
    ball: o.ball,                                      // raio da bola
    flag: f({ h: o.flag[0], r: o.flag[1], w: o.flag[2], t: o.flag[3] }), // bandeirinha: altura do mastro, raio, pano (largura e altura)
    out: f({ x: a + o.out[0], z: b + o.out[1], dx: o.out[0], dz: o.out[1] }), // onde a bola para fora do campo (placa, mureta, alambrado): NADA sólido mais perto que isto
    edge: f({ x: a + o.edge[0], z: b + o.edge[1] }),   // até onde gente do jogo pisa fora das linhas (bandeirinha, reposição, quem sai): chão livre obrigatório
    v: f(o.v), vmax: o.vmax, g: o.g, roll: o.roll,     // passo do corpo (unidades/s), teto absoluto, gravidade, atrito da bola na grama
    kick: f(o.kick),                                   // velocidades da bola ao sair do pé: { pass: [mín, máx], long: [..], shot: [..], max }
  });
}

/** Proporção antiga (no ar hoje) e, sempre, a da MAQUETE do clube. Os números são os que estavam espalhados pelo código. */
export const ANTIGA = campo({
  real: false, a: 16, b: 10.5, box: [4.9, 6], six: [1.8, 3.3], spot: 3.4, spotR: 0.2, circle: 2.9, arc: 2.7, arcA: 0.98, corner: 0.62, line: 0.2, apron: [0.8, 0.7],
  goal: [2.5, 2.05, 0.05, 0.675, 1.5, 0.1], ball: 0.2, flag: [1.5, 0.03, 0.42, 0.3], out: [2.4, 1.6], edge: [2.2, 1.6],
  v: { limp: 0.95, walk: 1.35, jog: 2.8, run: 4.3, fast: 5.3, sprint: 6.3 }, vmax: 6.9, g: 11, roll: 2.4,
  kick: { pass: [6, 12], long: [9, 16], shot: [14, 24], max: 26 },   // só referência: na proporção antiga a bola segue as contas de sempre
});

/** Proporção real, em metros: Regra 1 (campo de 105 × 68) e gol de 7,32 × 2,44. */
export const REAL = campo({
  real: true, a: 52.5, b: 34, box: [16.5, 20.16], six: [5.5, 9.16], spot: 11, spotR: 0.11, circle: 9.15, arc: 9.15, arcA: Math.acos(5.5 / 9.15), corner: 1, line: 0.12, apron: [4, 3],
  goal: [3.66, 2.44, 0, 0.9, 2.0, 0.06], ball: 0.14 /* a real tem 0,11; 27% maior para ser lida no celular */, flag: [1.5, 0.025, 0.45, 0.32], out: [5.5, 4], edge: [3.5, 3],
  v: { limp: 1.3, walk: 1.6, jog: 3.6, run: 5.6, fast: 7.2, sprint: 8.5 }, vmax: 8.9, g: 9.8, roll: 2.6,
  kick: { pass: [12, 20], long: [16, 26], shot: [20, 30], max: 32 },
});

/** O campo DA PARTIDA nesta sessão: REAL com a chave ligada, ANTIGA sem ela. É o que diretor, bola, câmera de TV e lances usam. */
export const CAMPO = scale.real ? REAL : ANTIGA;
/** O campo da maquete (visão do clube): sempre a miniatura. */
export const MAQUETE = ANTIGA;
/** A régua de um desenho: `regua(true)` para o estádio da partida (segue a chave), `regua(false)` para a maquete. */
export const regua = (partida = true) => (partida ? CAMPO : MAQUETE);

// ---- Ponte da grade antiga: número escrito para o gramado de 32 × 21 → medida equivalente no campo da partida. Sem a chave, devolvem o próprio número.
/** Mapa por trechos que preserva os marcos (cada par é [antiga, real]); ímpar: f(-v) = -f(v). Além do último marco segue a inclinação do último trecho. */
const trechos = (K) => (v) => { const s = v < 0 ? -1 : 1, q = v < 0 ? -v : v; let i = 1; while (i < K.length - 1 && q > K[i][0]) i++; const [x0, y0] = K[i - 1], [x1, y1] = K[i]; return s * (y0 + (q - x0) * (y1 - y0) / (x1 - x0)); };
const igual = (v) => v;
const MX = trechos([[0, 0], [2.9, 9.15], [11.1, 36], [12.6, 41.5], [14.2, 47], [16, 52.5], [18.4, 58]]);   // círculo, grande área, marca, pequena área, linha de fundo, placa
const MG = trechos([[0, 0], [2.5, 3.66], [3.3, 9.16], [6, 20.16], [10.5, 34], [12.1, 38]]);               // trave, pequena área, grande área, lateral, placa
const MY = trechos([[0, 0], [2.05, 2.44], [3.05, 3.44]]);                                                // travessão; acima dele, a mesma folga em metros
/** x de campo (de gol a gol). Preserva os marcos: fx(11.1) é a linha da grande área, fx(12.6) a marca do pênalti, fx(14.2) a pequena área, fx(16) a linha de fundo. */
export const fx = scale.real ? MX : igual;
/** z de campo (de lateral a lateral), fora da boca do gol: proporcional à largura (fz(10.5) é a linha lateral). */
export const fz = scale.real ? (v) => v * REAL.kz : igual;
/** z NA BOCA DO GOL e dentro da área (alvo de chute, goleiro, gente na pequena área): preserva trave (2,5), pequena área (3,3) e grande área (6). */
export const fzg = scale.real ? MG : igual;
/** Altura de bola em relação ao travessão: fy(2.05) é o travessão; acima dele a folga fica igual em metros. Altura de corpo (cabeça, peito) NÃO passa por aqui. */
export const fy = scale.real ? MY : igual;
/** Inversas de fx e fz: posição no campo da partida → número na grade antiga. Para regra tática escrita na grade ("depois da intermediária", "a 9 do gol"). */
export const fxi = scale.real ? trechos([[0, 0], [9.15, 2.9], [36, 11.1], [41.5, 12.6], [47, 14.2], [52.5, 16], [58, 18.4]]) : igual;
export const fzi = scale.real ? (v) => v / REAL.kz : igual;
/** Comprimento tático (distância entre companheiros, tamanho de um passe, de uma arrancada): cresce com o campo. Distância de corpo NÃO passa por aqui. */
export const fl = scale.real ? (v) => v * REAL.kx : igual;
/** Escolhe por proporção da partida: sel(valor na real, valor na antiga). Para o que não tem conta que sirva às duas. */
export const sel = (naReal, naAntiga) => (scale.real ? naReal : naAntiga);

/** Na partida de proporção real o estádio cresce no lugar e o resto do mundo (lote, prédios do clube, cidade) é afastado e ampliado por este fator em volta
 *  do centro do estádio, para o lote continuar abraçando o estádio como na maquete. Quem desenha FORA do estádio na partida precisa saber disto. */
export const ENTORNO = scale.real ? REAL.a / ANTIGA.a : 1;

// ---------------------------------------------------------------------------------------------------------------------
// Gente e cenário, em metros. Valem nas duas proporções (o corpo é o mesmo). Use com m(): m(GENTE.degrau.h).
// ---------------------------------------------------------------------------------------------------------------------
export const GENTE = Object.freeze({
  corpo: 1.85,            // altura média do ator em campo (o modelo vai de 1,77 a 1,92); referência de projeto: 1,80
  olho: 1.7, ombro: 1.5, cintura: 1.0, joelho: 0.5, largura: 0.5, sentado: 1.3 /* topo da cabeça de quem senta, a partir do piso do degrau */,
  raio: 0.45,             // folga de um corpo em pé (o mesmo número da proteção de lente da câmera)
  degrau: Object.freeze({ h: 0.42, d: 0.8 }),                    // arquibancada: espelho e piso de cada fileira (em pé ou sentado)
  assento: Object.freeze({ w: 0.5, h: 0.45, d: 0.45, costas: 0.4 }), // cadeira: largura por pessoa, altura do assento, fundo, encosto acima do assento
  guarda: 1.1,            // guarda-corpo e mureta da frente da arquibancada
  alambrado: Object.freeze({ h: 2.2, malha: 0.06, poste: 2.5 }), // alambrado de várzea e de estádio pequeno; poste a cada 2,5
  placa: Object.freeze({ h: 1.0, w: 6.0, t: 0.12 }),             // placa de publicidade: 1 m de altura, módulos de 6 m
  banco: Object.freeze({ w: 9, d: 1.7, h: 2.2, assento: 0.45, lugares: 12 }), // banco de reservas: comprimento, fundo, cobertura, assento
  tunel: Object.freeze({ w: 4.5, h: 2.6 }),
  mastro: 6,              // mastro de bandeira de torcida ou de escanteio de estádio grande (o do campo é CAMPO.flag)
  refletor: [0, 9, 14, 22, 32, 42, 52],                          // altura da torre de refletor por porte (0 = sem luz)
});

/** Recuo do campo até a torcida, por porte do estádio (0 a 6), em metros, medido a partir das linhas na proporção REAL.
 *  side: da linha lateral ao pé da primeira fileira (ou ao alambrado); end: da linha de fundo; placa: da linha à face das placas (lateral e fundo);
 *  alto: altura do piso da primeira fileira sobre o gramado. Nada sólido fica mais perto que CAMPO.out: a bola e as pessoas do jogo usam esse chão. */
export const RECUO = Object.freeze([
  { side: 4.5, end: 6, placa: null, alto: 0 },        // 0  terreno herdado: gente em pé atrás da corda
  { side: 4.5, end: 6, placa: null, alto: 0 },        // 1  várzea: alambrado
  { side: 5, end: 7, placa: [4.2, 5.8], alto: 0.6 },  // 2  estádio de bairro
  { side: 6, end: 8, placa: [4.5, 6], alto: 1.0 },    // 3
  { side: 7.5, end: 10, placa: [4.5, 6], alto: 1.4 }, // 4
  { side: 8.5, end: 11, placa: [5, 6.5], alto: 1.8 }, // 5
  { side: 10, end: 13, placa: [5, 6.5], alto: 2.2 },  // 6  arena de 100 mil
].map(Object.freeze));

/** Beira do campo na partida (proporção da sessão): onde fica quem não joga. z do lado dos bancos é NEGATIVO (longe da câmera de TV). */
export const BEIRA = Object.freeze(scale.real ? {
  bandeira: 0.6,          // o bandeirinha corre a esta distância da linha lateral
  tecnico: Object.freeze({ x: 6.5, z: REAL.b + 2.2 }),  // treinador na área técnica: ±x, do lado dos bancos
  banco: Object.freeze({ x: 11, z: REAL.b + 4.6 }),     // centro de cada banco de reservas (frente do banco): ±x
  quarto: Object.freeze({ x: 0, z: REAL.b + 2.4 }),     // quarto árbitro e placa de substituição
  troca: Object.freeze({ x: 0, z: REAL.b + 1.3 }),      // por onde entra e sai quem é substituído
  aquece: Object.freeze({ x: 30, z: REAL.b + 2.6 }),    // reservas aquecendo: ±x
  foto: Object.freeze({ x: REAL.a + 3.2, z: 9 }),       // fotógrafos atrás da linha de fundo, fora da direção do gol: de ±z para fora
  gandula: Object.freeze({ x: REAL.a + 3.4, z: REAL.b + 2.8 }),
} : {
  // os quatro primeiros são os números do código que está no ar; aquece, foto e gandula são aproximados (cada frente tem os seus na proporção antiga)
  bandeira: 0.55, tecnico: Object.freeze({ x: 2.7, z: ANTIGA.b + 1.05 }), banco: Object.freeze({ x: 5.2, z: ANTIGA.b + 0.95 }), quarto: Object.freeze({ x: 0, z: ANTIGA.b + 1.1 }),
  troca: Object.freeze({ x: 0, z: ANTIGA.b + 1.1 }), aquece: Object.freeze({ x: 9, z: ANTIGA.b + 1.2 }), foto: Object.freeze({ x: ANTIGA.a + 1.3, z: 3.4 }), gandula: Object.freeze({ x: ANTIGA.a + 1.6, z: ANTIGA.b + 1.3 }),
});

/** Limites humanos e da bola na proporção REAL, em m/s e m/s²: o que as provas conferem (tools/prova-escala.mjs). */
export const LIMITES = Object.freeze({
  trote: [3, 5], corrida: [5, 7.5], arranque: 8.5, teto: REAL.vmax,   // gente
  passe: REAL.kick.pass, lancamento: REAL.kick.long, chute: REAL.kick.shot, bola: REAL.kick.max, // bola ao sair do pé
  gravidade: REAL.g,
});

/** O campo da partida em números soltos, para quem prefere nomes curtos (mesmos de director/const.js): gx, bz, spot, boxX, boxZ, circle, gw, gh.
 *  side e back (da linha até a placa ou o alambrado) só existem na proporção real; na antiga cada frente tem o seu número. */
export const PITCH = Object.freeze({ real: CAMPO.real, a: CAMPO.a, b: CAMPO.b, gx: CAMPO.a, bz: CAMPO.b, spot: CAMPO.spot.x, boxX: CAMPO.box.x, boxZ: CAMPO.box.z, sixX: CAMPO.six.x, sixZ: CAMPO.six.z, circle: CAMPO.circle, gw: CAMPO.goal.a, gh: CAMPO.goal.h, ...(CAMPO.real ? { side: CAMPO.out.dz, back: CAMPO.out.dx } : {}) });
