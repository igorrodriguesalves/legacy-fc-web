// Cidade: o que está escrito nas placas. Comércio de bairro, redes, anúncios e letreiros fixos. Tudo inventado (contrato, 12.2);
// a lista comentada, com a origem de cada nome, fica em docs/LETREIROS.md.
//
// Formato: 'NOME GRANDE|frase miúda'. A frase é opcional e só aparece de perto. Nome até 24 letras; frase até 28.
// Trocar, incluir ou tirar nome aqui não mexe em geometria: cada ponto sorteia o seu pela semente do terreno.

/** Comércio de bairro, por ramo: gente e trocadilho. Existe em qualquer porte e continua na metrópole. */
const BAIRRO = [
  ['BOTECO SÓ A SAIDEIRA', 'BAR DO FIADO|só amanhã', 'BAR SINUCA DE BICO', 'BAR DA PRORROGAÇÃO|sem hora para acabar', 'BOTECO RETRANCA|daqui ninguém sai', 'BAR TORRESMO & CIA.', 'ESPETINHO SÓ MAIS UM'],
  ['BORRACHARIA DO TIÃO|remenda-se tudo', 'OFICINA DO BETÃO|tem jeito, sim', 'AUTOELÉTRICA FAÍSCA', 'FUNILARIA RALOU, VEM', 'BICICLETARIA RODA SOLTA', 'MOTOPEÇAS VAI E VOLTA', 'SOM AUTOMOTIVO TREMEU', 'AUTOESCOLA BALIZA|passa na terceira'],
  ['PADARIA PÃO DORMIDO|acorda às 4', 'PADARIA SONHO MEU|tem de creme', 'CONFEITARIA BOLO FOFO', 'PADARIA SÓ O MIOLO', 'PANIFICADORA MIGALHA', 'TREM BÃO|queijo e doce de leite'],
  ['SÓ AS PONTINHAS|barbearia', 'SALÃO DA CREUZA|corte e prosa', 'BARBEARIA DEGRADÊ', 'MANICURE UNHA E CARNE', 'SALÃO FIO A FIO', 'TATUAGEM DESCULPA, MÃE'],
  ['AÇOUGUE BOI NA LINHA', 'FRANGO DO GOLEIRO|assado na hora', 'AÇOUGUE DO PATINHO|só tem boi', 'PEIXARIA DO EXAGERO|era desse tamanho'],
  ['BAZAR TEM DE TUDO|menos troco', 'ARMARINHO BOTÃO SOLTO', 'TUDO POR 1,99|agora é 4,99', 'BRECHÓ JÁ FOI MODA', 'CALÇADOS PÉ DE VALSA', 'TECIDOS RETALHÃO', 'MODAS SUZETE|crediário na hora', 'NOIVAS SIM, ACEITO', 'FESTAS É PIQUE!|bexiga e vela'],
  ['FARMÁCIA CHÁ DE BOLDO', 'FARMÁCIA SARA LOGO', 'DROGARIA CALOMBO', 'ÓTICA TIRA-TEIMA', 'ODONTO JANELINHA'],
  ['LANCHONETE X-TUDO|e mais um pouco', 'PASTEL DE FEIRA|e caldo de cana', 'DOGÃO DA ESQUINA|com purê', 'MARMITA DA NEIDE|com ovo em cima', 'PIZZARIA MEIA A MEIA', 'LANCHES TERCEIRO TEMPO', 'QUILO E MEIO|self-service', 'COXINHA DA TARDE', 'TAPIOCARIA GOMA BOA', 'PAMONHARIA SABUGO'],
  ['DEPÓSITO LAJE CHEIA|areia, brita e cimento', 'VIDRAÇARIA BOLA PERDIDA|troca-se na hora', 'MARCENARIA XÔ, CUPIM', 'TINTAS SEGUNDA DEMÃO', 'FERRAGENS PREGO TORTO', 'SÓ MAIS 5 MINUTOS|colchões', 'DEPÓSITO PUXADINHO|do alicerce à laje', 'ELETRÔNICA CHUVISCO|conserta-se TV', 'SERRALHERIA FAGULHA', 'MÓVEIS PÉ DE MESA', 'HIDRÁULICA PINGA-PINGA'],
  ['MERCADINHO BOM DEMAIS', 'CHUCHU BELEZA|hortifrúti', 'QUITANDA PÉ DE ALFACE', 'MERCEARIA DA ESQUINA', 'GÁS DO RAMIRO|e água mineral', 'CASA DO NORTE RAPADURA', 'DISTRIBUIDORA TÁ GELADA'],
  ['PET SHOP CARAMELO|banho e tosa', 'AGROPECUÁRIA BOI SONSO', 'RAÇÕES BICHO SOLTO', 'VETERINÁRIA FOCINHO', 'ISCA VIVA|artigos de pesca'],
  ['SORVETERIA DUAS BOLAS', 'SACOLÉ DA LURDES|ou geladinho, ou dindim', 'AÇAÍ SEM FRESCURA', 'SORVETES TESTA GELADA'],
  ['LOTÉRICA TREZE PONTOS', 'IMOBILIÁRIA SEM FIADOR', 'CONTABILIDADE NOVES FORA', 'ALUGA-SE|tratar no bar ao lado', 'DESPACHANTE CARIMBO', 'LOTÉRICA QUASE DEU', 'GRÁFICA BORRÃO', 'FRETE DO WALDIR|do sofá ao piano'],
  ['BANCA FIGURINHA REPETIDA', 'FIQUEI PRA FORA|chaveiro 24 horas', 'COSTURAS DA NOÊMIA|bainha na hora', 'SAPATEIRO PÉ DIREITO', 'ROUPA SUJA|aqui se lava', 'FOTO SORRIA|3x4 na hora', 'FLORICULTURA BEM-ME-QUER', 'PAPELARIA PONTA FINA'],
  ['ACADEMIA SEGUNDA EU VOU', 'TROFÉUS VICE|também vale medalha', 'FLIPERAMA FICHA PRESA', 'LOCADORA REBOBINE', 'VIOLÃO TRÊS ACORDES|aulas', 'LAN HOUSE TRAVOU', 'ACADEMIA FRANGO E BATATA'],
];
/** Intercala os ramos: vizinhos de lista (e de calçada) nunca vendem a mesma coisa. */
const weave = (G) => { const out = []; for (let i = 0; G.some((g) => i < g.length); i++) for (const g of G) if (i < g.length) out.push(g[i]); return out; };
const LOCAL = weave(BAIRRO);

