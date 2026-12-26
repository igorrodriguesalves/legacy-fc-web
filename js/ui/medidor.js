// Medidor de desempenho para o dono do jogo mandar os números do aparelho (docs/DESEMPENHO.md).
// Abre com ?medidor=1 no endereço ou com um toque longo na engrenagem. Só é baixado quando pedido: fora disso, custo zero.
// Junta os números por lugar (aba, partida no estádio tal, ritmo) enquanto se joga; "Copiar números" põe tudo na área de transferência.
import { h, icon, openSheet, openSheetCount } from './kit.js';
import { quality, sharp, onSharpness } from '../scene/quality.js';
import { buildName } from '../pwa.js';

const CSS = `
.medidor { position: fixed; z-index: 96; left: 8px; top: calc(env(safe-area-inset-top, 0px) + 70px); width: min(262px, calc(100vw - 16px)); padding: 0 10px 8px; border-radius: 14px; background: rgba(8, 14, 18, .9); color: #fff; font: 600 12px/1.5 system-ui, sans-serif; font-variant-numeric: tabular-nums; box-shadow: 0 0 0 1px rgba(255, 255, 255, .18); contain: layout paint style; user-select: none; -webkit-user-select: none; }
.medidor__top { display: flex; align-items: center; gap: 6px; margin: 0 -10px; padding: 0 2px 0 10px; touch-action: none; cursor: grab; }
.medidor__top b { flex: 1; font-size: 15px; } .medidor__top b.is-bad { color: #ff9f45; }
.medidor button { display: grid; place-items: center; min-width: 40px; height: 40px; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.medidor dl { display: grid; grid-template-columns: auto 1fr; gap: 0 8px; margin: 0 0 8px; } .medidor dt { opacity: .68; font-weight: 500; } .medidor dd { margin: 0; text-align: right; white-space: nowrap; }
.medidor .medidor__copy { display: flex; justify-content: center; gap: 7px; align-items: center; width: 100%; border-radius: 10px; background: #1f7fd1; font-size: 13px; }
.medidor.is-min { width: auto; padding-bottom: 0; } .medidor.is-min dl, .medidor.is-min .medidor__copy { display: none; }`;
const LUGAR = { club: 'Clube', squad: 'Elenco', match: 'Jogo', league: 'Liga', market: 'Mercado' }, NIVEL = { alta: 'alta', media: 'média', baixa: 'baixa' };
const nf = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d }) : '-');

/** Contagem de tempos em degraus de 0,5 ms até 200 ms: dá a mediana e os piores sem guardar quadro por quadro. */
class Tempos {
  constructor() { this.b = new Uint32Array(401); this.n = 0; this.sum = 0; this.max = 0; }
  add(ms) { this.b[Math.max(0, Math.min(400, Math.round(ms * 2)))]++; this.n++; this.sum += ms; if (ms > this.max) this.max = ms; }
  at(p) { if (!this.n) return NaN; let k = this.n * p; for (let i = 0; i < 401; i++) { k -= this.b[i]; if (k <= 0) return i / 2; } return 200; }
  clear() { this.b.fill(0); this.n = this.sum = this.max = 0; }
}
const novo = () => ({ t: 0, tela: new Tempos(), cena: 0, script: new Tempos(), gpu: new Tempos(), sombra: 0, calls: 0, tris: 0, ratio: [9, 0], toque: new Tempos(), travas: 0, trava: 0 });

/** Tempo de placa de vídeo por quadro, onde o navegador deixa medir (Chrome no Android costuma deixar). */
function relogioGpu(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return null;
  const livres = [], voo = []; let on = false;
  return {
    begin() { if (voo.length > 5) return; const q = livres.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); voo.push(q); on = true; },
    end() { if (on) { gl.endQuery(ext.TIME_ELAPSED_EXT); on = false; } },
    read(fn) { while (voo.length && !on && gl.getQueryParameter(voo[0], gl.QUERY_RESULT_AVAILABLE)) { const q = voo.shift(), ns = gl.getQueryParameter(q, gl.QUERY_RESULT); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) fn(ns / 1e6); livres.push(q); } },
    dispose() { for (const q of [...livres, ...voo]) gl.deleteQuery(q); },
  };
}

