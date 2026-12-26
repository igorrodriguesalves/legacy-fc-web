// Nomes do jogo: tudo brasileiro e tudo inventado (contrato, seções 12.1 e 12.2).
//
// Prenome e sobrenome são sorteados soltos, então QUALQUER par das duas listas pode sair. Antes de
// acrescentar um nome, pense em quem já o usa com cada item da outra lista: foi assim que ficaram de fora
// pares como Caio com Bonfim, Cícero com Pompeu e Ivanildo com Vila Nova. A lista de bloqueio está em
// tests/names.test.mjs. Apelido não fala de cor de pele, peso, altura, deficiência nem de onde a pessoa veio.
export const BR = {
  first: [
    // Nordeste e Norte
    'Adailton', 'Adenílson', 'Aldenir', 'Anselmo', 'Cícero', 'Claudionor', 'Cosme', 'Damião', 'Deusdete', 'Dorgival', 'Edinaldo',
    'Edivan', 'Edmar', 'Erivaldo', 'Erivélton', 'Evanildo', 'Expedito', 'Francinaldo', 'Francivaldo', 'Genílson', 'Gildásio',
    'Gilvan', 'Ivanildo', 'Jaílson', 'Jocélio', 'Josenildo', 'Josivan', 'Jucélio', 'Juvêncio', 'Lindomar', 'Lucivaldo', 'Nivaldo',
    'Raimundo', 'Roberval', 'Rosivaldo', 'Severino', 'Valdeci',
    // Sul
    'Adroaldo', 'Alceu', 'Arlei', 'Cleiton', 'Darci', 'Delmar', 'Edemar', 'Egídio', 'Elemar', 'Everson', 'Gelson', 'Gilnei',
    'Irineu', 'Ivonei', 'Jandir', 'Leomar', 'Maicon', 'Neivo', 'Odair', 'Rudimar', 'Silvano', 'Vilson', 'Volmir', 'Volnei',
    // Sudeste e Centro-Oeste
    'Adauto', 'Adílson', 'Altair', 'Anderson', 'Antenor', 'Aparecido', 'Breno', 'Claudemir', 'Cléber', 'Cristiano', 'Divino',
    'Durval', 'Elói', 'Emerson', 'Ezequiel', 'Fabiano', 'Geraldo', 'Getúlio', 'Gilson', 'Hugo', 'Isaías', 'Jeferson', 'Joaquim',
    'Jonas', 'Josias', 'Josué', 'Juarez', 'Juliano', 'Jurandir', 'Laércio', 'Leandro', 'Moisés', 'Natanael', 'Osmar', 'Otacílio',
    'Renan', 'Robson', 'Rogério', 'Rubens', 'Sandro', 'Saulo', 'Sebastião', 'Sidnei', 'Silas', 'Ubiratan', 'Ulisses', 'Valdir',
    'Valter', 'Vanderson', 'Vicente', 'Wander',
    // Molecada
    'Allan', 'Arthur', 'Benício', 'Bento', 'Bryan', 'Caíque', 'Davi', 'Derick', 'Elias', 'Enzo', 'Erick', 'Estêvão', 'Gael',
    'Heitor', 'Ícaro', 'Isaac', 'Ítalo', 'Jhonatan', 'Kauã', 'Kauê', 'Kelvin', 'Levi', 'Lorenzo', 'Luan', 'Marlon', 'Mateus',
    'Micael', 'Murilo', 'Nathan', 'Nicolas', 'Otávio', 'Patrick', 'Ravi', 'Ruan', 'Ryan', 'Tales', 'Vítor', 'Wallace', 'Wallison',
    'Wendel', 'Wesley', 'Weverton', 'Yago', 'Yan', 'Yuri',
    // Compostos
    'Cícero José', 'Davi Emanuel', 'Enzo Miguel', 'João Arthur', 'João Bento', 'João Miguel', 'João Vítor', 'José Aílton',
    'José Elias', 'José Wilson', 'Kauã Miguel', 'Luan Vítor', 'Pedro Davi', 'Pedro Elias', 'Victor Hugo', 'Vítor Elias',
  ],
  last: [
    // Do sertão ao litoral, de origem portuguesa
    'Abrantes', 'Albernaz', 'Alcoforado', 'Alvarenga', 'Amâncio', 'Anunciação', 'Ataíde', 'Baltar', 'Bastos', 'Belarmino', 'Bentes',
    'Bezerra', 'Bittencourt', 'Bonfim', 'Borba', 'Brandão', 'Calado', 'Calazans', 'Caldeira', 'Cambraia', 'Campelo', 'Canedo',
    'Cantanhede', 'Cardim', 'Carrilho', 'Carvalhais', 'Castanheira', 'Catunda', 'Centeno', 'Cintra', 'Clementino', 'Cordeiro',
    'Coutrim', 'Crispim', 'Delfino', 'Esteves', 'Evaristo', 'Fagundes', 'Faustino', 'Feitosa', 'Florêncio', 'Fontenele', 'Fontoura',
    'Fragoso', 'Frazão', 'Furtado', 'Gadelha', 'Girão', 'Gondim', 'Gouveia', 'Gurjão', 'Honorato', 'Inocêncio', 'Januário',
    'Jordão', 'Justino', 'Lamounier', 'Leme', 'Lobato', 'Lustosa', 'Macambira', 'Malheiros', 'Marcolino', 'Milagres', 'Montalvão',
    'Nóbrega', 'Olegário', 'Pacheco', 'Palhares', 'Parreiras', 'Pedreira', 'Penido', 'Pestana', 'Pitombeira', 'Ponciano',
    'Queiroga', 'Quintanilha', 'Quirino', 'Rabelo', 'Raposo', 'Rebouças', 'Rolim', 'Romualdo', 'Rufino', 'Saboia', 'Salustiano',
    'Salviano', 'Sarmento', 'Seabra', 'Severo', 'Simas', 'Simplício', 'Sobral', 'Sobreira', 'Soledade', 'Taborda', 'Tabosa',
    'Taveira', 'Tenório', 'Teodoro', 'Tibúrcio', 'Torquato', 'Tourinho', 'Travassos', 'Trindade', 'Valim', 'Vasques', 'Vilaça',
    'Vilarinho', 'Vilhena', 'Vitorino', 'Zeferino',
    // Das colônias italianas
    'Bertoldi', 'Bertolini', 'Bianchini', 'Bortolotto', 'Cavallari', 'Dalmolin', 'Fachinello', 'Ferronato', 'Furlanetto',
    'Gasparin', 'Lazzarotto', 'Marchetti', 'Mazzucco', 'Menegatti', 'Michelon', 'Panizzon', 'Pasqualotto', 'Piovesan', 'Rizzotto',
    'Scopel', 'Simonetti', 'Tonello', 'Zandonai', 'Zanella',
    // Das alemãs, polonesas e ucranianas
    'Backes', 'Dietrich', 'Fritzen', 'Hartmann', 'Kessler', 'Knorst', 'Kunz', 'Lenz', 'Reichert', 'Schmitt', 'Schwantes', 'Steffen',
    'Nowacki', 'Sikorski', 'Wosniak', 'Zaleski',
    // Do Japão e do Líbano, com bisavô no cafezal ou no balcão da loja
    'Arakaki', 'Hirata', 'Kuroda', 'Matsuda', 'Nakamura', 'Okamoto', 'Yamashita', 'Abdala', 'Daher', 'Zaidan',
  ],
  nick: [
    // Caixa de ferramentas e quintal
    'Alicate', 'Betoneira', 'Bigorna', 'Bodoque', 'Britadeira', 'Cabide', 'Cangalha', 'Carrapeta', 'Carretel', 'Catraca',
    'Dobradiça', 'Enxada', 'Estepe', 'Estilingue', 'Fechadura', 'Forquilha', 'Fusível', 'Guidão', 'Holofote', 'Maçaneta',
    'Manivela', 'Marreta', 'Moringa', 'Novelo', 'Parafuso', 'Peneira', 'Peteca', 'Pião', 'Rabiola', 'Ratoeira', 'Rolimã', 'Serrote',
    'Tamanco', 'Tijolo', 'Tramela', 'Varal', 'Ventoinha',
    // Roda de samba, forró e baile
    'Agogô', 'Cavaquinho', 'Chocalho', 'Cuíca', 'Forrobodó', 'Pandeiro', 'Reco-Reco', 'Sanfona', 'Tamborim', 'Xaxado', 'Zabumba',
    // Feira e cozinha
    'Acerola', 'Azeitona', 'Bolacha', 'Broa', 'Carambola', 'Coentro', 'Curau', 'Cuscuz', 'Farofa', 'Goiabada', 'Graviola',
    'Jerimum', 'Jiló', 'Maria-Mole', 'Maxixe', 'Mexerica', 'Mingau', 'Paçoca', 'Pamonha', 'Pequi', 'Pirão', 'Pitomba', 'Quiabo',
    'Quindim', 'Rapadura', 'Requeijão', 'Seriguela', 'Tapioca', 'Tucupi', 'Vatapá',
    // Bicho do mato, do rio e do telhado
    'Bacurau', 'Bem-Te-Vi', 'Cabrito', 'Calango', 'Caranguejo', 'Carrapato', 'Carrapicho', 'Cascudo', 'Cigarra', 'Cupim', 'Cutia',
    'Grilo', 'Guaxinim', 'Jabuti', 'Lambari', 'Marimbondo', 'Muriçoca', 'Pangaré', 'Pardal', 'Pirilampo', 'Pitoco', 'Preá', 'Quati',
    'Quero-Quero', 'Sabiá', 'Tamanduá', 'Tatuí', 'Teiú', 'Tico-Tico', 'Tucunaré', 'Vagalume', 'Xexéu',
    // Previsão do tempo
    'Buscapé', 'Cascalho', 'Cometa', 'Enxurrada', 'Estopim', 'Faísca', 'Granizo', 'Mormaço', 'Pé de Vento', 'Redemoinho',
    'Relâmpago', 'Sereno', 'Trovoada', 'Ventania',
    // Profissão que ele exerce em campo
    'Barbeiro', 'Bilheteiro', 'Boiadeiro', 'Carreteiro', 'Carteiro', 'Cobrador', 'Delegado', 'Despachante', 'Escrivão', 'Feirante',
    'Fiscal', 'Garçom', 'Leiteiro', 'Padeiro', 'Pedreiro', 'Porteiro', 'Relojoeiro', 'Sacristão', 'Sapateiro', 'Tabelião',
    'Tropeiro', 'Vigia', 'Violeiro', 'Zelador',
    // Beira de estrada
    'Acostamento', 'Contramão', 'Lombada', 'Mata-Burro', 'Para-Choque', 'Para-Raios', 'Pedágio', 'Porteira', 'Radar', 'Retrovisor',
    'Rotatória',
    // Jeitão
    'Alvoroço', 'Balbúrdia', 'Bate-Bola', 'Boleto', 'Cafuné', 'Carnê', 'Cascata', 'Cochilo', 'Dengo', 'Fiado', 'Furdunço',
    'Gambiarra', 'Lorota', 'Mão de Vaca', 'Matraca', 'Meia-Lua', 'Meia-Sola', 'Migué', 'Muvuca', 'Pé de Ferro', 'Pé de Valsa',
    'Pechincha', 'Pindura', 'Pirraça', 'Prestação', 'Quebra-Galho', 'Rebuliço', 'Saideira', 'Sete Léguas', 'Soneca', 'Sossego',
    'Sururu', 'Tagarela', 'Xodó', 'Zangado', 'Zero Bala', 'Zum-Zum',
  ],
};

