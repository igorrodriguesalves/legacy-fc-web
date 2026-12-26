// Mascote do clube: o bicho (ou a figura do interior) de fantasia que anima a torcida, dança no gol e tropeça na beira do campo.
// SÓ VOZ E PRESENÇA: nenhuma conta do jogo lê este módulo. Tudo é DERIVADO da semente do jogo e do clube (nome e cores):
// não há campo no save, não há `migrate` e `state.rng` não é tocado. A mesma semente e o mesmo clube dão sempre o mesmo mascote,
// em qualquer divisão; clube com bicho no nome ("Lagoa do Sapo", "Corujão da Madrugada") ganha o bicho do nome.
//
//   mascotOf(team, state?)  → { id, species, label, article, name, full, line, way, costume, colors: { fur, belly, detail, shirt, trim } }
//   mascotInfo(state)       → o do seu clube, mais { club, rival: mascote do rival ou null, text }
//
// Tudo fictício: nenhum mascote, apelido ou personagem de verdade (tests/mascot.test.mjs guarda a lista de bloqueio).
import { hashString } from './rng.js';

const hex = (c, fallback) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : fallback);
/** Mistura duas cores '#rrggbb' (k = 0 devolve a, k = 1 devolve b). */
const mix = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
const luma = (c) => (parseInt(c.slice(1, 3), 16) * 0.299 + parseInt(c.slice(3, 5), 16) * 0.587 + parseInt(c.slice(5, 7), 16) * 0.114) / 255;

/**
 * As espécies. `fur`, `belly` e `detail` dizem de onde vem cada tinta da fantasia: cor fixa do bicho, ou 'primary' | 'secondary' (cores do clube).
 * `hint`: palavra no nome do clube que puxa a espécie (a primeira da lista que casar vence). `names`: como a torcida chama; `ways`: o jeito dele.
 */