let aberto = null;
/** Abre o medidor. ready: a cena ou a promessa dela. */
export function openMeter(ready) { if (!aberto) aberto = criar(ready); return aberto; }
/** Abre ou fecha (toque longo na engrenagem). */
export function toggleMeter(ready) { if (aberto) aberto.close(); else openMeter(ready); }

function criar(ready) {
  const estilo = h('style', null, CSS), cel = {}, L = [['tela', 'Quadros/s'], ['quadro', 'Quadro'], ['gpu', 'Placa'], ['nitidez', 'Nitidez'], ['qualidade', 'Qualidade'], ['chamadas', 'Chamadas'], ['tris', 'Triângulos'], ['toque', 'Toque']];
  const titulo = h('b', null, '…'), min = h('button', { type: 'button', 'aria-label': 'Recolher ou abrir o medidor', onClick: () => el.classList.toggle('is-min') }, icon('chevrons-down-up', 17));
  const topo = h('div', { class: 'medidor__top' }, titulo, min, h('button', { type: 'button', 'aria-label': 'Fechar o medidor', onClick: () => close() }, icon('x', 17)));
  const copiar = h('button', { class: 'medidor__copy', type: 'button', id: 'medidor-copiar', onClick: copia }, 'Copiar números');
  const el = h('aside', { class: 'medidor', id: 'medidor', 'aria-label': 'Medidor de desempenho' }, topo, h('dl', null, L.map(([k, t]) => [h('dt', null, t), cel[k] = h('dd', null, '-')])), copiar);
  document.head.append(estilo); document.body.append(el);

  let scene = null, cenaEm = 0, gpu = null, raf = 0, last = 0, t0 = performance.now(), vivo = true;
  const lugares = new Map(), agora = novo(), trocas = [], hz = new Tempos();
  Promise.resolve(ready).then((s) => { if (!vivo) return; scene = s; cenaEm = performance.now(); s.setProbe?.(probe); });
  const info = () => { try { return scene?.info?.() || null; } catch { return null; } };
  function lugar(i) {
    const folha = openSheetCount() ? ' com folha' : '';
    if (i?.mode === 'match') { const m = scene.match, c = scene.skyInfo?.(); return `Partida, estádio ${m.level}, ${m.pace}x${c?.night > 0.5 ? ', noite' : ''}${c?.rain > 0.2 ? ', chuva' : ''}${folha}`; }
    return document.querySelector('.shell:not([hidden])') ? (LUGAR[document.documentElement.dataset.screen] || 'Clube') + folha : 'Título';
  }
  let onde = novo(), nome = '';
  function muda(i) { const k = lugar(i); if (k === nome) return; nome = k; onde = lugares.get(k) || novo(); lugares.set(k, onde); }
  const both = (fn) => { fn(agora); fn(onde); };

  // A cena entrega cada quadro: quanto custou o script, quanto custou a placa, e se a sombra foi refeita.
  const probe = {
    frame(draw, dt, renderer) {
      if (gpu === null) { try { gpu = relogioGpu(renderer.getContext()) || false; } catch { gpu = false; } }
      if (gpu) { gpu.read((ms) => both((o) => o.gpu.add(ms))); gpu.begin(); } const a = performance.now();
      try { draw(dt); } finally { const ms = performance.now() - a, r = renderer.info.render, c = r.calls, t = r.triangles; if (gpu) gpu.end(); both((o) => { o.script.add(ms); o.cena++; o.calls = Math.max(o.calls, c); o.tris = Math.max(o.tris, t); }); }
    },
    shadow() { both((o) => { o.sombra++; }); },
  };
  function quadro(t) { if (!vivo) return; raf = requestAnimationFrame(quadro); if (last && !document.hidden) { const ms = t - last; if (ms < 2000) { both((o) => { o.tela.add(ms); o.t += ms; }); hz.add(ms); } } last = t; }
  raf = requestAnimationFrame(quadro);

  // Toque: do dedo até a tela responder. Trava: tarefa de mais de 50 ms.
  const olhos = [], olha = (type, o, fn) => { try { const p = new PerformanceObserver((q) => q.getEntries().forEach(fn)); p.observe({ type, ...o }); olhos.push(p); } catch { /* navegador sem esta medida */ } };
  olha('event', { durationThreshold: 16 }, (e) => { if (e.interactionId) both((o) => o.toque.add(e.duration)); });
  olha('longtask', {}, (e) => both((o) => { o.travas++; o.trava = Math.max(o.trava, e.duration); }));
  const off = onSharpness(() => { const s = scene?.info?.()?.crisp; if (sharp.width) trocas.push(`${nf((performance.now() - t0) / 1000)} s, ${nome || 'abertura'}: ${sharp.width} × ${sharp.height} (${pct()}%)${s?.why ? ', ' + s.why : ''}, qualidade ${quality.ultra ? 'Ultra' : NIVEL[quality.level]}`); if (trocas.length > 24) trocas.shift(); });
  const pct = () => (sharp.full ? Math.round(sharp.ratio / sharp.full * 100) : 0);

  function pinta() {
    if (document.hidden) return; const i = info(); muda(i); const a = agora, fps = a.t ? a.tela.n / a.t * 1000 : 0;
    if (i) both((o) => { if (sharp.ratio) { o.ratio[0] = Math.min(o.ratio[0], sharp.ratio); o.ratio[1] = Math.max(o.ratio[1], sharp.ratio); } });
    titulo.textContent = `${nf(fps)} q/s`; titulo.className = fps && fps < 45 ? 'is-bad' : '';
    cel.tela.textContent = `${nf(fps)} tela, ${nf(a.t ? a.cena / a.t * 1000 : 0)} cena`; cel.quadro.textContent = `${nf(a.tela.at(0.5), 1)} ms, pior ${nf(a.tela.max)}`;
    cel.gpu.textContent = `${gpu ? nf(a.gpu.sum / a.gpu.n, 1) + ' ms' : 'sem medida'}, script ${nf(a.script.sum / a.script.n, 1)}`;
    cel.nitidez.textContent = sharp.width ? `${nf(sharp.ratio, 2)} de ${nf(sharp.full, 2)} (${pct()}%)` : '-'; cel.qualidade.textContent = `${quality.ultra ? 'Ultra' : NIVEL[quality.level]}${quality.pref === 'auto' ? ' (automática)' : ''}`;
    cel.chamadas.textContent = i ? `${nf(a.calls || i.calls)}, sombra ${nf(a.t ? a.sombra / a.t * 1000 : 0)}/s` : 'sem cena'; cel.tris.textContent = i ? nf(a.tris || i.tris) : '-';
    cel.toque.textContent = onde.toque.n ? `${nf(onde.toque.at(0.5))} ms, pior ${nf(onde.toque.max)}` : '-';
    for (const k of ['tela', 'script', 'gpu', 'toque']) a[k].clear(); Object.assign(a, { t: 0, cena: 0, sombra: 0, calls: 0, tris: 0, travas: 0, trava: 0 });
  }
  const relogio = setInterval(pinta, 1000);

  function texto() {
    const i = info(), nav = navigator, abre = performance.getEntriesByType('navigation')[0], R = performance.getEntriesByType('resource'), fcp = performance.getEntriesByName('first-contentful-paint')[0], mem = performance.memory;
    const linhas = [...lugares].filter(([, o]) => o.t > 1500).map(([k, o]) => [k, `${nf(o.t / 1000)} s`, `${nf(o.tela.n / o.t * 1000)} tela / ${nf(o.cena / o.t * 1000)} cena`, `${nf(o.tela.at(0.5), 1)} / ${nf(o.tela.at(0.95), 1)} / ${nf(o.tela.max)}`, `${nf(o.script.at(0.5), 1)} / ${nf(o.script.at(0.95), 1)}`,
      o.gpu.n ? `${nf(o.gpu.at(0.5), 1)} / ${nf(o.gpu.at(0.95), 1)}` : 'sem medida', `${nf(o.calls)} / ${nf(o.tris / 1000)} mil`, nf(o.sombra / o.t * 1000, 1), o.ratio[1] ? `${nf(o.ratio[0], 2)} a ${nf(o.ratio[1], 2)}` : '-', o.toque.n ? `${o.toque.n}: ${nf(o.toque.at(0.5))} / ${nf(o.toque.max)}` : '-', `${o.travas} (${nf(o.trava)})`].join(' | '));
    return [`LEGACY FC, medidor, ${new Date().toLocaleString('pt-BR')}, versão ${buildName()}`,
      `Aparelho: ${i?.crisp?.gpu || 'placa não informada'}; ${nav.hardwareConcurrency || '?'} núcleos; ${nav.deviceMemory || '?'} GB ou mais; janela ${innerWidth} × ${innerHeight}, densidade ${nf(devicePixelRatio, 2)}; quadro da tela ${nf(hz.at(0.5), 1)} ms`,
      `Navegador: ${nav.userAgent}`,
      `Nitidez: ${sharp.pref}, ${sharp.width} × ${sharp.height} (${pct()}%), classe ${sharp.cls || '-'}, ${sharp.samples} amostras; qualidade: ${quality.pref}, em ${quality.ultra ? 'Ultra' : NIVEL[quality.level]}`,
      `Abertura: primeira imagem ${nf(fcp?.startTime)} ms; página pronta ${nf(abre?.loadEventEnd)} ms; cena ${nf(cenaEm)} ms; ${R.length} arquivos, ${nf(R.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024)} KB pela rede`,
      `Memória: ${mem ? nf(mem.usedJSHeapSize / 1048576) + ' MB de script' : 'não informada'}; ${i ? `${nf(i.geos)} geometrias, ${nf(i.texs)} texturas, ${nf(i.progs)} programas` : 'sem cena'}`,
      '', 'Lugar | tempo | quadros por segundo | quadro ms típico / 95% / pior | script ms típico / 95% | placa ms típico / 95% | chamadas / triângulos | sombra por s | densidade | toques: ms típico / pior | travas (maior ms)', ...linhas, '', 'Mudanças do automático:', ...(trocas.length ? trocas : ['nenhuma'])].join('\n');
  }
  async function copia() {
    pinta(); const t = texto(); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { /* sem permissão: campo para copiar à mão */ }
    if (!ok) { const campo = h('textarea', { readonly: true, rows: 12, style: { width: '100%', font: '12px/1.4 monospace' } }, t); openSheet({ title: 'Números do aparelho', content: h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Toque no texto e copie.'), campo) }); campo.addEventListener('focus', () => campo.select()); try { campo.focus(); campo.select(); ok = document.execCommand('copy'); } catch { /* à mão */ } }
    if (ok) { copiar.textContent = 'Copiado'; setTimeout(() => { copiar.textContent = 'Copiar números'; }, 1800); }
  }

  // arrastar pelo topo
  let pega = null;
  topo.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; const r = el.getBoundingClientRect(); pega = [e.clientX - r.left, e.clientY - r.top]; topo.setPointerCapture(e.pointerId); });
  topo.addEventListener('pointermove', (e) => { if (!pega) return; el.style.left = Math.max(0, Math.min(innerWidth - 60, e.clientX - pega[0])) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 44, e.clientY - pega[1])) + 'px'; });
  for (const t of ['pointerup', 'pointercancel']) topo.addEventListener(t, () => { pega = null; });

  function close() { if (!vivo) return; vivo = false; aberto = null; clearInterval(relogio); cancelAnimationFrame(raf); off(); for (const p of olhos) p.disconnect(); try { scene?.setProbe?.(null); gpu && gpu.dispose(); } catch { /* cena já saiu */ } el.remove(); estilo.remove(); }
  pinta();
  return { el, close, texto };
}