// Prenome de treinador: gente mais velha. Só entra aqui nome que já está em BR.first, porque o par com o
// sobrenome sai da mesma lista e a lista de bloqueio do teste vale para os dois.
export const COACH_FIRST = [
  'Adauto', 'Adílson', 'Adroaldo', 'Alceu', 'Altair', 'Anselmo', 'Antenor', 'Aparecido', 'Claudemir', 'Claudionor', 'Cosme',
  'Damião', 'Darci', 'Delmar', 'Divino', 'Dorgival', 'Durval', 'Egídio', 'Elói', 'Evanildo', 'Expedito', 'Geraldo', 'Getúlio',
  'Gildásio', 'Gilson', 'Irineu', 'Ivanildo', 'Joaquim', 'Josias', 'Juarez', 'Jurandir', 'Juvêncio', 'Laércio', 'Lindomar',
  'Moisés', 'Nivaldo', 'Odair', 'Osmar', 'Otacílio', 'Raimundo', 'Roberval', 'Rubens', 'Sebastião', 'Severino', 'Sidnei',
  'Silvano', 'Ubiratan', 'Valdeci', 'Valdir', 'Valter', 'Vicente', 'Vilson',
];

// Regras dos clubes: sigla única no jogo inteiro, cores com contraste entre si e nome que combina com "o"
// ("o Vindima", "pênalti para o Vindima"). Clube é masculino no jogo inteiro, por elipse de "clube" e "time",
// como em "o Vitória" e "o Fortaleza" (docs/GLOSSARIO.md, seção 4). Nome feminino seguido de "da" ou "do"
// só entra com EC, FC ou SC no fim, ou troca de cabeça: Caldeirão da Fiação, Mandacaru em Flor.
const team = (name, short, primary, secondary) => ({ name, short, colors: { primary, secondary } });