/** Redes e marcas grandes: [placa, cor do letreiro, porte em que chega à cidade]. */
const REDES = [
  ['SOFÁ DE CANTO', '#7a3e1d', 2], ['AI, PASSOU|farmácias', '#6b3f2a', 2], ['OPA INTERNET', '#0b5c73', 2], ['TINTAS ROLO NOVO', '#c8502f', 2],
  ['ATACADO FARDO CHEIO', '#3d6b2f', 3], ['LOJAS CAMISA DEZ', '#2c6e49', 3], ['CANGOTE CHEIROSO|perfumaria', '#7a3f5c', 3], ['LOJAS INTERIORANAS', '#4d6b3a', 3], ['BANCO GAVETA FUNDA', '#4a5d23', 3], ['MEIO AMARGO|chocolates', '#6b4226', 3], ['ESCURO TELEFONIA', '#17181c', 3], ['GELADEIRA CHEIA', '#4f7a8a', 3], ['IDIOMAS THE BOOK', '#2d6f73', 3], ['BOCA CHEIA|lanches', '#5f7a3a', 3], ['MOTOS RONCA', '#111827', 3], ['PERNA BAMBA|tecidos', '#355c9a', 3], ['BOLSA DE GELO|drogaria', '#2f5d62', 3], ['CANELEIRA ESPORTES', '#8e2a3a', 3], ['POEIRÃO AUTOMÓVEIS', '#5a4a2f', 3],
  ['DONA ALDA|lanches', '#2f6b5a', 4], ['BANCO TROCO CERTO', '#7a4a86', 4], ['É PRA JÁ|moda', '#3f7f56', 4], ['ACADEMIA SUOU|academia', '#6b4f8a', 4], ['GRITO TELEFONIA', '#9a3b12', 4], ['OBRA SEM FIM|casa e construção', '#8a5a2b', 4], ['BANCO DO RESERVA', '#33517a', 4], ['PIZZA DA NOEMI', '#7a5a1f', 4], ['MARCA-PÁGINA|livraria', '#5a6b2f', 4], ['LISTA DE CASA|supermercado', '#5c3a6b', 4], ['PATOTA|pet center', '#3a6ea5', 4], ['PANO PRA MANGA|moda', '#7a3b6b', 4], ['COLÉGIO SUBJETIVO', '#2d4f86', 4], ['BANCO PORQUINHO GORDO', '#2c6e63', 4], ['PÃO DE METRO|sanduíches', '#8a4a5a', 4], ['REBIMBOCA AUTOMÓVEIS', '#31572c', 4], ['CLIPE TORTO|papelaria', '#4f8a4a', 4], ['BURGÃO DO NIVALDO', '#4a5a3a', 4], ['FLOR DO QUINTAL|cosméticos', '#8a5a7a', 4], ['VAGA CERTA|automóveis', '#34506b', 4], ['GUARDA-ROUPA CHEIO|moda', '#4a5a8a', 4], ['PIZZARIA BORDA CHEIA', '#5f6b2a', 4], ['BANCO MOEDINHA', '#3b6b4a', 4], ['MERCADO NOITE', '#23304f', 4], ['MASSA NO PONTO|massas', '#b0492f', 4], ['GARAGEM CHEIA|automóveis', '#4a5f78', 4],
  ['CANELA DE FERRO', '#14532d', 5], ['BICA FORTE|café', '#5a3b24', 5], ['SAMBA & SOM|eletrônicos', '#244a8c', 5], ['CABIDE NOVO|moda', '#e9e2d2', 5], ['CHAMA O BEQUE|churrascaria', '#7d2f22', 5], ['TELA TRINCADA|celulares', '#3a5a6b', 5], ['TÔ PERDIDO|aluguel de carros', '#2f7f5a', 5], ['BANCO COFRE DE BARRO', '#3f2e56', 5], ['MEIÃO ESPORTES', '#8a3110', 5], ['SOFÁ NA SALA|móveis', '#b5832e', 5], ['CADARÇO NOVO|tênis', '#8a3038', 5], ['EMPILHADEIRA|atacado', '#7a5a1a', 5], ['CABECEIO MOTORES', '#3d405b', 5],
];
/** Quanto do comércio já é rede, por porte da cidade. */
const REDE_SHARE = [0, 0, 0.08, 0.26, 0.52, 0.72];

