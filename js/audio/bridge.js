// Ponte entre o som e a cena: o ritmo da bateria vai para os ritmistas, e a qualidade gráfica vem para a mesa.
const EVERY = 200;            // ms entre dois avisos de ritmo

/** Liga uma vez. beat(): relógio da bateria ou null. view(1 a 3): altura da câmera. quality(nível): 'alta' | 'media' | 'baixa'. Devolve quem desliga. */
export function bridge(scene, { beat, quality, view }) {
  let seen = 0, on = false, off = null, dead = false;
  const timer = setInterval(() => {
    if (!scene || document.hidden) return;
    const b = beat(), kind = scene.match?.tv?.kind;
    // nível da câmera lido da própria transmissão; a cena também pode dizer com o cue { type: 'view', level }
    // A bateria pode parar no gol, no pênalti e com portões fechados.
    if (!scene.match?.active || kind === undefined) seen = 0;
    else {
      const l = kind === 'shot' || kind === 'replay' ? 3 : (scene.match.tv.level2 || 0) > (seen === 2 ? 0.3 : 0.5) ? 2 : 1; if (l !== seen) { seen = l; view(l); }
    }
    if (!b && !on) return;                 // fora da partida não há nada a dizer
    on = !!b;
    try { scene.setBeat?.(b); } catch { /* a cena segue no próprio ritmo */ }
  }, EVERY);
  import('../scene/quality.js').then((q) => { if (dead) return; quality(q.quality.level); off = q.onQuality(({ level }) => quality(level)); }).catch(() => {});
  return () => { dead = true; clearInterval(timer); if (off) off(); };
}
