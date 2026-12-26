import test from 'node:test';
import assert from 'node:assert/strict';
import { BR, COACH_FIRST, VARZEA_START, CLUBS, STARTING_SQUAD } from '../js/sim/names.js';

// ---------- o que não pode mudar: números calibrados e tamanho mínimo das listas ----------
const VARZEA_NUMBERS = [[40, 37, 34, 220], [34, 34, 37, 150], [37, 40, 37, 180], [31, 34, 40, 120], [37, 32, 32, 140], [29, 29, 31, 90], [34, 37, 34, 130]];
const SQUAD_NUMBERS = [
  [34, 'GK', 36, 36, 'leader'], [19, 'GK', 30, 52, 'vain'], [27, 'DEF', 35, 41, 'professional'], [29, 'DEF', 35, 38, 'hothead'],
  [22, 'DEF', 31, 49, 'homebody'], [20, 'DEF', 28, 46, 'party'], [25, 'DEF', 33, 41, 'professional', 'homebody'],
  [33, 'MID', 35, 35, 'leader', 'professional'], [30, 'MID', 37, 39, 'quiet'], [21, 'MID', 30, 47, 'party', 'joker'],
  [18, 'MID', 31, 58, 'vain', 'ambitious'], [23, 'ATT', 33, 48, 'vain', 'hothead'], [26, 'ATT', 32, 40, 'loyal'],
  [28, 'ATT', 36, 40, 'quiet', 'ambitious'], [32, 'ATT', 33, 33, 'leader', 'loyal'], [18, 'ATT', 29, 55, 'party', 'hothead'],
  [28, 'DEF', 31, 35, 'loyal', 'homebody'], [24, 'MID', 32, 42, 'professional', 'ambitious'],
];
const CLUB_COUNT = [14, 16, 18, 21, 22, 22];

