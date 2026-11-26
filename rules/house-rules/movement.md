---
title: House rules — movement
layer: house-rule
source_sections: [D.2.4, D.2.5 (user rule), D.6.8, D.6.9 (user rule), K.4]
pdf_pages: [14, 15, 37]
---

# House rules — movement

Up: [house rules](index.md) · Core rules: [movement](../core/movement.md), [phased movement](../core/phased-movement.md), [collisions](../core/collisions.md)

## Stopped ships / in irons (D.2.4)

If a player miscalculates and the ship ends up stopped (head to wind) without tacking, it is **in irons**:

1. It spends the turn decelerating by the maximum amount allowed by the other movement rules.
2. Next turn it must turn back **away from** the wind; it cannot tack through it.
3. When this happens, roll d100: on **1–30** a sail is also lost.

The source wording is rough; this is the editor's reading of it. By decision ([DISC-02](../source-discrepancies.md#disc-02)), steps 1 and 2 are the **default** rule ([movement](../core/movement.md#stopped-ships-d24)); only step 3, the sail-loss roll, remains an optional house rule.

## Turning arcs (D.2.5)

User's own house rule (2026-11-25), not in the source PDF. Ships turn by sailing along a circular arc instead of pivoting at the stern. **Agility** is the ship's undamaged turning points ([D.2.1](../core/movement.md#turning-points-per-game-turn-d21)).

While this rule is in force, the following core rules do not apply to a ship under sail: the Turning Gauge pivot (D.2.2), the turning-point cap, the limit of two turns per game turn (D.2.3), the 15 mm (or 5%) per-point speed penalty, and the rudder, wheel and fouled-mast cuts to turning points, except where noted under Drifting. The other effects of that damage (no tacking, Surrender Points, repairs, fouled-mast speed loss) are unchanged. Turning under oars, kedging or tow stays as in the core rules.

This rule may not be combined with the [short time scale variant](../variants/short-time-scale.md).

### Turn radius

1. Cross the total distance chosen for this game turn with the ship's agility to find the minimum radius (mm). Above 600 mm use the last row.

| Total speed | Agility 3–4 | Agility 5–6 | Agility 7–8 | Agility 9–10 |
|---|---|---|---|---|
| 0–100 mm | 40 | 30 | 30 | 30 |
| 101–200 mm | 55 | 40 | 30 | 30 |
| 201–300 mm | 70 | 55 | 40 | 30 |
| 301–400 mm | 90 | 70 | 55 | 40 |
| 401–500 mm | 120 | 90 | 70 | 55 |
| 501–600 mm | 120 | 120 | 90 | 70 |

2. Move up the radius ladder one step for each malus; maluses add up.

```
30 > 40 > 55 > 70 > 90 > 120 > 155 > 200
```

| Malus | Steps |
|---|---|
| Wheel destroyed | +1 |
| Rudder destroyed | +1 |
| Fouled mast | +1 |
| Turning towards the wind (the bow comes closer to the wind's direction) | +1 |
| Required radius past 200 mm | no turn: sail straight |

- When wearing, the towards-the-wind step applies only to the points turned after the stern passes through the wind.
- A player may always choose a larger radius from the ladder.
- The P.4 crew shortage ([crew](../core/crew.md)), if in force, scales agility; below 3, use the 3–4 column.

### Moving along the arc

- The **rear corner of the base on the inside of the turn** (rear right for a starboard turn, rear left for a port turn) follows the arc. That side of the base stays tangent to the arc at that corner.
- Turns are made in whole points. The distance along the arc, measured at that corner, is deducted from the ship's movement (1 point = 11.25°, arc length rounded up to the mm):

| Points | 30 mm | 40 mm | 55 mm | 70 mm | 90 mm | 120 mm | 155 mm | 200 mm |
|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 8 | 11 | 14 | 18 | 24 | 31 | 40 |
| 2 | 12 | 16 | 22 | 28 | 36 | 48 | 61 | 79 |
| 3 | 18 | 24 | 33 | 42 | 54 | 71 | 92 | 118 |
| 4 | 24 | 32 | 44 | 55 | 71 | 95 | 122 | 158 |
| 5 | 30 | 40 | 54 | 69 | 89 | 118 | 153 | 197 |
| 6 | 36 | 48 | 65 | 83 | 107 | 142 | 183 | 236 |
| 7 | 42 | 55 | 76 | 97 | 124 | 165 | 214 | 275 |
| 8 | 48 | 63 | 87 | 110 | 142 | 189 | 244 | 315 |
| 9 | 54 | 71 | 98 | 124 | 160 | 213 | 274 | 354 |
| 10 | 59 | 79 | 108 | 138 | 177 | 236 | 305 | 393 |

- Unphased, straight runs and arcs may be mixed freely.

### Turning arcs in phased movement

- The move is divided by 5 in **every** phase, turning or not (this replaces the ÷ 4 and ÷ 3 splits). If it does not divide evenly, the largest values go in the first phases: 213 mm → 43, 43, 43, 42, 42.
- A ship may turn in any number of phases, in one direction per phase. It **first turns, then goes straight** for the rest of that phase's allowance.
- The arc may not exceed the phase's allowance; further turning waits for a later phase.
- Only when the allowance is shorter than a single point of arc, the arc carries over: the ship keeps sailing along it and gains the point in the phase where it is completed.

Example: a 5th rate (agility 8) moving 210 mm has 42 mm per phase and a minimum radius of 40 mm. She turns 3 points away from the wind (24 mm of arc), then sails 18 mm straight.

### Drifting

A ship is drifting when the wind is 0–4 points off the bow (0–5 for square rig) or when it is dismasted. It drifts in the direction the wind blows at its D speed and **turns in place**, with no arc, pivoting about the centre of its base.

- It turns up to its agility in points per game turn. Here the core cuts apply: rudder ×50%, wheel −25%, fouled mast ×½.
- When phased, its drift and its points are split over the five phases, largest first (agility 8 → 2, 2, 2, 1, 1).

| Change during the turn | Phased | Unphased |
|---|---|---|
| Enters the drifting sector | the rest of that phase's movement is lost; from the next phase it drifts D ÷ 5 and turns with only the remaining phases' share of points | its move ends; it starts drifting and turning in place next game turn |
| Leaves the drifting sector | from the next phase it may sail up to (half beating speed) ÷ 5 per phase | it drifts its D this turn and sails ahead from the next game turn, at up to half beating speed |

Tacking, where [allowed](../core/movement.md#tacking-and-wearing-d3), is therefore: arc up from beating into the drifting sector, turn in place through the wind while drifting, then sail ahead at up to half beating speed on the new tack.

A ship starting from rest outside the drifting sector turns along an arc, using the [from-a-standstill](../core/movement.md#speed-d1) allowance.

## Spilling the wind and heaving to (D.6.8)

Under phased movement, a player may spill the wind from the sails during one of the phases:

- the ship moves a **shorter** distance than its full allotment for that phase;
- the new distance then applies to all following phases of that turn;
- the ship may not end up moving less than its minimum distance for the turn (`last turn's movement ÷ 2`).

Printed as "C.6.8".

## Always phased movement (D.6.9)

User's own house rule (2026-11-26), not in the source PDF. Every game turn is moved in five phases ([phased movement](../core/phased-movement.md)); nobody needs to call for it, and players may not return to unphased movement (this replaces D.6.2).

- Each phase gets the total movement for the game turn ÷ 5. If it does not divide evenly, the largest values go in the first phases: 153 mm → 31, 31, 31, 30, 30.
- The split is the same in every phase, turning or not. No phase is given over to turning (this replaces the `T` segments and the ÷ 4 and ÷ 3 splits of D.6.3–D.6.7).
- Spilling the wind ([D.6.8](#spilling-the-wind-and-heaving-to-d68)), if in force, still changes the phase distance from the phase it is used in.

### With the core turning rules

- Turns are made at the **end** of a phase, after its movement.
- The core limits are unchanged: turning points per game turn (D.2.1), at most two turns (D.2.3), and the per-point speed penalty, which is deducted before the total is divided by 5.

Example: a ship chooses 153 mm for the game turn after its turning penalty and plans 3 points to starboard:

1. move 31 mm, turn 2 points starboard
2. move 31 mm
3. move 31 mm
4. move 30 mm, turn 1 point starboard
5. move 30 mm

### With turning arcs (D.2.5)

Use [turning arcs in phased movement](#turning-arcs-in-phased-movement): in a phase where it turns, the ship **first** rides the arc in whole points without exceeding the phase's allowance, **then** goes straight for the rest of it.

## Ramming (K.4)

- **K.4.1** A ship deliberately ramming an enemy vessel causes damage to both.
- **K.4.2** The ramming ship suffers **3%** hull damage.
- **K.4.3** The target ship suffers **8%** hull damage.
- **K.4.4** Both ships become fouled and follow the rules for belligerent ships running afoul (K.2.1, [collisions](../core/collisions.md#belligerent-ships-k2)).

The source does not say what the percentages are of. By decision (gap Q23, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)) each is a percentage of the damaged ship's **own HVN**, as for every other hull damage percentage in the rules.

## Related

- Speed reduction from sail loss ("D.1.4"): [sails and masts house rules](sails-and-masts.md#speed-reduction-from-sail-loss-d14).
- Reduced sailing crew (P.4.1): [crew house rules](crew-casualties-and-assignment.md#reduced-sailing-crew-p41).
