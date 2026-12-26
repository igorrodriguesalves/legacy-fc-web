// Comercial: tabelas de balanceamento e catálogo de marcas (todas fictícias). Desenho em docs/COMERCIAL.md.
export const SPONSOR_SLOTS = ['master', 'back', 'sleeve', 'shorts', 'kit', 'screen', 'naming', 'training', 'boards'];
export const UNIFORM_SLOTS = ['master', 'back', 'sleeve', 'shorts', 'training'];   // um setor por vez
export const VENTURE_IDS = ['bar', 'downtown', 'museum', 'mall', 'hotel'];
export const TIERS = ['local', 'regional', 'nacional', 'global'];
export const COUNTER_ASKS = ['money', 'shorter', 'bonus', 'no-clause'];

// share: peso no valor do inventário; mood: quanto a torcida repara na marca ali.
export const SLOTS = {
  master: { label: 'Máster', where: 'No peito da camisa, em todo jogo e em toda foto.', share: 0.34, mood: 1, division: 0 },
  back: { label: 'Costas e barra', where: 'Nas costas da camisa, acima e abaixo do número.', share: 0.13, mood: 0.5, division: 1 },
  sleeve: { label: 'Mangas e ombros', where: 'Nas duas mangas e nos ombros da camisa.', share: 0.09, mood: 0.3, division: 2 },
  shorts: { label: 'Calção', where: 'Na perna e na parte de trás do calção.', share: 0.05, mood: 0.2, division: 3 },
  kit: { label: 'Material esportivo', where: 'Quem veste o time: símbolo no uniforme e nas camisas à venda.', share: 0.12, mood: 0.6, division: 0 },
  screen: { label: 'Placar e telão', where: 'Na moldura do placar e nos intervalos do telão.', share: 0.05, mood: 0.2, division: 0, stadium: 3 },
  naming: { label: 'Nome do estádio', where: 'Na fachada, nos ingressos e na boca do narrador.', share: 0.12, mood: 1.5, division: 2, stadium: 3 },
  training: { label: 'Centro de treinamento', where: 'No portão do CT, no fundo das entrevistas e no uniforme de treino.', share: 0.05, mood: 0.2, division: 1, pitch: 2 },
  boards: { label: 'Placas de campo', where: 'Na beira do gramado.', share: 0.17, mood: 0.15, division: 0 },
};

// Placas por nível de estádio: da tinta no muro ao LED com rodízio de marcas.
export const BOARDS = {
  capacity: [2, 3, 4, 6, 8, 10, 12],
  value: [0.6, 0.85, 1, 1.05, 1.3, 1.45, 1.7],
  kind: ['wall', 'wall', 'static', 'static', 'led', 'led', 'led'],
  label: { wall: 'Muro do campo', static: 'Placas de campo', led: 'Painéis de LED' },
  where: {
    wall: 'Pintado à mão no muro, de frente para a torcida.',
    static: 'Em placas fixas na beira do gramado.',
    led: 'Nos painéis de LED em volta do campo, com rodízio de marcas.',
  },
};

// Valor semanal do inventário inteiro por divisão, com o clube no tamanho natural dela.
export const SPONSOR_BASE = [1700, 5500, 24500, 78000, 218000, 430000];

// Chance relativa de cada faixa de marca por divisão.
export const TIER_WEIGHTS = [
  { local: 0.92, regional: 0.08, nacional: 0, global: 0 },
  { local: 0.5, regional: 0.5, nacional: 0, global: 0 },
  { local: 0.15, regional: 0.62, nacional: 0.23, global: 0 },
  { local: 0, regional: 0.32, nacional: 0.6, global: 0.08 },
  { local: 0, regional: 0.08, nacional: 0.52, global: 0.4 },
  { local: 0, regional: 0, nacional: 0.35, global: 0.65 },
];
export const TIER_HOME = [0.1, 0.5, 1.1, 1.8, 2.3, 2.7];   // faixa típica da divisão (local 0 … global 3)

// O que cada faixa olha no clube. Cada componente vale perto de 1 num clube comum da divisão.
export const TIER_TASTE = {
  local: { crowd: 0.35, fans: 0.2, mood: 0.3, form: 0.15, fame: 0 },
  regional: { crowd: 0.25, fans: 0.45, mood: 0, form: 0.15, fame: 0.15 },
  nacional: { crowd: 0.15, fans: 0.4, mood: 0, form: 0.2, fame: 0.25 },
  global: { crowd: 0, fans: 0.2, mood: 0, form: 0.3, fame: 0.5 },
};

