# Set format

Plain JSON throughout: no code. Anything a card does is written with the vocabulary below; a new kind of piece is
added once, to the game's engine and to this list.

## set.json

| Field | Meaning |
|---|---|
| code | Folder name and set id |
| name | Display name |
| kind | `cards` (adds cards to the pool) or `overlay` (adds lines to cards of other sets, in one game mode) |
| realm | The Realm mark, e.g. Magic |
| level | The set's complexity level: Training, Standard, Advanced, Expert |
| recipe | Standard draft: `[rarity, count]` pairs |
| retired | Cards out of the pool whose Effects or art the game still holds, by id |

## A card (cards.json)

Rules fields, read by the engine:

| Field | Meaning |
|---|---|
| id | Unique across every set. Release code + collector number (`S1-18`); the original Basic pool uses names |
| name | Need not be unique |
| type, rarity, level, release | As printed; `level` and `release` may be left to the set |
| comp | Icons, in order: Elements and `power` (Raw Power) |
| monoComp | Training test variant: one Element kind, same icon count |
| effects | What the card does, as Effect objects (below) |
| training, standard, tutorial, rink, jumbo | Which pools and decks it belongs to |

Visual layer, never read by the rules: `fx` (Effect lines as printed, `[kind, text]` with `{{icon}}` tokens),
`lay` (Element grid), `art`, `flavor`, `idea`, `net`, `standardRarity` (a Training card's rarity when drafted into
Standard).

Overlay cards (`kind: overlay`) carry `id` (the card they change), `fx` and `effects`, which are added to it.

## Effects

Each Effect is `{ w, k, ... }`:

- `w` (when): `C` continuous, `P` Puck only, `B` Block only, `CC` continuous and at the Collide, `BC`, `PC`,
  `IN` incoming Puck, `IM` Immediate (Block), `PL` On-Play, `OP` optional On-Play, `WD` when Destroyed;
  Bank: `K` while Banked, `KT` Bank trigger (`on`), `KC` Bank Collide, `KR` when Revealed.
- `k` (kind): what happens, e.g. `add` (with `add: {element: n}` and optionally `per`), `set`, `destroys`,
  `destroyedBy`, `unblockable`, `redirect`, `deflect`, … The engine refuses a kind it does not know.
- `per` (for `add`): `BOOST`, `mod`, `str`, `enh`, `shared`, `strAny`, `strEl:<el>`, `oppEl:<el>`, `inh:<el>`.

### Conditions

`if` gates an Effect on this Cob and the one it faces; every key must hold.

| Key | Holds when |
|---|---|
| against: [els] | the opposing Cob has any of them |
| againstAll: [els] | the opposing Cob has all of them |
| except: [els] | nothing faces this Cob, or the opposing Cob has none of them |
| with: [els] | this Cob has any of them |
| boosted: true | this Cob has a Boost |
| boosts: n | this Cob has at least n Boosts |
| modified / unmodified: true | this Cob has a Modifier / has none |
| unstrengthened: true | this Cob has no Strengthen |
| strengthenedWith: [els] | a Strengthen carries any of them |

`ifPuck` gates a Block's Immediate on the incoming Puck: `has: [els]`, `power: n` (at least n), `unblockable: true`.

A list may name a Turning in place of its Elements: `cosmic` (Light, Darkness), `foundational` (Space, Time, Force),
`alchemical` (Fire, Air, Cold, Water, Earth).
