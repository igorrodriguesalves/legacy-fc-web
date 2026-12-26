// O juízo da torcida: quem é cada pessoa e o que ela faz agora. Cada uma tem temperamento, atraso, lugar no degrau e vizinhos, e escolhe um gesto por vez
// (crowd-clips.js) conforme o humor do lado dela, que vem de crowd.js. Quem está no meio de um gesto não gasta nada: só acorda na hora de decidir de novo.
// Módulo sem desenho: escreve nas camadas de crowd-mass.js (Layer.clip, Layer.go) e nada mais.
import { scarfTiming } from './crowd-chorus.js';
import { C, rng } from './geo.js';
import { SKINS } from './people.js';
import { ID, CLIPS } from './crowd-clips.js';
import { WEAR, HAT, CUT } from './crowd-mass.js';

const PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), fr = (v) => v - Math.floor(v), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const TYPE = { common: 0, fan: 1, radio: 2, cold: 3, kid: 4, father: 5, rider: 6, couple: 7, umbrella: 8, mascot: 9, vip: 10, chair: 11, wall: 12 };
/** O que a pessoa pode fazer. */
const CAN = { pair: 1, flat: 2, bare: 4, scarf: 8, phone: 16, seat: 32, rail: 64, snack: 128, flag: 256, adult: 512 };
const NEED = { 'high-five': 1, 'scarf-roll': 8, hug: 1, 'hug-swing': 1, 'hug-lift': 1, clutch: 1, linked: 1, chain: 1, 'chain-hop': 1, talk: 1, listen: 1, 'sit-talk': 1, 'sit-listen': 1, 'shoulder-pat': 1, knees: 2, plane: 2, 'spin-shirt': 4, scarf: 8, 'scarf-low': 8, 'scarf-hop': 8, film: 16, 'film-up': 16, text: 16, 'sit-text': 16, slump: 32, lean: 64, 'lean-chin': 64, cling: 64, 'shake-fence': 64, eat: 128, drink: 128, 'sit-eat': 128, 'sit-drink': 128, 'flag-wave': 256 };
/** "gesto peso-de-quem-é-calmo peso-de-quem-é-fanático, ..." */
const T = (s) => s.split(',').map((q) => { const [n, a, b] = q.trim().split(/\s+/); if (ID[n] === undefined) throw new Error('Gesto desconhecido: ' + n); return [ID[n], +a, +(b ?? a), NEED[n] || 0]; });
const SIT = {
  base: T('sit-sweep .9 1,sit 3 1,sit-lean 2 1.4,sit-back .8 .2,sit-cross 1.1 .2,sit-chin .9 .3,sit-talk 1.5 .8,sit-listen 1.3 .5,sit-eat .8 .2,sit-drink .6 .4,sit-text .5 .1,sit-tap .5 .8,sit-clap .3 1.4,sit-fan .3 .1'),
  tense: T('sit-grip 2 2,edge 3 3,sit-tap 1.4 1,sit-lean 1 .4,sit-chin .8 .2,sit-hold .4 .8'), sad: T('sit-drop 2 2,sit-sad 2.4 2,sit-down 1.8 1.4,sit-cross 1 .3,sit-hold 1 1.2,sit-back .3 0,sit-lean .6 .5'),
  clap: T('sit-clap 3 3,sit 1 0,sit-lean .6 .2,sit-talk .5 .2'), rest: T('sit-sweep 1 1,sit 2 1,sit-talk 2.4 2.4,sit-listen 2 2,sit-eat 1.6 1.4,sit-drink 1.3 1.6,sit-text 1.4 1,sit-back 1 .6,sit-fan .5 .4,sit-cross .5 .3'),
};
const STAND = {
  base: T('chest-hold .6 .2,clap-arc .1 .9,badge .1 .6,idle 3 .8,hips 1.6 .3,hip-one 1.2 .3,cross 1.7 .1,pockets 1.2 .1,behind .5 0,chin .6 .1,talk 1.5 .6,listen 1.2 .4,point .8 .6,drink .7 .5,eat .5 .1,text .3 .05,film .3 .3,peek .5 .4,scratch .25 .05,watch .12 0,fan .2 .1,megaphone .2 .8,clap .9 1.4,sing-arm .1 2.4,sing-point 0 1.4,clap-over 0 1.3,sway-arms 0 .8,scarf .1 .9,scarf-low .4 .5,samba 0 .3,lean 5 2,lean-chin 3 .5,cling .6 2,flag-wave .5 1.6'),
  attack: T('send-wide 2 2.6,get-up .9 2,rise 3 2.4,rise-arms .8 2.6,peek 1.3 .8,point 1 .8,hold .3 .5,megaphone .5 1.4,sing-arm .1 1.2,hands-wave .1 1,pray .4 .3,nails .5 .3,clutch .5 .5,film .5 .4,idle .5 0,clap .5 1,cling 2 4,lean 1 0,flag-wave .3 1.4'),
  worry: T('chest-hold 1.7 1,peek-fingers .4 .6,send-wide 1.1 1.5,rise 1.4 1.2,hold 1.3 1.6,nails 1.5 1,nails-both .6 .8,pray 1 .7,cover .4 .5,hips 1 .4,cross 1.3 .2,megaphone .4 1.2,point .9 1,boo .2 1.3,whistle .2 1.2,open-arms .4 .6,clutch .7 .5,neck .5 .5,lean-chin 1.6 .4,cling 1.4 2,jeer-flap .1 .8'),
  goal: T('punch-up 2.1 3.4,high-five 3 3,badge .9 1.4,jump 3 4,jump-fist 1.5 2.4,jump-turn .5 1.1,jump-tuck .6 1.6,roar .9 1.4,roar-up 1 1.2,hug 3 3,hug-swing 1.2 1,hug-lift .7 .9,spin-shirt 0 5,run-spot .4 1,knees .4 .9,sky .8 .6,plane .4 .8,faint .3 .1,scarf-hop .8 2,film-up .4 .1,applaud-up 1.3 .1,dance-up .4 .5,shake-fence 2 5,flag-wave .8 1.4'),
  party: T('high-five 1.6 1.3,badge 1 1.6,punch-up .4 1,scarf-roll 1 2,ears .35 .9,jump-sync .2 2.6,jump-sync-one .2 1.4,clap-over .8 1.4,sing-both .6 1.4,sing-arm .7 1.4,dance-up .8 1,samba .7 .6,hug-swing .8 .5,spin-shirt 0 2,scarf 1 1.6,sway-arms .7 1,applaud 2 .1,chain .2 .8,sky .3 .3,film-up .7 .1,film .5 .1,idle .5 0,talk .7 .2,wave .3 .3,jump .3 .7,cling .4 1,shake-fence .3 1.4,flag-wave 1.2 2'),
  lost: T('chest-hold 1.3 .9,almost .8 1,down 2 1.4,shake-head 1.7 1.2,stare 1.1 1.2,hold 1.6 2,cross 1.3 .2,hips 1.2 .6,open-arms .6 1,squat .4 .8,wave-off .6 .8,facepalm .8 .8,wipe .3 .5,shoulder-pat .4 .4,neck .9 .8,text .4 0,clap .1 .7,sing-arm 0 .5,lean-chin 2 .8'),
  hands: T('almost 4 4.5,ooh 5 5,facepalm 1.2 1,slap 1 1.3,kick-air .4 .8,spin-away .7 1,slump 1.6 .6,open-arms .5 .7,squat .3 .7,phew .2 .1,shake-fence .3 1.6'),
  support: T('get-up .8 2,clap-arc 1.7 1.8,badge .4 1.2,clap 2 2,applaud 2.2 1,clap-over .3 1.6,sing-arm .2 1.6,megaphone .4 1,hold .6 .5,point .6 .4,idle .8 .1,hands-wave 0 .8,scarf .1 .5,flag-wave .4 1'),
  relief: T('catch-breath 3.5 2.2,high-five 1.2 1.6,applaud 3 2,phew 1.8 1,clap 1 1.6,sky .4 .5,jump-fist .1 1,idle .8 .1,hug-swing .3 .4,clap-over .2 1,wave-off .2 .6,fist .2 .8'),
  hush: T('peek-fingers 1.9 1.8,chest-hold 1.7 1,hold 1.7 1.7,pray 1.8 1.4,nails 1.6 1,nails-both 1 1,cover 1.1 1,away .7 1,squat .4 .8,clutch 1.2 .8,cross .8 .1,film .7 .3,stare .4 .5,rise .7 .8,linked .8 1.2,lean-chin 1.4 .4'),
  hope: T('peek-fingers 2.4 2.4,chest-hold 1.7 1,pray 2.6 2.2,film 2.2 1.2,film-up 1 .5,linked 1.6 2.2,nails 1.5 1.1,nails-both .8 .9,rise 1.4 1.6,rise-arms .4 1,pray-up .5 1,cover .7 .6,away .35 .5,clutch 1.1 .9,hold 1 1,squat .2 .5,cling 1.4 2.4,scarf-low .5 .6'),
  jeer: T('ears .8 1.6,jeer 2.4 5,jeer-cross 1.4 3,jeer-flap 1.8 2.6,jeer-jump .3 3,whistle 1.6 1.8,megaphone 1.4 1.8,boo 1.2 1.4,scarf-hop .6 2,spin-shirt 0 2.4,point .5 .2,film .6 .1,cross .8 0,shake-fence 1 4,flag-wave 1 3'),
  strike: T('tiptoe 5 5,rise-arms .6 1.4,film-up .6 .1'), saved: T('catch-breath 1.4 .8,punch-up 1.6 1.8,high-five 2.6 2.8,keeper-cheer 3 4,jump-fist 1.6 2.6,jump 1.6 2.6,hug 2 2,roar 1 1.4,applaud-up 1.6 .3,fist .8 1,sky .5 .5,phew .8 .1,spin-shirt 0 1.6,shake-fence 1 3,scarf-hop .5 1.4,flag-wave .8 1.6'),
  boo: T('appeal 2 3,review 1.5 2,boo 2 2.4,point-ref 1.6 2.6,fist 1 2,megaphone 1.3 1.6,open-arms 1.7 1.4,glasses .6 .9,whistle .8 1.1,wave-off .9 .8,thumbs-down .5 .8,cross 1 0,hips .8 0,shake-fence .3 1.4'), riot: T('appeal .8 1.1,point-ref 1 2,fist .8 2,megaphone 1 1.6,film 1.6 .4,film-up 1 .3,peek 1.6 .6,open-arms .8 1,hold .8 .5,boo .6 1.6'),
  applause: T('farewell 2 2,clap-arc 1.7 2,applaud 4 3,applaud-up 1 1.6,wave .7 .6,heart .3 1.2,clap .6 1,clap-over .2 .9,scarf .3 .8,film .4 .1,idle .5 .1'), win: T('farewell 1.8 1.2,badge 1.8 2.1,high-five 1.8 2.6,jump 1.5 3,jump-fist 1.2 2,hug 1.8 1.6,hug-swing 1 .8,applaud-up 1.6 1,sky .8 .8,heart .5 1.2,scarf 1 1.6,spin-shirt 0 2,film-up 1 .4,wave .9 .7,dance-up .9 1,roar-up .6 1,shake-fence .6 2,flag-wave 1 1.6'),
  rest: T('talk 2.4 2.4,listen 2 2,drink 1.6 2,eat 1.6 1.2,text 1.4 1,stretch .9 .8,idle 1.4 1,watch .3 .1,scratch .3 .2,hips .8 .6,lean 3 2,fan .4 .3,wave .2 .3'),
  entrance: T('get-up .8 1.3,scarf-roll 1.1 1.8,badge .7 1,applaud 2 1,clap-over .8 1.6,jump .6 2,jump-sync .1 1.6,scarf 1 1.8,film 1.6 .6,film-up 1.4 .6,sway-arms .4 1,spin-shirt 0 2,hands-wave .6 1.2,wave .6 .4,point .8 .2,shake-fence .2 1,flag-wave 1.4 2'),
  kid: T('kid-jump 1.4 1.4,idle 1 1,wave 1 1,hands-wave .8 .8,flag-wave 2 2,peek 1 1,point 1 1,cling 2 2,talk .6 .6,eat .6 .6'),
};
STAND.gutted = STAND.lost;
/** Por humor: [tabela sentado, tabela em pé, chance base de sentar, quanto o perigo levanta, gesto dura de, até, passagem]. */
const MOOD = {
  base: ['base', 'base', 0.8, 0, 2.6, 7.4, 0.55], attack: ['tense', 'attack', 0.72, 0.8, 1.3, 2.9, 0.45], worry: ['tense', 'worry', 0.72, 0.6, 1.4, 3.2, 0.45], goal: ['clap', 'goal', 0, 0, 0.9, 2.3, 0.2], party: ['clap', 'party', 0.05, 0, 1.72, 4.3, 0.35],
  lost: ['sad', 'lost', 0.6, 0, 2.4, 6, 0.6], gutted: ['sad', 'gutted', 0.35, 0, 2, 5, 0.5], hands: ['tense', 'hands', 0.12, 0, 1.48, 1.95, 0.14], support: ['clap', 'support', 0.5, 0, 1.6, 4, 0.4], relief: ['clap', 'relief', 0.55, 0, 1.4, 3.4, 0.35], hush: ['tense', 'hush', 0.12, 0, 1.8, 3.8, 0.45],
  hope: ['tense', 'hope', 0.06, 0, 1.9, 4, 0.45], jeer: ['tense', 'jeer', 0.04, 0, 1.4, 3.2, 0.32], strike: ['tense', 'strike', 0, 0, 2.6, 3, 0.16], saved: ['clap', 'saved', 0, 0, 1, 2.4, 0.18], boo: ['tense', 'boo', 0.25, 0, 1.2, 2.7, 0.28], riot: ['tense', 'riot', 0.05, 0, 1.3, 3, 0.3],
  applause: ['clap', 'applause', 0.12, 0, 2.2, 5, 0.45], win: ['clap', 'win', 0, 0, 1.2, 3, 0.26], rest: ['rest', 'rest', 0.8, 0, 3.6, 9, 0.7], entrance: ['clap', 'entrance', 0, 0, 1.7, 4, 0.4],
};
/** Quanto cada um demora para perceber: [mais rápido, mais lento], em segundos. */
const LAT = { goal: [0.02, 0.3], saved: [0.02, 0.4], strike: [0, 0.16], hands: [0.02, 0.34], attack: [0.1, 1.5], worry: [0.15, 1.5], hope: [0.1, 1.6], jeer: [0.05, 1.2], hush: [0.1, 1.2], lost: [0.05, 0.58], gutted: [0.1, 1], boo: [0.05, 0.9], relief: [0.1, 0.8], support: [0.1, 1.2], party: [0, 1.3], entrance: [0, 1.6], applause: [0, 1.4], win: [0.02, 0.8], riot: [0.05, 0.9], rest: [0.2, 6], base: [0.3, 3.6] };
const FEST = new Set(['goal', 'party', 'win', 'entrance', 'saved']), SING = new Set(['base', 'party', 'support', 'attack', 'worry', 'entrance']);
const CHANT = T('clap-arc 1.9 1.8,bounce-call 1.9 2.4,scarf-roll .9 1.1,jump-sync 1.4 4,jump-sync-one .8 1.6,clap-over 1.4 1.4,clap-two 1.3 1.3,sing-arm 1.8 1,sing-both 1.1 1,sway-arms 1.2 .8,chain 1 .6,chain-hop .4 1.4,jump-side .4 1.2,scarf .9 .9,hands-wave 1 .9'), QUIET = new Set(['jump-sync', 'jump-sync-one', 'chain-hop', 'jump-side'].map((n) => ID[n]));
const PAIRED = new Set(['high-five', 'hug', 'hug-swing', 'hug-lift', 'clutch', 'talk', 'listen', 'sit-talk', 'sit-listen', 'shoulder-pat', 'couple', 'couple-in'].map((n) => ID[n])), HUG = new Set([ID['high-five'], ID.hug, ID['hug-swing'], ID['hug-lift']]), ONCE = CLIPS.map((q) => q.once), HAIR = ['#17110d', '#2b1a10', '#0f0d0c', '#4a2c16', '#6b4322', '#a97a3c'].map(C), GREY = ['#8b8580', '#b9b5ae'].map(C);
// Substituições sem saltos, giros ou balanço coletivo no modo de movimento reduzido.
const CALM = new Map([
  ...[...QUIET, ID.jump, ID['jump-fist'], ID['jump-turn'], ID['jump-tuck'], ID['punch-up'], ID['scarf-hop'], ID['run-spot']].map(id => [id, ID['roar-up']]),
  [ID['bounce-call'], ID['sing-arm']], [ID['clap-arc'], ID.applaud], [ID['scarf-roll'], ID['scarf-low']],
  [ID['shoulders-hop'], ID.shoulders], [ID['ride-hop'], ID.ride], [ID['umbrella-hop'], ID.umbrella],
  [ID['kid-jump'], ID.wave], [ID['kid-spin'], ID.wave], [ID['jeer-jump'], ID.boo], [ID['keeper-cheer'], ID.applaud],
]);
const LIFT = new Set([ID.jump, ID['jump-fist'], ID['jump-tuck'], ID['jump-turn'], ID['scarf-hop'], ID['punch-up']]);
const LEGS = ['#33445a', '#4a4640', '#262b30', '#7c7364', '#c9c0ad', '#2f4a6b', '#5b4a3a'].map(C), PLAIN = ['#f1ede4', '#3b4650', '#c7ccd0', '#a5563c', '#5f7f9c', '#d8b25a', '#7a4d6a', '#6d8f5a', '#e08a6a'].map(C), STRAW = C('#dcb65a'), PONCHO = ['#f2cf3a', '#e9f0f2', '#4f9ad0'].map(C), SKIN = SKINS.map(C), DRESSY = ['#f3f4f2', '#a9c4dc', '#23303d', '#d9d2c2'].map(C);

