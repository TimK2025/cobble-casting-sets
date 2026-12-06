# Cobble Casting card sets

Every card the game plays with, one folder per set. The game (TimK2025/cobble-casting) keeps a pinned copy:
`node build/sync-sets.mjs ../cobble-casting-sets` there copies these sets into `cards/sets.js` and records this
repository's commit, so a card change reaches the game as a commit of its own and the rules check shows what it did.

- `sets/index.json`: the sets in deck order. The order of the sets, and of the cards in each, is the order of the
  game's decks, so a reorder changes games.
- `sets/<code>/set.json`: the set's own facts (code, name, kind, realm, level; a Standard draft recipe; retired cards).
- `sets/<code>/cards.json`: its cards, one per line.

`FORMAT.md` lists every field and the Effect and condition vocabulary.

| Set | Cards | What it is |
|---|---|---|
| basic | 175 | The original Basic pool. Card IDs are the card names. |
| T1 | 60 | Training deck T1 |
| S1 | 60 | Standard S1 |
| R-ropewalk, R-tarstreet, R-harbor, R-city | 28 | Rink signature cards, found only in one Campaign Rink's pool |
| practice | 24 | The tutorial's first-stage deck |
| bank | 11 | An overlay: lines and Effects that cards of other sets gain in Bank games |

## Cards from the Card Editor

`node tools/import-my-cards.mjs <my-cards.jsonl>` compares the editor's My cards with the sets and lists what differs;
`--write` applies it (`--only "Id,Id"` limits it to some cards). Effect lines from the editor are card text only, so
a card whose lines change keeps its rules Effects and is listed for review: write its `effects` before syncing.
