---
title: Movement under sail
layer: core
source_sections: [D.1, D.2, D.3, D.4, D.5]
pdf_pages: [13, 14, 15]
---

# Movement under sail

Up: [index](../index.md) · Related: [wind](wind.md), [sailing speeds](../tables/sailing-speeds.md), [phased movement](phased-movement.md), [oars, kedging, towing](auxiliary-movement.md), [movement house rules](../house-rules/movement.md)

Section numbering: the source prints D.5–D.9 as "C.5–C.9"; this wiki uses the D numbers from the source's own chapter index ([DISC-01](../source-discrepancies.md#disc-01)).

## Speed (D.1)

- **D.1.1** A ship's maximum speed depends on its class, the wind strength, its point of sail, and how much sail is set. The [sailing speed charts](../tables/sailing-speeds.md) give the maximum distance in **mm per game turn under fighting sail** for each point of sail:

| Column | Point of sail | Points off the wind |
|---|---|---|
| QR | Quarter reaching | 10–13 |
| Ru | Running | 14–16 |
| RN | Reaching | 8–9 |
| B | Beating | 6–7 (5–7 for fore-and-aft and lateen rigged ships) |
| D | Drifting | ship is dismasted, or stopped head to wind (0–4 points; 0–5 for square rig): it drifts to leeward at this speed |

- **D.1.2** A ship may travel at any speed its player wishes, within:
  - the maximum allowed by wind and damage;
  - **acceleration:** at most 100% faster than its speed in the previous turn (`≤ 2 × previous`);
  - **deceleration:** at least 50% of its speed in the previous turn (`≥ 0.5 × previous`).
- Turn penalties (below) are deducted from these bounds.

Example: a 3rd rate moved 20 mm, then 40 mm in turn 15. Next turn it may move between 20 mm and 80 mm (capped by the chart maximum), minus turn penalties.

```
max_this_turn = min(chart_max × sail_factor, 2 × previous_move) − turn_penalty
min_this_turn = 0.5 × previous_move
```

D.1.2 says planned turns are "deducted from these values", but both worked examples (D.2.3 and D.6) deduct the turn penalty from the **maximum only** and leave the minimum at half the previous move; the pseudo-code follows the examples.

**First turn and starting from rest** (decision on gap Q1, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source); the source is silent):

- **Turn 1 of the game:** ships are assumed already under way. Each ship may move at any speed from 0 up to its chart maximum for its heading; the double/half limits apply from turn 2.
- **From a standstill** (anchor just weighed, freed from grounding, recovering from irons, tow cast off): on its first turn of movement a ship may move up to **half its chart maximum** for its heading; the normal doubling limit applies afterwards. This mirrors the tacking rule (half beating speed when coming out of a tack).

Sail losses reduce maximum speed proportionally: see [sails and masts](sails-and-masts.md#sail-loss-and-speed-e13).

## Turning (D.2)

Headings are measured in compass points (32 points; 1 point = 11.25°).

### Turning points per game turn (D.2.1)

| Class | Points per turn |
|---|---|
| 1st rates (100–136 guns) | 3 |
| 2nd rates (90–98 guns) | 4 |
| 3rd rates (60–84 guns) | 5 |
| 4th rates (48–60 guns) | 6 |
| Large frigates and razees (42–56 guns) | 7 |
| 5th rates and hemenas (28–42 guns) | 8 |
| 6th rates, sloops, xebecs, turumas | 9 |
| Udemas, brigs and snows | 9 |
| All others | 10 |

Assign turning points by the ship's **declared type**, not by its gun count (the gun ranges overlap): a two-decker 4th rate turns 6, a large frigate or razee turns 7. The quick reference sheet words these two rows differently ("4th rates (50–58 guns and razees): 6" and "4th rates (42–48 guns): 7"); by decision ([DISC-07](../source-discrepancies.md#disc-07)) the chapter table above is the rule.

**Speed penalty for turning:** deduct **15 mm per point turned**, OR (optional) 5% of speed per point.

Turning allowance is reduced by damage: fouled mast ×½ ([sails and masts](sails-and-masts.md)), rudder lost ×50%, wheel lost −25% ([damage](damage.md#special-damage-h19)).

### Executing a turn (D.2.2)

Centre the line at the bottom of the Turning Gauge on the bow of the ship. Place a ruler at the gauge line for the number of points to turn, then pivot the ship's base **at the stern** into line with the ruler.

### More than one turn per game turn (D.2.3)

A ship may make up to **two** turns at any point of its movement in a game turn, using in total no more than its turning-point allowance.

Example: a Spanish 5th rate (8 points) quarter-reaching in a gentle breeze has a chart maximum of 389 mm and moved 200 mm last turn → range 100–389 mm. Using 6 points costs 6 × 15 = 90 mm → range 100–299 mm. The player moves 100 mm, turns 4 points to starboard, moves 150 mm, turns 2 more points: 250 mm total, legal.

House rule D.2.5 ([turning arcs](../house-rules/movement.md#turning-arcs-d25)) replaces the pivot, the two-turn limit and the speed penalty; the turning points still apply.

### Stopped ships (D.2.4)

The original D.2.4 heading has no text. By decision ([DISC-02](../source-discrepancies.md#disc-02)) the house-rule wording is used as the default rule. If a ship ends up stopped head to wind without tacking, it is **in irons**:

1. It spends the turn decelerating by the maximum amount the other movement rules allow.
2. Next turn it must turn back **away from** the wind; it cannot tack through it.

Optional addition (off by default): a 30% chance of losing a sail when this happens, see [movement house rules](../house-rules/movement.md#stopped-ships--in-irons-d24).

## Tacking and wearing (D.3)

**Tacking** = turning the ship's bows through the wind.

- **A.** A ship may not tack if it has suffered any mast-section loss, or in Calm, Slight breeze or Light breeze. (Also forbidden with rudder or wheel shot away.)
- **B.** The ship should have spent its previous game turn **beating**: wind 6–7 points off for square riggers, 5 points for fore-and-aft rigged vessels, on one side.
- **C.** On the turn after beating, the tacking vessel turns its maximum turning points for one game turn into the wind. As soon as the ship is off the wind on the opposite tack it may travel ahead at up to **half its beating speed**. For large, cumbersome ships this can take several turns.
- **D.** Once a tack begins it may not be abandoned; the ship must complete the tack to the new direction.

**Wearing** = changing tacks by bringing the wind across the stern. It needs no special procedure beyond normal movement.

## Moving straight ahead (D.4)

Move the ship's base along the side of the ruler until the front of the base has advanced the desired number of millimetres.

## Full sail (D.5)

- **D.5.1** All ships begin the game under **fighting sail**. A player may declare (as an order) a change to full sail. Changing either way takes **2 game turns** for an experienced crew, **4** for an inexperienced crew. Under full sail the maximum speed is **2.5 ×** the chart value.
- **D.5.2** A ship that loses one full mast (all sections of that mast) must return to fighting sail and may not use full sail for the rest of the game.
- **Note:** while a ship is under full sail, all hits scored against its sails are **doubled**.
- Crew needed to change sail state (optional crew rules): 30% of crew on 74s and above, 38% under 74 guns ([crew](crew.md#crew-required-for-tasks-m2)).

## Formation keeping

Ships in line ahead must stay at least 10 cm apart: see [collisions](collisions.md#line-ahead-spacing-p3).