/** Outdoors e empenas sem contrato do clube: [marca, frase, cor, porte mínimo]. Na empena (de lado) vai só a marca. */
const ANUNCIOS = [
  ['SOLUÇO', 'o refrigerante que repete', '#0f766e', 3], ['SOFÁ DE CANTO', 'só não passa na porta', '#7a3e1d', 3], ['CAFÉ OLHO ABERTO', 'acorda até zagueiro', '#4b2413', 3], ['VENDE-SE ESTE PONTO', 'motivo: praia', '#f1ead8', 3], ['REBIMBOCA AUTOMÓVEIS', 'completa, com parafuseta', '#31572c', 3], ['BANCO GAVETA FUNDA', 'guarde bem lá no fundo', '#4a5d23', 3], ['VOO RASANTE', 'linhas aéreas bem baixinhas', '#1f4e5f', 3], ['FORRÓ DO SOLA GASTA', 'sábado, no galpão', '#f2c14e', 3],
  ['SABÃO TERRÃO', 'tira até barro de várzea', '#6b4a8a', 3], ['VIAÇÃO ASTEROIDE', 'passa de 76 em 76 minutos', '#16324f', 3], ['MARCHA LENTA', 'combustíveis sem pressa', '#234f7d', 3], ['BANCO SEM FILA', 'só reserva fica no banco', '#7c4a03', 3], ['CIRCO DO PIPOCA', 'últimos dias, de novo', '#c8402f', 3], ['TUBOS PINGO NENHUM', 'só vaza a escalação', '#2f6b7a', 3], ['ESCURO TELEFONIA', 'pega até no escanteio', '#17181c', 3], ['GUARANÁ CAATINGA', 'mata a sede do sertão', '#a63d12', 3],
  ['CHEGOU QUENTE', 'entrega até na prorrogação', '#5b3a8c', 3], ['LOJAS CAMISA DEZ', 'a craque da liquidação', '#2c6e49', 3], ['BAILE DA SAUDADE', 'com a Orquestra Naftalina', '#5b2f4f', 3], ['REDE TANQUE CHEIO', 'dá para ir e voltar do jogo', '#a63a1e', 3], ['CIMENTO CABEÇA DURA', 'firme que nem zagueiro', '#4a4e69', 3], ['MOTOS RONCA', 'acorda a vizinhança', '#111827', 3], ['DESENTUPIDORA TROMBONE', '24 horas, sem desafinar', '#2f7d6b', 3], ['ESCALA LONGA', 'linhas aéreas: leve um livro', '#5f3b6e', 3],
  ['VACA BRAVA', 'direto da vaca', '#3b5b3a', 3], ['PILHA NOVA', 'o energético do volante', '#7a4a1f', 3], ['LOTEAMENTO BOA SOMBRA', 'últimos 300 lotes', '#5f8a3f', 3], ['OPA INTERNET', 'caiu na rede é gol', '#0b5c73', 3], ['TINTAS ROLO NOVO', 'rende que é uma beleza', '#c8502f', 3], ['TUBAÍNA BORBULHÃO', 'arroto não incluso', '#8a2be2', 3], ['FESTA DO MILHO', 'pamonha, curau e sanfona', '#e6b93a', 3], ['POEIRÃO AUTOMÓVEIS', 'novo até a primeira estrada', '#5a4a2f', 3],
  ['LINGUIÇA ARTILHEIRA', 'na brasa e na rede', '#7a4a10', 3], ['MENISCO SAÚDE', 'o plano do joelho feliz', '#4b3f72', 3], ['COMPRA-SE FERRO-VELHO', 'e bateria usada', '#6b5a48', 3], ['FEIRÃO DO CLIQUE', 'chegou mais um pacote', '#7c2d62', 3], ['ATACADO FARDO CHEIO', 'leve 12, guarde onde der', '#3d6b2f', 3], ['PIZZARIA BORDA CHEIA', 'abre segunda também', '#5f6b2a', 3], ['PARQUE DIVERLINDO', 'a roda-gigante chegou', '#8a3f8f', 3], ['MEIÃO ESPORTES', 'serve até em perna de pau', '#8a3110', 3],
  ['LÁ VEM O GÁS', 'é o da musiquinha', '#3f7fb8', 3], ['CANGOTE CHEIROSO', 'perfume de sexta-feira', '#7a3f5c', 3], ['NÃO JOGUE LIXO', 'a vizinhança está vendo', '#f1ead8', 3], ['MOTOCA', 'entrega num instantim', '#3a6b5a', 3], ['GRITO TELEFONIA', 'ligue para a sua mãe', '#9a3b12', 3], ['TURMA DO FUNDÃO', 'faculdade com experiência', '#5a2a2a', 3], ['FEIJOADA NA QUADRA', 'leve a sua cadeira', '#3a2a22', 3], ['MEIO AMARGO', 'para adoçar a derrota', '#6b4226', 3],
  ['CANELA DE FERRO', 'chuteira para dividida', '#14532d', 3], ['SONECA ELETRÔNICOS', 'desperta na hora', '#23262b', 3], ['FEIRA DE DOMINGO', 'pastel a partir das 7', '#4f8a4a', 3], ['EMPILHADEIRA', 'até clipe vem em fardo', '#7a5a1a', 3], ['ACADEMIA SUOU', 'segunda, sem falta', '#6b4f8a', 3], ['MESA DE LATA', 'cerveja para depois do jogo', '#0b4a2e', 3], ['VIRA-NOITE FILMES', 'só mais um episódio', '#2b2d6e', 3], ['RACHA A CONTA', 'cada um paga o seu', '#7a2e4d', 3],
  ['CHAMA O BEQUE', 'costela com marcação cerrada', '#7d2f22', 4], ['EDIFÍCIO MIRANTE', 'varanda gourmet de 1 m²', '#e9e2d2', 4], ['SAMBA & SOM', 'tela maior que a parede', '#244a8c', 4], ['NUVENZINHA', 'linhas aéreas com bolachinha', '#8a5a3a', 4], ['DONA ALDA', 'lanche com gosto de casa', '#2f6b5a', 4], ['PROCURA AÍ', 'acha tudo, menos a sua chave', '#0f3d3e', 4], ['BANCO MOEDINHA', 'de grão em grão', '#3b6b4a', 4], ['PIZZA DA NOEMI', 'a Noemi faz, você come', '#7a5a1f', 4], ['FLOR DO QUINTAL', 'cheiro de mato molhado', '#8a5a7a', 4], ['SHOPPING SEM NORTE', 'é só seguir as placas', '#394a55', 4], ['TÔ PERDIDO', 'aluguel de carros', '#2f7f5a', 4], ['CABECEIO MOTORES', 'acerta qualquer ladeira', '#3d405b', 5],
];
/** Painel vago, na cor do clube: só no estádio de casa e enquanto ninguém assinou. */
const VAGOS = [['ANUNCIE AQUI', 'a cidade inteira passa'], ['SUA MARCA AQUI', 'tratar na sede do clube'], ['ESPAÇO LIVRE', 'por enquanto'], ['CABE O SEU NOME', 'e ainda sobra parede'], ['PAINEL À VENDA', 'vista para o estádio']];

