// Bring Card Editor cards ("My cards") into the sets.
//   node tools/import-my-cards.mjs <my-cards.jsonl> [--write] [--only "Id One,Id Two"]
// The input is one card per line, in either editor's format. Without --write it only reports what differs from the sets.
//
// Card Editor (sets), the current one: its "Export My cards" file, or its "cards" collection as Claude reads it,
// { set, card, savedAt } or { id, data: { set, card, savedAt } }. The card is already in the sets format, rules
// Effects included: it replaces the set's card with that id, or joins the set as a new card. A card whose printed
// lines changed while its rules Effects did not is listed for review.
//
// The old Card Editor: its "cards" collection, { id, data: { card, updatedAt } }.
// A card is matched to a set card by its base id (the card it was made from); an unmatched card is new and goes to the
// set its release names (B1 → basic, T1, S1, …). The editor writes Effect lines as card text only: when a card's lines
// change, its rules Effects (`effects`) are left as they were and the card is listed as needing them reviewed, so the
// text and the rules never drift apart silently.
import fs from 'node:fs'; import path from 'node:path';
const args = process.argv.slice(2), write = args.includes('--write');
const oi = args.indexOf('--only'), only = oi >= 0 ? new Set(args[oi + 1].split(',').map(s => s.trim())) : null;
const input = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--only');
if (!input) { console.error('usage: node tools/import-my-cards.mjs <my-cards.jsonl> [--write] [--only ids]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const { order } = JSON.parse(fs.readFileSync(path.join(root, 'sets/index.json'), 'utf8'));
const sets = {}; for (const code of order) sets[code] = JSON.parse(fs.readFileSync(path.join(root, 'sets', code, 'cards.json'), 'utf8'));
const where = {}; for (const code of order) if (code !== 'bank') sets[code].forEach((c, i) => { where[c.id] = [code, i]; });
const RELEASE_SET = { B1: 'basic', T1: 'T1', S1: 'S1' };
// editor markup → the sets' {{icon}} tokens: <fire /> → {{fire}}; line breaks and styling tags dropped
const tokens = m => (m || '').replace(/<br\s*\/?>/g, ' ').replace(/<(\w+)\s*\/>/g, '{{$1}}').replace(/<\/?[A-Za-z]+[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const changed = new Set(), review = [];
for (const line of fs.readFileSync(input, 'utf8').trim().split('\n')) {
  const doc = JSON.parse(line), v = doc.data || doc;
  if (v.set && v.card && v.card.id) { setsCard(v); continue; }
  const c = v.card, id = c.base || c.key;
  if (only && !only.has(id)) continue;
  const when = new Date(doc.data.updatedAt || doc.updatedAt).toISOString().slice(0, 10);
  const fx = (c.fx || []).map(f => [f.kind, tokens(f.markup)]);
  const hit = where[id];
  if (!hit) {
    const code = RELEASE_SET[c.release] || c.release;
    if (!sets[code]) { console.log(`NEW ${id} (${when}): no set for release ${c.release}; skipped`); continue; }
    console.log(`NEW ${id} (${when}) → ${code}: needs its rules Effects written; its old printed text, for reference:`);
    for (const [k, t] of fx) console.log(`    ${k}: ${t}`);
    review.push(id);
    if (write) { sets[code].push({ id, name: c.name, type: c.type, rarity: c.rarity, jumbo: false, comp: c.comp, ...(c.lay ? { lay: c.lay } : {}), ...(c.flavor ? { flavor: c.flavor } : {}) }); changed.add(code); }
    continue;
  }
  const [code, i] = hit, s = sets[code][i], diffs = [];
  for (const k of ['name', 'comp', 'rarity', 'lay']) if (!same(c[k], s[k]) && !(k === 'lay' && !c.lay && !s.lay)) diffs.push(k);
  if (c.flavor && c.flavor !== (s.flavor || '')) diffs.push('flavor');
  if (!diffs.length) continue;
  console.log(`${id} (${code}, edited ${when}): ${diffs.join(', ')}`);
  for (const k of diffs) console.log(`    ${k}: ${JSON.stringify(s[k])}\n    ${' '.repeat(k.length)}→ ${JSON.stringify(c[k])}`);
  if (diffs.includes('comp')) review.push(id);
  if (write) { for (const k of diffs) s[k] = c[k]; changed.add(code); }
}
// a card from the Card Editor (sets): the whole card, in the sets format
function setsCard({ set: code, card, savedAt }) {
  // printed lines are written from Effects (sets no longer store them); a card saved before that may still carry fx
  const c = { ...card }; delete c.fx;
  if (only && !only.has(c.id)) return;
  const when = savedAt ? new Date(savedAt).toISOString().slice(0, 10) : '?';
  const hit = where[c.id];
  if (hit && hit[0] !== code) { console.log(`${c.id} (${when}): saved for set ${code}, but the sets hold it in ${hit[0]}; skipped`); return; }
  if (!sets[code]) { console.log(`${c.id} (${when}): no set ${code}; skipped`); return; }
  if (!hit) {
    console.log(`NEW ${c.id} (${when}) → ${code}`);
    if (write) { sets[code].push(c); where[c.id] = [code, sets[code].length - 1]; changed.add(code); }
    return;
  }
  const s = sets[code][hit[1]];
  const diffs = [...new Set([...Object.keys(s), ...Object.keys(c)])].filter(k => !same(s[k], c[k]));
  if (!diffs.length) return;
  console.log(`${c.id} (${code}, edited ${when}): ${diffs.join(', ')}`);
  for (const k of diffs) console.log(`    ${k}: ${JSON.stringify(s[k])}\n    ${' '.repeat(k.length)}→ ${JSON.stringify(c[k])}`);
  if (write) { sets[code][hit[1]] = c; changed.add(code); }
}

if (review.length) console.log(`\nRules Effects to review: ${review.join(', ')}`);
if (write) for (const code of changed) fs.writeFileSync(path.join(root, 'sets', code, 'cards.json'), '[\n' + sets[code].map(c => ' ' + JSON.stringify(c)).join(',\n') + '\n]\n');
console.log(write ? `wrote: ${[...changed].join(', ') || 'nothing'}` : '(report only; --write to apply)');
