---
title: Source discrepancies, errata and open questions
layer: reference
source_sections: [all]
---

# Source discrepancies, errata and open questions

Up: [index](index.md)

The PDF combines three layers written at different times (1981 rules, 2025 edits and house rules, 2026 Appendix Z) plus quick reference sheets. They do not always agree. This page lists every conflict, typo and gap found during extraction so that an implementer can make explicit decisions.

Conventions:

- **Printed** = what the source says, reproduced in the wiki pages.
- **Suggested reading** = this wiki's interpretation. It is **not** in the source; treat it as a default to confirm.
- **Decision** = the resolution chosen by the user on 2026-11-25. All 32 discrepancies below carry one, and the affected wiki pages have been updated to match. Where a decision departs from the printed text, the page says what was printed.
- General precedence stated by the source: Appendix Z is canonical over the main text **only** for the house rules it expands (E.2.3, L.4.3, L.4.6).

## Discrepancies

### DISC-01

**Section numbers in the Movement chapter.** Sections D.5–D.9 are printed as "C.5–C.9" in the body (PDF p.15–16) but listed as D.5–D.9 in the chapter index. House rule "C.6.8" is therefore D.6.8.
**Decision (user, 2026-11-25):** use the D numbers (D.5–D.9, D.6.8), noting the printed C labels once. Affects [movement](core/movement.md), [phased movement](core/phased-movement.md), [auxiliary movement](core/auxiliary-movement.md).

### DISC-02

