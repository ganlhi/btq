---
title: Gunnery
layer: core
source_sections: [F.1, F.2, F.3, F.4, F.5, F.6, F.9, P.1, C.3.2, E.2.7, J.2.3, N.1.7, L.2.4]
pdf_pages: [19, 20, 21, 22, 23, 24, 25, 26, 47]
---

# Gunnery

Up: [index](../index.md) · Related: [gun ranges](../tables/gun-ranges.md), [nationality modifiers](../tables/nationality-modifiers.md), [damage](damage.md), [special ordnance](special-ordnance.md), [gunnery house rules](../house-rules/gunnery.md), [fleet engagement gunnery](../variants/fleet-engagement.md)

## Declaring fire (F.1)

1. **F.1.1** When a ship is eligible to fire, its player announces the fire and states:
   - **aim:** *high* (against sails and masts) or *low* (against the hull or crew);
   - **shot type** (see below).
2. **F.1.2** Only then is the range measured: from the bow or the middle of the side of the firing ship to the **closest portion** of the target.
3. Look up the range band for each calibre aboard ([gun ranges](../tables/gun-ranges.md)). Each calibre (battery) is resolved independently.

## Eligibility (F.2)

- **F.2.1** Guns that are manned, within range and with the target in their arc may fire **once per game turn**.
- **F.2.2** Under [phased movement](phased-movement.md) a battery fires once every **five segments**.
- **F.2.3** Unless at anchor, a ship may fire broadsides from only **one side** per turn. Bow and stern chasers are exempt. (If the optional [crew assignment](crew.md) rule is in use, disregard this rule: manning decides.)
- **F.2.4 Broadside arc:** the target must be within a **six-point arc** (3 points either side of the perpendicular to the ship's side), measured from the firing ship's mainmast.
- **F.2.5 Chaser arc:** bow or stern chasers need the target within an **eight-point arc** (4 points either side of the ship's centre line ahead or astern).
- Use the Turning Point Gauge to measure arcs ([play aids](../play-aids.md#turning-gauge)).
- **F.2.6** Guns knocked out may not be counted in a broadside.

## Initial broadside (F.3)

- **F.3.1** Ships with **experienced** crews add **+50** to their firing dice roll on their **first** broadside of the game.
- **F.3.2** Inexperienced crews get no bonus.

## Shot types (F.4)

| Shot type | Max range | Standard modifier (S) | House-rule modifier | Aim | House-rule limits |
|---|---|---|---|---|---|
| Round shot (ball) | Extreme | 1.0 | 1.0 | High or low | — |
| Double shot | Close | 1.25 | 1.25 | High or low | max 3 turns in a row |
| Dismantling shot (bar, chain) | Medium | 2.5 | 1.5 | High only | max 8 available |
| Grape shot | Close | 1.50 | 1.2 | Low only, crew only | max 4 available |
| Canister shot | Point blank | 2.50 | 1.6 | Low only, crew only | max 4 available |

The house-rule columns are the 💀-marked values printed inside the F.4 table; use either the standard or the modified column for a whole game. See [gunnery house rules](../house-rules/gunnery.md#rebalanced-shot-multipliers-f4--z3).

Which damage column a shot feeds:

| Aim / shot | Damage column on the Battle Log |
|---|---|
| Low, round or double | Hull Damage |
| High (any allowed shot) | Sail Damage |
| Grape or canister (crew only) | Crew Damage |
| Any hit at Long or Extreme range | Sail Damage (always) |

## Range bands and range modifier (F.5, F.6)

Bands per calibre: [gun ranges](../tables/gun-ranges.md). Modifier **R** by band:

| Range band | R | Notes |
|---|---|---|
| Point blank | — | All hits automatic, no dice roll (F.6.1): `hits = Q` |
| Close | 1.0 | Plus 13 added to all dice rolls |
| Medium | 0.54 | |
| Long | 0.40 | All hits score sail damage |
| Extreme | 0.07 | All hits score sail damage |

## Raking (F.6.2, P.1)

Raking = firing a broadside of **ball shot**, at a near right angle, into an enemy ship's bow or stern.

Condition: the raking ship is within a **six-point arc of the target's bow or stern** and at **Close range or nearer**.

| Type of rake | Multiplier (standard game) | Printed in F.6.2 (house-rule values, not used in the core game) |
|---|---|---|
| Bow rake | 1.10 | 1.25 |
| Stern rake | 1.25 | 1.5 |

By decision ([DISC-06](../source-discrepancies.md#disc-06)) the standard game uses 1.10 / 1.25, as given by the quick reference sheet and by Appendix Z.6's "standard" column; 1.25 / 1.50 applies only with the [raking house rule](../house-rules/raking.md). The multiplier is applied to the **damage points** of the raking broadside (`H × P × N × S × rake`); the source does not name the step, and applying it to hits gives the same result apart from rounding.

- **P.1** Bow and stern **chasers** also get the rake bonus when their target is an enemy bow or stern within Close range.

## Firing procedure (F.9)

Resolve each battery (group of same-calibre guns bearing on the target) independently.

### Step 1 — hits

```
hits = D × R × Q
D = min(100, d100 roll + additive dice modifiers) ÷ 100     # 67 → 0.67; never above 1.00
R = range modifier
Q = quantity of guns firing
```

At point blank no roll is made and every gun hits.

Round the hits of each battery to the nearest whole number (half rounds up) **before** computing damage, as the source example does (decision on gap Q2).

Example (corrected): 10 guns at Close range, roll 67. The Close-range +13 is added to the **dice roll**: 67 + 13 = 80 → 0.80 × 1.0 × 10 = **8 hits**.

The printed example instead adds 13 to the hits (6.7 + 13 = 19.7, "round to 20 hits"). By decision ([DISC-08](../source-discrepancies.md#disc-08)) that is treated as an error: all bonuses and penalties apply to the dice roll, and the modified roll is **capped at 100**, so a battery never scores more than one hit per gun (the same ceiling as Point Blank). A modified roll below 0 counts as 0 (editor's note; the source is silent).

### Step 2 — damage points

Done at the end of the turn (or the end of the segment under phased movement).

```
damage_points = H × P × N × S
H = number of hits
P = poundage of the guns
N = nationality gunnery modifier
S = shot modifier
```

Example: 20 hits from 12-pounders, British crew (N = 1.0), round shot (S = 1.0) → 20 × 12 × 1.0 × 1.0 = 240 damage points.

Carronades fire at their **full** poundage. Then run the [damage check](damage.md).

### Nationality gunnery modifier (F.9.1)

Full table: [nationality modifiers](../tables/nationality-modifiers.md#standard-game-f91--z14).

## Consolidated dice-roll modifiers

Additive modifiers to the d100 firing roll found across the rules:

| Modifier | Value | Source |
|---|---|---|
| Close range | +13 | F.6 |
| Initial broadside, experienced crew | +50 | F.3.1 |
| Firing ship at anchor | +25 | F.7.1 |
| Land guns (not mortars/howitzers) | +30 | F.7.2 |
| Firing ship grounded | −10 | J.2.3 |
| Target is a ship's boat | −25 | N.1.7 |
| Firing ship totally dismasted (even if jury rigged) | −50% of the roll | E.2.7 |

A modified roll is capped at 100 ([DISC-08](../source-discrepancies.md#disc-08)).

Other restrictions on which guns fire:

| Restriction | Source |
|---|---|
| Each fire burning: one gun per side cannot fire | L.2.4, [fire](fire.md) |
| Gale: unrated ships cannot fire; multi-deck ships lose lower-deck / largest-calibre guns | C.3.2–C.3.3, [wind](wind.md#weather-effects-c32-c33) |
| Undermanned guns (optional) | M.3.3, [crew](crew.md#gun-crews-m3) |
| Guns lost to damage | B.2.2, [damage](damage.md) |

## Low fire going high (optional)

Part of low-aimed fire may strike the rigging instead: see [damage](damage.md#low-fire-going-high-h2-optional).
