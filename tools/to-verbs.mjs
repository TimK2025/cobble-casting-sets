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
  pullReplace: e => ({ do: 'pull', from: PILE[e.from], n: e.perCard ? { of: 'cardsInThisCob', mul: e.perCard } : e.n, then: [{ do: 'reveal' }, { do: 'replay', from: 'them', use: e.use }] }),
};
// the settings every Effect keeps, whatever its kind: when, Role, the optional question, condition
const KEEP = ['w', 'role', 'label', 'if', 'ifPuck'];
export function rewrite(e) {
  if (!REWRITE[e.k]) return e;
  const o = {}; for (const k of KEEP) if (e[k] !== undefined) o[k] = e[k];
  return { ...o, ...REWRITE[e.k](e) };
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const args = process.argv.slice(2), write = args.includes('--write'), kinds = args.filter(a => !a.startsWith('--'));
  for (const k of kinds) if (!REWRITE[k]) { console.error(`no proven rewrite for ${k}`); process.exit(1); }
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const { order } = JSON.parse(fs.readFileSync(path.join(root, 'sets/index.json'), 'utf8'));
  let n = 0;
  for (const code of order) {
    const f = path.join(root, 'sets', code, 'cards.json'), cards = JSON.parse(fs.readFileSync(f, 'utf8'));
    let changed = false;
    for (const c of cards) if (c.effects) c.effects = c.effects.map(e => { if (!kinds.includes(e.k)) return e; changed = true; n++; const r = rewrite(e); console.log(`${c.id}: ${JSON.stringify(e)}\n  → ${JSON.stringify(r)}`); return r; });
    if (changed && write) fs.writeFileSync(f, '[\n' + cards.map(c => ' ' + JSON.stringify(c)).join(',\n') + '\n]\n');
  }
  console.log(`${n} Effects ${write ? 'rewritten' : 'to rewrite (--write to apply)'}`);
}