export const CLAUSES = {
  performance: { name: 'Desempenho', premium: 1.08 },
  relegation: { name: 'Rebaixamento', premium: 1.05 },
  exclusive: { name: 'Exclusividade', premium: 1.1 },
  image: { name: 'Imagem', premium: 1.05 },
};

export const RULES = {
  penaltyShare: 0.2,        // multa: fração do que falta pagar
  penaltyMinWeeks: 2,
  promotionRaise: 1.5,      // reajuste de acesso nos contratos em vigor
  relegationCut: 0.45,      // com cláusula de rebaixamento
  missedTarget: 0.75,       // com cláusula de desempenho
  crisisMood: 30,           // humor abaixo disso por crisisWeeks aciona a cláusula de imagem
  crisisWeeks: 3,
  hypeBase: 40,             // badalação na imprensa que não soma nem tira
  hypeSlope: 0.003,         // por ponto, no valor das propostas novas
  imageCut: 0.8,            // desconto da cláusula de imagem depois de confusão de torcida
  lawWeeks: 6,              // pausa quando a proibição de um setor não tem prazo conhecido
  memberWeeks: 4,           // o jogo conta o mês com 4 semanas
  memberPrice: [20, 25, 32, 42, 55, 70],              // mensalidade de referência
  memberRate: [0.08, 0.13, 0.17, 0.2, 0.22, 0.25, 0.28],    // fatia da torcida que se associa, por nível do estádio
  memberSlack: 1.25,        // folga antes de sócio deixar de pagar
  campaignsPerSeason: 2,
  memberHistory: 20,        // semanas guardadas para o gráfico da tela
};

// perFan: gasto semanal por torcedor (vezes o nível de preços da divisão); reach: quantos torcedores o negócio atende.
// food: fatia da renda que vem de bar e comida (lei seca e festa na cidade mexem nela).
export const VENTURES = {
  bar: {
    name: 'Sede social com bar',
    desc: 'Mesa de sinuca, petisco e o jogo fora de casa na televisão.',
    levels: ['Terreno vazio', 'Bar do clube', 'Sede com salão de festas', 'Clube social com piscina'],
    cost: [0, 4000, 30000, 250000], weeks: [0, 2, 3, 4], upkeep: [0, 35, 350, 2500],
    stadium: [0, 1, 2, 3], perFan: [0, 0.4, 0.38, 0.32], reach: [0, 1200, 10000, 60000], food: 1,
  },
  downtown: {
    name: 'Loja no centro',
    desc: 'Camisa na vitrine do calçadão, longe do estádio e perto de quem passa.',
    levels: ['Ponto vago', 'Lojinha no calçadão', 'Loja de dois andares', 'Rede de lojas'],
    cost: [0, 45000, 320000, 2200000], weeks: [0, 3, 4, 6], upkeep: [0, 350, 3000, 15000],
    stadium: [0, 2, 3, 4], perFan: [0, 0.38, 0.38, 0.32], reach: [0, 6000, 30000, 120000],
  },
  museum: {
    name: 'Museu e tour do estádio',
    desc: 'A chuteira do seu pai na entrada e o vestiário no fim da visita. Rende mais a cada título.',
    levels: ['Caixa de fotos', 'Sala de troféus', 'Museu com tour'],
    cost: [0, 350000, 1800000], weeks: [0, 4, 6], upkeep: [0, 2500, 13000],
    stadium: [0, 3, 4], perFan: [0, 0.18, 0.18], reach: [0, 30000, 150000],
  },
  mall: {
    name: 'Shopping do clube',
    desc: 'Lojas, cinema e praça de alimentação ao lado do estádio, com aluguel todo mês.',
    levels: ['Estacionamento de terra', 'Galeria comercial', 'Shopping completo'],
    cost: [0, 4000000, 9000000], weeks: [0, 10, 12], upkeep: [0, 13000, 45000],
    stadium: [0, 4, 5], perFan: [0, 0.62, 0.62], reach: [0, 45000, 150000], food: 0.3,
  },
  hotel: {
    name: 'Hotel do clube',
    desc: 'Quartos com vista para o gramado; o time concentra e o torcedor de fora se hospeda.',
    levels: ['Pensão da vizinha', 'Hotel temático', 'Hotel com centro de eventos'],
    cost: [0, 3500000, 5000000], weeks: [0, 9, 9], upkeep: [0, 11000, 26000],
    stadium: [0, 5, 5], perFan: [0, 0.24, 0.36], reach: [0, 80000, 150000], food: 0.2,
  },
};

