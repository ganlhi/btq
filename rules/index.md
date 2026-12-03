---
title: Beat to Quarters — rules wiki
layer: index
source: "Beat to Quarters, 2026 edition (PDF, 134 pages). Designer: Barry J. Fox (1981 rules, 2025 updates). Companion app, editing and house rules: Linus Spjutsberg."
---

# Beat to Quarters — rules wiki

Age of Sail naval warfare rules for 1/1200 and 1/700 miniatures (Revolutionary and Napoleonic Wars), extracted from the 2026 edition PDF. This page is the single entry point; every other page is reachable from here.

## How this wiki is organised

| Folder | Content | Layer |
|---|---|---|
| [`core/`](#core-rules) | The standard game: Barry J. Fox's rules, including the rules the source marks optional | core / optional |
| [`variants/`](#variants) | Alternative modes that replace parts of the core game | variant |
| [`house-rules/`](#house-rules) | Linus Spjutsberg's optional additions (2025 inline rules and 2026 Appendix Z), plus the companion app's D.2.5 and the user's own D.6.9 | house-rule |
| [`tables/`](#reference-tables) | Large lookup tables used by the rules | reference |
| [`data/`](#data) | Ship lists, orders of battle, scenarios, vessel types | data |
| root | [Glossary](glossary.md), [play aids](play-aids.md), [source discrepancies](source-discrepancies.md) | reference |

## Conventions (read first)

- **Rule IDs.** Rules keep the source's section codes (`A.3.4`, `F.9`, `Z.7.5`). Cite them as stable identifiers. Sections printed as C.5–C.9 are D.5–D.9.
- **Layers.** Every page has front matter with `layer`, `source_sections` and `pdf_pages` (PDF page index; the printed page number is the PDF page minus 1 for the main text).
- **Core vs house rules.** Core pages contain only the standard game and link to the house rules that modify them. House rules are all off by default; see the [catalogue](house-rules/index.md).
- **Fidelity.** Tables and numbers are transcribed as printed, except where the source contradicts itself or is corrupted. Each such case has a `DISC-nn` entry in [source discrepancies](source-discrepancies.md) recording the decision taken; the page then states the decided rule and notes what was printed. Ship-list rows marked ↻ were realigned using the printed point value as a checksum. Anything labelled "suggested reading", "editor's interpretation" or "not stated" is not in the source.
- **Units.** Movement in mm per turn; gunnery ranges in cm; headings in compass points (32 = full circle); 1 game turn = 4½ minutes; d100 with `00` = 100.
- **Code blocks** contain formulas in plain pseudo-code.

## Core rules

Suggested reading order follows the turn sequence.

| Page | Covers | Source |
|---|---|---|
| [Setup, equipment and scale](core/setup.md) | equipment, scales, preparing for play | A.1–A.3 |
| [Game turn sequence](core/turn-sequence.md) | steps A–H, orders, timing of effects | A.4 |
| [Ship statistics](core/ship-statistics.md) | HVN, GDN, SVN, PVN, guns, sails, crew | B |
| [Wind](core/wind.md) | strength, direction, changes, points of sail, weather | C |
| [Movement under sail](core/movement.md) | speed limits, turning, tacking, full sail | D.1–D.5 |
| [Phased movement](core/phased-movement.md) | five-segment turns and fire timing | D.6–D.7 |
| [Oars, kedging, towing, boats](core/auxiliary-movement.md) | movement without wind, ships' boats | D.8–D.9, N, O |
| [Sails and masts](core/sails-and-masts.md) | sail loss, mast destruction, wreckage, jury rig | E |
| [Gunnery](core/gunnery.md) | eligibility, arcs, shot types, ranges, raking, hit and damage formulas | F.1–F.6, F.9, P.1 |
| [Anchored ships, land guns, howitzers, mortars](core/special-ordnance.md) | special firing platforms and weapons | F.7–F.8, Q |
| [Damage check, special damage, sinking](core/damage.md) | applying damage, rudder/wheel, low fire going high, sinking | G, H.1.9, H.2, P.8 |
| [Surrender](core/surrender.md) | Surrender Points, PVN ratio penalties, exceptions | H, P.2 |
| [Grappling and boarding](core/boarding.md) | grapples, melee, contested areas | I |
| [Shallow water and anchoring](core/shallow-water-and-anchoring.md) | depths, grounding, lead, anchors, springs | J |
| [Collisions and running afoul](core/collisions.md) | collisions, fouling, line-ahead spacing | K, P.3 |
| [Fire, fireships, explosions](core/fire.md) | standard fire rules | L.1–L.3 |
| [Crew](core/crew.md) | crew quality, optional crew assignment | M, P.4 |
| [Special cases](core/special-cases.md) | merchantmen, privateers, national rules, performance rating | P.2, P.6, P.7 |

## Variants

| Page | Covers | Source |
|---|---|---|
| [Fleet engagement](variants/fleet-engagement.md) | simplified gunnery for more than 2–3 ships per side | P.9–P.11 |
| [1½-minute time scale](variants/short-time-scale.md) | shorter turns | P.5 |
| [American Revolution](variants/american-revolution.md) | 1775–1783 modifiers and crews | U.1–U.3 |

## House rules

Start with the [house rules overview and catalogue](house-rules/index.md).

| Page | Covers | Source |
|---|---|---|
| [Crew quality tiers](house-rules/crew-quality.md) | Crack / Untrained, officer casualties | Z.1 |
| [Crew casualties and assignment](house-rules/crew-casualties-and-assignment.md) | crew damage scale, gun-crew and falling-mast casualties, undermanning, crew requirements | B.2.2.1, B.3, E.2.3, Z.2.4, Z.9, Z.13, P.4.1 |
| [Movement](house-rules/movement.md) | in irons, turning arcs, spilling the wind, always phased movement, ramming | D.2.4, D.2.5, D.6.8, D.6.9, K.4 |
| [Sails and masts](house-rules/sails-and-masts.md) | speed loss, cascade, shot-type mast loss, weighted sail hits | D.1.4, Z.2.2, Z.3.2, Z.3.3 |
| [Gunnery](house-rules/gunnery.md) | shot changes, partial broadsides, shot multipliers, double-shot limits, low fire going high, fouling | F.1.3, F.4, H.2.1, Z.2.1, Z.3, Z.8 |
| [Wind gauge](house-rules/wind-gauge.md) | windward / leeward firing effects | Z.5 |
| [Raking](house-rules/raking.md) | "Storm of Splinters" | Z.6 |
| [Boarding](house-rules/boarding.md) | grapple size penalty, expanded boarding combat | Z.2.3, Z.7 |
| [Fire](house-rules/fire.md) | spread, intensity, magazine, fire parties | L.4, Z.11 |
| [Surrender](house-rules/surrender.md) | PVN-ratio pre-action penalties | Z.12 |

## Reference tables

| Page | Covers | Source |
|---|---|---|
| [Sailing speeds](tables/sailing-speeds.md) | speed by class, wind and point of sail | W |
| [Gun ranges](tables/gun-ranges.md) | range bands by calibre, range modifiers, alternate ranges | F.5, F.6, F.8, P.10, Z.4 |
| [Nationality modifiers](tables/nationality-modifiers.md) | gunnery modifiers and boarding casualty factors, all modes | F.9.1, I.3, P.10.5, U.1, Z.10, Z.14 |

## Data

| Page | Covers | Source |
|---|---|---|
| [Ship types and class lookup](data/ship-types.md) | definitions; per-class turning points, sails, speed chart, depth | V, B.4, D.2.1, J.1.2 |
| [Napoleonic ship lists](data/ships-napoleonic.md) | typical ships of 16 powers | R.1–R.16 |
| [American Revolution ship lists](data/ships-american-revolution.md) | typical ships 1775–1783 | U.4 |
| [Oared vessels](data/oared-vessels.md) | speed and oars by type and nation | R.17 |
| [Orders of battle](data/orders-of-battle.md) | historical fleet strengths | S, U.5 |
| [Scenarios](data/scenarios.md) | historical and "what if" scenarios | T, U.6 |

## Reference

| Page | Covers |
|---|---|
| [Glossary, abbreviations, formulas](glossary.md) | every abbreviation, the key formulas, units, terms |
| [Play aids](play-aids.md) | Battle Log fields, gauges, companion app |
| [Source discrepancies and open questions](source-discrepancies.md) | 32 conflicts or errata (`DISC-01`…`DISC-32`), each with the decision taken, and the remaining rule gaps |

## Quick lookup by task

| I need to… | Go to |
|---|---|
| Build a ship's stat block | [ship statistics](core/ship-statistics.md), [ship types](data/ship-types.md), [ship lists](data/ships-napoleonic.md) |
| Compute how far a ship can move | [wind](core/wind.md#position-to-the-wind-c3-d11), [sailing speeds](tables/sailing-speeds.md), [movement](core/movement.md) |
| Resolve a broadside | [gunnery](core/gunnery.md#firing-procedure-f9), [gun ranges](tables/gun-ranges.md), [nationality modifiers](tables/nationality-modifiers.md) |
| Apply damage | [damage](core/damage.md), [sails and masts](core/sails-and-masts.md), [surrender](core/surrender.md) |
| Resolve a boarding action | [boarding](core/boarding.md), [boarding house rules](house-rules/boarding.md) |
| Handle a fire | [fire](core/fire.md), [fire house rules](house-rules/fire.md) |
| Decide which optional rules exist | [house rules catalogue](house-rules/index.md), [crew](core/crew.md), [variants](#variants) |
| Balance or set up a scenario | [PVN](core/ship-statistics.md#point-value-number-b5), [surrender penalties](core/surrender.md#pre-battle-deductions-by-pvn-ratio), [scenarios](data/scenarios.md) |
| Know what is uncertain in the source | [source discrepancies](source-discrepancies.md) |

## Not included

The foreword, design history, photographs, the printable gauge and counter artwork, and the companion-app troubleshooting text are not rules and are only summarised ([play aids](play-aids.md)). The source mentions a bibliography that is not present in the PDF.
