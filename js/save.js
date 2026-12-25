// Save do jogo: grava no aparelho (localStorage) na hora e, quando a pagina roda como artefato
// do Claude com o recurso `db`, tambem na nuvem, numa pasta privada de quem esta jogando.
// Nada aqui pode quebrar o jogo: toda falha vira "so no aparelho".

const KEY = 'legacyfc.save.v1';
const CLOUD_DELAY = 2500; // ms de espera antes de mandar para a nuvem
const CLOUD_TIMEOUT = 8000;

let status = 'local';
const listeners = new Set();
let cloudDoc = null; // promessa do documento na nuvem, ou null se indisponivel
let cloudRead = false; // so escrevemos na nuvem depois de uma leitura ter respondido
let pending = null; // ultimo pacote esperando envio
let timer = 0;
let writing = false;

function setStatus(s) {
  if (s === status) return;
  status = s;
  listeners.forEach((cb) => {
    try { cb(s); } catch { /* ouvinte com erro nao derruba o save */ }
  });
}

function pack(state) {
  return { v: 1, savedAt: Date.now(), json: JSON.stringify(state) };
}

function unpack(p) {
  if (!p || typeof p.json !== 'string') return null;
  try {
    const state = JSON.parse(p.json);
    if (!state || typeof state !== 'object' || !state.club) return null;
    return { state, savedAt: Number(p.savedAt) || 0 };
  } catch {
    return null;
  }
}

function timeout(ms) {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

async function openCloud() {
  try {
    const use = window.claude && window.claude.use;
    if (typeof use !== 'function') return null;
    const [db, user] = await Promise.all([use('db'), use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    if (!id) return null;
    return db.doc('data/users/' + id + '/save');
  } catch {
    return null;
  }
}

function cloud() {
  if (!cloudDoc) cloudDoc = Promise.race([openCloud(), timeout(CLOUD_TIMEOUT)]);
  return cloudDoc;
}

async function flush() {
  if (writing || !pending) return;
  const doc = await cloud();
  if (!doc || !cloudRead) { pending = null; setStatus('local'); return; }
  writing = true;
  const p = pending;
  pending = null;
  setStatus('syncing');
  try {
    await doc.set(p);
    setStatus('cloud');
  } catch {
    setStatus('local');
  }
  writing = false;
  if (pending) flush();
}

export const save = {
  /** Save do aparelho, ou null. */
  load() {
    try {
      return unpack(JSON.parse(localStorage.getItem(KEY)));
    } catch {
      return null;
    }
  },

  /** Grava no aparelho agora e agenda o envio para a nuvem. */
  write(state) {
    let p;
    try { p = pack(state); } catch { return; }
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* sem armazenamento: segue so em memoria */ }
    pending = p;
    clearTimeout(timer);
    timer = setTimeout(flush, CLOUD_DELAY);
  },

  reset() {
    try { localStorage.removeItem(KEY); } catch { /* nada a limpar */ }
    pending = null;
    clearTimeout(timer);
  },

  /** Save mais recente da nuvem, ou null se nao houver, nao der ou demorar demais. */
  async cloudLatest() {
    const doc = await cloud();
    if (!doc) return null;
    try {
      const snap = await Promise.race([doc.get(), timeout(CLOUD_TIMEOUT)]);
      if (!snap) return null;
      const fromCache = !!(snap.metadata && snap.metadata.fromCache);
      if (!fromCache) { cloudRead = true; setStatus('cloud'); }
      if (!snap.exists) return null;
      return unpack(snap.data());
    } catch {
      return null;
    }
  },

  onStatus(cb) {
    listeners.add(cb);
    try { cb(status); } catch { /* idem */ }
    return () => listeners.delete(cb);
  },

  /** Republicar a pagina recarrega quem esta com ela aberta: guarda o estado em memoria para voltar igual. */
  registerHot(getState) {
    try {
      const hot = window.claude && window.claude.hot;
      if (hot && hot.snapshot) hot.snapshot(() => ({ state: getState() || null }));
    } catch { /* sem recarga a quente */ }
  },

  /** Inicia o jogo: start({ state }) se houver estado de antes de uma republicacao, senao start({}). */
  boot(start) {
    const hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready((data) => start(data || {}));
    else start((hot && hot.data) || {});
  },
};
