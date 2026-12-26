// Repertório 2 da bola rolando (frente ANIM-JOGO-2): arbitragem, locomoção, e o contato e as reações de jogo vivo que faltavam.
// Mesmo formato de PLAY e PLAY_STANCES (moves-play.js). O registro no motor é uma linha em moves-play.js: ver "Repertório 2" em docs/ANIMACOES.md.
import { REF, REF_STANCES } from './moves-play2-ref.js';
import { LOCO, LOCO_STANCES, BODIES, setBody } from './moves-play2-loco.js';
import { REACT2 } from './moves-play2-react.js';
import { CONTACT2, CONTACT2_STANCES } from './moves-play2-contact.js';

export const PLAY2 = { ...REF, ...LOCO, ...REACT2, ...CONTACT2 };
export const PLAY2_STANCES = { ...REF_STANCES, ...LOCO_STANCES, ...CONTACT2_STANCES };
/** Biotipos de locomoção (passada, braço, postura) e a função que grava um deles no ator: ver moves-play2-loco.js. */
export { BODIES, setBody };
