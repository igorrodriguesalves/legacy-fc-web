// A torcida que canta. As vozes são muitas gargantas sintetizadas, desafinadas e fora de tempo de propósito; o maestro
// escolhe o canto pelo momento do jogo, começa na organizada e deixa o estádio pegar ou largar.
import { rng, seedOf, buf, biquad, mix, finish, clamp, lerp, smooth } from './dsp.js';
import { choir, VOICE_RATE } from './voices.js';
import { horn, KIND } from './stings.js';
import { BEAT, HALF } from './drums.js';
import { SONGS, score, lyric, shoutName } from './songbook.js';

// ---------- vozes ----------
const HOME = 196;              // Sol: o tom em que uma arquibancada de homens grita sem esforço de cantor
/**
 * Um trecho cantado. notes: de songbook.score. n: vozes; late: espalhamento da entrada (s); wash: chiado de multidão.
 * Três naipes: homens na oitava grave, mulheres e crianças uma acima, e os que gritam mais do que cantam.
 */
function sing(sr, seed, notes, beats, { n, late, wash = 0, spoken = false }) {
  const len = beats * BEAT + 0.35, dur = len + late, N = notes.map((x) => ({ ...x, t: x.at * BEAT, d: x.len * BEAT }));
  let hint = 0;
  const find = (t) => { if (hint >= N.length || N[hint].t > t) hint = 0; while (hint < N.length - 1 && t >= N[hint + 1].t) hint++; return hint; };
  const env = (p) => {
    const t = p * len, k = find(t), x = N[k], y = t - x.t;
    if (y < 0) return 0;
    const next = N[k + 1], tied = next && next.t - (x.t + x.d) < 0.03, into = x.c === 'p' ? smooth(0.022, 0.05, y) : x.c === 's' ? smooth(0.03, 0.09, y) : lerp(tied || k ? 0.35 : 0, 1, smooth(0, 0.055, y));
    const cut = tied && next.c === 'p' ? 0.05 : tied ? 0.02 : 0.1;
    return into * (0.7 + 0.3 * Math.exp(-y / 0.14)) * (1 - (tied && next.c !== 'p' ? 0.45 : 1) * smooth(x.d - cut, x.d + (tied ? 0 : 0.06), y));
  };
  const pitch = (p) => {
    const t = p * len, k = find(t), x = N[k], y = t - x.t, before = k ? N[k - 1].st : x.st - 1.5;
    const st = spoken ? x.st + 2.5 * Math.sin(Math.PI * clamp(y / x.d)) - 3.5 * smooth(0.35, 1, y / x.d) : lerp(before, x.st, smooth(-0.01, 0.06, y)) + (y / x.d > 0.6 && !N[k + 1] ? -0.4 * smooth(0.6, 1, y / x.d) : 0);
    return 2 ** (st / 12);
  };
  const say = (p) => { const t = p * len, k = find(t), x = N[k], y = t - x.t; return x.to !== x.v ? [x.v, x.to, smooth(0.4, 0.8, y / x.d)] : [k ? N[k - 1].to : x.v, x.v, smooth(0, 0.05, y)]; };
  const base = { pitch, env, say, late, loose: 0, q: spoken ? 3.6 : 4.2 }, part = (s, k, f0, o) => (k < 1 ? null : choir(sr, dur, seed + s, { ...base, n: k, f0, groups: Math.min(6, k), ...o }));
  const out = part(0, Math.max(2, Math.round(n * 0.62)), [HOME * 0.98, HOME * 1.022], { breath: 0.26, wash, wobble: 0.022 });
  const high = part(1, Math.round(n * 0.24), [HOME * 1.95, HOME * 2.05], { breath: 0.24, wobble: 0.024, tract: 1.1 });
  const loud = part(2, Math.max(1, Math.round(n * 0.14)), [HOME * 1.02, HOME * 1.2], { breath: 0.4, wobble: 0.03, q: 3.4, pitch: (p) => pitch(p) ** 0.55 });       // quem grita não acha a nota
  for (let c = 0; c < 2; c++) {
    if (high) mix(out[c], high[c], 0, 0.5);
    if (loud) mix(out[c], loud[c], 0, 0.4);
    const r = rng(seed + 9 + c), bp = biquad(sr, 'bp', Math.min(5200, sr * 0.4), 0.9), d = out[c];      // o "s" de muita gente é um borrão
    for (const x of N) if (x.c === 's') { const a = Math.floor((x.t + late * 0.35) * sr), w = 0.045 + late * 0.35, k = Math.floor(w * 3 * sr); for (let i = 0; i < k && a + i < d.length; i++) d[a + i] += bp(r() * 2 - 1) * 0.3 * smooth(0, 0.02, i / sr) * Math.exp(-i / sr / w); }
  }
  // voz gritada: a garganta aperta e a força sobe para 600 a 900 Hz, onde se mede torcida de verdade
  for (const d of out) { const hp = biquad(sr, 'hp', 190, 0.6), chest = biquad(sr, 'bp', 760, 0.75), edge = biquad(sr, 'bp', 1500, 0.8); for (let i = 0; i < d.length; i++) { const x = hp(d[i]); d[i] = Math.tanh((x * 0.5 + chest(x) * 1.5 + edge(x) * 0.7) * 1.3); } }
  return finish(out, 0.9);
}
const mono = ([a, b]) => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] + b[i]; return finish([o], 0.9); };
/** Charanga acompanhando o canto: três sopros de arquibancada, cada um com a sua ideia de Ré. */
function brass(sr, seed, notes, beats) {
  const r = rng(seed), out = buf(sr, beats * BEAT + 0.4), lines = [];
  for (const x of notes) { const l = lines[lines.length - 1]; if (l && l.st === x.st && Math.abs(l.at + l.len - x.at) < 0.02 && x.len < 0.5) l.len += x.len; else lines.push({ ...x }); }
  for (const [k, oct, v, off] of [['trompete', 2, 0.5, 0.012], ['trompete', 2, 0.42, -0.017], ['trombone', 0.5, 0.55, -0.006]]) {
    let id = seed + Math.round(oct * 10 + v * 100);
    for (const x of lines) mix(out, horn(sr, ++id, HOME * oct * 2 ** (x.st / 12) * (1 + off + (r() - 0.5) * 0.012), Math.max(0.1, x.len * BEAT * 0.86), 0.8, KIND[k]), Math.max(0, Math.floor((x.at * BEAT + r() * 0.028) * sr)), v);
  }
  return finish([out], 0.9);
}
const TEX = {
  P: { rate: VOICE_RATE, make: (sr, s, k, o) => mono(sing(sr, s, k.notes, k.beats, { n: 8, late: 0.07, ...o })) },              // pouca gente: dá para contar
  N: { rate: VOICE_RATE, make: (sr, s, k, o) => mono(sing(sr, s, k.notes, k.beats, { n: 15, late: 0.09, wash: 0.25, ...o })) },   // organizada
  M: { rate: 16000, make: (sr, s, k, o) => sing(sr, s, k.notes, k.beats, { n: 34, late: 0.2, wash: 0.75, ...o }) },               // o estádio inteiro, borrado pela distância
  S: { rate: 24000, make: (sr, s, k) => brass(sr, s, k.notes, k.beats) },
};
/** 'canto|nome|parte|textura|clube|rival' */
export const chantRecipe = (name) => {
  if (!name.startsWith('canto|')) return null;
  const [, id, part, tex, N, R] = name.split('|');
  if (!SONGS[id] || !TEX[tex]) return null;
  const fn = (sr) => TEX[tex].make(sr, seedOf(id + part + tex) % 90000, score(id, part, { N, R }), { spoken: !!SONGS[id].falado });
  fn.rate = TEX[tex].rate;
  return fn;
};