// pay: quanto o setor paga sobre a média; fan: simpatia da torcida.
export const SECTORS = {
  padaria: { label: 'Padaria', pay: 0.95, fan: 3 },
  acougue: { label: 'Açougue', pay: 0.95, fan: 3 },
  bar: { label: 'Bar', pay: 0.95, fan: 4 },
  autopecas: { label: 'Autopeças', pay: 1.05, fan: 0 },
  servicos: { label: 'Serviços', pay: 1, fan: 1 },
  funeraria: { label: 'Funerária', pay: 1.35, fan: -4 },
  mercado: { label: 'Supermercado', pay: 1.05, fan: 2 },
  construcao: { label: 'Construção', pay: 1.05, fan: 0 },
  farmacia: { label: 'Farmácia', pay: 1, fan: 1 },
  comunicacao: { label: 'Rádio e mídia', pay: 0.9, fan: 2 },
  cafe: { label: 'Café e alimentos', pay: 0.95, fan: 3 },
  bebida: { label: 'Refrigerante', pay: 1, fan: 2 },
  cerveja: { label: 'Cerveja e cachaça', pay: 1.1, fan: 3 },
  transporte: { label: 'Transporte', pay: 1, fan: 0 },
  educacao: { label: 'Educação', pay: 0.95, fan: 2 },
  saude: { label: 'Saúde', pay: 1.05, fan: 1 },
  varejo: { label: 'Varejo', pay: 1.05, fan: 1 },
  veiculos: { label: 'Veículos', pay: 1.1, fan: 1 },
  telefonia: { label: 'Telefonia e internet', pay: 1.1, fan: -1 },
  banco: { label: 'Banco e pagamentos', pay: 1.15, fan: 0 },
  energia: { label: 'Energia e combustível', pay: 1.1, fan: -1 },
  entrega: { label: 'Aplicativo de entrega', pay: 1.05, fan: 1 },
  tecnologia: { label: 'Tecnologia', pay: 1.1, fan: 0 },
  turismo: { label: 'Turismo', pay: 1, fan: 1 },
  cripto: { label: 'Criptomoeda', pay: 1.3, fan: -4 },
  apostas: { label: 'Casa de apostas', pay: 1.45, fan: -5 },
  material: { label: 'Material esportivo', pay: 1, fan: 1 },
};

// Permuta: o comércio do bairro paga com o que tem. Vira clima, não caixa.
export const BARTERS = {
  churrasco: { text: 'Paga em carne: churrasco com a torcida depois dos jogos em casa.', effect: 'Humor da torcida +2 a cada jogo em casa' },
  lanche: { text: 'Paga em pão, leite e café da manhã para o elenco.', effect: 'Energia do elenco +2 por semana' },
  radio: { text: 'Paga em anúncio: o carro de som passa chamando para o jogo.', effect: 'Torcida cresce um pouco a cada semana' },
};

