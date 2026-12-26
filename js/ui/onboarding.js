// Tela de título e fundação do clube.
import { h, icon, clubBadge, applyClubColors, toast, duo } from './kit.js';
import { view, onLayout } from './layout.js';
import { openManual } from './screens/guide.js';

const PRIMARY = [
  ['Verde-água', '#0b7a80'], ['Vermelho', '#c62832'], ['Azul', '#1f5fd0'], ['Verde', '#14804a'], ['Laranja', '#e8701a'],
  ['Roxo', '#6b3fc4'], ['Vinho', '#7a1f3d'], ['Celeste', '#4fb3e8'], ['Amarelo', '#f0b91c'], ['Preto', '#1b2126'],
];
const SECONDARY = [
  ['Ouro', '#f2c14e'], ['Branco', '#ffffff'], ['Preto', '#15191d'], ['Vermelho', '#d8323c'], ['Azul-marinho', '#14305f'],
  ['Verde-limão', '#a6d839'], ['Rosa', '#f58ab0'], ['Celeste', '#8fd6f7'], ['Laranja', '#ff8a3c'], ['Prata', '#b9c4cc'],
];
const NAMES = ['Legacy FC', 'Atlético da Colina', 'União da Serra', 'Estrela do Vale', 'Ferroviário Mirante', 'Pedreira do Sino', 'Esporte Clube Aurora', 'Independente do Morro', 'Vila Bonança', 'Operário Boa Vista'];
const SKIP = new Set(['FC', 'EC', 'SC', 'AC', 'DE', 'DO', 'DA', 'DOS', 'DAS', 'E', 'CLUBE', 'ESPORTE']);

const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ');

/** Sigla de três letras a partir do nome. */
export function suggestShort(name) {
  const all = plain(name).split(/\s+/).filter(Boolean);
  const words = all.filter((w) => !SKIP.has(w));
  const w = words.length ? words : all;
  if (!w.length) return '';
  const raw = w.length >= 3 ? w[0][0] + w[1][0] + w[2][0] : w.length === 2 ? w[0].slice(0, 2) + w[1][0] : w[0];
  return (raw.replace(/[^A-Z]/g, '') + 'FCX').slice(0, 3);
}

function tooClose(a, b) {
  const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return Math.hypot(...A.map((v, i) => v - B[i])) < 70;
}

function when(ms) {
  if (!ms) return 'sem data';
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
}

