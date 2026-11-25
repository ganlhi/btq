---
title: House rules — gunnery
layer: house-rule
source_sections: [F.1.3, F.4, H.2.1, Z.2.1, Z.3, Z.3.1, Z.4, Z.8, Z.14]
pdf_pages: [19, 20, 30, 31, 119, 120, 121, 126, 132]
---

# House rules — gunnery

Up: [house rules](index.md) · Core rule: [gunnery](../core/gunnery.md) · See also: [wind gauge](wind-gauge.md), [raking](raking.md)

## Changing shot and partial broadsides (F.1.3)

- **Changing shot type takes 1 turn:** a ship cannot fire on the turn it changes to a new type of shot.
- **Partial broadside:** if less than half of the enemy ship's hull is within the guns' arc when firing, the broadside is partial: multiply damage by **0.5**, applied after all other calculations.

## Rebalanced shot multipliers (F.4 / Z.3)

Replaces the shot-modifier column in step 2 of the firing procedure (`H × P × N × S`). Use either the standard or the modified column for the whole game — never mix.

| Shot type | Standard S | Modified S | Max range | Aim |
|---|---|---|---|---|
| Ball (round) | 1.00 | 1.00 | Extreme | High or low |
| Double | 1.25 | 1.25 | Close | High or low |
| Dismantling (chain / bar) | 2.50 | 1.50 | Medium | High only |
| Grape | 1.50 | 1.20 | Close | Low (crew) only |
| Canister | 2.50 | 1.60 | Point blank | Low (crew) only |

Ammunition and usage limits printed with the 2025 table (F.4):

| Shot type | Limit |
|---|---|
| Double | maximum 3 turns in a row |
| Dismantling | maximum 8 available |
| Grape | maximum 4 available |
| Canister | maximum 4 available |

## Double-shot range restriction (Z.2.1) — recommended always-on

Double shot may be fired only at **Point blank or Close** range, for every gun type, regardless of other house rules.

## No carronade double shot (Z.3.1)

Pure-carronade arcs may not fire double shot. In a mixed arc (long guns + carronades) the long guns fire double normally while the carronades default to ball for the same fire order.

## Alternate ranges (Z.4)

A corrected range hierarchy in which heavier calibres always outrange lighter ones. Table: [gun ranges](../tables/gun-ranges.md#alternate-ranges-house-rule-z4).

## Low gunfire hitting high (H.2.1)

Alternative to the d6 procedure of [H.2](../core/damage.md#low-fire-going-high-h2-optional). When firing at the hull, roll d100 **once per broadside**; the roll is the percentage of the damage that goes to the rigging, capped by range:

| Range | Share of damage going to rigging |
|---|---|
| Point blank | 0% |
| Close | 0–5% |
| Medium | 0–15% |
| Long | 0–30% |
| Extreme | 0–50% |

```
high_pct = min(d100, cap_for_range)
rigging_damage = round(damage × high_pct ÷ 100)
hull_damage    = damage − rigging_damage
```

Examples from the source:

| Case | Damage | Roll | Applied | Rigging | Hull |
|---|---|---|---|---|---|
| HMS *Victory*, Close | 150 | 04 | 4% | 6 | 144 |
| French frigate, Medium | 80 | 12 | 12% | 10 (9.6) | 70 |
| Spanish 74, Long | 200 | 67 | capped at 30% | 60 | 140 |
| British sloop, Extreme | 40 | 43 | 43% | 17 (17.2) | 23 |

The wind-gauge house rule modifies this chance ([wind gauge](wind-gauge.md#shots-going-high-z52)).

## Gun fouling (Z.8)

Track consecutive turns of fire **per arc** (Port, Starboard, Bow, Stern). Apply the NGM penalty to that arc until it skips one full turn of fire (swabbing), which resets the counter to zero.

| Consecutive turns firing this arc | NGM penalty |
|---|---|
| 1–4 | none |
| 5–9 | −0.10 |
| 10–14 | −0.20 |
| 15 or more | −0.30 |

Bookkeeping: four boxes per ship on the log (P / S / Bow / Stern); tick when the arc fires, erase when it holds fire.

## Nationality modifier adjustments (Z.14)

- Apply the NGM once per ship.
- Merchants take an extra **−0.30** (minimum 0).
- With crew tiers in force: +0.20 Crack, −0.20 Untrained ([crew quality](crew-quality.md)).
- Two special captains are listed: Broke's *Shannon* 1813 = 1.14; Lawrence's *Chesapeake* 1813 = 0.90 ([nationality modifiers](../tables/nationality-modifiers.md)).

## Summary of NGM adjustments from house rules

| Source | Adjustment |
|---|---|
| Crew tier (Z.1) | Crack +0.20; Untrained −0.20 |
| Merchant (Z.14) | −0.30, minimum 0 |
| Wind gauge × aim (Z.5.1) | −0.10 to +0.10 |
| Leeward smoke at Long/Extreme (Z.5.5) | −0.05 |
| Gun fouling (Z.8) | 0 to −0.30 |