/** Vizinhança dos degraus: as vagas vêm em ordem, lance por lance. Devolve quem encosta em quem, a distância até o corredor e as escadas de baixo para cima. */
const SEEN = new WeakMap();
export function aisles(spots) {
  const old = SEEN.get(spots); if (old && old.n === spots.length) return old;
  const n = spots.length, adj = new Uint8Array(n + 1), l = new Float32Array(n), r = new Float32Array(n), chains = [];
  const link = (g) => { let b = null, bd = 1.15; for (const c of chains) { const q = c.at(-1), dy = g.y - q.y; if (dy < 0.25 || dy > 0.75 || Math.abs(g.ry - q.ry) > 0.4) continue; const d = Math.hypot(g.x - q.x, g.z - q.z); if (d < bd) { bd = d; b = c; } } if (b) b.push(g); else chains.push([g]); };
  for (let k = 0; k < n; k++) { // vão de 0,95 a 3 na mesma fileira é corredor
    l[k] = 0.62; if (!k) continue; const a = spots[k - 1], b = spots[k], d = Math.hypot(b.x - a.x, b.z - a.z), same = Math.abs(b.y - a.y) < 0.15 && Math.abs(b.ry - a.ry) < 0.35 && d < 3; if (!same) continue; if (d < 0.95) { adj[k] = 1; l[k] = l[k - 1] + d; } else { l[k] = d / 2; if (b.y > 0.3) link({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, ry: b.ry, w: d }); }
  }
  for (let k = n - 1; k >= 0; k--) { const b = spots[k + 1]; if (b && adj[k + 1]) r[k] = r[k + 1] + Math.hypot(b.x - spots[k].x, b.z - spots[k].z); else { const d = b ? Math.hypot(b.x - spots[k].x, b.z - spots[k].z) : 9; r[k] = b && Math.abs(b.y - spots[k].y) < 0.15 && d < 3 ? d / 2 : 0.62; } }
  for (let k = 0; k < n; k++) l[k] = r[k] < l[k] ? r[k] : -l[k]; const out = { n, adj, to: l, chains: chains.filter((c) => c.length > 2) }; SEEN.set(spots, out); return out;
}

