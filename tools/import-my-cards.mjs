// Bring Card Editor cards ("My cards") into the sets.
//   node tools/import-my-cards.mjs <my-cards.jsonl> [--write] [--only "Id One,Id Two"]
// The input is the editor's "cards" collection, one document per line ({ id, data: { card, updatedAt } }), as Claude
// reads it from the editor's database. Without --write it only reports what differs from the sets.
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
  const doc = JSON.parse(line), c = doc.data.card, id = c.base || c.key;
  if (only && !only.has(id)) continue;
  const when = new Date(doc.data.updatedAt || doc.updatedAt).toISOString().slice(0, 10);
  const fx = (c.fx || []).map(f => [f.kind, tokens(f.markup)]);
  const hit = where[id];
  if (!hit) {
    const code = RELEASE_SET[c.release] || c.release;
    if (!sets[code]) { console.log(`NEW ${id} (${when}): no set for release ${c.release}; skipped`); continue; }
    console.log(`NEW ${id} (${when}) → ${code}: needs its rules Effects written`);
    review.push(id);
    if (write) { sets[code].push({ id, name: c.name, type: c.type, rarity: c.rarity, jumbo: false, comp: c.comp, fx, ...(c.lay ? { lay: c.lay } : {}), ...(c.flavor ? { flavor: c.flavor } : {}) }); changed.add(code); }
    continue;
  }
  const [code, i] = hit, s = sets[code][i], diffs = [];
  for (const k of ['name', 'comp', 'rarity', 'lay']) if (!same(c[k], s[k]) && !(k === 'lay' && !c.lay && !s.lay)) diffs.push(k);
  if (!same(fx, s.fx)) diffs.push('fx');
  if (c.flavor && c.flavor !== (s.flavor || '')) diffs.push('flavor');
  if (!diffs.length) continue;
  console.log(`${id} (${code}, edited ${when}): ${diffs.join(', ')}`);
  for (const k of diffs) console.log(`    ${k}: ${JSON.stringify(k === 'fx' ? s.fx : s[k])}\n    ${' '.repeat(k.length)}→ ${JSON.stringify(k === 'fx' ? fx : c[k])}`);
  if (diffs.includes('fx') || diffs.includes('comp')) review.push(id);
  if (write) { for (const k of diffs) if (k === 'fx') s.fx = fx; else s[k] = c[k]; changed.add(code); }
}
if (review.length) console.log(`\nRules Effects to review: ${review.join(', ')}`);
if (write) for (const code of changed) fs.writeFileSync(path.join(root, 'sets', code, 'cards.json'), '[\n' + sets[code].map(c => ' ' + JSON.stringify(c)).join(',\n') + '\n]\n');
console.log(write ? `wrote: ${[...changed].join(', ') || 'nothing'}` : '(report only; --write to apply)');
