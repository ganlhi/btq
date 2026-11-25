---
title: Damage check, special damage and sinking
layer: core
source_sections: [G.0, G.1, H.1.9, H.2, P.8]
pdf_pages: [27, 30, 31, 49]
---

# Damage check, special damage and sinking

Up: [index](../index.md) · Related: [gunnery](gunnery.md), [ship statistics](ship-statistics.md), [sails and masts](sails-and-masts.md), [surrender](surrender.md)

## When (G.0)

Every time a ship is hit, its controlling player makes a damage check. It is done after both sides have finished firing all eligible guns; under [phased movement](phased-movement.md), immediately after the segment's fire.

The Battle Log has three cumulative damage columns: **Hull Damage**, **Sail Damage**, **Crew Damage**. Which column receives a shot's damage points: see [gunnery](gunnery.md#shot-types-f4).

## Procedure (G.1)

1. **G.1.1 Hull damage.** `hull_damage_pct = total Hull Damage ÷ HVN`. For every full **5%** of hull damage, cross out one Surrender Point: `SP lost to hull = floor(hull_damage_pct ÷ 5%)`.
2. **G.1.2 Crew damage** (only needed for boarding or crew tasks). `crew_casualty_pct = (Hull Damage + Crew Damage) ÷ HVN`. That percentage of the crew are casualties and no longer count for any purpose. No Surrender Points are lost for this check.
3. **G.1.3 Gun losses.** `guns_lost_total = floor(Hull Damage ÷ GDN)`. For each new gun lost, roll which type ([ship statistics](ship-statistics.md#guns-and-the-gunnery-damage-number-b2)); it is lost on the side where the damage was taken; if several sides were hit this turn, roll among them weighted by the hull damage each took this turn.
4. **G.1.4 Sail and mast damage.** `sails_lost_total = floor(Sail Damage ÷ SVN)`. For each new sail lost, roll which sail; the opponent rolls whether its mast section is also lost (35%). See [sails and masts](sails-and-masts.md).
5. **G.1.5 Special damage.** For each Surrender Point lost due to hull damage, roll on the special damage table below.
6. **G.1.6 Surrender status.** Count total Surrender Points lost. A ship at zero Surrender Points must strike its colours immediately ([surrender](surrender.md)).

House rules add crew casualties from grape/canister at 3 damage points per man, from guns knocked out and from falling masts: see [crew casualties](../house-rules/crew-casualties-and-assignment.md).

## Special damage (H.1.9)

Each time a Surrender Point is lost **due to hull damage**, the opposing player rolls d100:

| d100 | Effect |
|---|---|
| 01 | A fire starts (house rule; ignore this result if not in use) |
| 02–03 | Rudder shot away |
| 04–05 | Wheel shot away |
| 06–100 | No special damage |

| Damage | Turning points | Tacking | Repair | Surrender Points |
|---|---|---|---|---|
| Rudder shot away | cut to 50% of normal | not allowed | only at a friendly port | −2 |
| Wheel shot away | cut by 25% of normal | not allowed | at sea: 5 game turns (experienced crew), 10 game turns (inexperienced) | −1 |

House rule D.2.5 ([turning arcs](../house-rules/movement.md#turning-arcs-d25)) replaces the turning-point cuts for ships under sail.

## Low fire going high (H.2, optional)

When aiming at the enemy's hull, some hits go high and score against sails/masts instead.

Standard optional rule:

| Range | Share of hits going high | d6 |
|---|---|---|
| Extreme to Medium | 5–20% | 1 = 5%, 2–3 = 10%, 4–5 = 15%, 6 = 20% |
| Close | 5–10% | 1–4 = 5%, 5–6 = 10% |
| Point blank | 0% (all hits are low) | — |

A d100-based alternative (house rule H.2.1) is in [gunnery house rules](../house-rules/gunnery.md#low-gunfire-hitting-high-h21).

## Sinking (P.8)

- When a ship's Hull Damage reaches **80% of its HVN** the ship begins to sink.
- Roll a pair of percentage dice and **add the two dice together** (do not read them as a percentage): the result is the number of game turns the ship stays afloat. A "0" face counts as 10, so the result is 2–20 turns (decision [DISC-27](../source-discrepancies.md#disc-27); the source does not say).
- From 80% the crew must abandon ship, using boats, before she sinks.

The printed text of P.8 is partly garbled ([DISC-27](../source-discrepancies.md#disc-27)).

## Summary of thresholds

| Trigger | Effect |
|---|---|
| Every GDN of hull damage | 1 gun lost |
| Every SVN of sail damage | 1 sail lost, 35% chance its mast section also goes |
| Every 5% of HVN in hull damage | 1 Surrender Point lost + 1 special damage roll |
| 80% of HVN in hull damage | ship begins to sink |
| 0 Surrender Points | ship strikes |