/** Letreiros de lugar certo, por porte (0 a 5); o último da lista vale dali em diante. */
const FIXOS = {
  venda: ['VENDA DO JUCA|fiado só amanhã', 'VENDA DO JUCA|tem de tudo um pouco', 'VENDA DO JUCA|fiado só amanhã', 'VENDA DO JUCA|desde antes do asfalto', 'VENDA DO JUCA|desde antes do viaduto', 'VENDA DO JUCA|desde antes do metrô'],
  bar: ['BAR DO ESCANTEIO|aqui ninguém marca'],
  padaria: ['PADARIA PÃO DA VÉIA|quentinho às 5'],
  posto: ['POSTO BOLA CHEIA', 'POSTO BOLA CHEIA', 'POSTO BOLA CHEIA', 'POSTO BOLA CHEIA', 'POSTO TANQUE CHEIO'],
  lanchonete: ['LANCHONETE ACRÉSCIMOS|x-bacon aos 48'],
  escola: ['ESCOLA MUNICIPAL|recreio é sagrado'],
  rodoviaria: ['RODOVIÁRIA|embarque e saudade'],
  mercado: ['CESTA CHEIA|supermercado', 'CESTA CHEIA|supermercado', 'CESTA CHEIA|supermercado', 'CESTA CHEIA|supermercado', 'CARRINHO CHEIO|hipermercado'],
  banco: ['BANCO DA PRAÇA'],
  torre: ['COPA & COZINHA|hotel com café'],
  hotel: ['HOTEL DO VIAJANTE', 'HOTEL DO VIAJANTE', 'HOTEL DO VIAJANTE', 'HOTEL DO VIAJANTE|café incluso', 'HOTEL SIRIEMA', 'HOTEL FERIADÃO|diária que emenda'],
  shopping: ['SHOPPING SEM NORTE'],
  estacao: ['ESTAÇÃO CENTRAL'],
  metro: ['METRÔ'],
};
/** Letreiro fixo de um lugar no porte da cidade. */
export const fixed = (id, level) => FIXOS[id][Math.min(level, FIXOS[id].length - 1)];