// ---------- gente de verdade que os sorteios nunca podem formar ----------
// Um por linha lógica: "prenome sobrenome". Vale também dentro de nome composto (Pedro Lucas, José Wilson).
const PEOPLE = `
Abel Braga|Ademir Menezes|Adilson Batista|Adriano Imperador|Agnaldo Timóteo|Ailton Krenak|Ailton Lira|Alceu Valença|Alceu Collares|Alex Telles
Alexandre Pato|Alexandre Padilha|Altemar Dutra|Anderson Silva|Anderson Talisca|Anderson Varejão|Anderson Daronco|Anderson Barros|Anderson Polga|André Esteves
André Rebouças|Anselmo Ramon|Antônio Fagundes|Antônio Nóbrega|Armando Nogueira|Arnaldo Antunes|Arthur Coimbra|Arthur Lira|Arthur Zanetti|Arthur Nory
Arthur Cabral|Arthur Melo|Arthur Elias|Arthur Friedenreich|Arthur Benevides|Arthur Azevedo|Arthur Maia|Ary Barroso|Ary Fontoura|Augusto Severo
Belmiro Siqueira|Benedito Lacerda|Benedito Valadares|Bento Gonçalves|Bernardo Esteves|Beto Guedes|Breno Lopes|Breno Bidon|Breno Altman|Bruno Guimarães
Bruno Fagundes|Bruno Schmidt|Bruno Rezende|Caio Bonfim|Caio Junqueira|Caio Ribeiro|Caio Castro|Caio Paulista|Caio Alexandre|Caio Vidal
Carlos Lacerda|Carlos Mansur|Carlos Chagas|Carlos Drummond|Carlos Queiroz|Cauã Reymond|Celso Furtado|Celso Amorim|César Sampaio|César Lattes
Chico Buarque|Chico Xavier|Chico Anysio|Cícero Lucena|Cícero Pompeu|Cícero Dias|Cícero Ramalho|Ciro Nogueira|Cleber Machado|Cléber Xavier
Cleiton Xavier|Cleiton Schwengber|Cristiano Ronaldo|Cristiano Araújo|Cristiano Zanin|Dalton Trevisan|Daniel Alves|Daniel Dantas|Daniel Vilela|Danilo Barcelos
Danilo Gentili|Danilo Avelar|Darci Ribeiro|Darci Vargas|Darci Azambuja|Davi Luiz|Davi Canabarro|Davi Brito|Davi Alcolumbre|Davi Kopenawa
Diego Ribas|Diego Costa|Diego Souza|Diogo Nogueira|Diogo Vilela|Diogo Mainardi|Dorival Júnior|Dorival Caymmi|Dorgival Dantas|Durval Barbosa
Edgar Vasques|Egídio Serpa|Elias Sarkis|Elias Seixas|Elias Gleizer|Eliseu Padilha|Emerson Fittipaldi|Emerson Leão|Emerson Sheik|Emerson Royal
Enzo Celulari|Enzo Díaz|Enzo Fittipaldi|Erasmo Carlos|Eri Johnson|Erick Pulga|Erick Farias|Erick Jacquin|Estevão Willian|Everton Ribeiro
Everton Cebolinha|Evanildo Bechara|Ezequiel Neves|Fabiano Peçanha|Fabiano Menotti|Fabrício Queiroz|Fabrício Werdum|Fabrício Bruno|Fabrício Carpinejar|Fabrício Alvarenga
Felipe Bastos|Fernando Seabra|Fernando Diniz|Fernando Meirelles|Fernando Pimentel|Filipe Toledo|Filipe Luís|Flávio Dino|Floriano Peixoto|Francisco Dornelles
Gabriel Bonfim|Gabriel Jesus|Gabriel Barbosa|Gabriel Medina|Gael Monfils|Galvão Bueno|Genival Lacerda|Geraldo Azevedo|Geraldo Alckmin|Geraldo Vandré
Geraldo Bulhões|Geraldo Espíndola|Getúlio Vargas|Gilberto Gil|Gilmar Mendes|Gilmar Rinaldi|Gilson Kleina|Gilson Nunes|Gilson Dipp|Guilherme Arantes
Guilherme Siqueira|Gustavo Kuerten|Gustavo Scarpa|Heitor Penteado|Heitor Beltrão|Heitor Prazeres|Heitor Lobos|Henrique Meirelles|Henrique Dourado|Henrique Saboia
Hugo Souza|Hugo Moura|Hugo Carvana|Hugo Calderano|Hugo Chávez|Ícaro Silva|Igor Camargo|Igor Paixão|Igor Rabello|Igor Coronado
Igor Sikorsky|Irineu Evangelista|Irineu Marinho|Isaac Newton|Isaías Caminha|Ismael Bonfim|Israel Pedrosa|Ítalo Ferreira|Ítalo Rossi|Ivan Lins
Ivanildo Vilanova|Jair Ventura|Jair Rodrigues|Jair Bolsonaro|Jair Picerni|Jarbas Vasconcelos|Jefferson Savarino|Joaquim Nabuco|Joaquim Barbosa|Joaquim Macedo
Joaquim Cruz|Joaquim Levy|João Saldanha|João Gilberto|João Moutinho|João Goulart|João Nogueira|João Havelange|João Bosco|João Pessoa
João Cabral|João Gurgel|João Ubaldo|João Loureiro|João Trevisan|João Ximenes|João Dantas|João Fonseca|João Gomes|João Nepomuceno
Joel Santana|Jonas Bloch|Jonas Savimbi|Jonas Abib|Jonas Oliveira|Jorge Jesus|Jorge Amado|Jorge Benjor|Jorge Furtado|José Sarney
José Serra|José Alencar|José Dirceu|José Saramago|José Padilha|José Dantas|José Pimentel|José Arruda|José Vasconcelos|José Linhares
José Paranhos|José Farah|José Mourinho|José Aldo|Josué Guimarães|Josué Castro|Josué Montello|Juarez Távora|Juarez Machado|Juarez Soares
Juliano Belletti|Juliano Cazarré|Júlio Botelho|Júlio César|Jurandir Freire|Kaio Jorge|Kelvin Hoefler|Kleber Mendonça|Lauro Sodré|Leandro Damião
Leandro Karnal|Leandro Hassum|Leandro Teles|Leandro Godoy|Leandro Castán|Leandro Euzébio|Leonardo Bittencourt|Leonardo Godoy|Levi Fidelix|Levi Carneiro
Levi Garcia|Lima Barreto|Lindomar Castilho|Lorenzo Pellegrini|Luan Santana|Luan Garcia|Luan Peres|Luan Cândido|Lucas Paquetá|Lucas Moura
Lucas Esteves|Lucas Pedrosa|Lucas Garcez|Lucas Evangelista|Lucas Veríssimo|Lucas Piton|Luciano Huck|Luiz Gonzaga|Luiz Scolari|Luiz Seabra
Luiz Nassif|Luiz Salomão|Luiz Caldas|Luiz Vilela|Luiz Peixoto|Luiz Toledo|Luiz Trajano|Luiz Prates|Manoel Nóbrega|Mano Menezes
Marcelo Oliveira|Marcelo Queiroga|Márcio Bittencourt|Marcos Assunção|Marcos Pontes|Marcos Palmeira|Marcos Valério|Marcos Rolim|Marcos Calazans|Marcos Uchoa
Mário Zagallo|Mário Bittencourt|Mário Andrade|Marlon Brando|Marlon Freitas|Marlon Moraes|Marlon Vera|Mateus Solano|Matheus Cunha|Matheus Leist
Mauro Benevides|Mauro Galvão|Maurício Quintella|Maurício Mattar|Maurício Souza|Michel Temer|Michel Teló|Michel Bastos|Miguel Falabella|Miguel Arraes
Moacyr Barbosa|Moisés Lucarelli|Murilo Cerqueira|Murilo Rangel|Murilo Benício|Murilo Rosa|Murilo Mendes|Murilo Endres|Murilo Couto|Murilo Huff
Nathan Silva|Nathan Aké|Nelson Rodrigues|Nelson Piquet|Nelson Sodré|Nelson Cavaquinho|Nicolas Prattes|Nicolas Cage|Nicolas Vergueiro|Nilton Santos
Nivaldo Ornelas|Odair Hellmann|Odair José|Orlando Peçanha|Oscar Niemeyer|Oscar Schmidt|Osmar Santos|Osmar Prado|Osmar Loss|Osmar Terra
Osvaldo Brandão|Oswaldo Cruz|Otacílio Gonçalves|Otávio Mesquita|Otávio Mangabeira|Otávio Bulhões|Otávio Medeiros|Otávio Frias|Patrick Paula|Patrick Swayze
Paulo Autran|Paulo Guedes|Paulo Gadelha|Paulo Pimentel|Paulo Freire|Paulo Coelho|Pedro Munhoz|Pedro Bial|Pedro Bicalho|Pedro Proença
Pedro Taques|Pedro Novais|Pedro Toledo|Pedro Serrano|Pedro Bragança|Pedro Cardoso|Pedro Simon|Pedro Raul|Raimundo Fagner|Raimundo Nonato
Raimundo Damasceno|Raimundo Penaforte|Raimundo Sodré|Raul Seixas|Reginaldo Leme|Renan Lodi|Renan Calheiros|Renan Ribeiro|Renan Brito|Renan Zotto
Renato Gaúcho|Renato Aragão|Renato Russo|Roberto Firmino|Roberto Carlos|Roberto Marinho|Robson Caetano|Robson Conceição|Robson Rodovalho|Rodolfo Abrantes
Rodolfo Landim|Rodrigo Muniz|Rodrigo Pacheco|Rodrigo Caetano|Rodrigo Dourado|Rodrigo Amarante|Rogério Ceni|Rogério Flausino|Rogério Micale|Rogério Duprat
Rogério Nogueira|Romero Jucá|Ronaldo Nazário|Rousimar Palhares|Rubens Barrichello|Rubens Paiva|Rubens Minelli|Rubens Ricupero|Rubens Ewald|Ryan Francisco
Ryan Reynolds|Samuel Rosa|Samuel Klein|Samuel Saboia|Sandro Ricci|Sandro Rosell|Sandro Mabel|Saulo Fernandes|Saulo Laranjeira|Sebastião Salgado
Sebastião Lazaroni|Sebastião Melo|Sérgio Moro|Severino Cavalcanti|Severino Araújo|Silas Malafaia|Silas Pereira|Sílvio Santos|Sílvio Caldas|Tadeu Schmidt
Tales Bretas|Tarcísio Meira|Tarcísio Freitas|Telê Santana|Téo José|Thiago Silva|Thiago Neves|Tiago Nunes|Tiago Leifert|Tito Vilanova
Tomás Aquino|Tomás Gonzaga|Tostão Andrade|Túlio Maravilha|Túlio Gadelha|Ulisses Guimarães|Ulisses Costa|Valdir Peres|Valdir Espinosa|Valdir Bigode
Valter Casagrande|Valter Franco|Valter Salles|Vanderlei Luxemburgo|Vanderlei Cordeiro|Vicente Feola|Vicente Celestino|Vicente Matheus|Vicente Fialho|Vicente Calderón
Victor Meirelles|Vítor Roque|Vítor Pereira|Vítor Belfort|Vítor Reis|Vítor Severino|Vítor Ramil|Vítor Seixas|Vinícius Moraes|Vinícius Júnior
Wagner Moura|Wagner Velloso|Wallace Souza|Wallace Yan|Wander Pires|Wander Taffo|Wander Wildner|Washington Olivetto|Wellington Fagundes|Wellington Muniz
Wellington Dias|Wesley Safadão|Wesley Batista|Wesley Teixeira|Weverton Rocha|Weverton Pereira|Wilson Simonal|Wilson Quintella|Yago Pikachu|Yago Dora
Yan Couto|Yuri Alberto|Yuri Gagarin|Zeca Pagodinho|Zico Coimbra|Lucas Crispim|Eduardo Girão|Joaquim Naves|Sebastião Naves|João Lourenço
Pedro Ludovico|Mário Faustino|Levi Fidélis|Arthur Aguiar|Arthur Chaves|Lucas Calegari|Vítor Bueno|Miguel Oliveira|Hugo Gloss|Davi Lucca
`.trim().split(/[|\n]/).map((x) => x.trim());

