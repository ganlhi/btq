---
title: House rule — PVN-ratio pre-action surrender penalties
layer: house-rule
source_sections: [Z.12, Y.8.4]
pdf_pages: [130]
---

# House rule — PVN-ratio surrender penalties (Z.12)

Up: [house rules](index.md) · Core rule: [surrender](../core/surrender.md#pre-battle-deductions-by-pvn-ratio)

Formalises H.1.5 and H.1.6. Off by default in the companion app ("PVN Surrender Penalties" checkbox).

At the start of the action, compute the PVN of each side: the sum, for every ship on that side, of `broadside weight × NGM × tonnage` (carronades at half value, merchants count nothing). Compare ratios for the weaker side and deduct SP up front.

## Single-ship action, 1 v 1 only (Z.12.1)

| Enemy PVN ÷ own PVN | SP deducted before turn 1 |
|---|---|
| ≥ 1.1 | −3 |
| ≥ 1.5 | −4 |
| ≥ 2.0 | −5 |
| ≥ 3.0 | −6 |
| ≥ 4.0 | −7 |
| ≥ 5.0 | −8 |
| ≥ 6.0 | −9 |
| ≥ 7.0 | −10 (strikes immediately, no fight) |

Use the highest row whose threshold is met. Same values as [H.1.5](../core/surrender.md#single-ship-actions-h15).

Worked example as printed: a British 36-gun frigate (PVN ≈ 800) duels a French 74 (PVN ≈ 2600): 2600 ÷ 800 = 3.25 → −6 → the frigate starts at 4 SP out of 10. The French ship's reciprocal ratio is 0.31: no penalty. (The example PVN magnitudes do not match the B.5 formula, only the ratio matters; [DISC-16](../source-discrepancies.md#disc-16).)

## Multi-ship / unsupported ship (Z.12.2)

For actions with more than one ship per side:

| Enemy total PVN ÷ own side total PVN | SP deducted from each weaker-side ship |
|---|---|
| ≥ 2.0 | −2 |
| ≥ 3.0 | −3 |
| ≥ 4.0 | −4 |
| ≥ 5.0 | −5 |

These values differ from the core H.1.6 chart (2 / 5 / 6) ([DISC-16](../source-discrepancies.md#disc-16)).

Apply the penalty **once**, at the start of the action. If a ship strikes during the engagement and PVN totals shift, do not recompute.