// Catálogo (contrato, seção 12.2). Comércio de bairro não parodia ninguém; as marcas maiores brincam com o ramo e com o futebol, sem imitar o nome de marca real.
// Exceção: apostas e cripto têm dilema de escândalo e calote, então o nome delas é inventado sem lembrar nenhuma marca real.
// O id nunca aparece na tela e não muda: save, código e testes dependem dele. male: "o Banco Sem Fila", e não "a".
const b = (tier, id, name, short, sector, primary, secondary, extra) => ({ id, name, short, sector, tier, colors: { primary, secondary }, ...extra });
export const BRANDS = [
  // Comércio do bairro
  b('local', 'boicontente', 'Açougue Boi Contente', 'BOI', 'acougue', '#b3261e', '#ffffff', { barter: 'churrasco', male: true }),
  b('local', 'costelao', 'Casa de Carnes Costelão', 'COSTELÃO', 'acougue', '#7a1f12', '#f6d6a8', { barter: 'churrasco' }),
  b('local', 'paodaveia', 'Padaria Pão da Véia', 'PÃO VÉIA', 'padaria', '#f0c265', '#4a2408', { barter: 'lanche' }),
  b('local', 'fornobravo', 'Padaria Forno Bravo', 'FORNO', 'padaria', '#e07a1f', '#2b1505', { barter: 'lanche' }),
  b('local', 'radioposte', 'Rádio Poste FM', 'POSTE FM', 'comunicacao', '#5b2a86', '#ffd23f', { barter: 'radio' }),
  b('local', 'barescanteio', 'Bar do Escanteio', 'ESCANTEIO', 'bar', '#1f6b3a', '#ffe28a', { male: true }),
  b('local', 'botecotrave', 'Boteco Bola na Trave', 'NA TRAVE', 'bar', '#234e8a', '#ffffff', { male: true }),
  b('local', 'parafusao', 'Autopeças Parafusão', 'PARAFUSÃO', 'autopecas', '#1b2a41', '#ff8c1a'),
  b('local', 'pneucareca', 'Borracharia Pneu Careca', 'CARECA', 'autopecas', '#1c1c1c', '#f4c20d'),
  b('local', 'seutonho', 'Mercadinho do Seu Tonho', 'SEU TONHO', 'mercado', '#c81e1e', '#fcf300', { male: true }),
  b('local', 'navalhamansa', 'Barbearia Navalha Mansa', 'NAVALHA', 'servicos', '#f4efe4', '#8f1d22'),
  b('local', 'espumaboa', 'Lava-Rápido Espuma Boa', 'ESPUMA', 'servicos', '#0f6cb5', '#ffffff', { male: true }),
  b('local', 'vocurou', 'Farmácia Vó Curou', 'VÓ CUROU', 'farmacia', '#087a4d', '#ffffff'),
  b('local', 'tijoloecia', 'Depósito Tijolo Torto', 'TIJOLO', 'construcao', '#a04723', '#f7ead9', { male: true }),
  b('local', 'olhonolance', 'Ótica Vista Grossa', 'VISTA', 'saude', '#303f9f', '#ffffff'),
  b('local', 'ventoquente', 'Pastelaria Vento Quente', 'PASTEL', 'cafe', '#f2a900', '#6e1510'),
  b('local', 'ultimoapito', 'Funerária Último Apito', 'APITO', 'funeraria', '#2b2b2b', '#c9b36b'),
  b('local', 'linhareta', 'Malharia Linha Reta', 'LINHA RETA', 'material', '#235f82', '#ffffff'),
  b('local', 'donacida', 'Confecções Dona Cidoca', 'CIDOCA', 'material', '#b5174f', '#ffffff'),
  // Marcas da região
  b('regional', 'carretacheia', 'Supermercados Lista de Casa', 'LISTA', 'mercado', '#5c3a6b', '#ffe9b8', { male: true }),
  b('regional', 'cestona', 'Atacado Fardo Cheio', 'FARDO', 'mercado', '#3d6b2f', '#ffffff', { male: true }),
  b('regional', 'coadorzao', 'Café Olho Aberto', 'OLHO', 'cafe', '#4b2413', '#f0d9a8', { male: true }),
  b('regional', 'vacabraba', 'Laticínios Vaca Brava', 'VACA BRAVA', 'cafe', '#3b5b3a', '#ffffff'),
  b('regional', 'barrovelho', 'Cerâmica Barro Velho', 'BARRO', 'construcao', '#984226', '#fff1df'),
  b('regional', 'prumoreto', 'Construtora Barraca', 'BARRACA', 'construcao', '#263c5a', '#f2a541'),
  b('regional', 'borbulhao', 'Tubaína Borbulhão', 'BORBULHÃO', 'bebida', '#8a2be2', '#ffffff'),
  b('regional', 'canelafina', 'Cachaça Gole de Placa', 'GOLE', 'cerveja', '#5a4216', '#f7e7b4'),
  b('regional', 'poeira', 'Viação Asteroide', 'ASTEROIDE', 'transporte', '#16324f', '#ffb347'),
  b('regional', 'saberlonge', 'Faculdade Turma do Fundão', 'FUNDÃO', 'educacao', '#5a2a2a', '#ffe0b0'),
  b('regional', 'peitoaberto', 'Menisco Saúde', 'MENISCO', 'saude', '#4b3f72', '#ffffff'),
  b('regional', 'doseboa', 'Drogarias Bolsa de Gelo', 'GELO', 'farmacia', '#2f5d62', '#ffffff'),
  b('regional', 'sofagrande', 'Lojas Sofá de Canto', 'SOFÁ', 'varejo', '#7a3e1d', '#fff1df'),
  b('regional', 'rodalisa', 'Motos Ronca', 'RONCA', 'veiculos', '#111827', '#ff6b5e'),
  b('regional', 'netroca', 'Opa Internet', 'OPA', 'telefonia', '#0b5c73', '#b8f04a'),
  b('regional', 'graoserra', 'Cooperativa Grão da Serra Alta', 'GRÃO ALTO', 'servicos', '#2f6318', '#f5d547'),
  b('regional', 'palpitedoze', 'Palpite da Vizinha', 'VIZINHA', 'apostas', '#0b5e44', '#ffe45e', { male: true }),
  b('regional', 'canarim', 'Topetudo Esportes', 'TOPETUDO', 'material', '#f4c20d', '#14401f'),
  b('regional', 'pelada', 'Carrinho Esportes', 'CARRINHO', 'material', '#7f1d1d', '#ffffff'),
  // Marcas do país
  b('nacional', 'bancopitanga', 'Banco Gaveta Funda', 'GAVETA', 'banco', '#4a5d23', '#ffffff', { male: true }),
  b('nacional', 'trocado', 'Banco Sem Fila', 'SEM FILA', 'banco', '#7c4a03', '#fff3d6', { male: true }),
  b('nacional', 'falalonge', 'Escuro Telefonia', 'ESCURO', 'telefonia', '#17181c', '#9be7c4'),
  b('nacional', 'garoa', 'Cerveja Mesa de Lata', 'MESA', 'cerveja', '#0b4a2e', '#f3c969'),
  b('nacional', 'carcara', 'Poeirão Automóveis', 'POEIRÃO', 'veiculos', '#5a4a2f', '#f4f0e6'),
  b('nacional', 'baratao', 'Lojas Camisa Dez', 'CAMISA DEZ', 'varejo', '#2c6e49', '#ffffff'),
  b('nacional', 'zuptentrega', 'Chegou Quente Entregas', 'QUENTE', 'entrega', '#5b3a8c', '#ffffff'),
  b('nacional', 'ipezao', 'Rede Tanque Cheio', 'TANQUE', 'energia', '#a63a1e', '#fff3d6'),
  b('nacional', 'rochaviva', 'Cimento Cabeça Dura', 'CABEÇA', 'construcao', '#4a4e69', '#ffffff', { male: true }),
  b('nacional', 'jaboticola', 'Guaraná Caatinga', 'CAATINGA', 'bebida', '#a63d12', '#ffe8a3', { male: true }),
  b('nacional', 'fogobaixo', 'Linguiça Artilheira', 'ARTILHEIRA', 'cafe', '#7a4a10', '#fff1df'),
  b('nacional', 'sombrinha', 'Zaga Segura Seguros', 'ZAGA', 'servicos', '#005c66', '#edf6f9'),
  b('nacional', 'passaraspando', 'Escola Passa Raspando', 'RASPANDO', 'educacao', '#1f4fc4', '#facc15'),
  b('nacional', 'umbu', 'Farmácias Ai, Passou', 'PASSOU', 'farmacia', '#6b3f2a', '#ffffff'),
  b('nacional', 'poltrona12', 'Mala Torta Viagens', 'MALA TORTA', 'turismo', '#2f4858', '#ffd9a0'),
  b('nacional', 'golcontra', 'Voo Rasante Linhas Aéreas', 'RASANTE', 'turismo', '#1f4e5f', '#ffe0b0'),
  b('nacional', 'betzebra', 'Chutômetro', 'CHUTÔMETRO', 'apostas', '#111111', '#ffffff', { male: true }),
  b('nacional', 'apostae', 'Placar na Mosca', 'NA MOSCA', 'apostas', '#00704a', '#ffffff', { male: true }),
  b('nacional', 'moedaboa', 'Cascalho Digital', 'CASCALHO', 'cripto', '#f7b801', '#22223b', { male: true }),
  b('nacional', 'bicuda', 'Bicuda Esportes', 'BICUDA', 'material', '#0f172a', '#9be7c4'),
  b('nacional', 'suindara', 'Tamanduá Sport', 'TAMANDUÁ', 'material', '#6b2510', '#fed7aa'),
  // Marcas do mundo
  b('global', 'alturion', 'Escala Longa Linhas Aéreas', 'ESCALA', 'turismo', '#5f3b6e', '#ffffff'),
  b('global', 'orbenk', 'Banco Cofre de Barro', 'COFRE', 'banco', '#3f2e56', '#f2c77e', { male: true }),
  b('global', 'pagorix', 'Racha a Conta', 'RACHA', 'banco', '#7a2e4d', '#ffffff', { male: true }),
  b('global', 'nuvenix', 'Procura Aí', 'PROCURA AÍ', 'tecnologia', '#0f3d3e', '#ffd9a0', { male: true }),
  b('global', 'hanto', 'Soneca Eletrônicos', 'SONECA', 'tecnologia', '#23262b', '#ffffff'),
  b('global', 'volterra', 'Rebimboca Automóveis', 'REBIMBOCA', 'veiculos', '#31572c', '#ffffff'),
  b('global', 'jinlu', 'Cabeceio Motores', 'CABECEIO', 'veiculos', '#3d405b', '#ffffff'),
  b('global', 'konigost', 'Cerveja Pé de Balcão', 'BALCÃO', 'cerveja', '#5b3a1a', '#f6e7c1'),
  b('global', 'kolaris', 'Refrigerante Soluço', 'SOLUÇO', 'bebida', '#0f766e', '#ffffff', { male: true }),
  b('global', 'petrax', 'Combustíveis Marcha Lenta', 'MARCHA', 'energia', '#234f7d', '#ffffff'),
  b('global', 'mundoexp', 'Transportes Bate e Volta', 'BATE-VOLTA', 'transporte', '#5f0f40', '#fb9f45'),
  b('global', 'teligo', 'Grito Telefonia', 'GRITO', 'telefonia', '#9a3b12', '#ffffff'),
  b('global', 'luckora', 'Azarão Palpites', 'AZARÃO', 'apostas', '#14213d', '#fca311'),
  b('global', 'betvaro', 'Bilhetão da Rodada', 'BILHETÃO', 'apostas', '#a80f0f', '#ffffff', { male: true }),
  b('global', 'netflicks', 'Vira-Noite Filmes', 'VIRA-NOITE', 'comunicacao', '#2b2d6e', '#ffd166'),
  b('global', 'choppee', 'Feirão do Clique', 'FEIRÃO', 'varejo', '#7c2d62', '#ffffff', { male: true }),
  b('global', 'vortik', 'Canela de Ferro Esportes', 'CANELA', 'material', '#14532d', '#f9d65c'),
  b('global', 'astrea', 'Meião Esportes', 'MEIÃO', 'material', '#8a3110', '#ffffff'),
];
export const brandById = (id) => BRANDS.find((x) => x.id === id) ?? null;