export const VARZEA_START = [
  { ...team('Caldeirão da Fiação', 'CFI', '#176b3a', '#ffffff'), atk: 40, mid: 37, def: 34, fans: 220 },
  { ...team('Unidos do Morro Verde', 'UMV', '#1f7a33', '#f7dc4a'), atk: 34, mid: 34, def: 37, fans: 150 },
  { ...team('Três Pontes FC', 'TPO', '#1f5fbf', '#ffffff'), atk: 37, mid: 40, def: 37, fans: 180 },
  { ...team('Ferrolho da Pedra Lisa', 'FPL', '#2b2b2f', '#dfe3e6'), atk: 31, mid: 34, def: 40, fans: 120 },
  { ...team('Arranca-Toco FC', 'ATO', '#a62b1f', '#ffe08a'), atk: 37, mid: 32, def: 32, fans: 140 },
  { ...team('Bola Murcha FC', 'BMU', '#f08a24', '#16305c'), atk: 29, mid: 29, def: 31, fans: 90 },
  { ...team('Lagoa do Sapo EC', 'LSA', '#8fd16a', '#123b2a'), atk: 34, mid: 37, def: 34, fans: 130 },
];

export const CLUBS = [
  // Várzea: bairro, fábrica e beira de linha
  [
    ...VARZEA_START.map(({ name, short, colors }) => ({ name, short, colors })),
    team('Poeirão da Baixada', 'POE', '#8f5509', '#fdf2e0'),
    team('Unidos da Caixa-d’Água', 'UCA', '#1f6091', '#f7dc6f'),
    team('Beira-Trilho FC', 'BTR', '#7b241c', '#d5d8dc'),
    team('Canela de Vidro EC', 'CVE', '#0e7a68', '#e8fffb'),
    team('Turno da Noite EC', 'TNO', '#1d2150', '#f3d35b'),
    team('Corujão da Madrugada', 'CMD', '#f2f0fa', '#5b2c83'),
    team('Sovaco da Cobra FC', 'SOV', '#c6d93a', '#1b2a1e'),
  ],
  // Estadual: cidades do interior de um mesmo estado
  [
    team('Trinta de Fevereiro', 'TFV', '#2d6cc0', '#ffffff'),
    team('Estrada de Ferro EC', 'EFE', '#6b1f2a', '#e3d9c6'),
    team('Queijeiros da Serra', 'QJS', '#f5cf4b', '#5a3312'),
    team('Esquina FC', 'ESQ', '#263a4a', '#f2b544'),
    team('Atlético Vargem Dourada', 'AVD', '#a5281e', '#fff3d1'),
    team('União de Monte Sereno', 'UMS', '#5c3a94', '#ffffff'),
    team('Faroeste FC', 'FAR', '#a8521a', '#fdebcf'),
    team('Oficina Pedra Alta', 'OPA', '#20303d', '#ff8c4a'),
    team('Mascates FC', 'MSC', '#0f6f6a', '#f8d27a'),
    team('Usina Velha EC', 'UVE', '#b5391f', '#f4e9dc'),
    team('Canavial EC', 'CNV', '#1c7a3e', '#f3f7c9'),
    team('Intermunicipal SC', 'IMU', '#c62836', '#ffffff'),
    team('Tropeiros da Mata', 'TRM', '#4a2f1b', '#e9c46a'),
    team('Coreto da Matriz', 'CMZ', '#f6f3ea', '#1c6b57'),
    team('São Gualter do Brejal', 'SGB', '#7a2f86', '#f7dc6f'),
    team('Cafezal Novo EC', 'CZN', '#5d2a20', '#ffd9b0'),
  ],
  // Série D: o país inteiro, da fronteira ao sertão
  [
    team('Vaqueiros do Sertão', 'VQS', '#8a4a16', '#ffeccc'),
    team('Catorze EC', 'CTZ', '#1b1b1f', '#f2c230'),
    team('Lambreta Clube', 'LAM', '#b8232f', '#eef3f7'),
    team('Curupira AC', 'CPR', '#0f5b35', '#ff9b3d'),
    team('Goiabeira FC', 'GBE', '#f39ab0', '#1d4a2c'),
    team('Beabá FC', 'BAB', '#f7f7f2', '#1f4fa3'),
    team('Antiquário FC', 'ANQ', '#6d5a32', '#fbf0d2'),
    team('Safra Boa EC', 'SFB', '#e9b91c', '#1f4d1b'),
    team('Babaçual EC', 'BAL', '#3b6b22', '#fbe7b2'),
    team('Mandacaru em Flor', 'MFL', '#c22a6a', '#fff0f5'),
    team('Não-Me-Chute FC', 'NMC', '#8c1c2b', '#f5d76e'),
    team('Salineiros EC', 'SLN', '#eef6fa', '#1a6a8f'),
    team('Berrante EC', 'BER', '#ff7a1a', '#3a1157'),
    team('Igarapé Fundo', 'IGF', '#0b4f63', '#8fe3cf'),
    team('Erva-Mate EC', 'EMT', '#4c7a1f', '#ffffff'),
    team('Cajueiro Torto FC', 'CJT', '#c2401c', '#fde3a7'),
    team('Ipê-Roxo FC', 'IPR', '#6a2c91', '#ffd84d'),
    team('Desconfiança EC', 'DES', '#1e63b0', '#ffe9a8'),
  ],
  // Série C: camisa de cidade grande e de região inteira
  [
    team('Jangada EC', 'JNG', '#1f78b4', '#ffffff'),
    team('Alto-Forno EC', 'AFN', '#3a3f45', '#ff9a3c'),
    team('Vindima FC', 'VIN', '#6a1b3d', '#f3e3ea'),
    team('Boto Cor-de-Rosa', 'BCR', '#f58fb8', '#1c2f5e'),
    team('Candango EC', 'CDG', '#d9a514', '#2a1d0e'),
    team('Pantaneiro FC', 'PNT', '#0f6b5c', '#fbe0a6'),
    team('Ver-o-Peso SC', 'VOP', '#14508c', '#ffd23f'),
    team('Sete Pinheiros', 'SPN', '#14532d', '#e7f5ec'),
    team('Frevo EC', 'FRV', '#ffcf1f', '#b3151f'),
    team('Barroco FC', 'BRC', '#c9a227', '#1a1f3a'),
    team('Boitatá AC', 'BTT', '#c93a12', '#ffe9b0'),
    team('Maré Alta EC', 'MRA', '#0a6d8a', '#ffffff'),
    team('Seringueiros AC', 'SRG', '#1d5a2a', '#f2e2b6'),
    team('Terra Vermelha EC', 'TVM', '#96331b', '#ffffff'),
    team('Mangue Vivo SC', 'MGV', '#4a1f4f', '#ffa36b'),
    team('Farol Velho EC', 'FVE', '#f7f4ec', '#b3202c'),
    team('Dunas EC', 'DUN', '#f0d9a0', '#7a3b12'),
    team('Saveiros da Baía', 'SAV', '#103f73', '#f6b5a0'),
    team('Triângulo EC', 'TRI', '#16181c', '#7fd0f5'),
    team('Lanceiros do Pampa', 'LPA', '#2c5f8a', '#fff1b8'),
    team('Cacaueiro EC', 'CAU', '#54290f', '#f7c948'),
  ],
  // Série B: gigante de estado e tradição querendo voltar
  [
    team('Girassol FC', 'GIR', '#f7c61e', '#4a2b0b'),
    team('Minuano FC', 'MNU', '#1b3f6b', '#bfe3f7'),
    team('Arrecifes SC', 'ARC', '#a81d2a', '#f7efe2'),
    team('Superquadra FC', 'SQD', '#f3f5f7', '#0f4c81'),
    team('Boi Voador FC', 'BVO', '#1a1f4b', '#ff8f7d'),
    team('Suburbano FC', 'SUB', '#8a1538', '#ffffff'),
    team('Estivadores SC', 'ETV', '#22313c', '#f5c542'),
    team('Imperial da Serra', 'IMS', '#4b2a7b', '#f6dd8b'),
    team('Grande Sertão EC', 'GSE', '#b4541a', '#fff2dc'),
    team('Real Cerrado', 'RCE', '#d8a11d', '#3b1f0a'),
    team('Dom Casmurro FC', 'DCA', '#2b2a2e', '#d9c7a4'),
    team('Estrela do Nordeste', 'ENE', '#c4161c', '#ffe45c'),
    team('Vitória-Régia FC', 'VRG', '#0d5c46', '#f9c6d6'),
    team('Missioneiro EC', 'MSN', '#7a2a1a', '#e8dcc3'),
    team('Remadores SC', 'RMD', '#123a7a', '#ffffff'),
    team('Espinhaço FC', 'EPC', '#4a5568', '#ffffff'),
    team('Regatas Rio Fundo', 'RRF', '#0a5a78', '#ffd9a0'),
    team('Jequitibá EC', 'JQT', '#1f6b2e', '#ffffff'),
    team('Boêmios FC', 'BOE', '#8fc4ec', '#1b2447'),
    team('Santa Eulália EC', 'STL', '#fafafa', '#b0142b'),
    team('Ilha do Sol EC', 'ILS', '#ff9e2c', '#0c3b5a'),
    team('Petroleiros EC', 'PTR', '#0e6e5e', '#ffe08a'),
  ],
  // Série A: camisa pesada
  [
    team('Regatas Baía Grande', 'RBG', '#d9222c', '#121214'),
    team('Imigrantes FC', 'IMG', '#0b5d38', '#ffffff'),
    team('Martim Afonso', 'MAF', '#18181b', '#ffffff'),
    team('Ponte Grande SC', 'PGS', '#f5f5f5', '#1a1a1c'),
    team('Santo Ambrósio FC', 'AMB', '#f4f1ee', '#a3162a'),
    team('Montanhês FC', 'MTH', '#e2b12a', '#17181a'),
    team('Estrela-d’Alva EC', 'EDA', '#143f94', '#ffffff'),
    team('Continental SC', 'CTN', '#b5121b', '#ffffff'),
    team('Laçador FC', 'LAC', '#1f7fbf', '#0c0f14'),
    team('Palacete FC', 'PLT', '#6d1a36', '#cfe8d6'),
    team('Enseada FC', 'ENS', '#20242c', '#cdd6df'),
    team('Baluarte EC', 'BLT', '#13297a', '#ff9c8f'),
    team('Tropicália EC', 'TRP', '#0b6fae', '#fff27a'),
    team('Maracatu SC', 'MCT', '#9a1420', '#ffcb3d'),
    team('Encontro das Águas', 'EDG', '#1f1a17', '#d8b27a'),
    team('Marajoara EC', 'MJR', '#7c2d12', '#fbe3c0'),
    team('Pinhal Alto FC', 'PHA', '#f2f7f3', '#0f6a3b'),
    team('Vendaval SC', 'VDV', '#2a0d12', '#ff6b61'),
    team('Pauliceia FC', 'PLI', '#5b1a6b', '#ffffff'),
    team('Monumental SC', 'MNT', '#e8edf1', '#1f3f56'),
    team('Vila Marítima FC', 'VMA', '#ffffff', '#0a5c8c'),
    team('Monarca FC', 'MNQ', '#3b1a6e', '#f2cc55'),
  ],
];