// ---------- clubes de verdade: sem os termos genéricos, o que sobra não pode bater ----------
const REAL_CLUBS = `ABC|ABECAT|Água Santa|Águia de Marabá|Aliança|Altos|Alvorada|Amazonas|América|América Mineiro|Anápolis|Aparecidense|Araguaína|ASA|Athletic|Athletico|Athletico Paranaense|Atlético Goianiense|Atlético Mineiro|Avaí|Azuriz|Bahia|Bandeirante|Bangu|Barra|Barueri|Betim|Blumenau|Boa Esporte|Boavista|Botafogo|Bragantino|Brasil|Brasiliense|Brusque|Caldense|Campinense|Capital|Capivariano|Cascavel|Caxias|Ceará|Ceilândia|Central|Cerâmica|Chapecoense|Cianorte|Comercial|Confiança|Corinthians|Coritiba|CRAC|CRB|Criciúma|Cruzeiro|CSA|CSE|Cuiabá|Decisão|Democrata|Ferroviária|Ferroviário|Figueirense|Flamengo|Floresta|Fluminense|Fortaleza|Galvez|Gama|Goiás|Goiatuba|Grêmio|Guaporé|Guarani|Guarany|Guaratinguetá|Horizonte|Humaitá|Iguatu|Imperatriz|Independência|Independente|Internacional|Inter de Limeira|Ipatinga|Itabaiana|Ituano|Jacuipense|Joinville|Juazeirense|Juventude|Juventus|Lagarto|Laguna|Londrina|Luverdense|Madureira|Maguary|Manauara|Manaus|Manthiqueira|Maracanã|Maranhão|Marcílio Dias|Maricá|Marília|Maringá|Metropolitano|Minas|Mirassol|Mixto|Moto|Mogi Mirim|Murici|Nacional|Náutico|Noroeste|Nova Iguaçu|Novo Hamburgo|Novorizontino|Oeste|Olaria|Operário|Oratório|Palmeiras|Palestra|Pantanal|Paraná|Parnahyba|Paulista|Paulistano|Paysandu|Pelotas|Penapolense|Piauí|Planalto|Ponte Preta|Porto|Porto Velho|Portuguesa|Pouso Alegre|Primavera|Remo|Resende|Retrô|Rio Branco|Rio Claro|River|Sampaio Corrêa|Santa Catarina|Santa Cruz|Santa Rita|Santo André|Santos|São Bento|São Bernardo|São Caetano|São Cristóvão|São Gabriel|São Joseense|São José|São Luiz|São Paulo|São Raimundo|Sergipe|Serra|Serra Branca|Serrano|Sinop|Sorocaba|Sousa|Sport|Tiradentes|Tirol|Tocantinópolis|Tombense|Treze|Trem|Tuna Luso|Tupi|Uberaba|Uberlândia|Vasco|Vasco da Gama|Velo|Vila Nova|Villa Nova|Vitória|Vitória da Conquista|Volta Redonda|XV de Jaú|XV de Novembro|XV de Piracicaba|Ypiranga`.split('|');
const CLUB_NICKS = 'Mengão|Timão|Verdão|Peixe|Tricolor|Colorado|Galo|Raposa|Furacão|Coxa|Leão|Papão|Dragão|Vozão|Bugre|Macaca|Fogão|Gigante da Colina|Cruz de Malta|Estrela Solitária|Tigre|Periquito|Esmeraldino|Xavante|Fantasma|Canarinho'.split('|');
const REAL_SHORTS = 'FLA PAL SAO COR SAN VAS FLU BOT GRE INT CRU CAM CAP CFC BAH VIT SPT SPO FOR CEA GOI CUI AME AMG BRA RBB JUV CHA AVA FIG CRI PON GUA MIR NOV VNO VIL OPE LEC LON PAR REM PAY CRB CSA ABC NAU STA SCZ BRU ITU OES SER TOM CON SAM MAR VOL FER YPI CAX JOI BRP ASA TRE CPE POR MAD RES BAN ACG APA ANA MAN SCO MOT RET NAC RMA BAR'.split(' ');
const BAD_SHORTS = 'CUS CUZ ANL PAU PQP VSF VTN VTC TNC FDP COC BOS SEX KKK NAZ PCC ADA TCP CVV AVC HIV PTB PDT PSB PSD PSL PCO PMN MDB DEM CEF OAB'.split(' ');

