---
title: Nationality tables — gunnery modifiers and boarding casualty factors
layer: core (reference table) + variants + house-rule (Z.10, Z.14)
source_sections: [F.9.1, P.5, P.10.5, U.1, Z.14, I.3, Z.10, U.2, S.15 note]
pdf_pages: [24, 25, 26, 32, 33, 48, 50, 66, 69, 107, 127, 132]
---

# Nationality tables

Up: [index](../index.md) · Rules: [gunnery](../core/gunnery.md), [boarding](../core/boarding.md)

## Nationality Gunnery Modifier (NGM)

The `N` factor in `damage = H × P × N × S`. Apply once per ship.

### Standard game (F.9.1 / Z.14)

2025 values supplied by Barry J. Fox. Identical in F.9.1, the quick reference sheet and Z.14, except where noted.

| Nation / force | Period | NGM |
|---|---|---|
| Denmark | 1801 | 0.65 |
| Denmark | 1807 | 0.76 |
| France — Royal Navy | 1778–91 | 0.91 |
| France — Republican Navy | 1792–1801 | 0.38 |
| France — Imperial Navy | 1803–1815 | 0.58 |
| France — Privateers | 1792–1801 | 0.34 |
| France — Privateers | 1803–1815 | 0.59 |
| Great Britain — Royal Navy | 1775–1815 | 1.0 |
| Great Britain — Mail Packets | 1812–15 | 0.44 |
| Hapsburg Empire | all periods (quick ref: 1792–1815) | 0.42 |
| Kingdom of Italy | 1803–1815 | 0.45 |
| Kingdom of Naples | 1806–15 | 0.40 |
| Kingdom of Sardinia | 1792–1801 | 0.41 |
| Kingdom of Sardinia | 1803–1815 | 0.48 |
| Kingdom of the Two Sicilies | 1792–1801 | 0.40 |
| Kingdom of the Two Sicilies | 1803–1815 | 0.47 |
| Ottoman Empire | 1792–1815 | 0.15 |
| Portugal | 1775–1801 | 0.24 |
| Portugal | 1803–15 | 0.37 |
| Republic of Batavia | 1796–1801 | 0.43 |
| Republic of Batavia | 1803–1814 | 0.49 |
| Republic of Liguria | all periods (quick ref: 1797–1805) | 0.27 |
| Republic of Venice | 1792–1797 | 0.45 |
| Russia | 1788–1801 | 0.44 |
| Russia | 1803–15 | 0.51 |
| Spain — Navy | 1775–83 | 0.36 |
| Spain — Navy | 1792–1801 | 0.41 |
| Spain — Navy | 1803–1815 | 0.48 |
| Spain — Privateers | 1792–1801 | 0.38 |
| Spain — Privateers | 1803–1815 | 0.44 |
| Sweden | 1788–1801 | 0.46 |
| Sweden | 1803–1815 | 0.54 |
| United Provinces (Netherlands) | 1780–1795 | 1.0 |
| United States — Continental Navy | 1775–83 | 0.5 |
| United States — Navy | 1798–1811 | 0.9 |
| United States — Navy | 1812–15 | 1.0 |
| Bombay Marine (Honourable East India Company) | — | 1.0 (uses the Royal Navy modifier) |

Special entries in Z.14 only:

| Entry | NGM |
|---|---|
| Great Britain — Capt. Broke, *Shannon* 1813 (special) | 1.14 |
| U.S. Navy — Lawrence, *Chesapeake* 1813 (special) | 0.90 |