export const MASCOT_SPECIES = [
  { id: 'sapo', label: 'sapo', article: 'o', fur: '#6fb548', belly: '#e9e2a8', detail: '#d94f3a', hint: /sapo|brejo|brejal|igarap|lagoa/i,
    names: ['Seu Brejo', 'Coaxo', 'Pula-Poça', 'Papo Cheio', 'Cururu', 'Lodo'],
    ways: ['Pula a placa de publicidade a cada gol e quase sempre cai do lado certo.', 'Coaxa no ouvido do bandeirinha até levar bronca do quarto árbitro.'] },
  { id: 'coruja', label: 'coruja', article: 'a', fur: '#8a6a4a', belly: '#e8dcc2', detail: '#f2b632', hint: /coruj|noite|madrugad|bo[êe]mi|estrela-d/i,
    names: ['Dona Sentinela', 'Olho Vivo', 'Professora', 'Vigia', 'Madrugada', 'Pisca'],
    ways: ['Não pisca em jogo noturno e cochila em pé nos de domingo de manhã.', 'Gira a cabeça para acompanhar o contra-ataque e fica tonta no meio do caminho.'] },
  { id: 'boi', label: 'boi', article: 'o', fur: '#f1ece0', belly: '#f7f3ea', detail: '#3a2a22', hint: /\bboi\b|vaqueir|berrante|pampa|lanceir|la[çc]ador/i,
    names: ['Chocalho', 'Seu Mugido', 'Pé-Duro', 'Boi Estrelo', 'Marruá', 'Carro de Boi'],
    ways: ['Entra em campo de chocalho no pescoço e empaca na frente do banco visitante.', 'Dança de lado, pisa no próprio rabo e agradece como se fosse ensaiado.'] },
  { id: 'jegue', label: 'jegue', article: 'o', fur: '#9a8f86', belly: '#e6ddd0', detail: '#4a3c34', hint: /tropeir|mascate|estrada|feira|ver-o-peso/i,
    names: ['Empacado', 'Seu Zurro', 'Orelhudo', 'Teimoso', 'Cangalha', 'Coice'],
    ways: ['Empaca na boca do túnel e só anda quando a charanga toca.', 'Zurra na hora do pênalti contra. Jura que é coincidência.'] },
  { id: 'peixe', label: 'peixe', article: 'o', fur: 'primary', belly: 'secondary', detail: '#f2c14e', hint: /peixe|mar[ée]|saveir|jangad|remador|regata|enseada|arrecife|farol|mar[íi]tim|[áa]guas|baía|baia|\brio\b|ilha|dunas|salineir/i,
    names: ['Lambari', 'Piaba', 'Seu Escama', 'Traíra', 'Bagre Ensaboado', 'Isca'],
    ways: ['Escorrega no gramado molhado e diz que é o nado de peito dele.', 'Não tem pé para chutar, mas bate palma de nadadeira como ninguém.'] },
  { id: 'espantalho', label: 'espantalho', article: 'o', fur: '#e3c069', belly: 'primary', detail: 'secondary', hint: /canavial|cafezal|safra|girassol|vindima|erva-mate|cacau|baba[çc]u|goiabeir|cajueir|milh|ro[çc]a|queijeir|usina/i,
    names: ['Seu Palha', 'Zé do Milharal', 'Remendo', 'Chapéu Furado', 'Espanta-Zebra', 'Palhoça'],
    ways: ['Perde palha a cada tropeço. O roupeiro varre a beira do campo no intervalo.', 'Fica de braços abertos atrás do gol adversário para espantar a zebra.'] },
  { id: 'bode', label: 'bode', article: 'o', fur: '#e9e4d8', belly: '#f6f2e8', detail: '#6b5a48', hint: /bode|sert[ãa]o|mandacaru|nordeste|caatinga|espinha[çc]o|pedra/i,
    names: ['Marrada', 'Seu Barbicha', 'Berro Grosso', 'Cabeçada', 'Chifre Torto', 'Pé de Serra'],
    ways: ['Comemora gol de cabeça dando marrada na placa. A placa já pediu transferência.', 'Mastiga a rede do gol quando o jogo está parado.'] },
  { id: 'jacare', label: 'jacaré', article: 'o', fur: '#4f8f4a', belly: '#e6d98a', detail: '#f4f1e6', hint: /jacar|pantan|mangue|alagad/i,
    names: ['Bocão', 'Seu Dentuço', 'Mordida', 'Papo-Amarelo', 'Bocejo', 'Couro Grosso'],
    ways: ['Abre a boca para cantar o hino e a criançada sai correndo.', 'Deita atrás do gol para tomar sol e só levanta com o grito de gol.'] },
  { id: 'tatu', label: 'tatu', article: 'o', fur: '#b98f62', belly: '#ead9bd', detail: '#7a5a3c', hint: /tatu|terra|poeir|toco|buraco|ferrolho|alto-forno|oficina/i,
    names: ['Cavuca', 'Seu Toca', 'Buraqueiro', 'Casca Grossa', 'Cascudo', 'Enrolado'],
    ways: ['Quando o time leva gol, se enrola feito bola e rola até a bandeirinha.', 'Cava o gramado de nervoso em cobrança de pênalti. O jardineiro não acha graça.'] },
  { id: 'onca', label: 'onça', article: 'a', fur: '#e9b23c', belly: '#f6ead0', detail: '#3a2a1c', hint: /on[çc]a|mata|sering|jequitib|cerrado|marajoar/i,
    names: ['Dona Pinta', 'Rosnado', 'Unha', 'Bigoduda', 'Miadão', 'Pintas'],
    ways: ['Encara o banco visitante o jogo inteiro e ronrona quando ganha cafuné da torcida.', 'Dá o bote na bola do aquecimento e leva um tempo para devolver.'] },
  { id: 'periquito', label: 'periquito', article: 'o', fur: 'primary', belly: 'secondary', detail: '#f2a03a', hint: /periquit|papagai|arara|pinh|ip[êe]|verde|tropic|goiab/i,
    names: ['Tagarela', 'Matraca', 'Seu Alpiste', 'Pio', 'Fofoqueiro', 'Assobio'],
    ways: ['Repete a bronca do treinador dois segundos depois, um tom acima.', 'Bate asa na frente do goleiro rival no aquecimento. Chama isso de estudo.'] },
  { id: 'capivara', label: 'capivara', article: 'a', fur: '#a9743f', belly: '#d9b88a', detail: '#4a3424', hint: /capivar|ponte|beira|vargem|sereno|caixa-d/i,
    names: ['Dona Sossego', 'Cochilo', 'Tranquilina', 'Capim-Gordura', 'Remanso', 'Seu Brejeiro'],
    ways: ['Nada abala. Já assistiu a uma virada inteira sentada na bola reserva.', 'Atravessa a beira do campo no passo dela, e o gandula que espere.'] },
  { id: 'galo', label: 'galo', article: 'o', fur: '#f4efe2', belly: '#fbf8f0', detail: '#d6372f', hint: /galo|galinh|granja|terreiro|matriz|coreto/i,
    names: ['Esporão', 'Seu Crista', 'Canta-Cedo', 'Despertador', 'Fuzuê', 'Poleiro'],
    ways: ['Canta antes do apito inicial e cisca na marca do pênalti para dar sorte.', 'Tropeça na própria crista toda rodada, e a torcida pede bis.'] },
  { id: 'caramelo', label: 'vira-lata caramelo', article: 'o', fur: '#c98a3c', belly: '#f0d9b0', detail: '#3a2a1c', hint: /caramelo|vira-lata|suburban|esquina|bairro|candango/i,
    names: ['Farofa', 'Pulguento', 'Seu Latido', 'Fuçador', 'Abana-Rabo', 'Sem Coleira'],
    ways: ['Corre atrás da bola do aquecimento e esquece que é o mascote.', 'Deita na frente do banco e só sai com promessa de espetinho.'] },
];
const BY_ID = Object.fromEntries(MASCOT_SPECIES.map((s) => [s.id, s]));
export const MASCOT_IDS = MASCOT_SPECIES.map((s) => s.id);