// Palavra que não entra em apelido: preconceito, corpo, deficiência, origem, político e nome que já é de craque.
const NICK_BANNED = `Alemão|Anão|Aleijado|Babaca|Baiano|Baixinho|Baleia|Bambi|Banguela|Barrigudo|Beiçola|Boiola|Bola|Bolota|Bugio|Burro|Cabeção|Caipira|Caolho|Careca|Carvão|Cearense|Ceguinho|Chita|Chulapa|Coalhada|Cocada|Corcunda|Coxinha|Crioulo|Dedé|Didi|Dunga|Escurinho|Feijão|Formiga|Fumaça|Gago|Galego|Gambá|Ganso|Garrincha|Gaúcho|Girafa|Gordo|Gorila|Grafite|Hulk|Índio|Japa|Jumento|Kaká|Macaco|Macumba|Magrão|Manco|Manga|Maneta|Mãozinha|Mico|Mineiro|Moleque|Mudinho|Mula|Negão|Negueba|Pança|Paraíba|Pato|Pelé|Perneta|Picolé|Pikachu|Pipico|Pneu|Polaco|Preto|Quatro Olhos|Rato|Sagui|Surdo|Tampinha|Tição|Tiririca|Tostão|Tripa|Tucano|Turco|Urubu|Vampeta|Varapau|Veado|Viola|Zarolho|Zico|Zóio`.split('|');

