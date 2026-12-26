// A conversa na sala do treinador e a preleção no vestiário. Lê só o que a folha já mostra (data-state e o cartão do resultado),
// sem gancho na tela: se a folha mudar de forma, aqui fica quieto e nada quebra.
const STATES = '.tk-stage, .tk-room';

/** layer: a folha aberta. api.talk(passo, onde, tom). Devolve quem desliga. */
export function hearTalk(layer, api) {
  const where = () => (layer.querySelector('.tk-room') ? 'dressing' : 'office');
  api.talk?.('open', where());
  const eyes = new MutationObserver((list) => {
    for (const { target, oldValue } of list) {
      const now = target.dataset?.state;
      if (!target.matches?.(STATES) || !now || now === oldValue || now === 'idle') continue;
      const card = layer.querySelector('.tk-after'), tone = now === 'glad' || card?.classList.contains('is-up') ? 'good' : now === 'hurt' || card?.classList.contains('is-down') ? 'bad' : 'same';
      api.talk?.(now === 'think' || now === 'hear' ? 'say' : 'answer', where(), tone);
    }
  });
  eyes.observe(layer, { subtree: true, attributes: true, attributeFilter: ['data-state'], attributeOldValue: true });
  return () => { eyes.disconnect(); api.talk?.('close', where()); };
}
