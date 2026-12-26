// Quem é cada pessoa do jogo, para o retrato: pele, corte, cor, barba e os traços miúdos do rosto.
// Sem DOM e sem Three.js: roda no navegador, no Node e com a cena desligada.
//
// A PARTE DE CIMA É A DO BONECO 3D: vem de `appearanceOf(id)` em js/scene/appearance.js (puro), a mesma função que veste o ator em
// js/scene/actors-look.js. O que a cena decide depois, na hora de vestir (actors.js `setLook`, actors-look.js `dress`), é repetido aqui:
//   só a camisa de linha aparece descolorida (goleiro e funcionário ficam com a cor natural); o goleiro sorteado com boné usa boné;
//   a faixa na cabeça só existe em quem joga e em cinco cortes; o que vier fixo (corte, barba, cor) vale mais que o sorteio.
// Os traços finos do retrato e dos closes em Ultra vêm de faceTraits, com outro sorteio pela mesma chave.
import { appearanceOf, faceTraits, playerKey, foeKey, hash, SKINS, HAIRS, STYLES, BEARDS } from '../scene/appearance.js';

export { hash, SKINS, HAIRS, STYLES, BEARDS };

/** Faixa na cabeça só aparece nestes cortes (cabelo() em js/scene/actors-look-mat.js). */
const BAND = ['afro', 'long', 'dreads', 'side', 'fringe'];
/** Boné do goleiro: a cor que a partida dá a ele (o detalhe escuro do uniforme de goleiro em js/scene/match.js). */
export const KEEPER_CAP = '#22282e';

/**
 * Aparência completa a partir do identificador estável.
 * o: { skin?, hair?, style?, beard?, headband?, age?, female?, athlete?, keeper?, cap?, glasses? } — o que vier fixo vale mais que o sorteio.
 * Devolve um objeto simples (JSON), o mesmo que o desenho recebe: ver docs/ROSTOS.md.
 */
export function lookFromId(id, o = {}) {
  const key = String(id), athlete = o.athlete !== false, role = !athlete ? 'staff' : o.keeper ? 'keeper' : 'player', A = appearanceOf(key, { skin: o.skin, hair: o.hair, role });
  const line = role === 'player' && !o.style;
  // Fora da camisa de linha a cena usa a cor que recebeu de quem vestiu o ator, ou a da sobrancelha (setLook em actors.js): natural, nunca descolorida.
  const hair = line ? A.hair : o.hair || A.brow;
  const beard = o.female ? 0 : typeof o.beard === 'string' ? Math.max(0, BEARDS.indexOf(o.beard)) : o.beard === false ? 0 : o.beard === true ? Math.max(2, BEARDS.indexOf(A.beard)) : Number.isFinite(o.beard) ? o.beard : Math.max(0, BEARDS.indexOf(A.beard));
  const keeperCap = role === 'keeper' && !o.style && o.cap === undefined && A.cap, style = keeperCap ? 'cap' : o.style || A.style;
  return {
    id: key, skin: A.skin, hair, brow: line ? A.brow : hair, style, bleach: !!(line && A.bleach), beard, fade: o.style ? 0.4 : A.fade, headband: !!(o.headband ?? (athlete && A.headband)) && BAND.includes(style), earring: !!A.earring, seed: A.seed, green: A.eyes === 'green',
    age: o.age ?? null, female: !!o.female, cap: keeperCap ? KEEPER_CAP : o.cap || null, glasses: o.glasses || null,
    ...faceTraits(key),
  };
}

/** Jogador do elenco, do mercado ou da base: a chave é o id dele (playerKey), como em `who()` da partida. */
export const lookOfPlayer = (p) => lookFromId(playerKey(p), { age: p.age, keeper: p.pos === 'GK' });
/** Jogador de outro clube: no campo a chave é foeKey(id do clube, nome), com o nome de state.match.sim.oppPlayers. */
export const lookOfRival = (team, p) => lookFromId(foeKey(team?.id || 'rival', p.name), { age: p.age, keeper: p.pos === 'GK' });
/** Gente que não joga (funcionário, treinador rival, repórter): a chave é livre e a pessoa não é atleta (não descolore, não usa faixa). */
export const lookOfPerson = (id, o = {}) => lookFromId(id, { athlete: false, ...o });