/** Faixas de rua do clube, por porte: três por vez. {} é a sigla. */
const FAIXAS = [
  ['AQUI É {}', 'DOMINGO TEM {}', 'FORÇA, {}!'], ['AQUI É {}', 'VAI, {}!', 'DOMINGO TEM {}'], ['O BAIRRO É {}', 'VAI, {}!', 'FORÇA, {}!'],
  ['TERRA DE {}', 'VAI, {}!', 'FORÇA, {}!'], ['A CIDADE É {}', 'VAI, {}!', 'JOGA JUNTO, {}!'], ['A CIDADE VESTE {}', 'VAI, {}!', 'JOGA JUNTO, {}!'],
];
export const banner = (i, level, short) => FAIXAS[level][i].replace('{}', short);
/** Negócios do clube. */
export const business = (id, short) => ({ bar: `BAR ${short}|petisco e sinuca`, downtown: `LOJA ${short}|manto novo na vitrine`, museum: `MUSEU ${short}|a chuteira do craque`, mall: `SHOPPING ${short}|cinema e praça de alimentação`, hotel: `HOTEL ${short}|vista para o gramado`, site: `OBRA ${short}|desculpe a poeira` })[id];

const TINTA = new Map(REDES.map(([t, c]) => [t, c]));
/** Cor do letreiro de uma rede; loja de bairro não tem cor própria e fica com a do sorteio. */
export const tintOf = (word) => TINTA.get(word.replace(/^~/, '')) || null;
const DO_BAIRRO = new Set(LOCAL);
/** Letra do pintor da rua: 0 serifada, 1 inclinada, 2 bastão. Rede, repartição e negócio do clube são sempre bastão. */
export const handOf = (word) => (DO_BAIRRO.has(word) ? [...word].reduce((a, c) => a + c.charCodeAt(0), 0) % 4 : 2);
const mix = (n) => { let h = Math.imul((n >>> 0) ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/**
 * Sorteio das placas de uma cidade. A preferência de cada ponto vem da semente do terreno, então a borracharia de ontem continua lá amanhã;
 * se o nome já está em outra fachada, passa para o seguinte da lista. '~' na frente: placa longe da câmera, desenhada pequena.
 */
export function signNames({ level, brands = [], match = false }) {
  const used = new Set(), adUsed = new Set(), chains = REDES.filter((r) => r[2] <= level).map((r) => r[0]), own = brands.map((b) => b.short);
  const take = (list, u, seen) => { const n = list.length, i = Math.min(n - 1, u * n | 0); for (let k = 0; k < n; k++) { const w = list[(i + k) % n]; if (!seen.has(w)) { seen.add(w); return w; } } return null; };
  const ads = ANUNCIOS.filter((a) => a[3] <= level && !own.some((s) => a[0].split(' ').includes(s) || s === a[0])), few = brands.length < 4;
  // Com poucos contratos a marca reveza com a cidade; sem nenhum, um painel em cada cinco fica à venda.
  const turn = brands.flatMap((b, i) => (few && i < 2 ? [b, null] : [b])); if (!turn.length) turn.push(...(match ? [] : ['vago']), null, null, null, null); let n = 0, v = 0;
  return {
    /** Placa de loja no ponto de semente `seed`. back: de costas para a câmera, repete uma que já existe. */
    shop(seed, near = true, back = false) {
      const h = mix(seed), u = mix(seed * 31 + 7); if (back && used.size) return '~' + [...used][used.size * u | 0];
      const first = h < REDE_SHARE[level] && chains.length ? chains : LOCAL, w = take(first, u, used) || take(first === LOCAL ? chains : LOCAL, u, used) || LOCAL[u * LOCAL.length | 0]; return near ? w : '~' + w;
    },
    /** Próximo painel: { text, c } com a marca do clube, um anúncio da cidade ou o espaço vago (c nulo: cor do clube). */
    ad(seed) {
      const t = turn[n++ % turn.length]; if (t === 'vago') return { text: VAGOS[v++ % VAGOS.length].join('|'), c: null }; if (t) return { text: t.name && t.name.toUpperCase() !== t.short ? `${t.short}|${t.name}` : t.short, c: t.c };
      const u = mix(seed * 17 + 3), a = take(ads, u, adUsed) || ads[u * ads.length | 0]; return { text: `${a[0]}|${a[1]}`, c: a[2] };
    },
  };
}
/** Para conferência (docs/LETREIROS.md e testes de bancada). */
export const LISTS = { LOCAL, REDES, ANUNCIOS, VAGOS, FIXOS, FAIXAS };