const p = (nick, name, age, pos, ovr, pot, traits) => ({ nick, name, age, pos, ovr, pot, traits });
// O apelido de cada um conversa com o jeito dele. Nenhum se repete na lista do mercado, para o herói do
// primeiro ano não ganhar um xará depois que pendurar as chuteiras.
export const STARTING_SQUAD = [
  p('Sete Vidas', 'Sebastião Rolim', 34, 'GK', 36, 36, ['leader']),
  p('Topete', 'Kelvin Fontoura', 19, 'GK', 30, 52, ['vain']),
  p('Cancela', 'Renan Bortolotto', 27, 'DEF', 35, 41, ['professional']),
  p('Quebra-Molas', 'Josias Macambira', 29, 'DEF', 35, 38, ['hothead']),
  p('Pantufa', 'Natanael Rebouças', 22, 'DEF', 31, 49, ['homebody']),
  p('Pagode', 'Luan Soledade', 20, 'DEF', 28, 46, ['party']),
  p('Marmita', 'Cleiton Backes', 25, 'DEF', 33, 41, ['professional', 'homebody']),
  p('Sargento', 'Moisés Pereira', 33, 'MID', 35, 35, ['leader', 'professional']),
  p('Alfaiate', 'Rogério Quintanilha', 30, 'MID', 37, 39, ['quiet']),
  p('Fuzuê', 'Wallison Feitosa', 21, 'MID', 30, 47, ['party', 'joker']),
  p('Biscoito', 'Kauê Vilarinho', 18, 'MID', 31, 58, ['vain', 'ambitious']),
  p('Rojão', 'Jeferson Nóbrega', 23, 'ATT', 33, 48, ['vain', 'hothead']),
  p('Chiclete', 'Robson Tibúrcio', 26, 'ATT', 32, 40, ['loyal']),
  p('Coruja', 'Gilvan Sarmento', 28, 'ATT', 36, 40, ['quiet', 'ambitious']),
  p('Bate-Estaca', 'Anderson Fagundes', 32, 'ATT', 33, 33, ['leader', 'loyal']),
  p('Espoleta', 'Kauã Bonfim', 18, 'ATT', 29, 55, ['party', 'hothead']),
  p('Cadeado', 'Edivan Tabosa', 28, 'DEF', 31, 35, ['loyal', 'homebody']),
  p('Saúva', 'Ezequiel Taborda', 24, 'MID', 32, 42, ['professional', 'ambitious']),
];
