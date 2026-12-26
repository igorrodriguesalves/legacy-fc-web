// Repertório do dia a dia: junta as famílias e as registra nas tabelas do motor (as que actors.js consulta). Nome que já existe fica como está.
import { register } from './moves-daily-kit.js';
import { PITCH_ACTS, PITCH_STANCES, RUNS } from './moves-daily-pitch.js';
import { GYM_ACTS, GYM_STANCES, PRESS } from './moves-daily-gym.js';
import { CARE_ACTS, CARE_STANCES } from './moves-daily-care.js';
import { ROOM_ACTS, ROOM_STANCES } from './moves-daily-room.js';
import { TOWN_ACTS, TOWN_STANCES } from './moves-daily-town.js';

export const FAMILIES = {
  campo: { nome: 'Treino no campo', acts: PITCH_ACTS, stances: PITCH_STANCES }, academia: { nome: 'Academia', acts: GYM_ACTS, stances: GYM_STANCES }, medico: { nome: 'Fisioterapia e departamento médico', acts: CARE_ACTS, stances: CARE_STANCES },
  sala: { nome: 'Vestiário e sede', acts: ROOM_ACTS, stances: ROOM_STANCES }, rua: { nome: 'Base, loja, rua e zeladoria', acts: TOWN_ACTS, stances: TOWN_STANCES },
};
for (const f of Object.values(FAMILIES)) register(f.acts, f.stances);
export { RUNS, PRESS };
/** Poses do repertório com que se pode andar (goTo); nas outras o ator para. */
export const WALK = new Set(['warm', 'hips-tired', 'head-tired', 'sulk', 'carry-pile', 'tray-walk', 'pull-case', 'coffee', 'reading', 'hold-shirt', 'gym-idle', 'banter', 'queue-wait', 'doctor-talk', 'rake-ground', 'water-hose', 'groove-side', 'groove-clap', 'groove-sing']);
