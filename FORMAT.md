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

Visual layer, never read by the rules: `lay` (Element grid), `art`, `flavor`, `idea`, `net`, `standardRarity` (a Training card's rarity when drafted into
Standard).

Overlay cards (`kind: overlay`) carry `id` (the card they change) and `effects`, which are added to it.

A card's printed Effect lines are not stored: every front end writes them from `effects` with the game's phrasing
templates (narrate/printed.js in the game repository), so changing a card's Effects changes its text.

## Effects

Each Effect is `{ w, do, ... }` (a verb) or `{ w, is, ... }` (a quality). The engine reads nothing else:

- `w` (when): `C` continuous, `P` Puck only, `B` Block only, `CC` continuous and at the Collide, `BC`, `PC`,
  `IN` incoming Puck, `IM` Immediate (Block), `PL` Play, `OP` optional Play, `WD` when Destroyed;
  Bank: `K` while Banked, `KT` Bank trigger (`on`), `KC` Bank Collide, `KR` when Revealed.
- Bank lines: a `KT` trigger names its moment in `on` (rallyStart, receiving); `optional: true` with `label` asks the
  owner first. `KR` runs when a blind Banked card is Revealed by a bank shot; `WD` is "When Destroyed".
- The old engine kinds (`k`) are retired: every card is written in verbs and qualities.

### Conditions

`if` gates an Effect on this Cob and the one it faces; every key must hold.

| Key | Holds when |
|---|---|
| against: [els] | the Collider has any of them |
| againstAll: [els] | the Collider has all of them |
| except: [els] | nothing faces this Cob, or the Collider has none of them |
| with: [els] | this Cob has any of them |
| withAll: [els] | this Cob has all of them |
| boosted: true | this Cob has a Boost |
| boosts: n | this Cob has at least n Boosts |
| modified / unmodified: true | this Cob has a Modifier / has none |
| unstrengthened: true | this Cob has no Strengthen |
| core: true / false | this card is / isn't its Cob's Core |
| not: {condition} | the condition inside doesn't hold |
| strengthenedWith: [els] | a Strengthen carries any of them |
| bankRoom: true | (a Banked card's trigger) its owner's Bank has room |

`ifPuck` gates a Block's Immediate on the incoming Puck: `has: [els]` (any), `missing: [els]`
(lacks any of them), `power: n` (at least n), `unblockable: true`.

A list may name a Turning in place of its Elements: `cosmic` (Light, Darkness), `foundational` (Space, Time, Force),
`alchemical` (Fire, Air, Cold, Water, Earth). It may also name a Realm (lower case, e.g. `magic`) or a set (its code,
e.g. `S1`): a Cob carries a Realm or a set when its Core does, so `against: ["magic"]` reads "Destroys Magic", meaning
Magic-Core Cobs.

## The verb vocabulary

Today each `k` names a piece of engine code, many written for one card. The engine is moving to a fixed vocabulary in
which no card has unique handling (decided 2026-12-08; the audit lists how each current kind maps). An Effect becomes:

`{ w, do, what?, from?, to?, n?, pick?, if?, then? }`, or a quality `{ w, is, ... }`.

### Verbs (`do`)

| Verb | What it does | Settings |
|---|---|---|
| draw | Cards to a hand | `who`, `what` (a named card, e.g. `this card`) or `from` (deck, discards) + `n` |
| collect | A card to its player's Collection | `what` (this card) |
| discard | Cards from a hand or the deck to the discards | `who` (`others`: every other player, each picking their own), `n` |
| remove | Cards out of a Cob to the discards; taking the Core Destroys the Cob | `what` (this card, another Modifier (the player picks), all Modifiers, Strengthens, cards), `with` (only cards carrying these Elements), `from: the Puck` (a Block's Immediate: the Puck's showing cards; its Core goes with the Destroyed Puck) |
| place | Cards into a Cob as Strengthen, Enhance or Boost (no `to`: the player picks each slot) | `from` (deck, discards, them, bank: the player picks n Banked cards to Spend; too few, none), `to` (slot), `n` (from them: all if left out), `with` (from them: only cards carrying these Elements), or `what: this card` (moves this card into the slot; `of: the Puck` puts it in the Puck), or `from: the Collider` with `what: all cards` (the whole facing Cob joins this one and is gone: Spark), or `from: the Puck` with `what` (the Core, cards + `with`): a Block's Immediate takes the Puck's showing cards into this Cob; taking the Core Destroys the Puck |
| replace | One card in a Cob for another | `what` (this card, the Core, any card: the player picks it after the new card), `from` (deck, discards, them), `pick: choose` |
| pull | Take cards to use in the chain (a second Pull adds to them); unused ones go to the discards | `from` (deck, discards, or a list the player picks from: collection, deck, discards), `n`, `who: another player` (this player picks who; that player does the rest of the chain, e.g. builds the Replay) |
| reveal | Show cards to every player | `what` (them, …) |
| peek | Show cards to one player, then they go back | `what`, `who` |
| destroy | A whole Cob | `what` (the Collider, the Puck, this Cob, both); today: the Collider at the Collide (`w` CC, BC, PC; a condition in `if`), this Cob anywhere, the Puck and both at the Immediate step |
| replay | Rebuild this Cob | `from` (hand, them), `use` (a number, any, all), or `core: them` (a new Cob around the pulled card, Modifiers from the hand if the player wants: Summoning) |
| cobble | Build a new Cob | `who`, `n`, `pick` (`random` picks for the player); today: an Incoming Puck makes the Receiver Block with `n` random hand cards |
| redirect | Send the Puck at a player of your choice | at the Immediate step today; `to: the sender` sends it back to whoever sent it (Perfect Echo, retired) |
| deflect | The Puck careens to another player | at the Immediate step today |
| bank | A card to a Bank | `what`, `from` |
| bank | A card to its player's Bank (Bank games) | `from: hand` (they pick it, face up or down), `from: them` (they pick one), `what: a Modifier` + `from: the Puck` (a Block's Immediate), `what: this card` at `WD` (it goes to the Bank instead of the discards) |
| skip | Skip steps of this Receive (skipping `react` means the Receiver Takes the Hit) | `steps` (automaticHit, react, immediate, unblockable, collide) |