**D.2.4 "If a ship is stopped".** The original heading has no body text; a house rule numbered D.2.4 precedes it, and its wording is ambiguous ("I spend the turn deaccelerating…", "cannot tack trough it").
**Decision (user, 2026-11-25):** the deceleration and forced turn-away are the **default** rule for a ship caught in irons ([movement](core/movement.md#stopped-ships-d24)); the 1–30 sail-loss roll stays an optional house rule ([movement house rules](house-rules/movement.md#stopped-ships--in-irons-d24)).

### DISC-03

**Initial wind direction table (C.2.1).** 33 rows for 32 compass points: 58–60 and 61–63 are both "SW by S", 55–57 and 64–66 are both "SSW", and "SW" is absent. The quick reference sheet repeats the same error.
**Decision (user, 2026-11-25):** replace the printed table with a corrected one: every point gets three numbers in compass order, except North, East, South and West which get four, so all 100 results are used. The corrected table is in [wind](core/wind.md#initial-direction-c21); the printed one is kept there for reference only.

### DISC-04

**Wind direction change (C.2.2).** Main text: 1–40 one point left, 41–60 no change, 61–100 one point right. Quick reference sheet: 1–5 eight points right, 6–10 eight points left, 11–30 four points right, 31–50 four points left, 51–100 no change.
**Decision (user, 2026-11-25):** use the rules-chapter table (one-point shifts). The quick reference table is not used. See [wind](core/wind.md#direction-change-c22).

### DISC-05

**"Slight air" vs "Slight breeze".** The wind table (C.1) uses "Slight air"; the speed charts, D.1.2 example, tacking rule and Appendix Z use "Slight breeze".
**Decision (user, 2026-11-25):** same wind level; the canonical name in the wiki is "Slight breeze", with "Slight air" noted as the printed alias.

### DISC-06

**Raking multipliers.** F.6.2 (main text): bow 1.25, stern 1.5. Quick reference sheet: bow 1.1, stern 1.25. Appendix Z.6.1: "standard" 1.10 / 1.25, house rule 1.25 / 1.50.
**Decision (user, 2026-11-25):** core game = bow 1.10, stern 1.25; house rule Z.6 = 1.25 / 1.50 (the main-text table appears to have been overwritten with the house values). The multiplier is applied to damage points (editor's choice; equivalent to applying it to hits apart from rounding). See [gunnery](core/gunnery.md#raking-f62-p1), [raking house rule](house-rules/raking.md).

### DISC-07

**Turning points table.** D.2.1: "4th rates (48–60 guns) 6; Large frigates and Razee (42–56 guns) 7". Quick reference: "4th rates (50–58 guns and razees) 6; 4th rates (42–48 guns) 7". Gun-count bands overlap with each other and with 5th rates (28–42) and 3rd rates (60–84).
**Decision (user, 2026-11-25):** use the chapter table (D.2.1) and assign turning points by declared ship type, not by gun count: 4th rates 6, large frigates and razees 7.

### DISC-08

**Close-range +13 and rolls above 100.** F.6 says "Plus 13 added to all dice rolls"; the F.9 example adds 13 to the number of **hits** (6.7 + 13 = 19.7 hits from 10 guns). Separately, +50 (initial broadside), +25 (anchored) and +30 (land guns) can push a roll above 100, giving more hits than guns; no cap is stated.
**Decision (user, 2026-11-25):** (1) the +13 and every other bonus or penalty is added to the d100 roll before conversion to a decimal (67 + 13 = 80 → 0.80 → 8 hits from 10 guns); the printed example is an error. (2) The modified roll is capped at 100, so hits never exceed the number of guns firing. Applies to fleet engagement gunnery too. See [gunnery](core/gunnery.md#firing-procedure-f9).

### DISC-09

**Long-range modifier.** Standard game 0.40 (F.6 and quick reference); fleet engagement 0.46 (P.10.3).
**Decision (user, 2026-11-25):** both as printed, each in its own mode: 0.40 in the standard game, 0.46 in fleet engagement.

### DISC-10

**Fleet engagement tables.** (a) Carronade ranges leave 20.1–21 cm unassigned. (b) The shot modifier table lists Double 1.0, Grape 1.25, Dismantling 1.5 "(M., L. & E.B.)", Cannister 2.5 "(M. & E.B.)" and an unlabeled 2.5 "(C. & P.B.)" row; these differ from F.4 and are internally inconsistent. (c) The example gives *Poitiers* HVN 3110, then divides by 3378, gets 10.34%, then says "in this case 21%".
**Decision (user, 2026-11-25):** (a) carronade Long range starts at 20.1 cm (20.1–30). (b) The modifier column is read as shifted by one row: fleet engagement uses the standard game shot modifiers (Ball 1.0, Double 1.25, Grape 1.5, Dismantling 2.5, Canister 2.5) and standard maximum ranges. (c) The printed example is unusable; the rule itself (GEN = 1 − hull loss %) is clear. See [fleet engagement](variants/fleet-engagement.md).

### DISC-11

**Mortars.** F.7.5: reload 5 turns on anchored ships, 2 on shore; range 40–180 cm; target a 2 × 4 cm rectangle; shell explodes on 41–100. Chapter Q: 3 turns to reload and fire; scatter table; explodes on 1–70; 20 rounds per mortar. F.7.5 does not say what roll scores a hit.
**Decision (user, 2026-11-25):** chapter Q is the rule wherever it speaks (reload 3 turns, explosion on 1–70, scatter table, 20 rounds); F.7.5 only adds the 40–180 cm range limits. See [special ordnance](core/special-ordnance.md#mortars).

### DISC-12

**Crew damage scale.** The B.3 house rule is headed "calculated on a 1/6 scale" but its text, example, X.0 formula and Y.7.2 all say 3 damage points = 1 casualty; G.1.2 calls it "the 1/3 crew damage scale" and cites a non-existent "B.3.1".
**Decision (user, 2026-11-25):** 3 damage points = 1 casualty; the "1/6" in the heading is a typo.

### DISC-13

**Broken cross-references in the source.**

| Printed reference | Where | Actual target |
|---|---|---|
| "see F.9.9" | G.1.5 | H.1.9 special damage |
| "as per F.9.8" | L.2.4 note | H.1.8 surrender points lost |
| "F.9.7 Turkish and Tripolitan Surrender Points" | heading in H.1 | H.1.7 |
| "see F.10" | E.1.2 | H.2 low gunfire causing sail damage |
| "B.3.1" | G.1.2 | B.3 house rule |
| "rules (6.95 & 6.96)" | Y.8.4 | H.1.5 and H.1.6 |
| "F.1.6", "F.1.9", "D.4" | quick reference headings | F.6, F.9.1, W.0 |
| "17.21", "18.72" | S.2, T.7 | leftover 1981 numbering |
| "the table in the boarding section for cutting wreckage free" | K.2.1 | I.5.2 (cut grapples roll) |
| "P.5" used twice | P chapter | the 1½-minute time scale keeps P.5; the reduced sailing crew house rule (printed P.5 / P.5.1) is renamed **P.4.1** in this wiki |

**Decision (user, 2026-11-25):** the corrected targets above are used throughout the wiki. The duplicate label is resolved by renaming the sailing-crew house rule to P.4.1 (it modifies P.4); the time scale keeps P.5 as in the chapter index.

### DISC-14

**Striking at zero Surrender Points.** G.1.6 and H.1.4: a ship at zero SP must strike immediately. Companion-app tip (Y.12): "Ships don't automatically strike at zero SP… you decide when a ship surrenders."
**Decision (user, 2026-11-25):** the printed rule stands: a ship at 0 SP must strike immediately, except for the written exceptions (P.2, scenario instructions). The app behaviour is only noted as a difference.

### DISC-15

**Surrender Points lost to fire.** H.1.8: "Ship on fire: 1". Quick reference sheet: "Per active fire on ship: 1". Z.11.1: −1 SP for a Minor fire, −1 SP each new turn for a Major fire, −2 SP each new turn for a Conflagration.
**Decision (user, 2026-11-25):** standard game: 1 SP per ship on fire, not per fire. SP losses are permanent: points lost to fire or grappling are not restored when the condition ends. The Z.11 per-turn losses apply only with that house rule. See [surrender](core/surrender.md#surrender-points-lost-h18), [fire house rules](house-rules/fire.md).

### DISC-16

**Unsupported-ship surrender chart and PVN scale.** H.1.6: ratio 2.0–2.9 → 2, 3.0–6.9 → 5, 7.0+ → 6. Z.12.2 ("formalises H.1.6"): ≥2 → 2, ≥3 → 3, ≥4 → 4, ≥5 → 5, and compares side totals instead of one ship against the enemy. The Z.12 example uses PVNs of about 800 and 2600, three orders of magnitude below B.5 values. "Supported" is never defined.
**Decision (user, 2026-11-25):** H.1.6 with its printed values (2 / 5 / 6) is the core rule. A ship is "unsupported" if it is the only ship on its side or the scenario declares it so; ratio = total enemy PVN ÷ that ship's PVN, assessed once before the battle. Z.12.2 remains an optional house rule. The small PVNs in the Z.12 example are ignored (only the ratio matters).

### DISC-17

**Printed PVNs use old gunnery modifiers.** The B.5.1 example uses a French modifier of 0.55, absent from every table in this edition; PVNs in the ship lists and scenarios were evidently computed with 1981 modifiers and were not recomputed for the 2025 NGM table.
**Decision (user, 2026-11-25):** the authoritative PVN is always the B.5 formula computed with the current (2025) modifier for the ship's nation and period. Printed PVNs in ship lists and scenarios are "as published" reference values only. No recalculated column is added to the wiki.

### DISC-18

**Boarding factor tables and their use.** (a) The core rules never say how the N.B.C.F. turns into casualties; only Z.7.5/Z.10 give `committed crew ÷ NBCF`. (b) I.3 and Z.10 print the same factors with different dice bands for Great Britain (I.3: 76/56/26/1; Z.10: 82/34/25/1), France/Holland, Spain/Portugal, and the "Italian States/Islamic/Austria" vs "Default" column.
**Decision (user, 2026-11-25):** (a) standard boarding uses the Z.7.5 formula: each side inflicts ceil(own crew ÷ own factor) casualties, fewer losses wins the area, one area per round; nothing else from Z.7 is imported. (b) The Z.10 table, with per-nation dice bands, is used for all boarding; nations it does not list use its Default column; the I.3 printing is reference only. See [nationality modifiers](tables/nationality-modifiers.md#boarding-casualty-factors-nbcf).

### DISC-19

**Boarding areas.** I.4: Bulwarks Starboard, Bulwarks Port, 1st ½ of Top Deck, 2nd ½ of Top Deck. App (Y.9.2): Port Bulwark, Starboard Bulwark, First Half Deck, Second Half Deck. Z.7.2: Bulwark, 1st Half Deck, 2nd Half Deck, Stern Castle.
**Decision (user, 2026-11-25):** the Z.7.2 list (Bulwark, 1st Half Deck, 2nd Half Deck, Stern Castle) is used for all boarding, standard and expanded. Chapter references to "both bulwarks" (I.4.1, I.5.1, K.2.1) map to the Bulwark; "both halves of the top deck" (I.4.2) maps to taking the Stern Castle.

### DISC-20

**Falling-mast crew casualties.** E.2.3: 0–24 / 0–10 / 0–5 / 0–3 by class with mixed dice. Z.2.4: 0–15 / 0–10 / 0–5 using d100 division.
**Decision (user, 2026-11-25):** Z.2.4 is the rule, as the source itself states; E.2.3 is superseded.

### DISC-21

**Fire house rules.** L.4 and Z.11 differ on hull damage per turn (5% / 10% vs +1 / +3), SP loss, extinguishing (L.2.2 roll vs 1–30 / 1–40 with age reduction), the extra +5 (fire pumps vs Crack/Experienced crews), and L.4 has smoke, rigging and gun-restriction effects that Z.11 omits. "Spread roll +N" modifiers in L.4.1.3 are ambiguous in direction.
**Decision (user, 2026-11-25):** Z.11 is the only advanced fire house rule; L.4 is superseded and none of its extra effects apply. Exception: fire hull damage under Z.11 uses the L.4 figures, 5% of HVN per turn for a Major fire and 10% for a Conflagration, instead of the printed "+1 / +3". For information, the companion app's repository code does 5% of HVN per turn for each fire aged 4+ turns. See [fire house rules](house-rules/fire.md#differences-at-a-glance).

### DISC-22

**Crew-quality numbers in Appendix Z.** Z.1.1 gives morale base 60 / 50 / 40 / 20; Z.7.7 gives base 40 with +20 / +10 / −10 / −20 (= 60 / 50 / 30 / 20). Melee modifiers are +10 / 0 / −10 / −15 but counter-boarding gives Untrained 0. Z.1.1 lists Inexperienced NGM as "−0.00".
**Decision (user, 2026-11-25):** the Z.1.1 table is authoritative. Morale bases are 60 / 50 / 40 / 20 (Inexperienced 40). Quality modifiers of +10 / 0 / −10 / −15 apply to every boarding roll, including counter-boarding (Untrained −15, not 0). "−0.00" for Inexperienced NGM simply means no change.

### DISC-23

**Crew percentages.** Kedging: D.9.5 needs 25% (28–50 gun ships) or 40% (smaller) at the capstan; M.2 and J.3.1 say 20%. Sailing crew: HVN ÷ 12 (M.5.1, P.4) vs house rule HVN ÷ 30.
**Decision (user, 2026-11-25):** propulsion kedging needs 25% of the crew (28–50 gun ships) or 40% (smaller ships) per D.9.5; kedging a grounded ship off needs 20%. Sailing crew: HVN ÷ 12 in the core game, HVN ÷ 30 only with house rule P.4.1.

### DISC-24

**Heavy-weather gunports.** C.3.2–C.3.3: restrictions apply in a **Gale**. Y.4.2, Y.7.3 and Z.5.3: lower-deck gunports close in **Fresh breeze or Gale**.
**Decision (user, 2026-11-25):** Gale only in the standard game. "Fresh breeze or Gale", with the leeward exception, applies only when house rule Z.5 is on.

### DISC-25

**Ship data tables.** Several tables in R.0 and U.4 have cells shifted by one or more rows, blank rows carrying only numbers, missing values and placeholders (`y`, `?`). Affected: R.1.1 (lower rows), R.4.1, R.4.2, R.5.1, R.6.1, R.7, R.8, R.9, R.12, R.13, R.15, U.4.4. The number block 1278/340/68,600 … 312/40/840 appears under both R.4.2 and R.13.
**Decision (user, 2026-11-25):** repair rows only where the printed PVN works as a checksum (guns, HVN and PVN reproduce the B.5 formula with the 1981 modifier), mark each repaired row as reconstructed, and leave the rest flagged ⚠. Done: 28 rows repaired and marked ↻ (Great Britain 8, Russia 5, Holland 6, Portugal 2, United States 4, Revolutionary-War America 3), each with a note giving the evidence. Not repairable by checksum, still ⚠: upper British rows, Russian small craft and Baltic vessels, Denmark, Sweden, Turkey's last row, Bombay Marine, Barbary States, the lower United States rows. See [ship lists](data/ships-napoleonic.md).

### DISC-26

**Orders of battle.** S.2 is headed "France c. 1792" but is followed by a second French list "17.21 France c. Jan. 1793"; S.3 is dated "c. 1702"; S.4 Russia has no main list; S.5 prints "54-63-1"; numbering jumps (S.10–S.12 are missing from the chapter index).
**Decision (user, 2026-11-25):** Spain is dated c. 1792 (1702 is a typo). The Dutch line "54-63-1" is kept verbatim and flagged doubtful, with no meaning assigned. The second French list is kept, without the stray "17.21" label. See [orders of battle](data/orders-of-battle.md).

### DISC-27

**Garbled passages.**

| Passage | Problem |
|---|---|
| B.5.2 example | divides tonnage (105) by 12 while the rule says HVN |
| P.4 example | *Adler* text is corrupted ("carries 6.9#s", "Adler is fired by 12 equals 17.5") |
| P.7 | steps 2, 6 and the definitions of C and D are corrupted |
| P.8 | "Of all the ship place aboard." |
| T.6 special instructions | sentence fragments out of order |
| U.6.6 | "24-9#, 4#" (gun count missing) |

**Decision (user, 2026-11-25):** (a) Merchant PVN follows the rule text: crew to sail = HVN ÷ 12; the printed example (tonnage ÷ 12) is an error, and merchantmen with no fully manned gun have PVN 0. (b) Sinking: turns afloat = sum of two d10 with "0" read as 10 (2–20 turns). (c) P.7 is used in a reconstructed form, accepted by the user and labelled as such: rating = (modelled damage to ship ÷ actual damage to ship) × (actual damage to enemy ÷ modelled damage to enemy); see [special cases](core/special-cases.md#determining-how-well-each-ship-fought-p7-optional). (d) U.6.6 guns restored to "24-9#, 4-3#" by PVN checksum. The P.4 example and T.6 instructions stay flagged as garbled.

### DISC-28

**Ship type definitions.** Corvette is described as "one masted" although it is "French for sloop" and Sloop is "three masted"; 1st rates are 100–136 guns in D.2.1 and 100–138 in V.0; 4th rate is 44–58 (V.0) vs 48–60 (D.2.1).
**Decision (user, 2026-11-25):** a corvette is three-masted and the same class as a sloop ("one masted" is a typo). Gun-count bands are descriptive only and kept as printed; a ship's class is always declared, never derived from its number of guns.

### DISC-29

**Scenario ratios.** Several printed ratios do not match the printed PVNs (e.g. T.5: 305,772 vs 280,368 is 1.09, printed "2.0 (American) – 1.0"; T.2: 188,870 vs 98,420 is 1.92, printed 1.1; T.7 *Lydia* 97,046 vs *Natividad* 190,008 is printed "1.7 (British)").
**Decision (user, 2026-11-25):** the governing ratio is always recomputed from PVNs calculated with the 2025 modifiers (consistent with DISC-17); printed ratios and printed PVNs are reference only. Mismatching scenarios as printed: T.2, T.5, T.6, T.7. Apply the recomputed ratio to the [pre-battle deductions](core/surrender.md#pre-battle-deductions-by-pvn-ratio).

### DISC-30

**Points of sail.** Rules text: beating = 6–7 points (5 for fore-and-aft). Wind Wheel: sector 5 is "Sq. Stopped / F.A. Beating", 0–4 "Stopped". The app names points of sail QR, Ru, RN, Broad Reach (BR) and Close Hauled (CH) instead of Beating and Drifting.
**Decision (user, 2026-11-25):** use the rules and Wind Wheel terms. "Stopped" and "Drifting" are the same state: a ship in irons (head to wind) makes no way under sail and drifts in the direction the wind blows, at its D speed. The app's "Broad Reach" and "Close Hauled" are left unmapped. Lateen-rigged vessels count as fore-and-aft and may beat at 5 points.

### DISC-31

**Two kedging procedures.** D.9 (propulsion in calm: two boats, 2 + 2 turns, 114 mm per turn, 4th rates and under, < 30 fathoms) and J.3 (freeing a grounded ship: 1 + 3 + 1 turns of boat work, then 5 or 10 turns, 60% success).
**Decision (user, 2026-11-25):** two separate rules, each for its own situation: D.9 "kedging (propulsion)" for moving a floating ship, J.3 "kedging off" for freeing a grounded one. D.9's limits (4th rates and under, less than 30 fathoms) apply only to propulsion.

### DISC-32

**Stray sentence in F.6.1.** "however, each time a howitzer scores a hit it may cause a fire." is printed under Point Blank Range; it completes F.7.6.
**Decision (user, 2026-11-25):** the sentence belongs to F.7.6. Howitzer fires use L.1.2 literally: one d100 roll per howitzer hit, fire on 1–35.

## Open questions (gaps in the source)

| # | Gap |
|---|---|
| Q1 | **Decided (user, 2026-11-25):** on turn 1 a ship may move at any speed up to its chart maximum; from a standstill its first move is at most half the chart maximum for its heading, then normal doubling. See [movement](core/movement.md#speed-d1). |
| Q2 | **Decided (user, 2026-11-25):** round to nearest, half up; in gunnery round the hits first, then the damage; thresholds count complete multiples only. See [ship statistics](core/ship-statistics.md#rounding). |
| Q3 | Resolved by DISC-08: the modified roll is capped at 100, so hits cannot exceed the guns firing. |
| Q4 | **Decided (user, 2026-11-25):** roll at random among the sides hit during the turn, weighted by the hull damage each took that turn. Sides with no gun left are excluded (editor's addition). See [ship statistics](core/ship-statistics.md#guns-and-the-gunnery-damage-number-b2). |
| Q5 | **Decided (user, 2026-11-25):** the lost gun's type is rolled in proportion to the guns still mounted on the side taking the loss. The lost sail is picked evenly among sails still standing (editor's reading of "roll a die, re-roll if already lost"). |
| Q6 | Resolved by DISC-18: one area per round; casualties = ceil(crew ÷ factor). |
| Q7 | Resolved by DISC-16: unsupported = only ship on its side, or declared so by the scenario. |
| Q8 | **Decided (user, 2026-11-25):** rowing speed is proportional to oars manned: listed speed × (floor(rowers ÷ 2) ÷ total oars). See [oars](core/auxiliary-movement.md#movement-under-oars-d8). |
| Q9 | **Decided (user, 2026-11-25):** no effect. The reference in E.2.5 points to a check the fire rules do not contain; firing through a fallen mast carries no fire risk. |
| Q10 | **Decided (user, 2026-11-25):** jury rigging takes 20% of the original crew for 5 turns (experienced) or 10 turns (inexperienced); the jury mast counts as one sail. See [sails and masts](core/sails-and-masts.md#jury-rigging-e3). |
| Q11 | **Decided (user, 2026-11-25):** speed charts assigned by analogy: large frigate/razee → 4th rates; hemena → 5th and 6th rates; turuma → sloops and xebecs; udema → brigs and snows; pattamar and gunyawl → small-craft chart. Minimum depth for these types stays scenario-defined. See [ship types](data/ship-types.md#class-lookup). |
| Q12 | **Decided (user, 2026-11-25):** a mortar shell hits any ship, friend or enemy, whose base covers the landing point; otherwise it misses. No blast radius. See [special ordnance](core/special-ordnance.md#accuracy-q2). |
| Q13 | **Decided (user, 2026-11-25):** in a Calm ships stop at once and do not drift; they move only by oars, kedging or towing, and start from a standstill when wind returns. See [wind](core/wind.md#strength-change-c12). |
| Q14 | Resolved by DISC-15: SP losses are permanent. **Decided (user, 2026-11-25):** the penalty applies each time the condition begins again: a ship that catches fire again after all her fires were out loses 1 SP again, and a ship grappled again after breaking free loses 2 SP again. |
| Q15 | Resolved by DISC-30: lateen rigs count as fore-and-aft (beat at 5 points). |
| Q16 | **Decided (user, 2026-11-25):** for 1775–1783 use the 2025 table (F.9.1) wherever it has a row covering the date; use U.1 only for nations without one. See [American Revolution](variants/american-revolution.md). |
| Q17 | **Decided (user, 2026-11-26):** under Z.3.3 every sail that is not a topgallant or a topsail (jib, driver or spanker, staysails, lateen and fore-and-aft sails) weighs ×1, like a course. See [sails and masts house rules](house-rules/sails-and-masts.md#weighted-sail-hits-z33). |
| Q18 | **Decided (user, 2026-11-26):** under Z.2.3 an automatic grapple counts as a chance of 100: success on d100 ≤ 100 + penalty for the same heading, ≤ 50 + penalty for opposite headings; at 0 or less the grapple cannot be attempted. See [boarding house rules](house-rules/boarding.md#grapple-size-penalty-z23--recommended-always-on). |
| Q19 | **Decided (user, 2026-11-26):** under Z.11 the core rule L.2.3 (abandon ship at the start of fire turn 7) does not apply. See [fire house rules](house-rules/fire.md#z11-and-the-core-fire-rules). |
| Q20 | **Decided (user, 2026-11-26):** under Z.11 the core rule L.2.4 still applies: each active fire stops one gun per side from firing. |
| Q21 | **Decided (user, 2026-11-26):** a magazine explosion under Z.11.3 uses the core explosion rule L.3.3 for ships within 15 cm. |
| Q22 | **Decided (user, 2026-11-26):** the "rear arc" guns of the Z.6.3 stern-rake critical are the stern chasers first; guns still owed come from the broadsides, side chosen 50/50, type by the normal gun-type roll. See [raking](house-rules/raking.md#catastrophic-stern-rake-critical-z63). |
| Q23 | **Decided (user, 2026-11-26):** the K.4 ramming percentages (3% and 8%) are of each damaged ship's own HVN. See [movement house rules](house-rules/movement.md#ramming-k4). |
| Q24 | **Decided (user, 2026-12-03):** the companion app's Arc Turning rule (D.2.5) says nothing of phased movement. Turns are ordered up front and made at the start of a phase, the arc stays within the phase allowance, and a single point that does not fit carries over. See [turning arcs](house-rules/movement.md#turning-arcs-in-phased-movement). |
| Q25 | **Decided (user, 2026-12-03):** D.2.5 gives no shift for a fouled mast and does not define head and after canvas. A fouled mast only halves the turning points; head canvas is the jib or any foremast section, after canvas the driver or any section of the aftermost mast. See [shifts](house-rules/movement.md#shifts). |
| Q26 | **Decided (user, 2026-12-03):** D.2.5 gives a base letter to nine classes only. The others take the letter of their row in the D.2.1 table. See [base letter](house-rules/movement.md#base-letter). |
| Q27 | **Decided (user, 2026-12-03):** the D.2.5 helm tests use the maximum D.1.2 allows for the turn, with the Q1 allowances unchanged; lying a-hull applies to every ship without way and replaces the turn into the wind of E.2.6. See [little or no way on](house-rules/movement.md#little-or-no-way-on). |
| Q28 | **Decided (user, 2026-12-03):** under D.2.5 a tack is turned on the spot about the centre of the base, and a ship in irons falls off straight to the beating heading on her previous tack the next turn. See [tacking and in irons](house-rules/movement.md#tacking-and-in-irons). |
