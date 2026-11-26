---
title: House rules — expanded boarding combat and grapple size penalty
layer: house-rule
source_sections: [Z.2.3, Z.7, Z.10, Z.15]
pdf_pages: [119, 124, 125, 127, 133, 134]
---

# House rules — boarding

Up: [house rules](index.md) · Core rule: [boarding](../core/boarding.md) · Tables: [NBCF](../tables/nationality-modifiers.md#boarding-casualty-factors-nbcf)

## Grapple size penalty (Z.2.3) — recommended always-on

It is hard to throw grapnels up at a much taller ship. Apply **−15 per rank of difference beyond 1** to the grapple roll.

| Rank | Ship class |
|---|---|
| 1 | 1st and 2nd rate |
| 2 | 3rd rate |
| 3 | 4th rate |
| 4 | Large frigate / razee |
| 5 | 5th and 6th rate |
| 6 | Sloop / corvette |
| 7 | Brig / snow |
| 8 | Schooner, cutter, xebec, gondola, small craft |

```
penalty = −15 × max(0, |rank_grappler − rank_target| − 1)
```

Example: a 6th rate (rank 5) grapples a 3rd rate (rank 2): difference 3 → 2 ranks beyond the first → −30.

The core grapple is automatic for ships heading the same way and d100 1–50 otherwise ([boarding](../core/boarding.md#grappling-i1)); the source does not say how the penalty affects an automatic grapple. By decision (gap Q18, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)) an automatic grapple counts as a chance of 100:

```
same heading:      success on d100 ≤ 100 + penalty   (no penalty: automatic, no roll)
opposite heading:  success on d100 ≤ 50 + penalty
```

If the threshold is 0 or less the grapple cannot be attempted.

## Expanded boarding combat (Z.7)

Replaces the simple core procedure with crew pools, musketry, officer kills, morale and counter-boarding.

### Crew allocation (Z.7.1)

When a grapple is established, split each engaged ship's current crew (less previous losses) into three pools:

- **Boarding Party (BP):** crosses to the enemy deck.
- **Defenders (Def):** hold the home bulwarks.
- **Reserve (Res):** uncommitted, available for counter-boarding or reinforcement.

Default splits:

| Role | BP | Def | Res |
|---|---|---|---|
| Attacker (grapple initiator) | 70% | 20% | 10% |
| Defender (grappled ship) | 0% | 70% | 30% |

- **Multiple grapples on one ship:** all BP/Def/Res across all engagements draw from one shared pool. Apply the default split only to the still-unallocated crew when a new grapple is added.
- **Casualties:** apply to the active (engaged) group first; overflow into Reserve. If a later gunnery hit reduces total crew below the sum of allocations, scale all three groups proportionally.

### Zones and turn flow (Z.7.2)

Four sequential areas: **Bulwark → 1st Half Deck → 2nd Half Deck → Stern Castle**. Each area's state per engagement:

| State | Meaning |
|---|---|
| uncontested | not yet fought |
| attacker holds | ✓ |
| defender holds | ✗ |
| contested | a draw; fight it again next turn |

- Capturing the Stern Castle captures the ship.
- Each ship may take **one** boarding action per turn: board **or** counter-board, never both.

### Musketry volley (Z.7.3)

For the **first two turns** after grappling, both sides exchange a pre-melee volley each turn. Merchants cannot fire volleys but receive them in full. Each side independently:

1. Roll d100. Hit on **1–25**, or **1–35** if the firing ship carries ≥ 20% soldiers/marines.
2. On a hit, roll the volley casualty dice below and apply to the enemy.
3. On the same d100, a roll of **1–5** additionally kills an enemy officer (degrade quality one tier, [Z.1.3](crew-quality.md#officer-casualties-and-quality-degradation-z13)).

### Volley casualty dice (Z.7.4)

| Firing ship class | Casualties on a successful volley |
|---|---|
| Brigs, snows, cutters, schooners, xebecs, galleys, small craft | 1d3 |
| 5th and 6th rates | 1d6 |
| Large frigates / 4th rates | 2d6 |
| 3rd rates and above | 3d6 |

### Melee resolution and officer kills (Z.7.5)

Each boarding action:

1. Both sides roll d100 and apply the crew-quality modifier: Crack +10, Experienced 0, Inexperienced −10, Untrained −15. Merchants attacking: additional −20 (Z.10).
2. Look the adjusted roll up on the **rolling side's own** NBCF table ([tables](../tables/nationality-modifiers.md#boarding-casualty-factors-nbcf)).
3. Each side inflicts on the enemy:

```
casualties_inflicted = ceil(own_committed_crew ÷ own_NBCF)     # lower NBCF is better
```

4. The side with **fewer losses** wins the area; equal losses = contested.
5. After casualties, roll d100 for each side: on **1–3** an enemy officer is killed (degrade quality one tier). This stacks with the musket-volley kill on turns 1–2.

### Counter-boarding (Z.7.6)

The defender may commit the Reserve in a sortie that can push the attacker back one zone.

Eligibility (all required):

- Z.7 is in force.
- The defender has ≥ 1 Reserve in this engagement.
- The defender has not boarded or counter-boarded this turn.
- The fight is at **Bulwark or 1st Half Deck** only. Once the attacker reaches the 2nd Half Deck, Reserves auto-commit to Defenders and counter-boarding is closed for the rest of the action.

Resolution:

1. Both sides roll d100 with quality modifiers: Crack +10, Experienced 0, Inexperienced −10, Untrained −15, the same as in melee. (The source prints 0 for Untrained here; treated as a slip by decision, [DISC-22](../source-discrepancies.md#disc-22).)
2. Look each adjusted roll up on the rolling side's NBCF table.
3. Enemy boarding party loses `your_Reserve ÷ your_NBCF` men. Your Reserve loses `enemy_BP ÷ enemy_NBCF` men.
4. The side with fewer losses wins.
   - **Success:** the attacker's deepest captured area resets to uncontested (push-back).
   - **Failure:** the remaining Reserve is permanently merged into Defenders and the defender may not counter-board this pair again.

### Morale break (Z.7.7)

After each boarding round, if the losing side has now lost **≥ 50% of its original crew**, it rolls morale on d100:

```
morale_target = morale_base − 5 × areas_already_lost
morale_base: Crack 60, Experienced 50, Inexperienced 40, Untrained 20
pass if d100 ≤ morale_target (fight on); otherwise broken
```

The source words this as "base 40" plus Crack +20 / Experienced +10 / Inexperienced −10 / Untrained −20, which would give Inexperienced 30; by decision ([DISC-22](../source-discrepancies.md#disc-22)) the Z.1.1 table values above are used, so Inexperienced is 40.

Effect of breaking:

| Who breaks | Effect |
|---|---|
| Attacker | boarding party retreats; all captured areas in this engagement reset to uncontested; ships remain grappled |
| Defender, with Reserve remaining | survivors merge into the Reserve to hold the next area; counter-boarding disabled for the rest of this engagement |
| Defender, without Reserve | ship strikes immediately (SP set to 0, status = Captured) |

### Prize-crew transfer (Z.7.8)

After a ship strikes and remains grappled, the captor may transfer **10–25% of her current crew (minimum 10 men)**. The transfer takes **3 full turns**: deduct the men from the captor immediately; on the 3rd turn the prize is operational, changes side, and the transferred men become its working complement.

## NBCF tables (Z.10)

See [nationality modifiers](../tables/nationality-modifiers.md#appendix-z10-version). By decision DISC-18 these tables are also the ones used by the standard game.
