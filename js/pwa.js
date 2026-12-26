// Jogo instalável e sem internet, só quando ele roda no próprio site. Dentro do Claude (window.claude ou qualquer iframe)
// nada daqui acontece: nem manifesto, nem service worker, nem cartão em Ajustes. A parte de rede e cache está em sw.js.
import { h, icon, toast, openSheet } from './ui/kit.js';

// tools/pack.mjs grava as duas; o VERSION daqui e o do sw.js saem sempre iguais no mesmo pacote
const VERSION = "5daf5ac679";
const BUILT = "26/12/2026, 11:39";

// A prévia servida direto do repositório ainda não tem pacote.
// Ao empacotar, prevalece sempre a hora do pacote que o navegador carregou.
const PREVIEW = '26/12/2026, 11:39';
export const versionLabel = () => BUILT ? `Versão ${VERSION}` : 'Versão de teste';
export const versionTime = () => `${BUILT || PREVIEW} (Brasília)`;

/** A versão que está rodando, para o medidor (js/ui/medidor.js). */
export const buildName = () => (BUILT ? `${VERSION} de ${BUILT}` : VERSION);

const ROOT = new URL('../', import.meta.url);      // a pasta do jogo: raiz do domínio, /legacyfc/ ou onde for
const THEME = '#17333a';
const CHECK_EVERY = 10 * 60 * 1000;      // ms entre procuras por versão nova, para quem deixa o jogo aberto por dias
const TABS = ['club', 'squad', 'match', 'league', 'market'].map((id) => `js/ui/screens/${id}.js`);

let active = false;
let registration = null;
let invite = null;           // convite de instalação guardado do navegador
let fresh = null;            // função que aplica a versão nova, quando há uma esperando
let ready = false;           // já abre sem internet?
let leaving = false;
let beforeReload = () => {};
const watchers = new Set();
const changed = () => watchers.forEach((paint) => paint());

/** Página de topo, fora do Claude, em https ou localhost. O 127.0.0.1 dos testes (tools/*.py) fica de fora de propósito. */
function allowed() {
  try {
    if (window.claude || window.top !== window.self) return false;
  } catch { return false; }
  return location.protocol === 'https:' || location.hostname === 'localhost';
}
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** Liga tudo. onReload roda logo antes de recarregar para a versão nova (guarda o jogo). */
export function startPwa({ onReload } = {}) {
  if (active || !allowed()) return;
  active = true;
  if (onReload) beforeReload = onReload;
  dressHead();
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; changed(); });
  addEventListener('appinstalled', () => { invite = null; changed(); toast('Jogo instalado. O ícone está na tela inicial.', 'good'); });
  if (installed()) navigator.storage?.persist?.().catch(() => {});      // pede para o navegador não apagar o save por falta de espaço
  if (!('serviceWorker' in navigator)) return;
  // espera a página terminar: o jogo tem preferência na rede
  if (document.readyState === 'complete') register(); else addEventListener('load', register, { once: true });
}

function dressHead() {
  const put = (tag, attrs) => document.head.append(h(tag, attrs));
  const at = (path) => new URL(path, ROOT).href;
  put('link', { rel: 'manifest', href: at('manifest.webmanifest') });
  put('link', { rel: 'icon', type: 'image/png', sizes: '192x192', href: at('icons/icon-192.png') });
  put('link', { rel: 'icon', type: 'image/svg+xml', sizes: 'any', href: at('icons/favicon.svg') });
  put('link', { rel: 'apple-touch-icon', href: at('icons/apple-touch-icon.png') });
  put('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  put('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  put('meta', { name: 'apple-mobile-web-app-title', content: 'Legacy FC' });
  put('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' });
  const theme = document.querySelector('meta[name="theme-color"]');
  if (theme) theme.content = THEME; else put('meta', { name: 'theme-color', content: THEME });
  document.head.append(h('style', null, NOTICE_CSS));
}

