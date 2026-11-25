---
title: Special cases — non-naval vessels, national rules, performance rating
layer: core (P.2, P.6) and optional (P.7)
source_sections: [P.2, P.6, P.7, S.15 note]
pdf_pages: [47, 48, 66]
---

# Special cases

Up: [index](../index.md) · Related: [surrender](surrender.md), [boarding](boarding.md), [ship statistics](ship-statistics.md)

## Privateers, pirates, letters of marque, merchantmen (P.6)

- All use the boarding factor (N.B.C.F.) and Nationality Gunnery Modifier of their respective nationality. (Some nations have separate privateer modifiers: [nationality modifiers](../tables/nationality-modifiers.md).)
- **P.6.1 Restrictions:**
  - a. Armed and unarmed merchantmen cannot initiate boarding and can only defend if boarded.
  - b. Unarmed merchantmen automatically surrender upon being fired upon, grappled by, or run afoul of armed enemy vessels, regardless of support.
  - c. PVN of an unarmed merchantman = `HVN ÷ 5`.
- PVN of merchant ships and letters of marque: [ship statistics](ship-statistics.md#merchant-ships-and-letters-of-marque-b52).
- Appendix Z adds: merchants take an extra −0.30 gunnery modifier (minimum 0), cannot fire musket volleys, and suffer −20 on boarding rolls when attacking ([house rules](../house-rules/index.md)).

## Islamic Powers (S.15 note)

The following count as "Islamic Powers" for the Nationality Gunnery Modifier and boarding factor: Turkey, Tripoli, Morocco, Tunis, Algiers, Joasmi Pirates, Sangarian Pirates, Magindanao Pirates, Persian Empire, and all Indian states whether Islamic or not.

Turkish and Tripolitan ships get +5 Surrender Points ([surrender](surrender.md#surrender-points-h1)).

## Russian surrender (P.2)

When fighting Turks or Barbary States, Russians never surrender ([surrender](surrender.md#national-and-vessel-type-exceptions)).

## Bombay Marine

The Honourable East India Company's Bombay Marine uses the Great Britain Royal Navy gunnery modifier (1.0, F.9.1 note), shares the British boat allowances (N.2), and counts as experienced (M.1.1).

## Determining how well each ship fought (P.7, optional)

For uneven scenarios, "the System" rates how each ship performed against what its paper strength predicted, regardless of who won.

**Status: reconstruction.** The printed text is corrupted (two of the four terms of the final formula are defined identically). The procedure below was reconstructed and accepted by decision ([DISC-27](../source-discrepancies.md#disc-27)); steps 1–6 follow the readable parts of the source, step 7 is inferred.

1. **Actual damage.** For each ship, total the damage points in the Hull Damage and Sail Damage columns of its Battle Log (ignore Crew Damage).
2. **Gunnery Factor** (2 decimals): `one broadside's weight × NGM ÷ number of guns in that broadside`.
3. **Gunnery Damage Number** (2 decimals): `HVN ÷ total guns and carronades`.
4. **Paper duel, round by round.** Each round, each ship deals `Gunnery Factor × broadside guns it still has` to the other. The damage a ship has received, divided by its own Gunnery Damage Number, is the number of guns it has lost for the following round.
5. Keep a running total of modelled damage for each ship.
6. **Stop** at the last round in which the modelled damage on the ship that actually surrendered first does not exceed that ship's actual damage.
7. **Rating** of a ship:

```
rating = (modelled damage to this ship ÷ actual damage to this ship)
       × (actual damage to the enemy ÷ modelled damage to the enemy)
```

Above 100% the ship took less and dealt more than the model predicted; below 100% the reverse. The two ships' ratings are reciprocals.

As printed, the final formula reads `A ÷ B × C ÷ D` with A = friendly damage caused by the System, B = friendly actual damage, and C and D both described as the enemy's damage caused by the System. The reconstruction reads C as the enemy's actual damage.
