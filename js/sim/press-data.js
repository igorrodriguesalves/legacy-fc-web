// Imprensa: quem cobre o clube em cada divisão e os números do balanceamento. Desenho e pesquisa em docs/IMPRENSA.md.
// Tudo inventado: o nome do veículo vem do futebol, nunca da grafia alterada de uma marca; a gente tem sobrenome de redação. Nenhum bordão, programa ou pessoa real.

export const PLATFORM = 'Vidraça';         // a plataforma de vídeo

/* tone: 'serio' | 'popular' | 'corneta' | 'chapa-branca'. from e to: divisões em que ele cobre o clube. reach: alcance por divisão, de from em diante.
   does: o que publica. airs: divisões em que pode transmitir jogo. brand: marca do comercial que é do mesmo dono (contrato fechado amacia a cobertura). */
export const OUTLETS = [
  {
    id: 'poste', name: 'Rádio Poste FM', kind: 'radio', tone: 'popular', from: 0, to: 0, reach: [0.5], brand: 'radioposte',
    persona: { name: 'Nonato Chiadeira', role: 'Narrador e dono do microfone' }, does: ['manchete', 'cronica', 'opiniao', 'bastidor'],
  },
  {
    id: 'esquina', name: 'Gazeta da Esquina', kind: 'jornal', tone: 'chapa-branca', from: 0, to: 0, reach: [0.35],
    persona: { name: 'Zuleide do Prelo', role: 'Redatora do jornal do bairro' }, does: ['manchete', 'cronica', 'notas', 'opiniao', 'bastidor', 'boato'],
  },
  {
    // O único que acompanha o clube do terrão à Série A: começa com o celular apoiado no muro e termina com estúdio.
    id: 'mureta', name: 'Canal da Mureta', kind: 'canal', tone: 'corneta', fans: true, from: 0, to: 5, reach: [0.25, 0.35, 0.45, 0.55, 0.65, 0.75], airs: [0],
    persona: { name: 'Juninho Trombone', role: 'Torcedor e dono do canal' }, does: ['video', 'opiniao', 'boato'],
  },
  {
    id: 'tribuna', name: 'Tribuna Lateral', kind: 'jornal', tone: 'serio', from: 1, to: 1, reach: [0.5],
    persona: { name: 'Anacleto Rodapé', role: 'Editor de esportes' }, does: ['manchete', 'cronica', 'notas', 'opiniao'],
  },
  {
    id: 'chuveirinho', name: 'Rádio Chuveirinho AM', kind: 'radio', tone: 'chapa-branca', from: 1, to: 1, reach: [0.55],
    persona: { name: 'Ademar Vozeirão', role: 'Narrador' }, does: ['manchete', 'cronica', 'opiniao', 'bastidor'],
  },
  {
    id: 'rachao', name: 'Portal do Rachão', kind: 'portal', tone: 'popular', from: 1, to: 3, reach: [0.45, 0.5, 0.5], airs: [1],
    persona: { name: 'Lena Pauta', role: 'Repórter do dia a dia do clube' }, does: ['manchete', 'notas', 'bastidor', 'boato'],
  },
  {
    id: 'agriao', name: 'TV Zona do Agrião', kind: 'tv', tone: 'popular', from: 2, to: 3, reach: [0.6, 0.65], airs: [2, 3],
    persona: { name: 'Cida Beirada', role: 'Repórter de campo' }, does: ['manchete', 'cronica', 'bastidor'],
  },
  {
    id: 'carrinho', name: 'Rádio Carrinho por Trás', kind: 'radio', tone: 'corneta', from: 2, to: 5, reach: [0.5, 0.55, 0.5, 0.5],
    persona: { name: 'Astolfo Bigorna', role: 'Comentarista de microfone quente' }, does: ['manchete', 'cronica', 'opiniao', 'bastidor'],
  },
  {
    id: 'quartozagueiro', name: 'O Quarto Zagueiro', kind: 'jornal', tone: 'serio', from: 3, to: 5, reach: [0.45, 0.5, 0.55],
    persona: { name: 'Heráclito Nanquim', role: 'Colunista' }, does: ['manchete', 'cronica', 'notas', 'opiniao'],
  },
  {
    id: 'meialua', name: 'Portal Meia-Lua', kind: 'portal', tone: 'popular', from: 4, to: 5, reach: [0.6, 0.65],
    persona: { name: 'Nando Clique', role: 'Setorista do clube' }, does: ['manchete', 'notas', 'bastidor', 'boato'],
  },
  {
    id: 'toboga', name: 'TV Tobogã', kind: 'tv', tone: 'chapa-branca', from: 4, to: 4, reach: [0.7], airs: [4],
    persona: { name: 'Otília Crachá', role: 'Repórter de campo' }, does: ['manchete', 'cronica', 'bastidor'],
  },
  {
    id: 'prorrogacao', name: 'Canal Prorrogação', kind: 'tv', tone: 'serio', from: 4, to: 5, reach: [0.6, 0.7], airs: [4, 5],
    persona: { name: 'Valfrido Joelheira', role: 'Ex-zagueiro e comentarista' }, does: ['cronica', 'opiniao', 'manchete'],
  },
  {
    id: 'mesabamba', name: 'Mesa Bamba', kind: 'tv', tone: 'corneta', from: 4, to: 5, reach: [0.6, 0.7],
    persona: { name: 'Epaminondas Corneta', role: 'Corneteiro oficial da mesa-redonda' }, does: ['opiniao', 'boato'],
  },
  {
    id: 'travessao', name: 'Rede Travessão', kind: 'tv', tone: 'chapa-branca', from: 5, to: 5, reach: [1], airs: [5],
    persona: { name: 'Eleutério Gogó', role: 'Narrador' }, does: ['manchete', 'cronica', 'bastidor'],
  },
  {
    id: 'escanteio', name: 'Diário do Escanteio', kind: 'jornal', tone: 'popular', from: 5, to: 5, reach: [0.6],
    persona: { name: 'Marli Fecha-Capa', role: 'Editora da capa' }, does: ['manchete', 'notas', 'boato'],
  },
  {
    id: 'semgoleiro', name: 'Canal Sem Goleiro', kind: 'canal', tone: 'popular', from: 5, to: 5, reach: [0.85], airs: [5],
    persona: { name: 'Duda Cavadinha', role: 'Apresentação e piada pronta' }, does: ['video', 'opiniao'],
  },
];
export const outletDef = (id) => OUTLETS.find((o) => o.id === id) ?? null;