// ---------- maestro ----------
const LINE = HALF * 4;                    // oito tempos
export class Chorus {
  constructor(match, names = {}) {
    this.m = match; this.now = null; this.next = match.e.now + 7; this.past = []; this.ask = null; this.cooked = [];
    this.names = { N: names.N || 'time', R: names.R || 'visitante' };
    this.say = { N: shoutName(this.names.N), R: shoutName(this.names.R) };
    this.on = () => {};                    // { id, title, text, who, level } a cada trecho; null quando cala
    this.brass = match.wall > 0.25 && match.wall < 0.7;      // charanga: estádio municipal e do interior
    this.up = null;                        // próximo canto, já na cozinha
  }
  key(id, part, tex, away) { const { N, R } = this.say; return ['canto', id, part, tex, away ? R : N, away ? N : R].join('|'); }
  sounds(id, away = false) {
    const { m } = this, tex = away ? ['N'] : m.few ? ['P'] : ['N', 'M', ...(this.brass ? ['S'] : [])];
    return ['A', 'B'].flatMap((p) => tex.map((t) => this.key(id, p, t, away)));
  }
  /** Momento do jogo, visto por quem está na arquibancada da casa. */
  kind() {
    const { m } = this, { diff, minute } = m.game(), r = m.r();
    if (this.ask) { const k = this.ask; this.ask = null; return k; }
    if (minute < 6) return 'abertura';
    if (m.danger > 0.6 && r < 0.45) return 'ataque';
    if (minute > 78 && (diff < 0 && diff > -3 || (diff === 0 && m.tension > 0.5))) return 'reta';
    if (diff <= -2 && minute > 55 && r < 0.6) return 'cobra';
    if (diff < 0) return r < 0.6 ? 'perdendo' : 'incentivo';
    if (diff > 0) return r < (m.tension > 0.6 && m.visitors ? 0.45 : 0.15) ? 'provoca' : r < 0.6 ? 'ganhando' : 'incentivo';
    return 'incentivo';
  }
  pick(kind) {
    const { m } = this, fits = Object.keys(SONGS).filter((id) => { const s = SONGS[id]; return m.people >= s.porte && m.people <= (s.ate || Infinity) && !s.quando.includes('visita'); });
    const right = fits.filter((id) => SONGS[id].quando.includes(kind)), list = right.length ? right : fits.filter((id) => SONGS[id].quando.includes('incentivo'));
    // sorteia entre os que estão há mais tempo sem ser cantados: nunca o de agora há pouco, se houver outro
    const old = list.map((id) => [this.past.lastIndexOf(id), id]).sort((a, b) => a[0] - b[0]), from = old.filter(([n], i) => n < 0 || i < Math.ceil(old.length / 2));
    return from.length ? from[Math.floor(m.r() * from.length)][1] : null;
  }
  /** Escolhe o próximo e manda cozinhar com antecedência; esquece os que já passaram. */
  plan(kind = this.kind()) {
    if (this.m.people < 15) return;
    const id = this.pick(kind);
    if (!id) return;
    this.up = id;
    const names = this.sounds(id);
    this.m.e.prepare(names);
    this.cooked = [...this.cooked.filter((c) => c.id !== id), { id, names }];
    while (this.cooked.length > 4) { const old = this.cooked.shift(); if (!this.now || this.now.id !== old.id) for (const n of old.names) this.m.e.bank.drop(n); }
  }
  /** Um momento pede um canto (gol, gol sofrido, título). dt: daqui a quanto. */
  want(kind, dt = 0, adopt = null) { if (this.over) this.over = 2; this.ask = kind; this.boost = adopt; this.back = null; this.plan(); this.next = this.m.e.now + dt; }
  /** Um lance interrompe: o "uuuh" toma o lugar e o mesmo canto volta logo depois, uma vez só, de onde parou. */
  pause(dt) {
    const { now } = this;
    this.cut(0.12);
    if (!now || now.away) return;
    const back = !now.resumed && now.part < now.max;
    if (back) { this.up = now.id; this.back = { part: Math.max(0, now.part - 1), adopt: now.adopt, max: now.max }; } else this.plan();
    this.next = this.m.e.now + dt;
  }
  cut(fade = 0.18) {
    const t = this.m.e.now;
    if (!this.now) return;
    for (const v of this.now.voices) if (v.end > t) v.fade(t, fade);
    this.now = null; this.on(null); this.m.band.setGroove('samba');
  }
  /** Quanto o estádio está para cantar agora. */
  get drive() { const { m } = this; return clamp(m.voice * 0.75 + (m.mood - 0.5) * 0.5 + m.danger * 0.18 + 0.08); }

