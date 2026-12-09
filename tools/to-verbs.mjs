// Rewrites cards' Effects from engine kinds (k) to the verb vocabulary (FORMAT.md), one kind at a time, in every set.
//   node tools/to-verbs.mjs <kind> [<kind> …] [--write]
// Only kinds listed in REWRITE can move: each rewrite is proven first in the game repo by sim/verbs-check.mjs, which plays
// the same games with the old and new form and needs every one to match. Without --write it only lists the changes.
import fs from 'node:fs'; import path from 'node:path';
const PILE = { deck: 'deck', discard: 'discards' }, SLOT = { str: 'strengthen', enh: 'enhance', boo: 'boost' };
export const REWRITE = {
  replaceSelfDeck: e => ({ do: 'replace', what: 'this card', from: 'deck' }),
  modifyFrom: e => ({ do: 'place', from: PILE[e.from], n: e.n, ...(e.place === 'any' ? {} : { to: SLOT[e.place] }) }),
  inModify: e => ({ do: 'place', from: PILE[e.from], n: e.n, to: SLOT[e.place] }),
  inReplaceCore: e => ({ do: 'replace', what: 'the Core', from: 'deck' }),
  pullReplaceCard: e => ({ do: 'pull', from: PILE[e.from], n: e.n, then: [{ do: 'replace', what: 'this card', from: 'them', pick: 'choose' }] }),
  drawReplace: e => ({ do: 'draw', from: 'deck', n: { of: 'cardsInThisCob', mul: e.perCard }, then: [{ do: 'replay' }] }),
  staff: e => ({ do: 'draw', from: 'deck', n: { of: 'cardsInThisCob' }, then: [{ do: 'replay' }] }),
  energyDrain: e => ({ do: 'draw', from: 'deck', n: { of: 'puckTotalPower', div: 3, round: 'down', max: { of: 'cardsInThisCob' } }, then: [{ do: 'destroy', what: 'the Puck' }, { do: 'replay' }] }),
  redirect: e => ({ do: 'redirect' }),
  deflect: e => ({ do: 'deflect' }),
  destroyPong: e => ({ do: 'destroy', what: 'the Puck' }),
  polymorph: e => ({ do: 'destroy', what: 'both' }),
  commandRedirect: e => ({ do: 'redirect', ifPuck: { has: ['mind'] } }),
  cerberus: e => ({ do: 'destroy', what: 'the Puck', ifPuck: { missing: ['darkness', 'life'] } }),
  fogDeflect: e => ({ do: 'deflect', if: { boosted: true } }),
  wallDeflect: e => ({ do: 'deflect', if: { withAll: ['earth', 'air', 'fire', 'water'] } }),
  kraken: e => ({ do: 'discard', who: 'others', n: 1 }),
  treasure: e => ({ do: 'collect', what: 'this card', if: { core: false } }),
  lich: e => ({ do: 'remove', what: 'another Modifier', if: { modified: true }, then: [{ do: 'place', from: 'discards', n: { of: 'itsRawPower' } }] }),
  summonUndead: e => ({ do: 'pull', from: 'discards', n: 5, then: [{ do: 'reveal' }, { do: 'place', from: 'them', with: ['life'], to: 'strengthen' }] }),
  rapidDecay: e => ({ do: 'remove', what: 'all Modifiers', then: [{ do: 'place', from: 'deck', n: { of: 'removed', mul: 2 }, to: 'boost' }] }),
  potion: e => ({ do: 'place', from: 'deck', n: 3, if: { with: ['life'] }, then: [{ do: 'remove', what: 'this card' }] }),
  animate: e => ({ do: 'replace', what: 'the Core', from: 'deck', then: [{ do: 'place', what: 'this card', to: 'strengthen' }] }),
  raiseDead: e => ({ do: 'pull', from: 'discards', n: 5, then: [{ do: 'replace', what: 'the Core', from: 'them', pick: 'choose' }, { do: 'place', what: 'this card', to: 'enhance' }] }),
  summonFamiliar: e => ({ do: 'pull', from: 'deck', n: 5, then: [{ do: 'replace', what: 'the Core', from: 'them', pick: 'choose' }, { do: 'place', what: 'this card', to: 'enhance' }] }),
  scroll: e => ({ do: 'pull', from: 'deck', n: 1, then: [{ do: 'pull', from: 'discards', n: 1 }, { do: 'replace', what: 'any card', from: 'them', pick: 'choose' }, { do: 'place', from: 'them', to: 'boost' }] }),
  mending: e => ({ do: 'pull', from: 'discards', n: 1, then: [{ do: 'replace', what: 'any card', from: 'them' }] }),
  // gains: add { el: n } with per → add { el: Number }
  add: e => ({ is: 'gains', add: Object.fromEntries(Object.entries(e.add).map(([el, n]) => [el, perNumber(e.per, n)])) }),
  destroys: e => ({ do: 'destroy', what: 'the Collider' }),
  unblockable: e => ({ is: 'unblockable' }),
  set: e => ({ is: 'totalPower', v: e.v }),
  firstStrike: e => ({ is: 'firstStrike' }),
  immovable: e => ({ is: 'immovable' }),
  unstoppable: e => ({ is: 'unstoppable' }),
  immune: e => ({ is: 'refuses', to: e.to === 'destroys' ? 'destroy' : e.to }),
  destroyedBy: e => ({ is: 'destroyedBy', ...(e.el ? { el: e.el } : {}) }),
  grant: e => ({ is: 'colliderGains', el: e.el, ...(e.n != null ? { n: e.n } : {}) }),
  strip: e => ({ is: 'colliderLoses', el: e.el }),
  shift: e => ({ is: 'colliderShift', from: e.from, to: e.to }),
  mulStr: e => ({ is: 'strengthenRule', multiply: e.f, els: e.els }),
  noStrElPower: e => ({ is: 'strengthenRule', noElementPower: true }),
  selfDestruct: e => ({ is: 'destroyed' }),
  mimic: e => ({ is: 'copies', what: "the Collider's Always Effects" }),
  orb: e => ({ is: 'gains', add: { matching: 3 }, matching: ['earth', 'air', 'fire', 'water'] }),
  onlyBoosts: e => ({ is: 'onlySlots', slots: ['boost'] }),
  wish: e => ({ do: 'pull', who: 'another player', from: 'deck', n: 5, then: [{ do: 'replay', from: 'them', use: 'all' }] }),
  summoning: e => ({ do: 'pull', from: ['collection', 'deck', 'discards'], n: 1, then: [{ do: 'replay', core: 'them' }] }),
  fairy: e => ({ do: 'remove', what: 'all Modifiers', then: [{ do: 'place', from: 'discards', n: 1, to: 'enhance' }, { do: 'place', from: 'deck', n: 1, to: 'strengthen' }] }),
  boggart: e => ({ do: 'pull', from: 'discards', n: 5, then: [{ do: 'replay', from: 'them' }] }),
  snowball: e => ({ do: 'place', from: 'deck', n: { of: 'boosts' }, to: 'boost' }),
  silence: e => ({ do: 'skip', steps: ['react'] }),
  timeSkipIn: e => ({ do: 'skip', steps: ['automaticHit', 'immediate', 'collide'] }),
  timeSkipIm: e => ({ do: 'skip', steps: ['unblockable', 'collide'] }),
  randomBlock: e => ({ do: 'cobble', who: 'the Receiver', n: 1, pick: 'random' }),
  charm: e => ({ ifPuck: { has: ['mind'] }, do: 'place', what: 'the Core', from: 'the Puck', to: 'strengthen' }),
  gem: e => ({ do: 'place', what: 'cards', from: 'the Puck', with: ['life'], to: 'boost' }),
  remove: e => ({ do: 'remove', what: 'cards', from: 'the Puck', with: e.els }),
  wisp: e => ({ do: 'place', what: 'this card', of: 'the Puck', to: 'enhance', then: [{ do: 'redirect' }] }),
  phoenix: e => ({ w: 'before:destroyed', role: 'pong', instead: true, do: 'place', from: 'discards', n: 1, to: 'boost', then: [{ do: 'deflect' }] }),
  shield: e => ({ w: 'before:destroying', role: 'block', instead: true, do: 'redirect' }),
  deathWard: e => ({ w: 'before:destroyed', role: 'block', if: { boosted: true }, instead: true, do: 'remove', what: 'a Boost', then: [{ do: 'draw', what: 'this card' }, { do: 'replay' }] }),
  eternalFlame: e => ({ w: 'before:destroyed', role: 'block', if: { boosted: true }, do: 'remove', what: 'a Boost', then: [{ do: 'destroy', what: 'the Collider' }] }),
  bond: e => ({ w: 'after:destroyed', by: 'the Collider', do: 'destroy', what: 'the Collider' }),
  parry: e => ({ w: 'before:destroyed', role: 'block', during: 'pvp', instead: true, do: 'deflect' }),
  onDestroys: e => ({ w: 'after:destroying', role: 'block', do: 'place', from: e.from === 'deck' ? 'deck' : 'discards', n: e.n || 1, to: (e.place || 'boo') === 'str' ? 'strengthen' : 'boost' }),
  pullReplace: e => ({ do: 'pull', from: PILE[e.from], n: e.perCard ? { of: 'cardsInThisCob', mul: e.perCard } : e.n, then: [{ do: 'reveal' }, { do: 'replay', from: 'them', use: e.use }] }),
};
function perNumber(per, n) {
  if (!per) return n;
  const [k, el] = per.split(':');
  const ref = { BOOST: { of: 'boosts' }, mod: { of: 'modifiers' }, str: { of: 'strengthens' }, enh: { of: 'enhances' }, strAny: { of: 'strengthenElements' },
    shared: { of: 'sharedElements' }, inh: { of: 'structureElements', el }, oppEl: { of: 'colliderElements', el }, strEl: { of: 'strengthenElements', el } }[k];
  if (!ref) throw new Error('unknown per ' + per);
  return n === 1 ? ref : { ...ref, mul: n };
}
// kinds that become more than one Effect
export const SPLIT = {
  sword: e => [{ w: e.w, if: { not: { strengthenedWith: ['earth'] } }, do: 'destroy', what: 'this Cob' }, { w: e.w, do: 'remove', what: 'Strengthens', with: ['earth'] }],
  // the Bank cards: written whole (their old settings role and n mean something else now)
  bankDraw: e => [{ w: 'KT', on: e.on, do: 'draw', from: 'deck', n: e.n || 1 }],
  bankBuff: e => [{ w: 'K', is: 'gains', add: { power: e.n }, for: e.role === 'pong' ? 'your Pucks' : 'your Blocks' }],
  bankHoard: e => [{ w: 'KT', on: e.on, optional: true, label: `Pull ${e.n || 2} from the deck and Bank 1`, if: { bankRoom: true }, do: 'pull', from: 'deck', n: e.n || 2, then: [{ do: 'bank', from: 'them' }] }],
  bankDeposit: e => [{ w: 'OP', label: e.label, do: 'bank', from: 'hand' }],
  bankSave: e => [{ w: 'WD', do: 'bank', what: 'this card' }],
  bankSteal: e => [{ w: 'IM', do: 'bank', what: 'a Modifier', from: 'the Puck' }],
  perBank: e => [{ w: 'C', is: 'gains', add: { power: e.n === 1 ? { of: 'banked' } : { of: 'banked', mul: e.n } } }],
  spendBoosts: e => [{ w: 'OP', label: e.label, do: 'place', from: 'bank', n: e.n, to: 'boost' }],
  revealDestroy: e => [{ w: 'KR', do: 'destroy', what: 'the Puck' }],
  battleRage: e => [{ w: 'C', is: 'roleIs', role: 'pong' }, { w: 'C', is: 'refuses', to: 'unblockable' }],
  spark: e => [{ w: 'after:redirected', role: 'pong', do: 'place', what: 'all cards', from: 'the Collider', to: 'boost' }, { w: 'after:deflected', role: 'pong', do: 'place', what: 'all cards', from: 'the Collider', to: 'boost' }],
  fog: e => [{ w: 'before:destroying', role: 'block', instead: true, do: 'deflect' }, { w: 'before:redirecting', role: 'block', instead: true, do: 'deflect' }],
  hydra: e => [{ w: 'after:redirected', role: 'pong', do: 'place', from: 'deck', n: 1, to: 'boost' }, { w: 'after:deflected', role: 'pong', do: 'place', from: 'deck', n: 1, to: 'boost' }],
};
// the settings every Effect keeps, whatever its kind: when, Role, the optional question, condition
const KEEP = ['w', 'role', 'label', 'if', 'ifPuck'];
export function rewrite(e) {
  if (SPLIT[e.k]) return SPLIT[e.k](e);
  if (!REWRITE[e.k]) return e;
  const o = {}; for (const k of KEEP) if (e[k] !== undefined) o[k] = e[k];
  return { ...o, ...REWRITE[e.k](e) };
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const args = process.argv.slice(2), write = args.includes('--write'), kinds = args.filter(a => !a.startsWith('--'));
  for (const k of kinds) if (!REWRITE[k] && !SPLIT[k]) { console.error(`no proven rewrite for ${k}`); process.exit(1); }
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const { order } = JSON.parse(fs.readFileSync(path.join(root, 'sets/index.json'), 'utf8'));
  let n = 0;
  for (const code of order) {
    const f = path.join(root, 'sets', code, 'cards.json'), cards = JSON.parse(fs.readFileSync(f, 'utf8'));
    let changed = false;
    for (const c of cards) if (c.effects) c.effects = c.effects.flatMap(e => { if (!kinds.includes(e.k)) return [e]; changed = true; n++; const r = rewrite(e); console.log(`${c.id}: ${JSON.stringify(e)}\n  → ${JSON.stringify(r)}`); return Array.isArray(r) ? r : [r]; });
    if (changed && write) fs.writeFileSync(f, '[\n' + cards.map(c => ' ' + JSON.stringify(c)).join(',\n') + '\n]\n');
  }
  console.log(`${n} Effects ${write ? 'rewritten' : 'to rewrite (--write to apply)'}`);
}