export const KIND_LABEL = { jornal: 'Jornal', radio: 'Rádio', tv: 'TV', portal: 'Portal', canal: `Canal na ${PLATFORM}` };
export const TONE_LABEL = { serio: 'Sério', popular: 'Popular', corneta: 'Corneteiro', 'chapa-branca': 'Chapa-branca' };
export const STANCE = [[-45, 'De mal com o clube'], [-15, 'Pé atrás'], [15, 'Neutro'], [45, 'Simpático'], [101, 'Fechado com o clube']];
export const REACH = [[0.36, 'Alcance do bairro'], [0.52, 'Alcance bom'], [0.66, 'Alcance grande'], [1.01, 'Todo mundo vê']];
export const PRESSURE = [[20, 'Céu limpo'], [38, 'Normal'], [54, 'Cobrança'], [70, 'Corda bamba'], [101, 'Fritura']];
export const HYPE = [[20, 'Esquecido'], [36, 'Discreto'], [54, 'Comentado'], [72, 'Na boca do povo'], [101, 'Febre']];
export const labelOf = (table, v) => table.find(([max]) => v < max)[1];

export const FEED_MAX = 40;

// ---------- números ----------
export const PRESS = {
  pressure: { base: 30, back: 0.08, surprise: 5, amp: [0.65, 0.8, 0.9, 1, 1.12, 1.22], derby: 1.35, decisive: 1.25, big: 2.5, table: 0.8, run: 4, tired: 66, rest: 0.22 },
  hype: { base: 40, back: 0.08, surprise: 2.4, run: 2, goals: 1.5 },
  stance: { home: { serio: 0, popular: 10, corneta: -22, 'chapa-branca': 32 }, back: 0.08 },
  reading: 1.5,             // quanto a leitura das matérias mexe no humor da torcida (−2 a 2 por semana)
  high: 60, boiling: 78, low: 8,   // pressão que mexe na confiança da diretoria
  gate: 0.0016, wage: 0.0012, offers: 0.006,      // por ponto de badalação acima ou abaixo de 40; o patrocínio lê hype em commercial-sponsors.js
  tvHype: 5,                // vitrine do jogo transmitido
  shrink: [0.5, 0.75, 1, 1, 1, 1],   // na várzea, faltar à coletiva pesa menos
};

