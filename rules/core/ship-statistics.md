---
title: Ship statistics (the Battle Log)
layer: core
source_sections: [B.1, B.2, B.3, B.4, B.5, P.6.1, X.0]
pdf_pages: [6, 7, 8, 9, 80]
---

# Ship statistics (the Battle Log)

Up: [index](../index.md) · Related: [damage](damage.md), [ship lists](../data/ships-napoleonic.md), [ship types](../data/ship-types.md)

Every ship is described by raw inputs and derived numbers. Raw inputs: name, nationality and period, rate/type, tonnage, armament (count and calibre of each gun group, long gun or carronade, plus bow/stern chasers), crew size, crew quality, number of sails.

## Summary of derived values

| Stat | Formula | Used for |
|---|---|---|
| H.V.N. (Hull Value Number) | `tonnage × 2` | hull damage %, sinking, crew requirements |
| G.D.N. (Gunnery Damage Number) | `HVN ÷ total guns (long guns + carronades)` | one gun lost per GDN of hull damage |
| S.V.N. (Sail Value Number) | `HVN ÷ (number of sails × 1.3)` | one sail lost per SVN of sail damage |
| P.V.N. (Point Value Number) | see below | scenario balance, pre-battle surrender penalties |
| C.A.N. (Crew Assignment Number) | `HVN ÷ 12` | optional sailing-crew requirement ([crew](crew.md)) |

## Hull Value Number (B.1)

`HVN = tonnage × 2`.

## Guns and the Gunnery Damage Number (B.2)

- **B.2** Long guns and carronades are counted one-to-one. Notation: `26-12#` = 26 twelve-pounder long guns; a trailing `c` (`4-36#c`) marks carronades.
- **B.2.1** `GDN = HVN ÷ (total long guns + carronades)`. Each time accumulated hull damage reaches another multiple of the GDN, one gun (or carronade) is knocked out. The gun is lost on the side (including bow or stern) where the damage points were accumulated.
- **Which side, when hit from several directions** (decision on gap Q4, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source); the source keeps one hull total and is silent): for each gun lost in a damage check, roll at random among the sides (port, starboard, bow, stern) that took hull damage during that turn (or segment), each **weighted by the hull damage it took that turn**. Example: 15 points from starboard and 30 from astern → starboard on 1–33, stern on 34–100. A side with no gun left is excluded from the roll; if none of the sides hit has a gun left, roll among all sides that still have guns (editor's addition for the empty-side case).
- Which gun type is lost is rolled on a d100 table built from the proportion of each gun type. By decision (gap Q5, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)) the table is built from the **guns still mounted on the side that takes the loss** (see below for the side), so every result is possible; the source example below builds it from the whole original armament.

Worked example: a frigate with 26-12#, 8-8#, 4-36#c and HVN 1900 has 38 guns → GDN 50. Gun mix 68% / 21% / 11%:

| d100 | Gun lost |
|---|---|
| 1–68 | one 12# |
| 69–89 | one 8# |
| 90–100 | one 36#c |

