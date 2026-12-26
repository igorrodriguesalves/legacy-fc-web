// Service worker do Legacy FC: abre o jogo sem internet e nunca prende o jogador numa versão velha.
// Só é registrado por js/pwa.js, fora do Claude. Como funciona:
//   - Com conexão, página, módulos e CSS vêm sempre da rede (conferidos no servidor, sem confiar no cache do navegador).
//   - Sem conexão, a página inteira sai da cópia guardada: uma versão só, completa, nunca metade de cada.
//   - Cada versão tem o seu cache. A nova é baixada por inteiro antes de assumir (só o que mudou desce de novo) e, quando
//     assume, a antiga é apagada. Quem decide a hora é o jogador, pelo aviso "Nova versão disponível".
// tools/pack.mjs preenche as três constantes abaixo. Vazias (pasta servida sem empacotar), o jogo vai sendo guardado
// conforme é usado, e continua funcionando sem internet.
const VERSION = 'dev';
const FILES = {};      // caminho → resumo do conteúdo
const LIBS = [];       // bibliotecas da CDN, com a versão no endereço: não mudam nunca

const SCOPE = self.registration.scope;
const HOME = new URL(SCOPE).pathname;
const PREFIX = `legacyfc|${HOME}|`;      // o domínio pode ter outros sites: só mexemos no que é desta pasta
const APP = PREFIX + 'jogo|' + VERSION;
const LIB = PREFIX + 'libs';
const INDEX = SCOPE + '__indice';        // resumo de cada arquivo guardado; só existe em cópia completa
const CDN = 'https://cdn.jsdelivr.net/npm/';
const PACKED = Object.keys(FILES).length > 0;
const PAGE_WAIT = 4500, FILE_WAIT = 9000;      // ms de rede lenta antes de usar a cópia guardada

const offline = new Set();      // páginas abertas pela cópia guardada: o resto delas sai do mesmo lugar

// ---------- instalar: guarda a versão inteira ----------
self.addEventListener('install', (e) => e.waitUntil(storeAll()));

async function storeAll() {
  const cache = await caches.open(APP);
  const before = PACKED ? await olderCopies() : [];
  await each(PACKED ? Object.entries(FILES) : [['./', '']], async ([path, hash]) => {
    const url = new URL(path, SCOPE).href;
    if (PACKED && await cache.match(url)) return;      // instalação retomada de onde parou
    const same = before.find((c) => c.index[path] === hash);
    const res = (same && await same.cache.match(url)) || await download(url, hash);
    await cache.put(url, res);
  });
  // sem as bibliotecas o jogo ainda abre (sem a cena 3D ou sem ícones): falha aqui não impede a instalação
  const libs = await caches.open(LIB);
  await each(LIBS, async (url) => {
    try { if (!(await libs.match(url))) await keepLib(libs, url); } catch { /* entra no cache quando a página pedir */ }
  });
  if (PACKED) await cache.put(INDEX, new Response(JSON.stringify(FILES)));
}

/** Versões anteriores completas, para reaproveitar o que não mudou. */
async function olderCopies() {
  const out = [];
  for (const key of await caches.keys()) {
    if (!key.startsWith(PREFIX + 'jogo|') || key === APP) continue;
    const cache = await caches.open(key), index = await cache.match(INDEX);
    if (index) out.push({ cache, index: await index.json() });
  }
  return out;
}

/** Baixa um arquivo e confere o resumo. No meio de uma publicação a CDN pode entregar o antigo: tenta mais uma vez, sem cache. */
async function download(url, hash) {
  let res = await fetch(url, { cache: 'no-cache' });
  if (hash && res.ok && await digest(res.clone()) !== hash) {
    const again = await fetch(url + '?v=' + VERSION, { cache: 'reload' });
    if (again.ok) res = again;
  }
  if (!res.ok) throw new Error(`${res.status} em ${url}`);
  return new Response(res.body, { headers: res.headers });      // sem o endereço de origem, que pode ter vindo de um desvio
}

async function digest(res) {
  const sum = await crypto.subtle.digest('SHA-256', await res.arrayBuffer());
  return [...new Uint8Array(sum)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function keepLib(cache, url) {
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (res.ok) await cache.put(url, res.clone());
  return res;
}

/** Até 6 ao mesmo tempo, para não disputar a rede com o jogo aberto. */
async function each(list, work) {
  const queue = [...list];
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await work(queue.shift()); }));
}