export function createOnboarding({ ui, sim, save, sceneReady, play, onTrouble }) {
  let layer = null;
  let session = 0;
  let demo = null;
  const form = { name: '', short: '', shortTouched: false, primary: PRIMARY[0][1], secondary: SECONDARY[0][1] };

  /** Fundo: no título, o sonho pronto; na carta e na fundação, só o terreno. */
  function stage(dream) {
    try {
      demo = sim.newGame({ clubName: 'Legacy FC', shortName: 'LEG', colors: { primary: form.primary, secondary: form.secondary }, seed: 7 });
      if (dream) {
        const levels = { stadium: 3, pitch: 2, gym: 2, medical: 1, academy: 2, store: 1, office: 2 };
        for (const id of Object.keys(levels)) if (demo.buildings[id]) demo.buildings[id].level = levels[id];
      }
    } catch (err) { console.error(err); demo = null; }
    paint();
  }
  function paint() {
    applyClubColors(form);
    if (!demo) return;
    demo.club.colors = { primary: form.primary, secondary: form.secondary };
    const mine = demo.teams.find((t) => t.isPlayer);
    if (mine) mine.colors = { ...demo.club.colors };
    const my = session;
    sceneReady.then((scene) => {
      if (my !== session || !layer) return;
      scene.setMode('club');
      scene.focus(null);
      scene.sync(demo);
      frameScene(scene);
    }).catch(() => {});
  }
  function frameScene(scene) {
    if (!layer) return;
    const card = layer.querySelector('.intro__card');
    const brand = layer.querySelector('.intro__brand');
    const W = layer.clientWidth, H = layer.clientHeight, top = brand ? brand.offsetTop + brand.offsetHeight : 8;
    if (view.split === 'lado') {
      // o cartão ocupa um lado; a maquete fica com o outro (com vinco, embaixo do nome do jogo)
      const right = card && card.offsetLeft > W / 3;
      scene.setInsets({ top: view.fold ? top : 0, right: right ? W - card.offsetLeft : 0, bottom: 0, left: card && !right ? card.offsetLeft + card.offsetWidth : 0 });
      return;
    }
    const bottom = card ? Math.min(H * 0.72, H - card.offsetTop) : 0;
    scene.setInsets({ top: Math.min(top, (H - bottom) * 0.55), right: 0, bottom, left: 0 });
  }
  onLayout(() => { if (layer) sceneReady.then(frameScene); });

  function show(...nodes) {
    if (layer) layer.remove();
    session++;
    layer = h('div', { class: 'intro' }, nodes);
    ui.append(layer);
  }

  let busy = false;
  async function launch(state, button) {
    if (busy) return;
    busy = true;
    if (button) button.disabled = true;
    try { await play(state); } catch (err) {
      console.error(err);
      toast('Não deu para abrir esse jogo. Tente de novo.', 'bad');
      if (button) button.disabled = false;
    } finally { busy = false; }
  }

  // ---------- título ----------
  function saveCard(entry, { id, label, iconName, note }) {
    const { club, season } = entry.state;
    const sub = `${sim.DIVISIONS[season.division].name}, ${season.over ? 'temporada encerrada' : 'rodada ' + Math.min(season.round + 1, season.totalRounds) + ' de ' + season.totalRounds}`;
    return h('button', { class: 'card card--tint savecard', type: 'button', id, onClick: (e) => launch(entry.state, e.currentTarget) },
      clubBadge({ ...club, isPlayer: true }, 44),
      h('span', { class: 'row__main' }, h('span', { class: 'row__title' }, label + ' ' + club.name), h('span', { class: 'row__sub' }, sub), note && h('span', { class: 'row__sub' }, note)),
      icon(iconName, 22));
  }
  function read(entry) {
    if (!entry) return null;
    return save.usable(sim, entry);
  }

  function title() {
    const found = save.inspect(sim), local = found && found.ok ? found : null;
    if (found && !found.ok && onTrouble) { onTrouble(found); return; }      // há save, mas não abre: tela de recuperação
    if (local) { form.primary = local.state.club.colors.primary; form.secondary = local.state.club.colors.secondary; }
    const saves = h('div', { class: 'stack', hidden: !local }, local && saveCard(local, { id: 'btn-continue', label: 'Continuar', iconName: 'play', note: 'Salvo em ' + when(local.savedAt) }));
    show(
      h('div', { class: 'intro__brand' }, h('h1', { class: 'wordmark', 'aria-label': 'Legacy FC' }, h('span', { 'aria-hidden': 'true' }, 'Legacy'), h('span', { class: 'fc', 'aria-hidden': 'true' }, 'FC'))),
      h('div', { class: 'intro__card glass glass--strong' },
        h('div', { class: 'intro__scroll stack' },
          h('p', { class: 'intro__lead' }, 'Seu pai deixou o terreno. O clube é por sua conta.'), saves),
        h('div', { class: 'intro__foot' },
          h('button', { class: 'btn', type: 'button', id: 'btn-manual', onClick: () => openManual({ sim }) }, icon('book-open', 19), 'Manual'),
          h('button', { class: ['btn btn--block', !local && 'btn--primary'], type: 'button', id: 'btn-new', onClick: () => open('letter') }, icon('flag', 19), 'Novo jogo'))));
    stage(true);
    const my = session;
    Promise.resolve(save.cloudLatest()).then((c) => {
      if (my !== session || !save.cloudDiffers(c, local)) return;
      const cloud = read(c);
      if (!cloud) return;
      saves.hidden = false;
      saves.prepend(saveCard(cloud, { id: 'btn-cloud', label: 'Carregar da nuvem:', iconName: 'cloud-download', note: 'Salvo em ' + when(cloud.savedAt) }));
      paint();
    }).catch(() => {});
  }

  // ---------- carta ----------
  function letter() {
    show(h('div', { class: 'intro__card glass glass--strong' },
      h('div', { class: 'intro__scroll' },
        h('div', { class: 'letter' },
          h('span', { class: 'letter__number', 'aria-hidden': 'true' }, '10'),
          h('p', null, 'Se você está lendo isto, o terreno atrás da linha do trem agora é seu.'),
          h('p', null, 'Joguei em estádio cheio, levantei taça, e mesmo assim foi nesse chão de terra que eu mais gostei de bater bola. Guardei um dinheiro todo ano pensando nele. Não é muito, mas dá para começar.'),
          h('p', null, 'Faz um clube aí. Um de verdade, que o bairro chame de nosso.'),
          h('p', { class: 'letter__sign' }, 'Seu pai'))),
      h('div', { class: 'intro__foot' },
        h('button', { class: 'btn btn--ghost', type: 'button', id: 'btn-back', onClick: () => open('title') }, 'Voltar'),
        h('button', { class: 'btn btn--primary', type: 'button', id: 'btn-letter-next', onClick: () => open('found') }, 'Aceitar o terreno'))));
    stage(false);
  }

  // ---------- fundação ----------
  function found() {
    const crest = h('div', { class: 'crest-row' });
    const nameErr = h('div', { class: 'field__error', id: 'err-name', role: 'alert' });
    const shortErr = h('div', { class: 'field__error', id: 'err-short', role: 'alert' });
    const colorErr = h('div', { class: 'field__error', id: 'err-color', role: 'alert' });
    const nameIn = h('input', { class: 'input', id: 'club-name', type: 'text', maxlength: 24, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', placeholder: 'Ex.: União da Serra', value: form.name, 'aria-describedby': 'err-name', onInput: () => { form.name = nameIn.value; suggest(); setErr(nameErr, nameIn, ''); drawCrest(); } });
    const shortIn = h('input', { class: 'input', id: 'club-short', type: 'text', maxlength: 3, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: form.short, 'aria-describedby': 'err-short', onInput: () => {
      form.short = plain(shortIn.value).replace(/[^A-Z]/g, '');
      if (shortIn.value.toUpperCase() !== form.short) shortIn.value = form.short;
      form.shortTouched = !!form.short;
      setErr(shortErr, shortIn, ''); drawCrest();
    } });

    function suggest() {
      if (form.shortTouched) return;
      form.short = suggestShort(form.name);
      shortIn.value = form.short;
      setErr(shortErr, shortIn, '');
    }
    function setErr(box, input, text) {
      box.replaceChildren(...(text ? [icon('circle-alert', 15), text] : []));
      if (input) { if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
    }
    function drawCrest() {
      crest.replaceChildren(
        clubBadge({ name: form.name, short: form.short || '?', colors: form, isPlayer: true }, 76),
        h('div', { class: 'crest-row__name' }, form.name.trim() || 'Seu clube'));
    }
    function swatches(list, key) {
      const box = h('div', { class: 'swatches' });
      box.append(...list.map(([label, c], i) => h('button', {
        class: 'swatch', type: 'button', id: `color-${key}-${i}`, 'aria-label': label, 'aria-pressed': form[key] === c, style: { '--c': c },
        onClick: (e) => {
          form[key] = c;
          for (const b of box.children) b.setAttribute('aria-pressed', b === e.currentTarget);
          checkColors(); drawCrest(); paint();
        },
      })));
      return box;
    }
    function checkColors() {
      const bad = tooClose(form.primary, form.secondary);
      setErr(colorErr, null, bad ? 'As duas cores são quase iguais. Troque uma delas.' : '');
      return !bad;
    }
    function submit(btn) {
      const name = form.name.trim().replace(/\s+/g, ' ');
      const okName = name.length >= 3;
      setErr(nameErr, nameIn, okName ? '' : name ? 'Use pelo menos 3 letras.' : 'Dê um nome ao clube.');
      const okShort = /^[A-Z]{3}$/.test(form.short);
      setErr(shortErr, shortIn, okShort ? '' : '3 letras');
      const okColor = checkColors();
      if (!okName) return nameIn.focus();
      if (!okShort) return shortIn.focus();
      if (!okColor) return colorErr.scrollIntoView({ block: 'center' });
      const state = sim.newGame({ clubName: name, shortName: form.short, colors: { primary: form.primary, secondary: form.secondary } });
      return launch(state, btn);
    }

    const foundBtn = h('button', { class: 'btn btn--primary', type: 'submit', id: 'btn-found' }, icon('flag', 19), 'Fundar o clube');
    show(h('form', { class: 'intro__card intro__card--found glass glass--strong', novalidate: true, onSubmit: (e) => { e.preventDefault(); submit(foundBtn); } },
      h('div', { class: 'intro__scroll' }, duo([
        crest,
        h('div', { class: 'name-short' },
          h('div', { class: 'field' }, h('label', { for: 'club-name' }, 'Nome do clube'),
            h('div', { class: 'name-row' }, nameIn,
              h('button', { class: 'btn btn--icon', type: 'button', id: 'btn-random', 'aria-label': 'Sortear um nome', onClick: () => {
                let n; do { n = NAMES[Math.floor(Math.random() * NAMES.length)]; } while (n === form.name);
                form.name = n; nameIn.value = n; form.shortTouched = false; suggest(); setErr(nameErr, nameIn, ''); drawCrest();
              } }, icon('dices', 21))), nameErr),
          h('div', { class: 'field' }, h('label', { for: 'club-short' }, 'Sigla'), shortIn, shortErr)),
      ], [
        h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Cor principal'), swatches(PRIMARY, 'primary')),
        h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Cor secundária'), swatches(SECONDARY, 'secondary'), colorErr),
      ])),
      h('div', { class: 'intro__foot' },
        h('button', { class: 'btn btn--ghost', type: 'button', id: 'btn-back', onClick: () => open('letter') }, 'Voltar'), foundBtn)));
    drawCrest();
    stage(false);
  }

  function open(step) {
    if (step === 'title') { title(); return; }
    if (step === 'letter' && !form.name) { form.primary = PRIMARY[0][1]; form.secondary = SECONDARY[0][1]; }
    if (step === 'letter') letter(); else found();
  }

  return {
    open,
    close() { session++; if (layer) layer.remove(); layer = null; demo = null; form.name = ''; form.short = ''; form.shortTouched = false; },
  };
}