Adjustments (house rules): merchants −0.30 (minimum 0); Crack +0.20; Untrained −0.20; others in [gunnery house rules](../house-rules/gunnery.md#summary-of-ngm-adjustments-from-house-rules).

Nations without a row (e.g. Barbary States, Persia, Indian states) are "Islamic Powers" (S.15 note): the 2025 table gives only "Ottoman Empire 0.15"; the older tables below give "All Islamic Powers 0.10".

### 1½-minute time scale (P.5)

| Nation | NGM |
|---|---|
| American | 0.575 |
| British and Bombay Marine | 0.50 |
| All others | unchanged, but fire only every other game turn |

See [short time scale](../variants/short-time-scale.md).

### Fleet engagement (P.10.5)

| Nationality | NGM |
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

See [fleet engagement](../variants/fleet-engagement.md).

### American Revolution, 1775–1783 (U.1)

| Nationality | NGM |
|---|---|
| British / Bombay Marine / Dutch | 1.0 |
| French / American | 0.98 |
| Danish / Swedish | 0.90 |
| Russian | 0.45 |
| Spanish | 0.35 |
| Italian / Islamic | 0.10 |

By decision (gap Q16) this table is a **fallback only**: for 1775–1783 the standard table above applies wherever it has a row covering the date (e.g. United States 0.5, France 0.91, Spain 0.36), and the values here are used only for nations without one (Denmark, Sweden, Russia, Italian and Islamic states). See [American Revolution](../variants/american-revolution.md).

### Legacy (1981) value seen in an example

The PVN example in B.5.1 uses a French modifier of 0.55, which is in none of the tables above ([DISC-17](../source-discrepancies.md#disc-17)).

## Boarding casualty factors (NBCF)

Also written N.B.C.F. or N.C.B.F. Roll d100 (plus modifiers) on your own nation's table. A **lower** factor is better: casualties inflicted = `ceil(committed crew ÷ NBCF)`. By decision ([DISC-18](../source-discrepancies.md#disc-18)) this Z.7.5 formula is used in the standard game too, and the **Z.10 version of the table is used for all boarding**; the I.3 printing below is reference only.

### Chapter version as printed (I.3) — not used

| d100 | United States | Great Britain | France / Holland | Spain / Portugal |
|---|---|---|---|---|
| 76–100 | 2 | 3 | 9 | 9 |
| 56–75 | 3 | 6 | 15 | 24 |
| 26–55 | 6 | 9 | 18 | 30 |
| 1–25 | 12 | 12 | 39 | 45 |

| d100 | Russia / Sweden / Denmark | Italian States / Islamic Powers / Austria |
|---|---|---|
| 82–100 | 6 | 15 |
| 34–81 | 9 | 30 |
| 25–33 | 11 | 39 |
| 1–24 | 18 | 45 |

Core dice modifiers (I.3.1): British naval vessel under 12 guns −10; soldiers ≥ 10% of crew +5; soldiers ≥ 20% of crew +10.

### Appendix Z.10 version

**The table in force for all boarding.** Dice modifiers with the house rules on: Crack +10, Experienced 0, Inexperienced −10, Untrained −15; merchants attacking −20. In the standard game only the I.3.1 modifiers above apply.

| United States 1775–1815 | NBCF |
|---|---|
| 76–100 | 2 |
| 56–75 | 3 |
| 26–55 | 6 |
| 1–25 | 12 |

| Great Britain — Royal Navy 1775–1815 | NBCF |
|---|---|
| 82–100 | 3 |
| 34–81 | 6 |
| 25–33 | 9 |
| 1–24 | 12 |

| France — Imperial Navy 1803–1815 / Holland | NBCF |
|---|---|
| 82–100 | 9 |
| 73–81 | 15 |
| 37–72 | 18 |
| 1–36 | 39 |

| Spain 1792–1808 / Portugal | NBCF |
|---|---|
| 84–100 | 9 |
| 67–83 | 24 |
| 50–66 | 30 |
| 1–49 | 45 |

| Sweden / Denmark / Russia 1792–1815 | NBCF |
|---|---|
| 82–100 | 6 |
| 34–81 | 9 |
| 25–33 | 11 |
| 1–24 | 18 |

| Default (any nationality not listed above) | NBCF |
|---|---|
| 81–100 | 15 |
| 61–80 | 30 |
| 41–60 | 39 |
| 1–40 | 45 |

The factor values match the chapter table, but the dice bands differ for Great Britain, France/Holland, Spain/Portugal and the default column; the chapter appears to have merged several nations under one set of bands ([DISC-18](../source-discrepancies.md#disc-18)).

### Variants

- American Revolution: British, Dutch, French and Americans all use the British (Napoleonic) column (U.2).
- 1½-minute time scale: multiply all factors by three (P.5).

## Who counts as what

| Group | Members | Source |
|---|---|---|
| Islamic Powers | Turkey, Tripoli, Morocco, Tunis, Algiers, Joasmi Pirates, Sangarian Pirates, Magindanao Pirates, Persian Empire, all Indian states whether Islamic or not | S.15 note |
| Holland | Republic of Batavia / United Provinces; shares the French boarding column | I.3 |
| Italian States | Kingdoms of Italy, Naples, Sardinia, Two Sicilies, Republics of Liguria and Venice (grouping inferred from the table headings, not stated) | I.3, P.10.5 |
| Austria | Hapsburg Empire | I.3 |