  tick(until) {
    if (!this.up) this.plan();             // só aqui o placar e o minuto de verdade já chegaram
    const { m } = this, { e, band } = m, quiet = m.hush < 0.55 || m.stopped || m.slow || m.people < 15 || band.mode === 'break' && !this.now?.bare || band.mode === 'light';
    if (quiet) { if (this.now) this.pause(3.5); this.next = Math.max(this.next, e.now + 3.5); return; }
    if (!this.now) {
      if (this.next > until || this.over === 1) return;
      if (this.over) this.over--;            // depois do apito final, um canto só: a festa tem fim
      const id = this.up, names = id && this.sounds(id);
      if (!id) { this.plan(); this.next = e.now + 4; return; }
      if (!names.every((n) => e.ready(n) || !e.lazy)) { e.prepare(names); this.next = e.now + 1.2; return; }
      this.begin(id);
    }
    while (this.now && this.now.at < until) this.verse();
  }
  begin(id, away = false) {
    const { m } = this, { e, band } = m, drums = band.mode === 'full', half = HALF / band.speed;
    // entra no começo de um compasso de quatro tempos, uma virada depois: a célula em uníssono avisa o que vem
    let at = drums ? band.next + (band.n % 2 ? half : 0) + half * 2 : e.now + 0.3;
    if (drums && !away) band.cue(band.n % 2 ? 2 : 1);
    this.now = { id, away, at, part: 0, voices: [], adopt: away ? 0.4 : this.boost ?? (m.few ? 0.45 : 0.14), max: away ? 2 : 3 + Math.round(this.drive * 5) + (SONGS[id].quando.includes('titulo') ? 4 : 0), drums };
    const { back } = this;
    this.boost = null; this.back = null;
    if (back && !away) Object.assign(this.now, back, { resumed: true });
    if (!away) { if (!back) this.past.push(id); if (this.past.length > 30) this.past.shift(); band.setGroove(SONGS[id].levada); }
  }
  verse() {
    const { m, now } = this, { e, band } = m, song = SONGS[now.id], part = now.part % 4 < 2 ? (now.part % 2 ? 'B' : 'A') : now.part % 4 === 2 ? 'A' : 'B', sp = band.speed, { beats } = this.shape(now.id, part), t = now.at, few = m.few;
    // o contágio: anda com o ânimo, e um canto que não pega morre sozinho
    if (now.part && !now.away) now.adopt = clamp(now.adopt + (this.drive - 0.42) * 0.75 + (m.r() - 0.5) * 0.12);
    if (now.part >= now.max || now.adopt < 0.07) { this.finish(); return; }
    const a = now.adopt, size = lerp(0.13, 0.2, m.size), play = (tex, gain, o = {}) => { const v = m.crowd(this.key(now.id, part, tex, now.away), { t, gain, rate: sp, ...o }); if (v) now.voices.push(v); };
    now.voices = now.voices.filter((v) => v.end > e.now);
    if (now.away) play('N', 0.13 + 0.07 * m.size, { pan: 0.66, lp: 3000, send: 0.25, t: t + 0.04 });
    else if (few) play('P', lerp(0.16, 0.26, a), { pan: -0.12, send: 0.05 });
    else {
      play('N', size * lerp(0.85, 0.7, a), { pan: -0.32, send: 0.12 });                                                              // a organizada, atrás do gol
      if (a > 0.3) play('N', size * 0.75 * smooth(0.3, 0.6, a), { t: t + 0.07, pan: 0.3, lp: 3600, send: 0.2, offset: 0.012 });          // o setor vizinho, um tico atrasado
      if (a > 0.45) play('M', size * 1.5 * smooth(0.42, 0.9, a), { t: t + 0.13 * m.wall, send: 0.22 });                                  // o estádio
      if (this.brass) play('S', 0.075 + 0.05 * a, { pan: -0.4, send: 0.25, lp: 4200 });
    }
    // palma: escrita no canto, no contratempo quando pega, ou marcando o tempo se não há bateria
    const claps = song.palmas || (a > 0.7 && now.part % 2 ? [1, 3, 5, 7] : now.drums ? [] : [0, 2, 4, 6]);
    for (let l = 0; l < beats; l += 8) for (const b of claps) m.group('palma', { t: t + (l + b) * BEAT / sp, gain: lerp(0.12, 0.3, few ? 0.6 : a), pan: now.away ? 0.6 : 0 });
    if (!few && !now.away && a > 0.86 && !now.bare && now.part > 1 && m.r() < 0.4) { now.bare = true; band.tacet(beats / 2); } else now.bare = false;      // bateria cala e ficam só as vozes
    this.on({ id: now.id, title: song.nome, text: lyric(now.id, part, now.away ? { N: this.names.R, R: this.names.N } : this.names), who: now.away ? 'away' : 'home', level: a, seconds: beats * BEAT / sp });
    now.at += beats * BEAT / sp; now.part++;
  }
  shape(id, part) { return { beats: SONGS[id][part].length * 8 }; }
  finish() {
    const { m, now } = this, { e } = m, at = now.at;
    this.now = null; m.band.setGroove('samba');
    if (!now.away && m.visitors && m.people > 400 && m.r() < 0.2 + (m.tension > 0.6 ? 0.5 : 0)) {          // a visitante responde
      const names = this.sounds('estrada', true);
      if (names.every((n) => e.ready(n) || !e.lazy)) { this.begin('estrada', true); this.now.at = Math.max(at + LINE / m.band.speed / 2, e.now + 0.1); return; }
      e.prepare(names, true);
    }
    this.on(null);
    this.plan();
    this.next = at + lerp(20, 4.5, this.drive) * (0.7 + m.r() * 0.6);
  }
  leave() { this.cut(0.2); for (const c of this.cooked) for (const n of c.names) this.m.e.bank.drop(n); this.cooked = []; this.on(null); }
}