// Horário da transmissão: gate = público em relação ao horário comum; pay = quanto a TV paga a mais por ele; mood = humor da torcida.
export const SLOTS = [
  { when: 'sábado, 18h30', gate: 0.95, pay: 0.8, mood: 0, weight: 3 },
  { when: 'domingo, 11h', gate: 0.96, pay: 0.75, mood: 0, weight: 2 },
  { when: 'domingo, 20h30', gate: 0.88, pay: 1, mood: -1, weight: 2 },
  { when: 'segunda, 20h', gate: 0.83, pay: 1.12, mood: -1, weight: 2 },
  { when: 'quarta, 21h45', gate: 0.85, pay: 1.15, mood: -1, weight: 3 },
];
// Renda de um jogo em casa num clube comum da divisão: a cota é medida nela, e não na sua bilheteria.
export const TV_GATE = [3200, 41000, 230000, 1200000, 3900000, 6400000];
export const TV_ODDS = [0.1, 0.18, 0.28, 0.36, 0.42, 0.5];

// Chance por semana de cada peça, por divisão.
export const FLOW = {
  second: [0, 0.2, 0.4, 0.5, 0.75, 0.9],       // segunda manchete, de outro veículo
  video: [0.7, 0.75, 0.8, 0.85, 0.9, 0.95],
  opinion: [0.42, 0.5, 0.58, 0.64, 0.75, 0.85],
  backstage: [0.42, 0.5, 0.6, 0.65, 0.75, 0.8],
  rumor: [0.12, 0.17, 0.21, 0.25, 0.28, 0.32],
};

// ---------- cara de cada veículo ----------
// program: o programa de rádio ou TV; motto: lema da capa; cast: quem divide o microfone com o personagem principal (o primeiro puxa o assunto, o segundo discorda).
export const FACE = {
  poste: { motto: 'Do alto do poste para a rua inteira', program: 'Resenha do Poste', cast: [['Jurema Pilha', 'Locutora da tarde'], ['Tião Volume', 'Técnico de som que opina']] },
  esquina: { motto: 'Se virou a esquina, a gente viu' },
  mureta: { motto: 'Visto de cima do muro, sem ficar em cima dele' },
  tribuna: { motto: 'O jogo contado por quem anotou' },
  chuveirinho: { motto: 'Bola na área, notícia no ar', program: 'Área Cheia', cast: [['Marlene Sintonia', 'Apresentadora'], ['Osmundo Cabeceio', 'Comentarista das antigas']] },
  rachao: { motto: 'Sem colete, sem juiz e sem rodeio' },
  agriao: { motto: 'Onde o jogo escorrega', program: 'Bola no Agrião', cast: [['Rui Vinheta', 'Apresentador'], ['Neide Meião', 'Comentarista']] },
  carrinho: { motto: 'Chega junto e não pede desculpa', program: 'Sola na Bola', cast: [['Ivone Chamada', 'Apresentadora'], ['Clóvis Panos Quentes', 'Comentarista que acalma']] },
  quartozagueiro: { motto: 'Vê o jogo de trás e avisa antes' },
  meialua: { motto: 'A notícia passa de um lado, o clique do outro' },
  toboga: { motto: 'O futebol desce fácil', program: 'Descida Livre', cast: [['Gustavo Crachá Novo', 'Apresentador'], ['Dalva Arquibancada', 'Comentarista']] },
  prorrogacao: { motto: 'Quando o jogo acaba, a conversa começa', program: 'Trinta a Mais', cast: [['Helena Cronômetro', 'Apresentadora'], ['Ramiro Prancheta', 'Analista de tática']] },
  mesabamba: { motto: 'Balança, mas ninguém levanta', program: 'Mesa Bamba', cast: [['Solange Mediação', 'Mediadora sem sossego'], ['Tonico Calço', 'Defensor de causas perdidas']] },
  travessao: { motto: 'O país inteiro olhando para o gol', program: 'Na Forquilha', cast: [['Beatriz Holofote', 'Apresentadora'], ['Amadeu Caneleira', 'Ex-lateral e comentarista']] },
  escanteio: { motto: 'Curto, fechado e na cabeça' },
  semgoleiro: { motto: 'Chuta que o gol está aberto' },
};
// Público de um veículo de alcance total, por divisão. O canal de torcedor (fans) não entra nessa conta: ele tem uma fatia da torcida do clube.
export const CROWD = [600, 9000, 60000, 300000, 1300000, 4500000];
export const FAN_SHARE = 0.45;
export const CROWD_NAME = { jornal: 'leitores', radio: 'ouvintes', tv: 'espectadores', portal: 'leitores', canal: 'inscritos' };
