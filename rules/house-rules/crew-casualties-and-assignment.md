---
title: House rules — crew casualties, undermanning and crew assignment
layer: house-rule
source_sections: [B.2.2.1, B.3, E.2.3, Z.2.4, Z.9, Z.13, P.4.1]
pdf_pages: [6, 7, 18, 47, 119, 126, 131]
---

# House rules — crew casualties, undermanning and crew assignment

Up: [house rules](index.md) · Core rules: [crew](../core/crew.md), [damage](../core/damage.md)

## Crew damage scale (B.3)

When damage points are specifically aimed at crew (grape shot or canister shot), **every 3 points of damage = 1 crew casualty**. Default in the companion app.

```
crew_casualties = damage_points ÷ 3
```

Example: a grape broadside inflicting 45 damage points aimed at crew → 15 casualties.

The rule's heading prints "1/6 scale" while the text, the formula summary (X.0) and G.1.2 all use 3 points per man; by decision ([DISC-12](../source-discrepancies.md#disc-12)) the rule is 3 damage points = 1 casualty and the "1/6" is a typo. This scale is separate from the gun-crew casualties below.

## Gun crew casualties (B.2.2.1)

When a gun is knocked out by reaching a G.D.N. threshold, roll for casualties among its crew (crew sizes from [gun crews](../core/crew.md#gun-crews-m3)). Record them in the Crew Damage column and reduce available crew.

| Gun | Crew | Roll | Reading |
|---|---|---|---|
| 48#, 42# long | 14 | 2d8 | casualties = total − 2 (2 → 0 … 16 → 14) |
| 36#–29# long | 12 | 2d7, or 2d6 + d4 | casualties = total − 2 (2 → 0 … 14 → 12) |
| 24# long | 10 | 2d6 | casualties = total − 2 (2 → 0 … 12 → 10) |
| 18#, 12# long | 8 | 1d10 | casualties = roll − 1 (1 → 0 … 9 → 8); 10 = re-roll |
| 9#, 8# long | 6 | 1d8 | casualties = roll − 1 (1 → 0 … 7 → 6); 8 = re-roll |
| 6#, 4# long | 4 | 1d6 | casualties = roll − 1 (1 → 0 … 5 → 4); 6 = re-roll |
| 3#, 2#, 1# long | 3 | 1d4 | casualties = roll − 1 (1 → 0 … 4 → 3) |
| 68#c, 42#c, 36#c, 32#c | 4 | 1d6 | casualties = roll − 1 (1 → 0 … 5 → 4); 6 = re-roll |
| 24#c, 18#c | 3 | 1d4 | casualties = roll − 1 (1 → 0 … 4 → 3) |
| 12#c | 2 | 1d4 | 1–2 → 0, 3 → 1, 4 → 2 |

Examples from the source:

- Spanish 24# long gun lost: 2d6 = 3 + 4 = 7 → 5 casualties out of 10.
- British 18#c lost: 1d4 = 1 → 0 casualties; the gun crew can be reassigned.
- Improvising with only d6 for a 12# long gun (8 crew): 1d6 with 1 → 0 … 5 → 4, 6 = re-roll.

## Falling-mast crew casualties (E.2.3 / Z.2.4)

When a mast section is destroyed (including by cascade), roll for crewmen killed outright. Two formulations exist. Appendix Z states that its version is canonical and app-equivalent, and by decision ([DISC-20](../source-discrepancies.md#disc-20)) **Z.2.4 is the rule**; E.2.3 is superseded and kept only for reference.

Z.2.4 (the rule):

| Ship class | Crew killed per section lost |
|---|---|
| 1st–3rd rate | 0–15: d100 ÷ 7, rounded up, cap 15 |
| 4th–6th rate | 0–10: d100 ÷ 10, rounded up, cap 10 |
| Smaller vessels | 0–5: d100 ÷ 20, rounded up, cap 5 |

E.2.3 (2025 main text, superseded, not used):

| Ship class | Crew loss | Resolution |
|---|---|---|
| 1st, 2nd or 3rd rates | 0–24 | d100, each increment of 4 = 1 crew lost, 0–4 = 0 |
| 4th, 5th or 6th rates; large merchantmen; East Indiamen | 0–10 | 2d6 where 2 = 0 |
| All vessels below 6th rate (sloops, brigs, corvettes…) | 0–5 | d6 where 1 = 0 |
| Very small unrated vessels (cutters, schooners…) | 0–3 | d6 where 1 = 0, re-roll 5–6 |

## Undermanning sliding scale (Z.9)

Requires the optional crew-assignment system (M.0 / P.4 / Z.13). Replaces the discrete penalty bands of M.3.3 and M.5.2.

```
shortage_pct = (required − available) ÷ required × 100     # computed per task
```

| Task | Penalty | Hard ceiling |
|---|---|---|
| Gunnery accuracy | −1% to hit per 1% short | ≥ 50% short: guns cannot fire |
| Per-arc firing limit | allocate crew gun by gun; any gun that cannot be fully crewed does not fire that turn | — |
| Sailing speed | −10% speed per full 10% short, round up | ≥ 90% short: drifts only |
| Sailing turning | −10% of turn cap per full 10% short, round down | minimum 0 |

Example: a British 18-pounder broadside of 14 guns needs 14 × 8 = 112 men. With 78 available → 30% short → −30% to hit; 78 ÷ 8 = 9 fully crewed guns fire, 5 sit out.

## Crew assignment reference (Z.13)

### Sailing crew required (Z.13.1)

- Standard: `HVN ÷ 12` men.
- Reduced-crew house rule: `HVN ÷ 30` men.

### Reduced sailing crew (P.4.1)

One man is required to work the sails for every **30** Hull Value Numbers (instead of 12). Printed in the PDF as "P.5 / P.5.1", a label it shares with the time-scale rule; renamed P.4.1 here ([DISC-13](../source-discrepancies.md#disc-13)). Represents a slimmed-down standing complement sufficient to work the ship in fair weather.

### Gun crew required per piece (Z.13.2)

| Long gun | Crew | Carronade | Crew |
|---|---|---|---|
| 48-pdr | 14 | 68-pdr | 4 |
| 42-pdr | 14 | 42-pdr | 4 |
| 36-pdr | 12 | 36-pdr | 4 |
| 32-pdr | 12 | 32-pdr | 4 |
| 30-pdr | 12 | 24-pdr | 3 |
| 29-pdr | 12 | 18-pdr | 3 |
| 24-pdr | 10 | 12-pdr | 2 |
| 18-pdr | 8 | | |
| 12-pdr | 8 | | |
| 9-pdr | 6 | | |
| 8-pdr | 6 | | |
| 6-pdr | 4 | | |
| 4-pdr | 4 | | |
| 3-pdr | 3 | | |
| ½-pdr swivel | 2 | | |

### Other duties (Z.13.3)

| Duty | Crew |
|---|---|
| Firefighting | 10% of total crew per active fire (separate from the organised fire party of Z.11.5) |
| Spring operations (J.9.4) | 20% of crew |
| Magazine flooding (Z.11.4) | 20% of crew for one turn only |