// ---------- ferramentas ----------
// Compara pelo som: sem acento, com ç, z e ss iguais a s, y igual a i, w igual a v, k igual a c, letra dobrada como uma só: Kaio Bonfim é Caio Bonfim.
const fold = (text) => text.replace(/ç/gi, 's').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/th|ct/g, 't').replace(/ph/g, 'f').replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's').replace(/k/g, 'c').replace(/(.)\1/g, '$1');
const clubs = CLUBS.flat();
const people = [...BR.first, ...BR.last, ...STARTING_SQUAD.map((x) => x.name)];
const GENERIC = /\b(fc|ec|ac|sc|clube|esporte|regatas|atletico|uniao|unidos|real|associacao)\b/g;
const core = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(GENERIC, '').replace(/\s+/g, ' ').trim();
const repeated = (list) => list.filter((x, i) => list.indexOf(x) !== i);
const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = ({ primary, secondary }) => {
  const [light, dark] = [luminance(primary), luminance(secondary)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

test('nomes: a forma e o tamanho das listas continuam servindo à simulação', () => {
  assert.ok(BR.first.length >= 46 && BR.last.length >= 35 && BR.nick.length >= 48);
  // Treinador usa os mesmos sobrenomes: prenome fora de BR.first escaparia da lista de bloqueio.
  assert.ok(COACH_FIRST.length >= 40 && COACH_FIRST.every((x) => BR.first.includes(x)));
  assert.deepEqual(repeated(COACH_FIRST), []);
  // Variedade para várias temporadas: mais de 20 mil pares e bem mais apelidos que jogadores em campo.
  assert.ok(BR.first.length * BR.last.length > 20000 && BR.nick.length >= 150);
  for (const list of [BR.first, BR.last, BR.nick]) assert.deepEqual(repeated(list.map(fold)), []);
  CLUBS.forEach((list, i) => assert.ok(list.length >= CLUB_COUNT[i], `divisão ${i}: ${list.length}`));
  assert.equal(CLUBS.length, 6);
  for (const c of clubs) assert.deepEqual(Object.keys(c), ['name', 'short', 'colors']);
  assert.deepEqual(CLUBS[0].slice(0, 7), VARZEA_START.map(({ name, short, colors }) => ({ name, short, colors })));
});

test('nomes: nenhum número calibrado mudou', () => {
  assert.deepEqual(VARZEA_START.map((t) => [t.atk, t.mid, t.def, t.fans]), VARZEA_NUMBERS);
  assert.deepEqual(STARTING_SQUAD.map((x) => [x.age, x.pos, x.ovr, x.pot, ...x.traits]), SQUAD_NUMBERS);
  for (const x of STARTING_SQUAD) assert.deepEqual(Object.keys(x), ['nick', 'name', 'age', 'pos', 'ovr', 'pot', 'traits']);
});

test('nomes: texto limpo, acentuado do jeito certo e que cabe na tela', () => {
  const clean = /^[A-ZÁÉÍÓÚÂÊÔÃÕÀÇ][a-záéíóúâêôãõàç]+(?:(?:[ -]|-d’| d’)[A-ZÁÉÍÓÚÂÊÔÃÕÀÇa-záéíóúâêôãõàç]+)*$/;
  for (const x of [...people, ...BR.nick, ...STARTING_SQUAD.map((s) => s.nick), ...clubs.map((c) => c.name)]) {
    assert.match(x, clean, x);
    assert.equal(x, x.normalize('NFC').trim(), x);
  }
  for (const x of [...BR.nick, ...STARTING_SQUAD.map((s) => s.nick)]) assert.ok(x.length <= 12, `apelido longo: ${x}`);
  for (const c of clubs) assert.ok(c.name.length <= 24, `clube longo: ${c.name}`);
  const longest = (list) => Math.max(...list.map((x) => x.length));
  assert.ok(longest(BR.first) + 1 + longest(BR.last) <= 26);
});

test('clubes: nome e sigla únicos, cores válidas e com contraste', () => {
  assert.deepEqual(repeated(clubs.map((c) => fold(c.name))), []);
  // A exigência é por divisão; valer no jogo inteiro evita sigla torta quando o clube sobe ou cai junto com você.
  assert.deepEqual(repeated(clubs.map((c) => c.short)), []);
  for (const { name, short, colors } of clubs) {
    assert.match(short, /^[A-Z]{3}$/, name);
    for (const key of ['primary', 'secondary']) assert.match(colors[key], /^#[0-9a-f]{6}$/, name);
    assert.ok(contrast(colors) >= 3, `${name}: contraste ${contrast(colors).toFixed(2)}`);
  }
  for (const list of CLUBS) assert.deepEqual(repeated(list.map((c) => c.colors.primary + c.colors.secondary)), []);
});

test('clubes: nada de clube de verdade no nome, na sigla ou no apelido', () => {
  const real = new Set([...REAL_CLUBS, ...CLUB_NICKS].map(core));
  for (const { name, short } of clubs) {
    assert.ok(!real.has(core(name)), `${name} lembra clube real`);
    assert.ok(!REAL_SHORTS.includes(short), `${name}: ${short} é sigla de clube real`);
    assert.ok(!BAD_SHORTS.includes(short), `${name}: ${short} não pega bem`);
    // A narração escreve "o {clube}": nada que peça "a".
    assert.doesNotMatch(name, /^(Associação|Sociedade|Mocidade|Portuguesa|Academia|Ponte Preta)\b/, name);
  }
});

test('pessoas: nenhum sorteio forma o nome de alguém conhecido', () => {
  const tokens = (list) => new Set(list.flatMap((x) => x.split(' ')).map(fold));
  const first = tokens(BR.first);
  const last = tokens(BR.last);
  assert.ok(PEOPLE.length > 400);
  const hits = PEOPLE.filter((x) => {
    const parts = x.split(' ').map(fold);
    assert.equal(parts.length, 2, x);
    return first.has(parts[0]) && last.has(parts[1]);
  });
  assert.deepEqual(hits, []);
  const blocked = new Set(PEOPLE.map((x) => fold(x)));
  for (const { name } of STARTING_SQUAD) assert.ok(!blocked.has(fold(name)), name);
});

test('apelidos: com graça, sem ofensa e sem repetir o do elenco inicial', () => {
  const banned = new Set(NICK_BANNED.map(fold));
  const squad = STARTING_SQUAD.map((x) => x.nick);
  for (const x of [...BR.nick, ...squad]) assert.ok(!banned.has(fold(x)), x);
  assert.deepEqual(squad.filter((x) => BR.nick.includes(x)), []);
  assert.deepEqual(repeated(squad), []);
  assert.deepEqual(repeated(STARTING_SQUAD.map((x) => x.name)), []);
});