### Qualities (`is`)

| Quality | Meaning | Settings |
|---|---|---|
| gains | Elements or Raw Power (`for: your Pucks` / `your Blocks` on a Banked card: it gives the gain to its owner's Cobs; `{ "power": { "of": "banked" } }`: +1 for each card in your Bank) | `add: {el: n or Number}`, e.g. `{ "darkness": { "of": "boosts" } }` (+1 Darkness for each Boost); `add: {matching: n}` with `matching: [els]` gives n to the one of those Elements the Cob has after its other gains, if it has exactly one (Orb of Elemental Control) |
| totalPower | Total Power is a number or Number (the highest wins) | `v` |
| unblockable | Can't be Blocked | |
| firstStrike | Its Collide Effects happen first | |
| refuses | Something can't apply to this Cob: `to: destroy` (Immune to the Collider's Destroy), `to: unblockable` (it is never Unblockable: Battle Rage) | `to` |
| destroyedBy | Destroyed at the Collide: by a Collider with the Element `el` (also as soon as this Cob has it itself), or when its `if` holds | `el` |
| colliderGains / colliderLoses | At the Collide the Collider gains (`n`, default 1) / loses all of an Element | `el`, `n` |
| colliderShift | The Collider's Element X counts as Y | `from`, `to` |
| strengthenRule | How Strengthens count | `multiply` with `els` (a list or `all`), or `noElementPower: true` |
| immovable / unstoppable | (engine flags, being folded into triggers; Immovable Object, retired) | |
| copies | At the Collide, the Collider's Always Effects count as this Cob's too (Mimic) | `what: "the Collider's Always Effects"` |
| copies (a card) | This card is a copy of the Collider's showing Core, Effects and all (Clone, retired) | `what: "the Collider's Core"` |
| roleIs | The other cards' Effects in this Cob count only in that Role (Battle Rage: Puck; a Block's Immediates then don't happen) | `role` (pong, block) |
| destroyed | This Cob is Destroyed (when its `if` holds), as soon as it's on the table and at the Collide (Paladin: if with Darkness) | `if` |
| onlySlots | This Cob's Modifiers may use only these slots (Blizzard: only Boosts) | `slots` (strengthen, enhance, boost) |

### Chains, references, triggers

- **Chains.** `then: [Effect, …]` runs in order after the Effect, any length. A step may refer to what earlier steps
  produced: `them` (the cards a pull took), `it` (the card or Cob just acted on), `the Puck`, `the Collider`.
- **Triggers.** `w` may name an event: `before:<event>` runs before it and may cancel it with `instead: true`
  ("When the Puck would be Destroyed, Redirect it instead"); `after:<event>` runs after it and can't cancel it.
  The engine runs these moments, always from the point of view of the card's own Cob:
  | `w` | when | may use `instead` |
  |---|---|---|
  | `before:destroyed` | this Cob is about to be Destroyed in a Rally's Collide | yes |
  | `before:destroying` | this Cob is about to Destroy the Collider | yes |
  | `before:redirecting` | this Cob is about to Redirect the Puck | yes |
  | `after:destroyed` | this Cob was Destroyed | no |
  | `after:destroying` | this Cob Destroyed the Collider | no |
  | `after:redirected` / `after:deflected` | this Cob (the Puck) was Redirected / Deflected | no |

  Settings a trigger may add: `role` (`pong` or `block`: only when its Cob holds that Role; none means either),
  `instead: true` (the steps replace the event), `by: 'the Collider'` (only when the Collider caused it),
  `during: 'pvp'` (only when Power vs Power decided it). A `before:` trigger fires at most once per event.
  Example, Phoenix: `{ w: 'before:destroyed', role: 'pong', instead: true, do: 'place', from: 'discards', n: 1, to: 'boost', then: [{ do: 'deflect' }] }`.
  Planned, not yet run: revealed, rallyStart, receive.
- **Bound values.** A condition can bind what it finds (`with exactly one of …` binds that Element); a later setting
  names it `matching`.

### Numbers

Power means every Element icon and Raw Power icon together; Raw Power means the Raw Power icons alone, and
Total Power is all of a Cob's Power (Tim, 2026-12-11).


Any count or amount (`n`, `add` values, `v`) may be a plain number or a Number:
`{ of: <reference>, div?, mul?, round?: "down"|"up", min?, max? }`, where `min` and `max` may themselves be Numbers.
References: `puckTotalPower`, `colliderTotalPower`, `cardsInThisCob`, `boosts`, `modifiers`, `strengthens`,
`enhances`, `sharedElements` (Elements this Cob and the Collider both have), and with an Element (`el`):
`structureElements` (the Element in the Core and Strengthens), `colliderElements`, `strengthenElements` (without
`el`: all the Strengthens' Elements); `banked`, `heldCards`, `them` (cards a Pull took), `removed` (cards the last Remove took),
`itsPower` (the Power printed on the card last acted on: all its Structure icons). Example (Energy Drain): `{ of: "puckTotalPower", div: 3, round: "down",
max: { of: "cardsInThisCob" } }`. Numbers replace the old `per` and `perCard`.
