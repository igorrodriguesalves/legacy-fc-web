export const DIVISIONS = [
  { id: 'varzea', name: 'Várzea' },
  { id: 'municipal', name: 'Municipal' },
  { id: 'estadual', name: 'Estadual' },
  { id: 'nacional', name: 'Nacional' },
  { id: 'continental', name: 'Continental' },
  { id: 'mundial', name: 'Mundial' },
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
  refPrice: [10, 16, 26, 45, 75, 120],           // ingresso de referência
  casual: [90, 300, 1200, 4000, 9000, 15000],    // público que não é torcedor fiel
  fansTarget: [450, 1800, 7000, 22000, 60000, 140000],
  teamFans: [150, 900, 4000, 15000, 45000, 110000],
  sponsor: [1250, 4200, 13000, 48000, 190000, 700000],
  reputation: [5, 16, 32, 52, 72, 90],
  prize: [1, 5, 22, 90, 380, 1300],              // multiplica prizeByPosition
  prizeByPosition: [8000, 5500, 3500, 2500, 2000, 1500, 1000, 800],
  eventMoney: [300, 1500, 7000, 30000, 130000, 500000],
};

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