export class Brain {
  constructor(mass, reduced = false) { this.mass = mass; this.reduced = reduced; this.newsSpeed = 26; this.n = 0; this.t = 0; this.side = null; this.seen = []; this.chant = [0, 1, 2].map(() => ({ id: ID['sing-arm'], end: 0 })); this.A = null; this.onAisle = null; this.r = rng(5); this.I = 0.4; this.beat = 0; this.bps = 140 / 60; }

  /**
   * Dá corpo, roupa e jeito a cada um e põe todos no lugar. P: [{ x, y, z, ry, away, stand, card, org, k?, hip?, type?, rail? }] em coordenadas de mundo; k: número da vaga.
   * o: { home, away (duas cores cada), level, heat(p), seed, rows: aisles(), hype, rain, center }.
   */
  fill(P, o) {
    const { level: lv, rows } = o, r = this.r = rng(o.seed), M = this.mass, max = M.max - 90; for (let i = P.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; } if (P.length > max) P.length = max; // ordem sorteada: cortar a lista rareia por igual
    const at = new Int32Array((rows?.adj.length || 0) + 1).fill(-1), n0 = P.length; for (let i = 0; i < n0; i++) if (P[i].k >= 0) at[P[i].k] = i;
    if (!this.e) { const cap = M.max, F = (Q, ...K) => { for (const k of K) this[k] = new Q(cap); }; F(Float32Array, 'e', 'rs', 'slow', 'rn', 'to', 'ang', 'olaT', 'loyal'); F(Float64Array, 'next'); F(Uint8Array, 'grp', 'type', 'st'); F(Uint16Array, 'can'); F(Int16Array, 'cur', 'L', 'R', 'mate', 'duo'); this.looks = []; } // reaproveitados de uma partida para a outra
    const top = n0 + 90; for (const k of ['type', 'st', 'cur', 'to']) this[k].fill(0, 0, top); for (const k of ['L', 'R', 'mate', 'duo']) this[k].fill(-1, 0, top); this.P = P;
    // Vizinhos: no degrau, pela ordem das vagas; de pé no chão, quem estiver a um braço de distância.
    const floor = []; for (let i = 0; i < n0; i++) { const p = P[i]; if (p.k >= 0 && p.y > 0.3) { if (rows.adj[p.k]) this.L[i] = at[p.k - 1]; if (rows.adj[p.k + 1]) this.R[i] = at[p.k + 1]; } else floor.push(i); }
    const G = new Map(), key = (x, z) => (Math.floor(x / 1.1) + 200) * 1000 + Math.floor(z / 1.1) + 200; for (const i of floor) { const k = key(P[i].x, P[i].z), q = G.get(k); if (q) q.push(i); else G.set(k, [i]); }
    for (const i of floor) { const p = P[i], c = Math.cos(p.ry), s = Math.sin(p.ry), k = key(p.x, p.z); let bl = 1.05, br = 1.05; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const near = G.get(k + u * 1000 + v); if (near) for (const j of near) { if (i === j) continue; const o = P[j], dx = o.x - p.x, dz = o.z - p.z, a = dx * c - dz * s, d = dx * s + dz * c; if (d > 0.42 || d < -0.42 || Math.abs(o.y - p.y) > 0.3) continue; if (a > 0.3 && a < br) { br = a; this.R[i] = j; } else if (a < -0.3 && -a < bl) { bl = -a; this.L[i] = j; } } } }
    const H = o.home, V = o.away, add = []; let masc = 0; const mascots = lv < 2 ? 2 : 4;
    for (let i = 0; i < n0; i++) {
      const p = P[i], t = p.away ? V : H, h = p.org ? 1 : o.heat(p), c = r(), q = r(), k = r(), g = r(), old = r(), temper = clamp(0.1 + 0.42 * r() + 0.55 * h * (0.55 + 0.45 * r()) + 0.12 * o.hype, 0, 1), girl = r() < (p.org ? 0.24 : 0.38), elder = !p.org && old < 0.11; let ty = p.type || TYPE.common, can = CAN.adult, kid = false, s = 0.92 + 0.13 * q;
      if (!p.type && !p.org) { if (k < (lv < 2 ? 0.09 : 0.055)) { ty = TYPE.kid; kid = true; } else if (elder && k < 0.5) ty = TYPE.radio; else if (k > 0.93) ty = TYPE.cold; else if (lv >= 4 && p.y > 2 && p.y < 4.6 && h > 0.3 && p.z < -12 && Math.abs(p.ry) < 0.2) ty = k < 0.5 ? TYPE.vip : ty; } if (p.org || temper > 0.72) ty = ty || TYPE.fan;
      if (p.type === TYPE.kid) kid = true; if (kid) { s *= 0.6 + 0.16 * g; can = 0; }
      const vip = ty === TYPE.vip, club = c < (p.org ? 0.9 : vip ? 0.14 : [0.42, 0.5, 0.58, 0.62, 0.66, 0.7][lv]), first = q < 0.78, bare = !kid && !girl && !vip && !elder && k > 1 - (lv < 3 ? 0.07 : 0.03) - 0.09 * h * temper, tank = !bare && !vip && g < (lv < 2 ? 0.17 : 0.07), rain = !bare && (o.rain ? k < 0.5 : k > 0.44 && k < 0.45), hot = r();
      const shirt = rain ? PLAIN[1] : club ? (first ? t[0] : t[1]) : vip ? DRESSY[Math.floor(q * 4)] : PLAIN[Math.floor(q * 97) % PLAIN.length], trim = club ? (first ? t[1] : t[0]) : t[Math.floor(g * 2)];
      let hat = 0, hc = trim; if (hot < [0.16, 0.12, 0.08, 0.03, 0.02, 0.01][lv] && !kid && !p.org) { hat = HAT.straw; hc = STRAW; } else if (hot < 0.4 && !vip) hat = HAT.cap; else if (hot < 0.46 && !vip) hat = HAT.bucket; else if (elder && hot < 0.62) { hat = HAT.straw; hc = STRAW; } if (rain) { hat = HAT.hood; hc = PONCHO[Math.floor(hot * 31) % 3]; }
      let dress = rain ? WEAR.rain : bare ? WEAR.bare : tank ? WEAR.tank : vip || (elder && g > 0.4) || (!club && g > 0.86) ? WEAR.long : WEAR.tee, cut = (girl ? (g < 0.6 ? CUT.long : g < 0.85 ? CUT.tail : CUT.afro) : elder && g < 0.4 ? CUT.bald : g > 0.9 ? CUT.afro : g < 0.07 ? CUT.bald : CUT.short) + (!girl && !kid && r() < 0.32 ? CUT.beard : 0), hair = elder ? GREY[Math.floor(q * 2)] : HAIR[Math.floor(k * 61) % (q < 0.86 ? 4 : 6)];
      if (club && !bare && !rain && first) dress += r() < 0.6 ? WEAR.club : 0; if (!vip && !elder && (kid || r() < (lv < 3 ? 0.55 : 0.4))) dress += WEAR.shorts; if (temper > 0.6 && r() < 0.12) dress += WEAR.paint;
      if (!p.type && masc < mascots && !kid && h > 0.35 && k > 0.2 && k < 0.24 + 0.02 * lv) { masc++; ty = TYPE.mascot; if (masc % 2) { hat = HAT.top; hc = t[1]; dress = WEAR.hero + WEAR.paint; } else { hat = 0; cut = CUT.afro; hair = t[masc % 4 ? 0 : 1]; dress = WEAR.hero + WEAR.paint; } } // cartola e capa, ou peruca nas cores
      if (this.L[i] >= 0 || this.R[i] >= 0) can |= CAN.pair; if (p.y < 0.3) can |= CAN.flat; else if (!p.stand || p.hip) can |= CAN.seat; if (p.hip && p.y < 0.3) can |= CAN.seat; if (bare || (p.org && r() < 0.25)) can |= CAN.bare; if (club && r() < (p.org ? 0.5 : 0.24)) can |= CAN.scarf; if (!kid && r() < (elder ? 0.12 : lv < 2 ? 0.4 : 0.62)) can |= CAN.phone; if (r() < 0.3) can |= CAN.snack; if (p.rail) can |= CAN.rail; if (r() < (kid ? 0.55 : 0.07)) can |= CAN.flag;
      const e = kid ? 0.6 : ty === TYPE.radio || vip ? temper * 0.35 : ty === TYPE.cold ? temper * 0.25 : ty === TYPE.mascot ? 1 : temper; this.e[i] = e; this.grp[i] = p.org ? 2 : p.away ? 1 : 0; this.type[i] = ty; this.can[i] = can; this.rn[i] = r(); this.rs[i] = clamp(r() * 0.62 + e * 0.52, 0, 1.2); this.slow[i] = elder ? 1.7 : 0.6 + 0.8 * r(); this.loyal[i] = e * 0.6 + r() * 0.5; this.to[i] = p.k >= 0 && p.y > 0.3 ? rows.to[p.k] : 0; this.ang[i] = Math.atan2(p.x - o.center.x, p.z - o.center.z);
      const body = kid ? -1 : girl ? 1 : 0; const Q = this.looks[i] || (this.looks[i] = {}); Q.shirt = shirt; Q.dim = 1 - g * 0.14; Q.skin = SKIN[Math.floor(old * 89) % SKIN.length]; Q.leg = LEGS[Math.floor(k * 83) % LEGS.length]; Q.trim = rain ? hc : hat && hat !== HAT.top ? hc : trim; Q.hair = hair; Q.ph = r() * 6.28; Q.side = this.grp[i]; Q.heat = h; Q.rn = this.rn[i]; Q.hat = hat; Q.dress = dress; Q.card = p.card || 0; Q.cut = cut; Q.girth = kid ? 1 : girl ? 0.9 + 0.2 * q : 0.94 + 0.34 * q * q + (elder ? 0.1 : 0); Q.hip = p.hip || (lv > 2 ? 0.33 : 0.2); Q.body = body; Q.yaw = (r() - 0.5) * 0.36; Q.s = s;
      if (dress % 8 === WEAR.hero) Q.trim = hat ? hc : t[1];
    }
    // Pai com a criança nos ombros, e casais.
    for (let i = 0; i < n0; i++) { if (this.type[i] || !(this.can[i] & CAN.adult)) continue; const p = P[i], q = fr(this.rn[i] * 97.1); if (add.length < 60 && q < (lv < 2 ? 0.05 : 0.022) && this.looks[i].body === 0 && !this.looks[i].hat) { this.type[i] = TYPE.father; add.push(i); continue; } const j = this.R[i]; if (j >= 0 && q > 0.86 && !this.type[j] && this.mate[j] < 0 && this.looks[i].body !== this.looks[j].body && this.can[j] & CAN.adult) { this.type[i] = this.type[j] = TYPE.couple; this.mate[i] = j; this.mate[j] = i; } }
    for (const f of add) { const i = P.length, p = P[f], q = this.looks[f], c = this.looks[(f * 7 + 3) % n0], sn = Math.sin(p.ry + q.yaw), cs = Math.cos(p.ry + q.yaw); P.push({ x: p.x - sn * 0.07, y: p.y + (1.5 - 0.33 * 0.6) * q.s, z: p.z - cs * 0.07, ry: p.ry, away: p.away, card: 0 }); this.type[i] = TYPE.rider; this.grp[i] = this.grp[f]; this.mate[i] = f; this.mate[f] = i; this.e[i] = 0.7; this.rn[i] = this.rn[f]; this.slow[i] = this.slow[f]; this.loyal[i] = 9; this.looks[i] = { ...c, dim: 1, body: -1, girth: 1, s: 0.6, yaw: q.yaw, shirt: q.shirt, dress: WEAR.shorts, card: 0, side: this.grp[f], hip: 0.33, cut: c.cut % 8, hat: c.hat === HAT.top || c.hat === HAT.hood ? 0 : c.hat, rn: this.rn[f], ph: q.ph }; }
    const n = this.n = M.begin(P.length, null); M.force = true; this.count = [0, 0, 0]; for (let i = 0; i < n; i++) { const p = P[i], q = this.looks[i], L = M.lay[i], j = M.slot[i]; L.look(j, q); L.place(j, p.x, p.y, p.z, p.ry, q.s); L.show(j); L.A.aNow.array[j * 4] = 0; this.count[this.grp[i]]++; } M.upload(H);
    this.order = null; this.gone = [0, 0, 0]; this.seen = []; this.reset(); return n;
  }
  /** Todo mundo de volta ao lugar e ao jeito de sempre, cada um num ponto do próprio gesto. */
  reset() { this.turn = 0; this.replyUntil = 0; this.duo?.fill(-1, 0, this.n); this.t = 0; this.ola = 0; this.gone = [0, 0, 0]; this.want = [0, 0, 0]; this.acc = 0; this.late = null; for (let i = 0; i < this.n; i++) { this.next[i] = 0; this.olaT[i] = Infinity; if (this.st[i]) this.mass.lay[i].show(this.mass.slot[i]); this.st[i] = 0; } for (const c of this.chant) c.end = 0; this.fresh = true; }

  /** Ficha do humor de cada grupo (o mesmo objeto de Atmosphere.side), clima e intensidade. */
  bind(side) { this.side = side; }
  _pick(tab, f, can) { let s = 0; const r = this.r; for (const q of tab) if (!(q[3] & ~can)) s += q[1] + (q[2] - q[1]) * f; let k = r() * s; for (const q of tab) if (!(q[3] & ~can)) { k -= q[1] + (q[2] - q[1]) * f; if (k <= 0) return q[0]; } return tab[0][0]; }
  /** Começa o gesto e marca a hora de pensar de novo. */
  _set(i, id, t, dur, fade, o = {}) {
    const pal = this.duo[i];
    if (pal >= 0) { this.duo[pal] = -1; this.duo[i] = -1; }
    if (this.reduced) id = CALM.get(id) ?? id;
    const M = this.mass, r = this.r, q = CLIPS[id]; let sp = o.sp ?? 0.86 + 0.28 * fr(this.rn[i] * 71.3), mir = o.mir ?? fr(this.rn[i] * 31.7 + t * 0.37) < 0.5; if (this.fresh) fade = 0.01; if (q.sit !== CLIPS[this.cur[i]].sit) fade = Math.max(fade, q.sit ? 0.75 : 0.42); if (this.reduced) sp *= 0.7;
    if (PAIRED.has(id) && o.mir === undefined) mir = this.R[i] < 0 || (this.L[i] >= 0 && fr(this.rn[i] * 13.3) < 0.5);
    const org = this.grp[i] === 2;
    let ph = o.ph ?? (q.beats ? (r() - .5) * (org ? .05 : .16) / q.beats : r());
    // A malha conta o tempo global. Quem acaba de reagir começa com o joelho flexionado.
    if (LIFT.has(id)) ph = -t * q.k * sp;
    // O grito atravessa blocos da bancada. A resposta do outro bloco cai dois tempos depois.
    if (id === ID['bounce-call'] || id === ID['clap-arc'] || id === ID['scarf-roll']) {
      if ((Math.floor(this.P[i].x / 12) + Math.floor(this.P[i].z / 12)) & 1) ph -= .5;
    }
    M.lay[i].clip(M.slot[i], id, mir, t, fade, sp, ph); this.cur[i] = id; this.next[i] = t + (q.once ? q.dur / sp : dur);
  }
  /** Só na chegada da notícia. O degrau reage em cadeia, sem sorteio do jogo nem relógio à parte. */
  commotion(kind, side, origin) {
    if (!this.n || this.reduced || this.A?.closedDoors) return;
    const thrown = kind === 'crowd:objects', duck = thrown || kind === 'crowd:brawl';
    const chase = kind === 'crowd:invasion', fight = kind?.startsWith('fight:');
    const card = kind === 'yellow' || kind === 'red';
    if (!duck && !chase && !fight && !card) return;
    const t = this.t, turn = ++this.turn, q = this.replies ??= new Int16Array(this.mass.max);
    q.fill(0, 0, this.n); this.replyUntil = t + .98;
    // O sinal do gesto indica o lado. Os índices vêm da fileira antes do embaralhamento.
    for (let i = 0; i < this.n; i++) {
      if (q[i] || this.st[i] || this.type[i] >= TYPE.father || this.duo[i] >= 0) continue;
      const p = this.P[i], mine = (this.grp[i] === 1) === (side === 1);
      const r = fr(this.rn[i] * 13.71 + turn * .38197);
      if (r >= (card ? .44 : duck && mine ? .84 : .63)) continue;
      const j = this.R[i], v = fr(this.rn[i] * 47.13 + turn * .23);
      const wait = origin ? Math.min(.59, Math.hypot(p.x - origin.x, p.z - origin.z) * .034)
        : fr((p.k ?? i) / 12 + turn * .37) * (card ? .25 : .54);
      const at = t + .06 + wait + .14 * this.rn[i];
      let id;
      if (duck && (mine || r < .35)) {
        id = ID['duck-peek'];
        if (v < .37 && j >= 0 && !q[j] && !this.st[j] && this.duo[j] < 0 && this.type[j] < TYPE.father &&
            this.type[i] !== TYPE.kid && this.grp[j] === this.grp[i] && Math.abs(p.y - this.P[j].y) < .15) {
          // A mão vai na direção de +x local. O vizinho se agacha um pouco antes.
          q[j] = -id; this.next[j] = at; this.olaT[j] = Infinity;
          q[i] = ID['mind-head']; this.next[i] = at + .095; this.olaT[i] = Infinity; continue;
        }
        if (v > (thrown ? .53 : .77) && (this.can[i] & CAN.snack)) id = ID['save-cup'];
      } else if (chase || duck) id = v < .46 ? ID.binoculars : ID['wrong-way'];
      else if (v < (kind === 'red' || kind === 'fight:final' ? .48 : .14)) id = ID['lost-count'];
      else if (fight && v > .78) id = ID.binoculars;
      else id = mine ? ID['all-ball'] : ID['balcony-ref'];
      q[i] = (id === ID['save-cup'] || this.rn[i] < .5) ? id : -id; this.next[i] = at; this.olaT[i] = Infinity;
    }
  }
  _turned(i, s) { return sm(fr(this.rn[i] * 11.9) - 0.05, fr(this.rn[i] * 11.9) + 0.05, (s.pNow || 0) * 1.1 - 0.05) > 0.5; }
  think(i, t) {
    if (this.st[i]) return this._trip(i, t); const g = this.grp[i], s = this.side[g], m = MOOD[s.name] ? s.name : 'base', W = MOOD[m], ty = this.type[i], r = this.r, fest = FEST.has(m), I = this.I; if (ty === TYPE.rider) { this.next[i] = Infinity; return; }
    if (!this.reduced && t < this.replyUntil && this.replies[i]) {
      const reply = this.replies[i]; this.replies[i] = 0;
      this._set(i, Math.abs(reply), t, 0, .17, { mir: reply < 0, ph: 0 }); return;
    }
    let f = clamp(this.e[i] * (0.62 + 0.55 * I), 0, 1), can = this.can[i], dur = W[4] + (W[5] - W[4]) * r(); const fade = W[6] * (0.8 + 0.5 * r());
    if (this._turned(i, s) && m !== 'goal') { this._set(i, r() < 0.7 ? ID.cross : ID.hips, t, 4 + 5 * r(), 0.8); return; }
    if (ty === TYPE.father || ty === TYPE.umbrella) { const up = fest || (m === 'attack' && r() < 0.3), F = ty === TYPE.father, id = F ? (up ? ID['shoulders-hop'] : ID.shoulders) : up ? ID['umbrella-hop'] : ID.umbrella, ph = up ? 0 : fr(this.rn[i] * 5.1); this._set(i, id, t, up ? 1.8 + 2 * r() : 3 + 3 * r(), 0.4, { ph, mir: false, sp: 1 }); if (F) { const j = this.mate[i]; if (j < this.n) this._set(j, up ? ID['ride-hop'] : ID.ride, t, 1e9, 0.4, { ph, mir: false, sp: 1 }); } return; }
    if (ty === TYPE.wall) { this._set(i, fest ? ID['ride-hop'] : m === 'hands' || m === 'lost' ? ID['sit-hold'] : r() < 0.6 ? ID['sit-legs'] : r() < 0.5 ? ID['sit-clap'] : ID['sit-eat'], t, dur, 0.5); return; }
    if (ty === TYPE.kid && !(m === 'goal' || m === 'lost' || m === 'hands' || m === 'rest')) { if (can & CAN.seat && r() < 0.35 && m === 'base') this._set(i, ID['sit-legs'], t, dur, 0.6); else this._set(i, this._pick(STAND.kid, fest ? 1 : 0.5, can), t, 1.4 + 2 * r(), 0.35); return; }
    if (t < this.ola && m === 'base' && g < 2) { const seat = can & CAN.seat; this._set(i, seat ? (r() < 0.6 ? ID.sit : ID['sit-clap']) : r() < 0.6 ? ID.idle : ID.clap, t, 3 + 3 * r(), 0.6); return; } // esperando a ola passar
    // Senta ou levanta? Quem é calmo levanta por último.
    const P = clamp(W[2] - W[3] * (s.d || 0) - (W[2] > 0.3 ? 0.3 * (I - 0.3) + 0.22 * (this.A?.hype || 0) : 0), 0, 1), sit = !!(can & CAN.seat) && this.rs[i] < P; if (ty === TYPE.chair && sit && m === 'base') { this._set(i, r() < 0.7 ? ID['sit-chair'] : r() < 0.5 ? ID['sit-drink'] : ID['sit-fan'], t, dur, 0.6); return; }
    if (ty === TYPE.radio && m !== 'goal' && m !== 'rest' && m !== 'hands' && r() < 0.8) { this._set(i, sit ? ID['sit-radio'] : ID.radio, t, dur * 1.4, fade); return; } if (ty === TYPE.cold && r() < 0.6 && !(m === 'hands' || m === 'rest')) { this._set(i, m === 'goal' || m === 'win' ? ID.applaud : sit ? ID['sit-cross'] : ID.cross, t, dur * 1.3, fade); return; }
    if (ty === TYPE.couple && (m === 'base' || m === 'support' || m === 'party') && !sit && r() < 0.6) { const j = this.mate[i], right = this.R[i] === j; this._set(i, right ? ID.couple : ID['couple-in'], t, dur, 0.6, { mir: !right }); return; }
    if (sit) { this._set(i, this._pick(SIT[W[0]], f, can), t, dur, fade); return; }
    if (can & CAN.scarf && !this.reduced && this.chorus?.[g].w > 0 && (m === 'goal' || SING.has(m))) {
      const signal = this.chorus[g];
      if (fr(this.rn[i]*11.3 + Math.floor(this.beat/16)*.38) < Math.min(.67, .72*signal.w)) {
        const timing = scarfTiming(this.P[i], signal, s.wave);
        if (timing) {
          this._set(i, m === 'goal' ? ID['scarf-echo'] : ID['scarf-call'], t, dur, fade, timing);
          return;
        }
      }
    }
    // Coreografia: a organizada segue o puxador; no resto, quem é mais animado entra no embalo.
    if (SING.has(m)) { const c = this.chant[g]; if (r() < (g === 2 ? 0.84 - (m === 'attack' || m === 'worry' ? 0.35 : 0) : f * f * (m === 'party' ? 0.9 : 0.55 + 0.4 * I)) && !((NEED[CLIPS[c.id].name] || 0) & ~can)) { this._set(i, c.id, t, Math.min(Math.max(1.2, c.end - t), 6 + 5 * r()), 0.4, { mir: CLIPS[c.id].beats === 4 ? false : undefined }); return; } }
    let id = this._pick(STAND[W[1]], m === 'goal' || m === 'jeer' ? clamp(f + 0.25, 0, 1) : f, can);
    if (HUG.has(id)) { // abraço e toque de mãos só entre vizinhos do mesmo time
      const R = this.R[i], L = this.L[i];
      const ok = j => j >= 0 && this.grp[j] === g && !this.st[j] && this.type[j] < TYPE.father && (this.can[j] & CAN.adult) && !HUG.has(this.cur[j]);
      const right = ok(R) && (!ok(L) || r() < .5), j = right ? R : ok(L) ? L : -1;
      if (j < 0) id = m === 'goal' || m === 'win' ? ID.jump : ID.applaud;
      else {
        const ph = r(), sp = .9 + .2*r(), d = Math.max(1.3, dur);
        this._set(i, id, t, d, .22, { mir: !right, ph, sp });
        this._set(j, id, t, d + .1*r(), .26, { mir: right, ph, sp });
        if (id === ID['high-five']) { this.duo[i] = j; this.duo[j] = i; }
        return;
      }
    }
    this._set(i, id, t, dur, fade);
  }

  /** O grupo g mudou de humor: cada um percebe no seu tempo. wave: { x, z } de onde a notícia parte. */
  _news(g, s, same) {
    const L = LAT[s.name] || LAT.base, t = this.t, r = this.r, wave = s.name === 'goal' || (s.name === 'lost' && s.wave < .3 && (s.ox || s.oz)), P = this.P; if (RUSH.has(s.name)) { this.lap = null; this.ola = 0; for (let i = 0; i < this.n; i++) this.olaT[i] = Infinity; }
    for (let i = 0; i < this.n; i++) {
      if (this.grp[i] !== g || this.st[i] || this.type[i] === TYPE.rider) continue;
      if (t < this.replyUntil && this.replies[i]) continue;
      const j = this.duo[i];
      if ((j >= 0 && j < i) || (same && r() > .3)) continue;
      let d = L[0] + (L[1] - L[0]) * r() * this.slow[i];
      if (wave) d += Math.hypot(P[i].x - s.ox, P[i].z - s.oz) / this.newsSpeed;
      if (wave || this.next[i] > t + d || this.fresh) this.next[i] = this.fresh ? t : t + d;
      // Uma nova jogada interrompe o toque das mãos dos dois ao mesmo tempo.
      if (j >= 0) this.next[j] = this.next[i];
    }
  }
  update(dt, t, beat) {
    this.t = t; this.beat = beat; const S = this.side, n = this.n; if (!S || !n) return; this.mass.watch(this.P); for (let g = 0; g < 3; g++) { const s = S[g], q = this.seen[g] || (this.seen[g] = { name: '', d: 0, wave: 99 }), again = s.wave < q.wave && s.wave < 0.3; if (s.name !== q.name || again) this._news(g, s, false); else if (Math.abs((s.d || 0) - q.d) > 0.12) this._news(g, s, true); else { q.wave = s.wave; continue; } q.name = s.name; q.d = s.d || 0; q.wave = s.wave; }
    for (let g = 0; g < 3; g++) { const c = this.chant[g]; if (t < c.end) continue; const band = this.A ? (g === 1 ? this.A.guestBand : this.A.band) : 2; let id = this._pick(CHANT, clamp(this.I * 0.9 + (g === 2 ? 0.2 : 0), 0, 1), 1023); if (!band && QUIET.has(id)) id = ID['clap-over']; const was = c.id; c.id = id; c.end = t + (12 + 8 * Math.floor(this.r() * 3)) / this.bps; if (was !== id && !this.fresh) for (let i = 0; i < n; i++) if (this.grp[i] === g && this.cur[i] === was) this.next[i] = Math.min(this.next[i], t + this.r() * (g === 2 ? 0.7 : 1.6)); }
    this._flow(dt, t); const N = this.next, O = this.olaT; for (let i = 0; i < n; i++) { if (t >= N[i]) this.think(i, t); else if (t >= O[i]) { O[i] = Infinity; if (!this.st[i] && this.type[i] < TYPE.father) this._set(i, CLIPS[this.cur[i]].sit ? ID['ola-sit'] : ID.ola, t, 0, 0.22, { sp: 0.95 + 0.12 * this.r() }); } } this.fresh = false; this.mass.flush();
  }

  // ---- Ola
  /** Começa a ola: `laps` voltas (1 ou 2), `lap` segundos cada (até 9,6), a partir do ângulo a0 e no sentido dir. Quem não gosta fica sentado.
   *  Os tetos existem por causa do som, que canta todas as voltas no primeiro aviso e ignora outro em menos de 12 s: assim o aviso da segunda volta nunca dobra o canto. */
  startOla({ laps = 2, lap = 8, a0 = 2.4, dir = 1 } = {}) { laps = clamp(Math.round(laps), 1, 2); lap = clamp(lap, 5, 9.6); this.onOla?.(laps, lap); const t = this.t + 1.8, w = PI * 2 / lap; this.ola = t + laps * lap + 1; for (let i = 0; i < this.n; i++) if (this.grp[i] < 2 && !this.st[i]) this.next[i] = Math.min(this.next[i], this.t + 1.4 * this.r()); this.olaPlan = { t0: t, w, a0, dir, laps }; for (let i = 0; i < this.n; i++) { if (this.e[i] < 0.16 || this.type[i] === TYPE.cold) continue; const a = fr((this.ang[i] - a0) * dir / (PI * 2)); this.olaT[i] = t + 0.4 + a * lap + (this.r() - 0.5) * 0.22; } this.lap = { n: laps - 1, at: t + 0.4 + lap, lap }; }

  // ---- Gente que vai e volta. st: 0 no lugar, 1 fora, 2 saindo, 3 chegando
  _trip(i, t) {
    const M = this.mass, L = M.lay[i], j = M.slot[i]; if (this.st[i] === 2) { this.st[i] = 1; L.hide(j); this.next[i] = Infinity; } else if (this.st[i] === 3) { this.st[i] = 0; L.show(j); this.next[i] = t; this.think(i, t); } else this.next[i] = Infinity;
  }
  /** Sai do lugar andando de lado até o corredor. */
  leave(i, sad = false) {
    if (this.st[i] || this.type[i] === TYPE.rider || this.type[i] === TYPE.father || this.type[i] === TYPE.wall) return false; const t = this.t, M = this.mass, L = M.lay[i], j = M.slot[i], to = this.to[i], P = this.P[i]; if (!to) { if (!this.onAisle?.(i, 'floor', sad)) return false; this.st[i] = 1; this.next[i] = Infinity; L.hide(j); return true; }
    const d = clamp(to, -5.5, 5.5), T = Math.max(0.5, Math.abs(d) / 1.25), late = 0.35 * this.slow[i]; this._set(i, ID['walk-side'], t, T + late, 0.5, { mir: d < 0, sp: 1.05 }); L.go(j, 0, d, t + late, T); this.st[i] = 2; this.next[i] = t + T + late; this.onAisle?.(i, 'out', sad, T + late, P); return true;
  }
  /** Volta (ou chega atrasado): do corredor até o lugar. */
  arrive(i, wait = 0) { if (this.st[i] !== 1) return; const t = this.t + wait, M = this.mass, L = M.lay[i], j = M.slot[i], d = clamp(this.to[i] || (this.rn[i] < 0.5 ? -2 : 2), -5.5, 5.5), T = Math.max(0.5, Math.abs(d) / 1.25); L.go(j, d, 0, t, T); this._set(i, ID['walk-side'], t, T, 0.01, { mir: d > 0, sp: 1.05 }); this.st[i] = 3; this.next[i] = t + T; }
  /** Tira do lugar, antes do jogo, quem vai chegar atrasado. */
  setLate(k, dur) { const L = []; for (let i = 0; i < this.n; i++) if (this.to[i] && this.type[i] < TYPE.father && this.grp[i] < 2 && this.r() < k) { this.st[i] = 1; this.next[i] = Infinity; this.mass.lay[i].hide(this.mass.slot[i]); L.push(i); } this.late = { L, t0: this.t, dur, k: 0, on: false }; }
  /** O jogo começou: os atrasados vão entrando. */
  letIn() { if (this.late && !this.late.on) { this.late.on = true; this.late.t0 = this.t; } }
  /** Fração de cada grupo que quer ir embora, e o ritmo em pessoas por segundo. A ordem é a da paciência. */
  setExit(g, k, rate = 6, sad = true) { this.want[g] = k; this.rate = rate; this.sad = sad; }
  _flow(dt, t) {
    const Q = this.late; if (Q && Q.on) { const to = Math.min(Q.L.length, Math.floor(Q.L.length * clamp((t - Q.t0) / Q.dur, 0, 1))); while (Q.k < to) { const i = Q.L[Q.k++]; if (this.onAisle?.(i, 'in')) continue; this.arrive(i); } if (Q.k >= Q.L.length) this.late = null; }
    const p = this.lap; if (p && p.n > 0 && t >= p.at) { this.onOla?.(p.n, p.lap); p.n--; p.at += p.lap; const q = this.olaPlan; for (let i = 0; i < this.n; i++) { if (this.e[i] < 0.12) continue; const a = fr((this.ang[i] - q.a0) * q.dir / (PI * 2)); this.olaT[i] = t + a * p.lap + (this.r() - 0.5) * 0.22; } }
    if (!(this.want[0] || this.want[1] || this.want[2])) return; if (!this.order) { this.order = [[], [], []]; for (let i = 0; i < this.n; i++) if (this.type[i] !== TYPE.rider && this.type[i] !== TYPE.father && this.type[i] !== TYPE.wall) this.order[this.grp[i]].push(i); for (const o of this.order) o.sort((a, b) => this.loyal[a] - this.loyal[b]); this.pos = [0, 0, 0]; }
    this.acc = Math.min(this.acc + dt * this.rate, 12); for (let guard = 0; this.acc >= 1 && guard < 40; guard++) { this.acc--; let g = -1, b = 0.001; for (let q = 0; q < 3; q++) { const d = this.want[q] - this.pos[q] / Math.max(1, this.order[q].length); if (d > b && this.pos[q] < this.order[q].length) { b = d; g = q; } } if (g < 0) break; if (this.leave(this.order[g][this.pos[g]++], this.sad)) this.gone[g]++; }
  }
  /** Quem saiu no intervalo volta. */
  comeBack(dur = 9) { const L = []; for (let i = 0; i < this.n; i++) if (this.st[i] === 1) L.push(i); this.late = { L, t0: this.t, dur, k: 0, on: true }; this.want = [0, 0, 0]; this.order = null; this.gone = [0, 0, 0]; }
  /** Gente em pé perto de um ponto, para quem precisa de um rosto (vendedor, câmera). */
  near(x, z, r = 2) { let b = -1, bd = r; for (let i = 0; i < this.n; i++) { if (this.st[i] || this.type[i] >= TYPE.father) continue; const d = Math.hypot(this.P[i].x - x, this.P[i].z - z); if (d < bd) { bd = d; b = i; } } return b; }
  /** Um gesto pedido de fora para uma pessoa só. */
  gesture(i, name, dur = 2, o) { if (i < 0 || i >= this.n || this.st[i]) return; this._set(i, ID[name], this.t, dur, 0.35, o); }
}
const RUSH = new Set(['goal', 'strike', 'hope', 'jeer', 'hands', 'saved', 'boo', 'riot', 'hush', 'rest', 'win', 'applause']);