// "a Canela de Ferro Esportes", "do Banco Sem Fila": a marca com o artigo dela. prep: '' | 'de' | 'em' | 'por'.
const MALE = new Set(BRANDS.filter((x) => x.male).map((x) => x.id));
const ARTICLE = { '': ['a', 'o'], de: ['da', 'do'], em: ['na', 'no'], por: ['pela', 'pelo'] };
export const theBrand = (brand, prep = '') => `${ARTICLE[prep][MALE.has(brand.id) ? 1 : 0]} ${brand.name}`;
export const TheBrand = (brand) => { const text = theBrand(brand); return text[0].toUpperCase() + text.slice(1); };

// O que a cena e a tela desenham (contrato, seção 13). Sempre um objeto novo: o estado é JSON e não repete referência.
export const brandLite = (brand) => (brand ? { name: brand.name, short: brand.short, colors: { ...brand.colors } } : null);

export const NEIGHBORHOODS = ['Vila Esperança', 'Morro do Sabiá', 'Beira da Linha', 'Alto da Caixa-d’Água', 'Jardim das Mangueiras', 'Vila Operária', 'Beco do Ipê', 'Cohab Nova', 'Ponte Velha', 'Parque dos Eucaliptos', 'Baixada do Moinho', 'Largo da Matriz'];
