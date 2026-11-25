---
title: Fleet engagement rules
layer: variant
source_sections: [P.9, P.10, P.11]
pdf_pages: [49, 50, 104]
---

# Fleet engagement rules

Up: [index](../index.md) · Related: [gunnery](../core/gunnery.md), [nationality modifiers](../tables/nationality-modifiers.md), [play aids](../play-aids.md#battle-logs)

The standard rules are intended for ship-to-ship actions. Use these rules when **more than two or three ships per side** are used.

## Changes to the standard game (P.9)

- Follow the standard rules, inserting the fleet rules where applicable.
- Use the Fleet Engagement (F.E.) Battle Log.
- Use the fleet gunnery rules below instead of [standard gunnery](../core/gunnery.md).
- Bow and stern chasers are **not used**.
- Appoint a **flagship** for each side. Flagships begin with **11 Surrender Points**.
- Individual gun losses are not tracked. Gunnery degradation is modelled with the Gunnery Effectiveness Number:

```
current_hull_loss_pct = Hull Damage ÷ HVN
GEN = 1 − current_hull_loss_pct        # expressed as a decimal
```

The printed example (French 74 *Poitiers*) has inconsistent numbers and is not usable ([DISC-10](../source-discrepancies.md#disc-10)). Illustration of the rule: 350 hull damage on HVN 3110 is 11.25% hull loss, so GEN = 0.8875.

## Gunnery tables (P.10)

### Range bands

One band table for all long guns and one for all carronades (cm):

| Band | Long guns (P.10.1) | Carronades (P.10.2) |
|---|---|---|
| Point blank | 0–2 | 0–2 |
| Close | 2.1–19 | 2.1–13 |
| Medium | 19.1–37 | 13.1–20 |
| Long* | 37.1–57 | 20.1–30 |
| Extreme* | 57.1–135 | 30.1–81 |

`*` as in the standard game, hits at Long or Extreme range score sail damage. The carronade Long band is printed "21.1–30", leaving a gap; by decision ([DISC-10](../source-discrepancies.md#disc-10)) it starts at 20.1.

### Range modifiers (P.10.3)

| Band | Modifier | Notes |
|---|---|---|
| Point blank | — | All hits automatic |
| Close | 1.0 | Plus 13 added to all dice rolls |
| Medium | 0.54 | |
| Long | 0.46 | (standard game: 0.40, [DISC-09](../source-discrepancies.md#disc-09)) |
| Extreme | 0.07 | |

### Shot modifiers (P.10.4)

The printed table is scrambled (six values for five shot types). By decision ([DISC-10](../source-discrepancies.md#disc-10)) fleet engagement uses the **standard game** shot modifiers and maximum ranges ([gunnery](../core/gunnery.md#shot-types-f4)):

| Shot type | Modifier | Usable out to |
|---|---|---|
| Ball | 1.0 | Extreme |
| Double | 1.25 | Close |
| Grape | 1.5 | Close |
| Dismantling | 2.5 | Medium |
| Canister | 2.5 | Point blank |

Table as printed (not used), kept for traceability. Abbreviations: P.B. = point blank, C. = close, M. = medium, L. = long, E. = extreme. Reading the modifier column one row lower gives the standard values above.

| Shot type | Modifier | Range (as printed) |
|---|---|---|
| Ball | 1.0 | (any cannon) |
| Double | 1.0 | (C. & P.B.) |
| Grape | 1.25 | (C. & P.B.) |
| Dismantling | 1.5 | (M., L. & E.B.) |
| Cannister | 2.5 | (M. & E.B.) |
| (blank) | 2.5 | (C. & P.B.) |

### Nationality gunnery modifiers (P.10.5)

| Nationality | Modifier |
|---|---|
| Americans | 1.15 |
| British / Bombay Marine | 1.0 |
| Dutch | 1.0 |
| French | 0.75 |
| Danes / Swedes | 0.55 |
| Russians | 0.50 |
| Spanish / Portuguese | 0.45 |
| Italians / Austrians | 0.35 |
| All Islamic Powers | 0.10 |

## Gunnery procedure (P.11)

Before the scenario, for each ship:

- **LGBWN** (Long Gun Broadside Weight Number) = total weight of one full broadside of long guns.
- **CBWN** (Carronade Broadside Weight Number) = total weight of one broadside of carronades, if any.

To fire:

1. Measure the range.
2. Roll d100 once and express it as a decimal (26 → 0.26). The same roll is used for both LGBWN and CBWN. As in the standard game, the Close-range +13 is added to the dice roll and the modified roll is capped at 100 ([DISC-08](../source-discrepancies.md#disc-08)).
3. `GEN = 1 − current hull loss %`.
4. Compute:

```
damage_long = D × R_long × S × N × GEN × LGBWN
damage_carr = D × R_carr × S × N × GEN × CBWN
damage_points = damage_long + damage_carr
```

where D = dice decimal, R = range modifier for that gun class's band, S = shot modifier, N = fleet nationality modifier.

The result is the damage points inflicted on the target; apply the standard [damage check](../core/damage.md) for hull %, sails, special damage and surrender.
