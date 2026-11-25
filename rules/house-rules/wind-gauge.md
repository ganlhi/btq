---
title: House rule — wind-gauge effects (geometry of fire)
layer: house-rule
source_sections: [Z.5]
pdf_pages: [122]
---

# House rule — wind-gauge effects (Z.5)

Up: [house rules](index.md) · Core rules: [gunnery](../core/gunnery.md), [wind](../core/wind.md)

Before each broadside, determine the firing ship's position:

- **Windward:** the wind blows from her side toward the enemy.
- **Leeward:** the wind blows from the enemy toward her.

All modifiers apply to that broadside only.

## Position × aim NGM modifier (Z.5.1)

| Aim | Windward firing | Leeward firing |
|---|---|---|
| Hull | +0.10 NGM | −0.10 NGM |
| Rigging | −0.10 NGM | +0.10 NGM |
| Crew (grape / canister) | +0.05 NGM | ±0 |

Apply once to the NGM step before the dice roll. (The windward ship heels away from the enemy, dipping her muzzles toward the hull; the leeward ship heels toward the enemy and tends to shoot high.)

## Shots going high (Z.5.2)

When the firing ship aims at the hull and the low-fire-going-high check applies ([H.2](../core/damage.md#low-fire-going-high-h2-optional) / [H.2.1](gunnery.md#low-gunfire-hitting-high-h21)):

| Position | Going-high chance modifier |
|---|---|
| Leeward (firing uphill) | +15% at all range bands |
| Windward (firing downhill) | −10% at all range bands |

## Lower gun ports in heavy weather (Z.5.3)

In **Fresh breeze or Gale**, multi-deck ships normally close their lower gun ports.

- **Leeward** ships keep them open.
- **Windward** ships lose their lower-deck guns as in the base rule.
- Track this per broadside, not per ship.

The standard game applies the restriction only in a Gale; "Fresh breeze or Gale" is in force only while this house rule is on (decision [DISC-24](../source-discrepancies.md#disc-24)).

## Hulled between wind and water (Z.5.4)

Windward hull fire at **Point blank or Close** range may strike the exposed underwater hull.

1. After resolving damage, roll d100. On **1–10** it is a *waterline hit*: apply **+25%** bonus damage to the hull total and mark one waterline-hit tally on the target.
2. From **three** waterline hits onward, the target makes a separate sinking check at the start of every turn: it sinks on d100 ≤ `tally × 5`.

## Smoke penalty (Z.5.5)

Leeward ships firing at **Long or Extreme** range suffer **−0.05 NGM**.