// ---------- assumir: limpa o que ficou para trás ----------
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== APP && key !== LIB) await caches.delete(key);
  if (PACKED) {
    const libs = await caches.open(LIB);
    for (const { url } of await libs.keys()) if (!LIBS.includes(url)) await libs.delete(url);
  }
  await self.clients.claim();
})()));

// ---------- pedidos ----------
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.href.startsWith(CDN)) e.respondWith(lib(url.href));
  else if (!url.href.startsWith(SCOPE)) return;
  else if (request.mode === 'navigate') e.respondWith(page(e, url));
  else e.respondWith(file(e, url));
});

async function lib(url) {
  const cache = await caches.open(LIB);
  return (await cache.match(url, { ignoreVary: true })) || keepLib(cache, url);
}

async function page(e, url) {
  if (url.pathname !== HOME && url.pathname !== HOME + 'index.html') {
    return fetch(e.request).catch(() => Response.redirect(SCOPE));      // endereço perdido e sem rede: vai para o jogo
  }
  const saved = await stored('./');
  try {
    const res = await within(fetch(e.request, { cache: 'no-cache' }), saved && PAGE_WAIT);
    if (res.ok || res.type === 'opaqueredirect' || !saved) { keep(e, './', res); return res; }      // desvio: o site mudou de endereço
  } catch (err) { if (!saved) throw err; }
  if (e.resultingClientId) offline.add(e.resultingClientId);
  return saved;
}

async function file(e, url) {
  const path = url.pathname.slice(HOME.length);
  // som e ícones só mudam junto com a versão; numa página aberta sem rede, tudo sai da cópia
  if ((PACKED && /^(assets|icons)\//.test(path)) || offline.has(e.clientId)) {
    const saved = await stored(path);
    if (saved) return saved;
  }
  try {
    const res = await within(fetch(e.request, { cache: 'no-cache' }), FILE_WAIT);
    if (res.ok) { keep(e, path, res); return res; }
    return (await stored(path)) || res;
  } catch (err) {
    const saved = await stored(path);
    if (saved) return saved;
    throw err;
  }
}

const stored = async (path) => (await caches.open(APP)).match(new URL(path, SCOPE).href, { ignoreVary: true });

/** Sem empacotar não há lista de arquivos: guarda cada um quando passa. Empacotado, a cópia completa não é tocada. */
function keep(e, path, res) {
  if (PACKED || !res.ok || res.type !== 'basic' || res.redirected) return;
  const copy = res.clone();
  e.waitUntil(caches.open(APP).then((c) => c.put(new URL(path, SCOPE).href, copy)).catch(() => {}));
}

function within(promise, ms) {
  if (!ms) return promise;
  return Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('rede lenta demais')), ms))]);
}

// ---------- conversa com js/pwa.js ----------
self.addEventListener('message', (e) => {
  const { type, urls } = e.data || {};
  if (type === 'assumir') self.skipWaiting();
  if (type === 'estado' && e.ports[0]) e.waitUntil(state().then((s) => e.ports[0].postMessage(s)));
  if (type === 'guardar' && Array.isArray(urls)) e.waitUntil(remember(urls));
});

/** Versão deste service worker, se o jogo já abre sem internet e quais são as telas (null sem empacotar). */
async function state() {
  const cache = await caches.open(APP), libs = await caches.open(LIB);
  const ready = PACKED
    ? !!(await cache.match(INDEX)) && (await libs.keys()).length >= LIBS.length
    : (await cache.keys()).length > 20 && (await libs.keys()).length > 0;
  const screens = PACKED ? Object.keys(FILES).filter((path) => path.startsWith('js/ui/screens/')) : null;
  return { version: VERSION, ready, screens };
}

/** O que a página baixou antes de o service worker assumir (primeira visita). */
async function remember(urls) {
  const cache = await caches.open(APP), libs = await caches.open(LIB);
  await each(urls, async (raw) => {
    try {
      const url = new URL(raw);
      if (url.href.startsWith(CDN)) { if (!(await libs.match(url.href))) await keepLib(libs, url.href); return; }
      if (PACKED || !url.href.startsWith(SCOPE) || await cache.match(url.origin + url.pathname)) return;
      const res = await fetch(url.origin + url.pathname, { cache: 'no-cache' });
      if (res.ok && !res.redirected) await cache.put(url.origin + url.pathname, res);
    } catch { /* fica para a próxima visita */ }
  });
}