// ---------- service worker ----------
async function register() {
  const sw = navigator.serviceWorker;
  try {
    registration = await sw.register(new URL('sw.js', ROOT).href, { scope: ROOT.href, updateViaCache: 'none' });
  } catch (err) { console.info('Sem modo offline:', err && err.message); return; }

  // a versão nova pode já estar esperando, estar a caminho (o navegador procura ao abrir a página) ou aparecer depois
  const follow = (worker) => { if (worker) worker.addEventListener('statechange', () => { if (worker.state === 'installed' && registration.active) offer(worker); }); };
  if (registration.waiting) offer(registration.waiting);
  follow(registration.installing);
  registration.addEventListener('updatefound', () => follow(registration.installing));
  sw.addEventListener('controllerchange', async () => {
    if (leaving) { reload(); return; }
    // outra aba aceitou a atualização: esta segue jogando, mas é avisada
    const now = await ask(sw.controller);
    if (now && now.version !== VERSION) announce(reload);
    refresh();
  });

  if (registration.active) registration.update().catch(() => {});      // o navegador também procura, mas quando quer
  let last = Date.now();
  const look = () => {
    if (document.hidden || Date.now() - last < CHECK_EVERY) return;
    last = Date.now();
    registration.update().catch(() => {});      // sem rede: tenta na próxima
  };
  document.addEventListener('visibilitychange', look);
  addEventListener('online', look);
  setInterval(look, CHECK_EVERY);

  await sw.ready;
  await warmUp();
  refresh();
}

/**
 * Depois da abertura do jogo, com a rede livre. Busca as telas que só carregariam quando abertas, para uma publicação no meio
 * do jogo não misturar versões, e manda guardar o que a página baixou antes do service worker (primeira visita).
 */
async function warmUp() {
  await new Promise((r) => setTimeout(r, 2500));
  const info = await ask(registration.active);
  for (const path of (info && info.screens) || TABS) { try { await import(new URL(path, ROOT).href); } catch { /* tela que não existe nesta versão */ } }
  const urls = [...new Set(performance.getEntriesByType('resource').map((r) => r.name))];
  const { active: worker } = registration;
  if (worker) worker.postMessage({ type: 'guardar', urls: [location.origin + location.pathname, ...urls] });
}

/** Pergunta ao service worker a versão dele e se o jogo já abre sem internet. Sem resposta, null. */
function ask(worker) {
  if (!worker) return Promise.resolve(null);
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => { done(e.data); port1.close(); };
    setTimeout(() => done(null), 5000);
    worker.postMessage({ type: 'estado' }, [port2]);
  });
}

async function refresh(tries = 8) {
  const now = await ask(registration.active);
  if (now && now.ready) { ready = true; changed(); return; }
  if (tries) setTimeout(refresh, 4000, tries - 1);
}

/** Versão nova baixada e esperando. Se a página já veio da rede nessa versão, troca em silêncio; senão, o jogador decide. */
async function offer(worker) {
  const next = await ask(worker);
  if (next && next.version === VERSION) { worker.postMessage({ type: 'assumir' }); return; }
  announce(() => {
    leaving = true;
    worker.postMessage({ type: 'assumir' });
    setTimeout(reload, 4000);      // se a troca não for avisada, recarrega assim mesmo: a página vem da rede
  });
}

let gone = false;
function reload() {
  if (gone) return;
  gone = true;
  try { beforeReload(); } catch (err) { console.error(err); }
  location.reload();
}

// ---------- aviso de versão nova ----------
const NOTICE_CSS = `
.novaver { position: fixed; z-index: 55; top: calc(var(--safe-t) + var(--m) + var(--hud-h) + 10px); left: 0; right: 0; width: max-content; max-width: calc(100% - 24px); margin: 0 auto;
  display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 12px; border-radius: 30px; font-weight: 600; line-height: 1.25; animation: toast-in .5s var(--spring); }
body:has(.intro) .novaver { top: calc(var(--safe-t) + var(--m)); }
body:has(.is-immersive) .novaver { display: none; }
[data-split='lado'] .novaver { right: calc(var(--col) + var(--gut)); }`;

