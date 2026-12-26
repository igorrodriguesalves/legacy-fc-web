// Dia livre no CT. A fantasia, a dança e a foto são as da beira do campo.
// O elenco, o relógio, a sombra e a máquina fotográfica são os do cotidiano.
import { mascotOf } from '../sim/mascot.js';
import { Mascot } from './mascot.js';
import { PLAZA, PLOTS } from './layout.js';

// A passagem da TV ocupa o eixo da praça (life-press.js). A foto é no caminho do DM,
// com espaço para o fotógrafo antes da obra. O passeio segue o anel do estádio.
const home = { x: PLOTS.medical.x + 2.3, z: PLOTS.medical.z - PLOTS.medical.d / 2 - 5.5 };
const posts = [PLOTS.pitch.x + PLOTS.pitch.w / 2, PLAZA.x + 2].map((x) => ({ x, z: home.z - 0.6 }));

function* visit(t, sc, kid, parent, lens) {
  const mk = sc.mascot, { x, z } = home;
  // O cotidiano já avança os corpos. Só damos tempo ao roteiro de pelúcia.
  function* play(name) {
    mk.play(name);
    let last = t.t;
    while (mk.busy) {
      mk.update(t.t - last);
      last = t.t;
      if (mk.busy) yield 0.01;
    }
  }
  for (let i = 0; ; i++) {
    if (kid && i) {
      kid.fit(mk.at().x - 2.09, mk.at().z + 2, 2.34);
      kid.face(x, z);
      parent?.face(x, z);
    }
    kid?.pose('sh-clap');
    yield* play('tv-danca');
    mk.pose('play');
    if (kid) {
      // A criança já espera na marca de entrada de selfie (mascot.js).
      kid.noLook();
      if (parent) {
        parent.run((function* () {
          yield 0.95;
          lens.on = true;
          yield parent.act('snap');
          lens.on = false;
          yield parent.act('thumbs-up');
        })());
      }
      yield* play('selfie');
      kid.go(x - 2.09, z + 2, 1.9, [x, z]);
      yield 1.6;
      kid.face(x, z);
    }
    mk.want = posts[i % posts.length];
    mk.setPlace({ crowd: { ...mk.want, f: 0 } });
    yield* play('passeia');
    kid?.face(mk.at().x, mk.at().z);
    kid?.act('wave-fans');
    if (kid && parent) {
      parent.face(kid.x, kid.z);
      parent.act('clap');
      kid.pose(mk.dance[0]);  // Tenta repetir o passo enquanto o mascote ensaia do outro lado.
    }
    yield* play('danca');
    kid?.pose('play');
    mk.want = home;
    yield* play('passeia');
  }
}

/** A cena pertence a life: ao focar outra obra ela congela, na partida o grupo todo fica oculto. */
export function createClubMascot({ stage, scenes }, reduced) {
  let key = '', failed = false;
  function clear(sc) {
    stage.things.clear(sc);
    stage.clear(sc);
    scenes.delete('mascot');
  }
  function disable(sc, e) {
    failed = true;
    console.warn('CT sem mascote:', e?.message || e);
    clear(sc);
  }
  return (state, mode) => {
    if (failed || mode !== 'club') return;
    const club = state?.club, c = club?.colors;
    const next = club?.name && !state.match ? [club.name, state.sim?.seed, c?.primary, c?.secondary].join('|') : '';
    if (next === key) return;
    const old = scenes.get('mascot');
    if (old) clear(old);
    key = next;
    if (!next) return;
    const sc = { id: 'street', ox: 0, oz: 0, people: [], tasks: [], balls: [] };
    try {
      const info = mascotOf(club, state);
      if (!info) return;
      const suit = stage.agent(sc, {}, { role: 'mascot', name: info.name });
      if (!suit) { key = ''; return; }
      const { shirt, trim } = info.colors;
      const kid = stage.agent(sc, { outfit: 'kid', shirt, trim, shorts: trim, socks: shirt, number: 10, hairStyle: 'curly', beard: false }, { role: 'fan' });
      const parent = kid && !reduced && stage.agent(sc, { outfit: 'casual', shirt: '#e6b653', cap: shirt, pants: true }, { role: 'photo' });
      const mk = sc.mascot = new Mascot({ actors: stage.actors, i: suit.i, kids: kid ? [kid.i] : [], reduced });
      mk.dress(info).setPlace({ home, crowd: home, posts });
      mk.put(home.x, home.z);
      scenes.set('mascot', sc);
      if (reduced) {
        kid?.place(home.x - 0.95, home.z + 0.35, 0.1).pose('sh-pose-cross');
        mk.pose('sh-pose-flex');
      } else {
        kid?.place(home.x - 2.09, home.z + 2, 2.34).face(home.x, home.z);
        parent?.place(home.x - 0.65, home.z + 3.7, Math.PI - 0.05);
        // O visor fica logo acima dos dedos e a objetiva passa da mão, mesmo vista de costas.
        const lens = parent && stage.things.add(sc, 'camera', { who: parent, hands: 1, at: [-0.025, 0.04, 0.045], s: 1.55, on: false });
        stage.task(sc, function* (t) {
          try { yield* visit(t, sc, kid, parent, lens); }
          catch (e) { disable(sc, e); }
        });
      }
      if (stage.focus) for (const p of sc.people) stage.actors.setActive(p.i, false);
    } catch (e) { disable(sc, e); }
  };
}