- **B.2.2** Guns lost are deducted from future broadsides. Losses take effect on the game turn after the damage occurs, except under phased movement, where damage is effective immediately.
- Campaign note: only about 25% of knocked-out guns are permanently destroyed. After a battle roll d100 per gun: 1–25 permanently destroyed, 26–100 repaired by next battle.
- **B.2.3** Bow and stern chasers: sloops (corvettes) and larger ships generally carried one or two guns at bow and at stern, usually long 6#, 8#, 9#, 12# or 18#. Carronades were seldom if ever used as chasers.
- House rule B.2.2.1 (gun crew casualties when a gun is knocked out): see [crew casualties](../house-rules/crew-casualties-and-assignment.md#gun-crew-casualties-b221).

## Crew (B.3)

The crew is on a one-to-one scale (one figure = one man). House rule on crew damage scale: see [crew casualties](../house-rules/crew-casualties-and-assignment.md#crew-damage-scale-b3).

## Sail Value Number (B.4)

Number of sails by vessel type:

| Sails | Vessel types |
|---|---|
| 10 | 1st, 2nd, 3rd, 4th, 5th, 6th rates, sloops (corvettes), hemenas, turumas |
| 8 | Snows, udemas |
| 7 | Brigs, luggers |
| 6 | Bomb ketches, pojamas |
| 5 | Double topsail schooners |
| 4 | Single topsail schooners, xebecs, cutters |
| 3 | American colonial trading sloops, polaccas, trabacolos |
| 2 | Galleys, gondolas, Swedish gunboats, baghalahs, proas, batils, pattamars |
| 1 | Gunboats, gunyawls, dhows, galivats |

- For a vessel not in the table, count the sails from a picture or model, counting only **one** jib sail regardless of how many there are. Royal sails and masts do not count.
- **B.4.1** `SVN = HVN ÷ (sails × 1.3)`. Each time accumulated sail damage reaches another multiple of the SVN, the ship loses one sail (see [sails and masts](sails-and-masts.md)).
- A ship has exactly one mast section per sail (G.1.4).

Worked example: a brig with HVN 637 and 7 sails (jib, fore course, fore topsail, fore topgallant, driver, main topsail, main topgallant): 7 × 1.3 = 9.1; 637 ÷ 9.1 = 70 → SVN 70.

## Point Value Number (B.5)

### Warships and privateers (B.5.1)

```
broadside_value = Σ over one broadside (guns × poundage)   # carronades count at HALF poundage
PVN = round(broadside_value × nationality_gunnery_modifier) × tonnage
```

- A broadside is half of each gun group (26-12# → 13 × 12).
- Carronades count half value **only** for the PVN; they fire at full value.
- Multiply by **tonnage**, not HVN.

Worked example (French 36-gun frigate *Gloire*, 26-12#, 10-6#, 4-36#c, 951 tons): 13×12 = 156; 5×6 = 30; 2×18 = 36; total 222 × 0.55 = 122.1 → 122; 122 × 951 = 116,022.

Note: this example uses the 1981 French modifier (0.55), as do the PVNs printed in the ship lists and scenarios. By decision ([DISC-17](../source-discrepancies.md#disc-17)) the **authoritative PVN is always the formula above computed with the current (2025) modifier** for the ship's nation and period ([nationality modifiers](../tables/nationality-modifiers.md)); printed PVNs are "as published" reference values only. With France Republican Navy 0.38, *Gloire* is 222 × 0.38 = 84.36 → 84; 84 × 951 = 79,884.

### Merchant ships and letters of marque (B.5.2)

1. `working_crew = round(HVN ÷ 12)`.
2. `gun_crew_pool = total_crew − working_crew`.
3. Determine how many guns of one broadside can be **fully** manned from that pool (gun crew sizes: see [crew](crew.md#gun-crews-m3)).
4. `broadside_value` = Σ poundage of fully-manned guns only (carronades at half).
5. `PVN = round(broadside_value × nationality_gunnery_modifier) × tonnage`.

Worked example, corrected (British merchant schooner *Alder*, 6-9#, HVN 210, 105 tons, crew 21): 210 ÷ 12 = 17.5 → 18 men to work the ship; 21 − 18 = 3 men left; a 9# needs 6 men, so **no gun is fully manned**; broadside value 0; PVN = 0.

The printed example divides the **tonnage** (105) by 12 instead, giving 9 men to sail, 2 guns manned and a PVN of 1,890. By decision ([DISC-27](../source-discrepancies.md#disc-27)) the rule text (HVN ÷ 12) is followed and the printed example is treated as an error. Lightly crewed merchantmen can therefore have a PVN of zero.

This computation is used **only** for the PVN; actual crew allocation follows the [crew](crew.md) rules.

### Unarmed merchantmen (P.6.1c)

`PVN = HVN ÷ 5`.

## Fleet Engagement extra stats

`LGBWN` and `CBWN` (long-gun and carronade broadside weight numbers) are defined in [fleet engagement](../variants/fleet-engagement.md).

## Rounding

The source rounds "off" (to nearest) in its examples (e.g. 122.1 → 122, 8.75 → 9, 9.6 → 10) but states no general rule. By decision (gap Q2, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)):

- Round to the **nearest whole number**; an exact half rounds up.
- In gunnery, round the **hits** first, compute damage from whole hits, then round the damage.
- Thresholds count complete multiples only (`floor`): guns lost per GDN, sails lost per SVN, Surrender Points per 5% of hull.
- Where a rule says "rounded up" or "rounded down" explicitly, follow it.
