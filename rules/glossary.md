---
title: Glossary, abbreviations and key formulas
layer: reference
source_sections: [X.0, V.0, D.1.1, D.2, D.3]
pdf_pages: [80, 115]
---

# Glossary, abbreviations and key formulas

Up: [index](index.md)

## Abbreviations

| Abbreviation | Meaning | Defined in |
|---|---|---|
| H.V.N. / HVN | Hull Value Number | [ship statistics](core/ship-statistics.md#hull-value-number-b1) |
| G.D.N. / GDN | Gunnery Damage Number | [ship statistics](core/ship-statistics.md#guns-and-the-gunnery-damage-number-b2) |
| S.V.N. / SVN | Sail Value Number | [ship statistics](core/ship-statistics.md#sail-value-number-b4) |
| P.V.N. / PVN | Point Value Number | [ship statistics](core/ship-statistics.md#point-value-number-b5) |
| C.A.N. | Crew Assignment Number (HVN ÷ 12) | [crew](core/crew.md#sailing-crew-m5-p4) |
| SP | Surrender Points | [surrender](core/surrender.md) |
| NGM / N | Nationality Gunnery Modifier | [nationality modifiers](tables/nationality-modifiers.md) |
| N.B.C.F. / NBCF / N.C.B.F. | Nationality Boarding Casualty Factor | [nationality modifiers](tables/nationality-modifiers.md#boarding-casualty-factors-nbcf) |
| LGBWN | Long Gun Broadside Weight Number | [fleet engagement](variants/fleet-engagement.md) |
| CBWN | Carronade Broadside Weight Number | [fleet engagement](variants/fleet-engagement.md) |
| GEN | Gunnery Effectiveness Number (1 − hull loss %) | [fleet engagement](variants/fleet-engagement.md) |
| F.E. | Fleet Engagement | [fleet engagement](variants/fleet-engagement.md) |
| D | Dice roll as a decimal | [gunnery](core/gunnery.md#firing-procedure-f9) |
| R | Range modifier | [gunnery](core/gunnery.md#range-bands-and-range-modifier-f5-f6) |
| Q | Quantity (number) of guns | [gunnery](core/gunnery.md#firing-procedure-f9) |
| H | Hits scored | [gunnery](core/gunnery.md#firing-procedure-f9) |
| P (also C) | Poundage / calibre of the guns | [gunnery](core/gunnery.md#firing-procedure-f9) |
| S | Shot modifier | [gunnery](core/gunnery.md#shot-types-f4) |
| D.P. | Damage Points | [damage](core/damage.md) |
| `#` | Pounds (weight of shot): `12#` = 12-pounder | — |
| `c` | Carronade: `32#c` = 32-pounder carronade | — |
| `26-12#` | 26 guns of 12 pounds | — |
| QR | Quarter reaching | [wind](core/wind.md#position-to-the-wind-c3-d11) |
| Ru | Running | [wind](core/wind.md#position-to-the-wind-c3-d11) |
| RN | Reaching | [wind](core/wind.md#position-to-the-wind-c3-d11) |
| B | Beating | [wind](core/wind.md#position-to-the-wind-c3-d11) |
| D (speed chart) | Drifting | [sailing speeds](tables/sailing-speeds.md) |
| t.c. | Target centre (mortar fire) | [special ordnance](core/special-ordnance.md#accuracy-q2) |
| PB / C / M / L / E | Point blank / Close / Medium / Long / Extreme range | [gun ranges](tables/gun-ranges.md) |
| BP / Def / Res | Boarding Party / Defenders / Reserve | [boarding house rules](house-rules/boarding.md) |
| d100 | Percentage dice, `00` = 100 | [setup](core/setup.md) |

## Key formulas

| Quantity | Formula |
|---|---|
| HVN | `tonnage × 2` |
| GDN | `HVN ÷ total guns` |
| SVN | `HVN ÷ (number of sails × 1.3)` |
| PVN (warship) | `round(Σ broadside poundage (carronades ½) × NGM) × tonnage` |
| PVN (unarmed merchantman) | `HVN ÷ 5` |
| Sailing crew (CAN) | `HVN ÷ 12` (house rule: `HVN ÷ 30`) |
| Hits | `D × R × Q` |
| Damage points | `H × P × N × S` |
| Hull damage % | `total Hull Damage ÷ HVN` |
| Crew damage % | `(Hull Damage + Crew Damage) ÷ HVN` |
| Crew loss from anti-personnel shot (house rule) | `damage points ÷ 3` |
| Guns lost | `floor(Hull Damage ÷ GDN)` |
| Sails lost | `floor(Sail Damage ÷ SVN)` |
| Surrender Points lost to hull | `floor(hull damage % ÷ 5%)` |
| Speed after sail loss | `chart speed × (sails remaining ÷ total sails)` |
| Tow speed | `X ÷ (X + Y) × Z` |
| Fleet damage | `D × R × S × N × GEN × (LGBWN or CBWN)` |

## Units and scales

| Item | Unit |
|---|---|
| Movement | millimetres per game turn |
| Gunnery range | centimetres |
| Heading and turning | compass points (32 points = 360°, 1 point = 11.25°) |
| Water depth | fathoms |
| Time | game turns (4½ minutes); 5 segments per turn under phased movement |
| Ground scale | 1 mm = 1.33 yards at 1/1200 |

## Terms

| Term | Meaning |
|---|---|
| Afoul / fouled | Ships whose rigging is entangled after a collision ([collisions](core/collisions.md)). |
| Battle Log | The per-ship record sheet ([play aids](play-aids.md#battle-logs)). |
| Beating | Sailing as close to the wind as possible: 6–7 points off (5 for fore-and-aft rigs). |
| Broadside | All guns on one side of the ship; half of each gun group. |
| Carronade | Short, light, large-calibre, short-range gun. |
| Chasers | Bow or stern guns firing ahead or astern. |
| Dismantling shot | Bar or chain shot aimed at rigging. |
| Fighting sail (battle sail) | Reduced sail plan for combat; the default state. |
| Full sail | All plain sail: speed × 2.5, sail hits doubled. |
| Grapple | Locking two ships together for boarding. |
| In irons | Head to wind, making no way under sail: the ship is stopped, which is the same state as drifting; it drifts to leeward at its D speed ([wind](core/wind.md#position-to-the-wind-c3-d11), [movement](core/movement.md#stopped-ships-d24)). |
| Jury rig | Temporary replacement mast ([sails and masts](core/sails-and-masts.md#jury-rigging-e3)). |
| Kedging | Moving a ship by hauling on an anchor carried ahead by boats. |
| Leeward | The side or direction away from the wind. |
| Mast section | One segment of a mast; one per sail. |
| Phased movement | Resolving a turn in five segments ([phased movement](core/phased-movement.md)). |
| Points off the wind | Angle, in compass points, between the bow and the direction the wind comes from. |
| Quarter reaching | Wind on the quarter, 10–13 points off; the fastest point of sail. |
| Rake | Fire along the length of a ship through its bow or stern. |
| Reaching | Wind abeam, 8–9 points off. |
| Running | Wind astern, 14–16 points off. |
| Springs | Lines rigged to an anchor cable to pivot an anchored ship. |
| Strike (colours) | Surrender. |
| Supported / unsupported | For surrender penalties: a ship is unsupported if it is the only ship on its side or the scenario declares it so (definition set by decision DISC-16; the source gives none). |
| Tacking | Changing tack by turning the bow through the wind. |
| Wearing | Changing tack by turning the stern through the wind. |
| Windward | The side or direction the wind comes from. |

Vessel type definitions: [ship types](data/ship-types.md).
