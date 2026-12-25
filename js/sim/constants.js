// Cada divisão tem a própria liga: times (sempre par), rodadas de turno e returno, acesso e queda.
const division = (id, name, teams, promote, relegate) => ({ id, name, teams, rounds: (teams - 1) * 2, promote, relegate });
export const DIVISIONS = [
  division('varzea', 'Várzea', 8, 2, 0),
  division('municipal', 'Municipal', 10, 2, 2),
  division('estadual', 'Estadual', 12, 2, 2),
  division('nacional', 'Nacional', 14, 2, 3),
  division('continental', 'Continental', 16, 2, 3),
  division('mundial', 'Mundial', 18, 0, 3),
];
export const FORMATIONS = {
  '4-4-2': { DEF: 4, MID: 4, ATT: 2 },
  '4-3-3': { DEF: 4, MID: 3, ATT: 3 },
  '3-5-2': { DEF: 3, MID: 5, ATT: 2 },
  '5-3-2': { DEF: 5, MID: 3, ATT: 2 },
  '4-5-1': { DEF: 4, MID: 5, ATT: 1 },
};
export const MENTALITIES = ['defensive', 'balanced', 'attacking'];
export const TRAINING = ['balanced', 'physical', 'technical', 'rest'];
export const BUILDING_IDS = ['stadium', 'pitch', 'gym', 'medical', 'academy', 'store', 'office'];
export const POSITIONS = ['GK', 'DEF', 'MID', 'ATT'];

export const PLAYER_TEAM_ID = 'club';
export const SQUAD_MIN = 14;
export const SQUAD_MAX = 25;

// Números de balanceamento por divisão (índice = divisão).
export const BALANCE = {
  strength: [35, 44, 53, 62, 72, 82],            // força média dos adversários
  refPrice: [10, 16, 26, 45, 75, 100],           // ingresso de referência
  casual: [90, 400, 1400, 4000, 7000, 9000],     // público que não é torcedor fiel
  fansTarget: [415, 4000, 14000, 44000, 86000, 105000],   // tamanho natural da torcida
  teamFans: [150, 2000, 8000, 25000, 55000, 90000],      // torcida média dos adversários
  awayCrowd: [200, 2300, 8500, 28000, 50000, 65000],     // procura média nos jogos fora
  awayLevels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 5]],   // estádio do time menor e do maior
  bigClub: [1, 1, 0.95, 0.95, 1.05, 0.85],               // porte a partir do qual vale o estádio maior
  storePrice: [1, 1.2, 1.5, 2, 2.7, 3.5],        // gasto por torcedor na loja
  sponsor: [1250, 4200, 13000, 48000, 190000, 550000],
  reputation: [5, 16, 32, 52, 72, 90],
  prize: [1, 5, 22, 90, 380, 1300],              // multiplica prizeByPosition
  prizeByPosition: [8000, 5500, 3500, 2500, 2000, 1500, 1000, 800],   // do 1º ao último; ligas maiores interpolam
  eventMoney: [300, 1500, 7000, 30000, 130000, 500000],
};

// O treino foi calibrado para 14 rodadas; temporada longa não pode render o dobro de evolução.
export const TRAINING_ROUNDS = 14;

export const MATCH = {
  possessions: 70,
  chance: 0.312,
  onTarget: 0.38,
  conversion: 0.315,
  chanceSlope: 0.022,      // efeito exponencial de ataque − defesa na criação
  goalSlope: 0.016,        // e na conclusão
  midfieldSlope: 0.006,    // posse por ponto de meio-campo
  home: 0.085,
  foul: 0.10,
  yellow: 0.16,            // dado falta
  red: 0.012,              // dado falta
  penalty: 0.05,           // dado falta
  penaltyGoal: 0.76,
  injury: 0.0032,          // por posse, somando os dois times
  minEvents: 14,
  maxEvents: 26,
};
