// Repertório da bola rolando: junta as famílias, registra no motor dos atores e escolhe variações sem repetir.
// Cada família mora num arquivo moves-play-*.js; o formato das fichas está no cabeçalho de moves-play-kit.js.
import { ACTS, STANCES } from './actors-moves.js';
import { build, ballAt, resolve, arc } from './moves-play-kit.js';
import { PASS } from './moves-play-pass.js';
import { SHOT } from './moves-play-shot.js';
import { CONTROL } from './moves-play-control.js';
import { DRIBBLE } from './moves-play-dribble.js';
import { SET } from './moves-play-set.js';
import { KEEPER, KEEPER_STANCES } from './moves-play-keeper.js';
import { DEFENSE, DEFENSE_STANCES } from './moves-play-defense.js';
import { REACT } from './moves-play-react.js';
import { CONTACT, CONTACT_STANCES } from './moves-play-contact.js';
import { PLAY2, PLAY2_STANCES } from './moves-play2.js';

export const PLAY = { ...CONTROL, ...DRIBBLE, ...PASS, ...SHOT, ...SET, ...KEEPER, ...DEFENSE, ...REACT, ...CONTACT, ...PLAY2 };
export const PLAY_STANCES = { ...KEEPER_STANCES, ...DEFENSE_STANCES, ...CONTACT_STANCES, ...PLAY2_STANCES };

/** Duração do gesto com tudo o que ele encadeia (queda, rolamento, levantada). */
export function chain(k) { let t = 0, n = 0; while (PLAY[k] && n++ < 5) { const S = resolve(PLAY[k], PLAY[k].opts || {}); t += S.d; k = S.next; } return t; }

/** Põe o repertório novo nas tabelas do motor (as que actors.js consulta). Nome que já existe lá fica como está, a menos que `over`. */
export function registerPlay(ACTS, STANCES, over = false) {
  for (const [k, s] of Object.entries(PLAY)) if (over || !ACTS[k]) { ACTS[k] = build(k, s); ACTS[k].dur = chain(k); }
  for (const [k, s] of Object.entries(PLAY_STANCES)) if (over || !STANCES[k]) STANCES[k] = s;
}
registerPlay(ACTS, STANCES);

/** Bola no instante do toque, medida de onde o ator começa o gesto: { x, y, z } em unidades de cena (x > 0 = esquerda dele, z > 0 = frente). */
export function contactSpot(name, { foot = 1, scale = 1.055, ...o } = {}) { const S = PLAY[name] && resolve(PLAY[name], o, { scale }); if (!S || (!S.ball && !S.hit)) return null; const q = ballAt(name, S, S.c, foot < 0 ? -1 : 1); return { x: q[0] * scale, y: q[1] * scale, z: q[2] * scale }; }
/** Altura do salto (opção `height`) para tocar a bola a `y` unidades do chão. Gesto sem salto devolve undefined. */
export function heightFor(name, y, scale = 1.055) { const S = PLAY[name] && resolve(PLAY[name], {}, { scale }), g = S ? arc(S, S.c) : 0, p = g > 0 && PLAY[name].dyn ? ballAt(name, S, S.c) : null; return p ? Math.max(0.06, Math.min(0.72, S.jump[2] + (y / scale - p[1]) / g)) : undefined; }
/** De onde o ator parte para tocar a bola em `ball` no instante do contato, com o gesto virado para `target`. */
export function startFor(name, ball, target, o = {}) { const p = contactSpot(name, o); if (!p) return null; const f = Math.atan2(target.x - ball.x, target.z - ball.z) + (PLAY[name].back ? Math.PI : 0), // de costas para o gol: bicicleta, giro, calcanhar
     c = Math.cos(f), n = Math.sin(f), x = ball.x - (c * p.x + n * p.z), z = ball.z - (-n * p.x + c * p.z); return { x, z, facing: f, toward: { x: x + n * 20, z: z + c * 20 } }; }
