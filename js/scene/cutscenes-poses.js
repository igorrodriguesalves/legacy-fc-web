// Poses que só as cenas de corte usam, somadas às de actors-moves.js com o prefixo "cs-". Módulo puro.
import { STANCES } from './actors-moves.js';

const S0 = Math.sin, HANDS = (s, x, y, z, p = 0.3) => { s('LX', x); s('LY', y); s('LZ', z); s('LI', 1); s('LP', p); s('RX', -x); s('RY', y); s('RZ', z); s('RI', 1); s('RP', p); };
const FREE = (s) => { s('ikL', 0); s('ikR', 0); s('gnd', 1); s('py', 0); };
const POSES = {
  /** Mãos na cintura, olhando o chão. */
  'cs-hips': { width: 0.15, fn(s, t, a) { const w = S0(t * 0.9 + a.ph); HANDS(s, 0.2, -0.3, 0.05, 0.75); s('sp', 7 + w * 2); s('hp', 15 + w * 4); s('hy', 9 * S0(t * 0.6 + a.ph)); s('px', 0.03); s('rr', -2); } },
  /** Goleiro batido: sentado na grama, braços por cima dos joelhos. */
  'cs-beaten': { full: 1, fn(s, t, a) { const w = S0(t * 1.2 + a.ph); FREE(s); s('rp', -14); s('rr', 0); s('sp', 42 + w * 2); s('hp', 26 + w * 3); s('Lh', 127); s('Lk', 123); s('La', 12); s('Lf', 8); s('Rh', 117); s('Rk', 113); s('Ra', 14); s('Rf', 8); HANDS(s, 0.13, -0.02, 0.44, 0.4); } },
  /** Montinho: de bruços, um por cima do outro (a altura vem de opts.base). */
  'cs-pile': { full: 1, fn(s, t, a) { const w = S0(t * 5 + a.ph); FREE(s); s('rp', 84); s('rr', 6 * S0(a.ph)); s('sp', 2 + w * 2); s('hp', -34 + w * 4); s('Lh', 6 + 8 * w); s('Lk', 24 + 20 * S0(t * 6 + a.ph)); s('La', 12); s('Rh', 2 - 8 * w); s('Rk', 30 - 20 * S0(t * 6 + a.ph)); s('Ra', 12); s('Lf', 40); s('Rf', 40); s('Ls', 140 + w * 14); s('Rs', 132 - w * 14); s('Lo', 30); s('Ro', 30); s('Le', 36); s('Re', 36); } },
  /** Maqueiro: braços estendidos segurando os varais. */
  'cs-bearer': { stride: 0.85, fn(s) { s('Ls', 4); s('Rs', 4); s('Lo', 9); s('Ro', 9); s('Le', 5); s('Re', 5); s('sp', 5); s('hp', -4); } },
  /** Trocando a placa do placar: os dois braços lá em cima. */
  'cs-reach': { width: 0.1, fn(s, t, a) { const w = S0(t * 3.4 + a.ph); s('Ls', 164 + w * 5); s('Rs', 158 - w * 8); s('Lo', 12); s('Ro', 12); s('Le', 10); s('Re', 14 + w * 8); s('sp', -6); s('hp', -26); s('py', 0.0); } },
};
for (const k in POSES) if (!STANCES[k]) STANCES[k] = POSES[k];
export const CS_POSES = Object.keys(POSES);