const seedOf = (state) => `${state?.sim?.seed ?? 'antigo'}`;
/** "do Vindima", "do Legacy FC": clube é masculino no jogo inteiro (docs/GLOSSARIO.md). */
const ofClub = (name) => `do ${name}`;

/** Mascote de um clube ({ id?, name, colors }). `state` só empresta a semente; sem ele, vale a do save antigo. Devolve null sem nome de clube. */
export function mascotOf(team, state = null) {
  const club = String(team?.name || '').trim(); if (!club) return null;
  const key = `${seedOf(state)}:${club}:mascote`, h = hashString(key), named = MASCOT_SPECIES.find((s) => s.hint.test(club));
  const sp = named || MASCOT_SPECIES[h % MASCOT_SPECIES.length], h2 = hashString(`${key}:nome`), h3 = hashString(`${key}:jeito`);
  const name = sp.names[h2 % sp.names.length], way = sp.ways[h3 % sp.ways.length];
  const c1 = hex(team?.colors?.primary, '#0b7a80'), c2 = hex(team?.colors?.secondary, '#f2c14e'), ink = (v) => (v === 'primary' ? c1 : v === 'secondary' ? c2 : v);
  let fur = ink(sp.fur), belly = ink(sp.belly); const detail = ink(sp.detail);
  // Pelo e camisa não podem se confundir: bicho da cor da camisa clareia (ou escurece) um tanto, e a barriga nunca some no pelo.
  if (sp.fur !== 'primary' && Math.abs(luma(fur) - luma(c1)) < 0.12) fur = mix(fur, luma(fur) > 0.5 ? '#ffffff' : '#000000', 0.28);
  if (Math.abs(luma(belly) - luma(fur)) < 0.1) belly = mix(belly, luma(fur) > 0.55 ? '#3a2f28' : '#ffffff', 0.4);
  return {
    id: `mascote:${sp.id}:${h2 % sp.names.length}`, species: sp.id, label: sp.label, article: sp.article, name, way,
    full: `${name}, ${sp.article} ${sp.label} ${ofClub(club)}`, line: `${name}, ${sp.article} ${sp.label}`,
    costume: `mascote-${sp.id}`, colors: { fur, belly, detail, shirt: c1, trim: c2 },
  };
}

/** O mascote do seu clube e o do rival, para as telas. null se o estado não tiver clube. */
export function mascotInfo(state) {
  const club = state?.club; if (!club?.name) return null;
  const m = mascotOf(club, state), me = (state.teams || []).find((t) => t.isPlayer), rv = me?.rivalId ? (state.teams || []).find((t) => t.id === me.rivalId) : null, rival = rv ? mascotOf(rv, state) : null;
  return { ...m, club: club.name, rival: rival ? { ...rival, club: rv.name } : null, icon: 'paw-print', text: `${m.full}. ${m.way}` };
}

/** Para a bancada e os testes: o mascote de uma espécie, com as cores dadas. */
export function mascotOfSpecies(id, colors = {}, n = 0) {
  const sp = BY_ID[id]; if (!sp) return null; const c1 = hex(colors.primary, '#0b7a80'), c2 = hex(colors.secondary, '#f2c14e'), ink = (v) => (v === 'primary' ? c1 : v === 'secondary' ? c2 : v);
  const name = sp.names[n % sp.names.length]; return { id: `mascote:${sp.id}:${n % sp.names.length}`, species: sp.id, label: sp.label, article: sp.article, name, way: sp.ways[n % sp.ways.length], full: `${name}, ${sp.article} ${sp.label}`, line: `${name}, ${sp.article} ${sp.label}`, costume: `mascote-${sp.id}`, colors: { fur: ink(sp.fur), belly: ink(sp.belly), detail: ink(sp.detail), shirt: c1, trim: c2 } };
}