function announce(apply) {
  fresh = () => { fresh = null; document.querySelector('.novaver')?.remove(); changed(); toast('Atualizando o jogo.', 'info'); apply(); };
  document.querySelector('.novaver')?.remove();
  const box = h('div', { class: 'novaver glass glass--strong', role: 'status' },
    h('span', null, 'Nova versão disponível'),
    h('button', { class: 'btn btn--sm btn--primary', type: 'button', id: 'pwa-update', onClick: () => fresh && fresh() }, 'Atualizar'),
    h('button', { class: 'btn btn--icon btn--ghost', type: 'button', 'aria-label': 'Agora não', onClick: () => box.remove() }, icon('x', 18)));
  document.body.append(box);
  changed();
}

// ---------- Ajustes ----------
const agent = navigator.userAgent;
/** Onde fica "Adicionar à tela inicial" em cada navegador, quando ele não oferece o convite. */
function steps() {
  if (/iPhone|iPad/.test(agent)) return ['Toque em Compartilhar.', 'Escolha Adicionar à Tela de Início.', 'Confirme em Adicionar.'];
  if (/SamsungBrowser/.test(agent)) return ['Abra o menu do navegador, no canto de baixo.', 'Toque em Adicionar página a.', 'Escolha Tela inicial.'];
  if (/Android/.test(agent)) return ['Abra o menu do navegador, nos três pontinhos.', 'Toque em Adicionar à tela inicial.', 'Confirme em Instalar.'];
  return ['Procure o ícone de instalar no fim da barra de endereço.', 'Se não houver, abra o menu do navegador e procure Instalar.'];
}

async function install() {
  if (invite) {
    const asked = invite;
    invite = null;      // o navegador só deixa usar uma vez
    asked.prompt();
    await asked.userChoice.catch(() => null);
    changed();
    return;
  }
  openSheet({
    title: 'Instalar o jogo',
    content: h('div', { class: 'stack' },
      h('div', { class: 'card card--flush' }, steps().map((text, i) => h('div', { class: 'row' },
        h('span', { class: 'tile tile--sm', style: { '--tile': '#0b7a80' } }, h('strong', { class: 'num' }, i + 1)), h('span', { class: 'row__main' }, text)))),
      h('p', { class: 'muted' }, 'Se o jogo já está instalado, abra pelo ícone na tela inicial.')),
    actions: [{ label: 'Entendi', kind: 'primary' }],
  });
}

/** Cartão "Instalar o jogo" dos Ajustes. Dentro do Claude devolve null e nada aparece. */
export function installCard() {
  if (!active) return null;
  const card = h('div', { class: 'card card--flush', id: 'pwa-card' });
  const row = (color, ic, title, sub, end, tap) => h(tap ? 'button' : 'div', { class: ['row', tap && 'row--tap'], type: tap && 'button', id: tap && 'pwa-install', onClick: tap },
    h('span', { class: 'tile', style: { '--tile': color } }, icon(ic)),
    h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, title), h('span', { class: 'row__sub' }, sub)), end && h('span', { class: 'row__end' }, end));
  function paint() {
    if (card.dataset.shown && !card.isConnected) { watchers.delete(paint); return; }
    if (card.isConnected) card.dataset.shown = '1';
    card.replaceChildren(...[
      !installed() && row('#0b7a80', 'download', 'Instalar o jogo', 'Ícone na tela inicial, tela cheia e sem depender de internet', icon('chevron-right', 18), install),
      fresh
        ? row('#2f86d6', 'refresh-cw', 'Nova versão disponível', 'Seu progresso continua igual', h('button', { class: 'btn btn--sm btn--primary', type: 'button', onClick: () => fresh && fresh() }, 'Atualizar'))
        : 'serviceWorker' in navigator && row(ready ? '#1fae4b' : '#7a8a94', ready ? 'circle-check' : 'loader-circle', ready ? 'Pronto para jogar sem internet' : 'Preparando para jogar sem internet', ready ? 'Jogue mesmo sem conexão' : 'Baixando os arquivos do jogo'),
    ].filter(Boolean));
  }
  paint();
  watchers.add(paint);
  return card;
}
