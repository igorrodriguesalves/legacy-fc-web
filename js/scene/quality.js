// Qualidade gráfica (contrato, seção 21). Um objeto só: a cena e as frentes de detalhe leem daqui, a interface escolhe.
//   quality.level    'alta' | 'media' | 'baixa' em vigor     quality.pref  o que o jogador escolheu ('auto' ou um nível)
//   quality.near     0..1 detalhe de perto                   quality.crowd  0..1 riqueza da torcida (não é a lotação: essa é da simulação)
//   quality.shadows  lado do mapa de sombra em px            quality.ratio  teto de pixels de desenho por px de CSS
//   quality.msaa     suavização de serrilhado (só vale ao abrir o jogo)
const KEY = 'legacyfc.grafico.v1';
export const LEVELS = ['auto', 'alta', 'media', 'baixa'];
const SET = {
  alta: { near: 1, crowd: 1, shadows: 4096, ratio: 2, sharpen: 1.5, msaa: true },
  media: { near: 1, crowd: 0.8, shadows: 2048, ratio: 2, sharpen: 1, msaa: true },
  baixa: { near: 0, crowd: 0.5, shadows: 1024, ratio: 1, sharpen: 1, msaa: false },
};
const PIXELS = 9e6;      // teto de pixels por quadro: monitor 4K não desenha mais que isto
const listeners = new Set();

export const quality = { pref: 'auto', level: 'media', ...SET.media };

function use(level) {
  if (!SET[level]) return;
  const same = quality.level === level;
  Object.assign(quality, SET[level], { level });
  if (!same) for (const fn of [...listeners]) try { fn(quality); } catch (err) { console.error(err); }
}
/** Escolha do jogador, guardada no aparelho. 'auto' recomeça do meio e se ajusta sozinha. */
export function setQuality(pref) {
  if (!LEVELS.includes(pref)) return;
  quality.pref = pref;
  try { localStorage.setItem(KEY, JSON.stringify({ level: pref })); } catch { /* ok */ }
  const old = quality.level;
  use(pref === 'auto' ? 'media' : pref);
  if (old === quality.level) for (const fn of [...listeners]) try { fn(quality); } catch (err) { console.error(err); }
}
/** Só no automático: a cena sobe ou desce o nível conforme o tempo de quadro. */
export function autoLevel(level) { if (quality.pref === 'auto') use(level); }
/** Avisa quando o nível ou a escolha muda. Devolve quem cancela. */
export function onQuality(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Computador com folga aparente: só aí o automático tenta a qualidade alta. */
export const strong = () => { try { return matchMedia('(hover: hover) and (pointer: fine)').matches && (navigator.hardwareConcurrency || 4) >= 6; } catch { return false; } };
/** Pixels de desenho por px de CSS numa tela de w × h. */
export function drawRatio(w, h) {
  const dpr = window.devicePixelRatio || 1, want = Math.min(quality.ratio, Math.max(dpr, Math.min(quality.sharpen, strong() ? 2 : 1)));
  return Math.min(want, Math.sqrt(PIXELS / Math.max(1, w * h)));
}

try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && LEVELS.includes(s.level)) quality.pref = s.level; } catch { /* sem armazenamento: automático */ }
if (quality.pref !== 'auto') use(quality.pref);
