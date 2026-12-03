---
title: House rules — movement
layer: house-rule
source_sections: [D.2.4, D.2.5 (companion app), D.6.8, D.6.9 (user rule), K.4]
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

The "Arc Turning" house rule of the official companion app, by Linus Spjutsberg: **experimental, v2 draft as published on 2026-12-03**. On that date it replaced the user's own D.2.5. Ships turn by sailing round an arc instead of pivoting at the stern, and the distance round the arc is part of the move.

While this rule is applied, the following core rules do not apply to a ship under sail: the Turning Gauge pivot (D.2.2), the limit of two turns per game turn (D.2.3) and the 15 mm (or 5%) per-point speed penalty. The turning points per game turn ([D.2.1](../core/movement.md#turning-points-per-game-turn-d21)) and their cuts for damage still limit how far a ship turns. Turning under oars, kedging or tow stays as in the core rules.

Local additions (user, 2026-12-03), where the official rule is silent: the [phased procedure](#turning-arcs-in-phased-movement), the fouled mast, what counts as head and after canvas, the base letter of the classes the official list leaves out, the speed used for the helm tests, the pivot and the phasing of a tack, and the way out of irons.

This rule may be combined with the [short time scale variant](../variants/short-time-scale.md); the combination is untested.

### Arcs

Eleven arcs, A (tightest) to K (widest), each about a quarter wider than the one before. Radius, and distance used by a turn of 1 to 10 points, in mm at 1/1200 (`points × radius × π ÷ 16`, to the nearest mm):

| Arc | Radius | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A | 22 | 4 | 9 | 13 | 17 | 22 | 26 | 30 | 35 | 39 | 43 |
| B | 28 | 5 | 11 | 16 | 22 | 27 | 33 | 38 | 44 | 49 | 55 |
| C | 35 | 7 | 14 | 21 | 27 | 34 | 41 | 48 | 55 | 62 | 69 |
| D | 45 | 9 | 18 | 27 | 35 | 44 | 53 | 62 | 71 | 80 | 88 |
| E | 56 | 11 | 22 | 33 | 44 | 55 | 66 | 77 | 88 | 99 | 110 |
| F | 71 | 14 | 28 | 42 | 56 | 70 | 84 | 98 | 112 | 125 | 139 |
| G | 89 | 17 | 35 | 52 | 70 | 87 | 105 | 122 | 140 | 157 | 175 |
| H | 112 | 22 | 44 | 66 | 88 | 110 | 132 | 154 | 176 | 198 | 220 |
| I | 141 | 28 | 55 | 83 | 111 | 138 | 166 | 194 | 221 | 249 | 277 |
| J | 178 | 35 | 70 | 105 | 140 | 175 | 210 | 245 | 280 | 315 | 350 |
| K | 224 | 44 | 88 | 132 | 176 | 220 | 264 | 308 | 352 | 396 | 440 |

At 1/700 the radii are × 1.714 and the distances are worked from the converted radius, as printed on the official 1/700 strips (F: 24, 48, 72, 96, 119…).

### Base letter

The letter follows the ship's row in the turning-points table (D.2.1):

| Class | Turning points | Arc |
|---|---|---|
| 1st and 2nd rates | 3–4 | H |
| 3rd and 4th rates | 5–6 | G |
| Large frigates, razees, 5th rates, hemenas | 7–8 | F |
| 6th rates | 9 | F |
| Sloops, xebecs, turumas, udemas, brigs, snows | 9 | E |
| All others | 10 | B |

The official list names rated ships, large frigates and razees, brigs and sloops, cutters, schooners and luggers; the other classes are placed by their row. A merchantman uses the letter of her class.

### Shifts

Find the letter of **each point turned**: the base letter, then the shifts. Shifts add up; the letter never goes below A or past K.

| Condition | Shift |
|---|---|
| Turning towards the wind (the bow comes closer to the wind's direction) | −1 |
| Turning away from the wind | +1 |
| [Barely making way](#little-or-no-way-on) | +2 |
| Wheel destroyed | +2 |
| Head canvas lost, turning away from the wind | +3 |
| After canvas lost, turning towards the wind | +2 |
| Rudder destroyed | always K |

- The letter is judged point by point, so a turn that passes dead before the wind changes letter there: from 16 points off the wind, a turn to either side is towards the wind.
- **Head canvas** is lost when the jib or any foremast section is gone. **After canvas** is lost when the driver or any section of the aftermost mast is gone (the mizzen of a ship, the main of a brig). On a rig this wiki gives no [sail plan](../core/sails-and-masts.md#model) for, sail 1 is the head canvas and the highest-numbered sail the after canvas; a vessel with one sail has neither.
- Damage also cuts the turning points, as in the core rules: rudder ×50%, wheel −25%, fouled mast ×½. A fouled mast gives no shift. The P.4 crew shortage ([crew](../core/crew.md)), if applied, scales the turning points.
- A ship without rudder or wheel may not tack ([D.3](../core/movement.md#tacking-and-wearing-d3)).

### Turn cost

Each point turned towards the wind costs **5%** of the ship's speed, each point away from it **2.5%**. The percentages are taken of her maximum for the game turn before turns (D.1.2) and deducted from that maximum only, to the nearest mm.

### Making the turn

Turns are made with the official arc strips ([play aids](../play-aids.md#turning-arc-strips)), one per letter. **The strip is the rule.**

1. Sail any straight first.
2. Lay the strip of her letter on the inside of the turn: its straight tail flat against the side of her base, arrow towards the bow, START notch level with her bow (the stem, not the bowsprit).
3. Hold the strip still and slide her round its notched edge, until her bow is level with the notch for the points ordered. Each notch is one point.
4. The mm at that notch is what the arc used: deduct it from her move, then carry on straight.

- Turns are made in whole points. A ship may turn any number of times in a game turn, using in total no more than her turning points.
- When the letter changes during a turn, stop at that notch and lay the other strip from there; add the distance of each part (2 points on G, then 2 on F: 35 + 28 mm).
- Past the last notch of a strip, lay it again from where she is.
- The strips are cut for a base 14 mm wide at 1/1200 (24 mm at 1/700). A wider base turns a few mm wider; this is accepted. Use the same strips for every ship and charge the printed distance whatever the base.

Example (official): a frigate (F) with a maximum of 200 mm sails 60 mm straight, turns 4 points away from the wind, then sails on. Away from the wind: F + 1 = G. Her move is 200 less 4 × 2.5% = 180 mm. Arc G, 4 points: 70 mm. Straight after the turn: 180 − 60 − 70 = 50 mm.

### Turning arcs in phased movement

Local addition; the official rule describes one unphased move.

- All the turns of a game turn are ordered before it starts: for each, the phase, the side and the points. The turn cost is taken off the maximum, the player chooses the distance, and it is divided by 5 as in [D.6.9](#always-phased-movement-d69).
- In a phase where she turns, the ship **first turns, then goes straight** for the rest of that phase's allowance.
- One turn per phase. The arc may not exceed the phase's allowance; further turning waits for a later phase.
- Only when the allowance is shorter than a single point of arc, the arc carries over: she keeps sailing round it in the following phases and gains the point in the phase where it is completed. It must be completed within the game turn.
- The letters are fixed when the orders are written: barely making way is judged once, before turning.

Example: a 5th rate (F) with a maximum of 300 mm orders 3 points away from the wind in phase 2. The cost is 3 × 2.5% of 300 = 23 mm, so she may move up to 277 mm: 56, 56, 55, 55, 55. In phase 2 she rides arc G for 3 points (52 mm), then sails 4 mm straight.

### Little or no way on

Compare the maximum D.1.2 allows the ship this game turn, before the turn cost and with the first-turn and from-rest allowances of [D.1](../core/movement.md#speed-d1), with the drifting speed (D) of her class in this wind:

| Her maximum | She is | Effect |
|---|---|---|
| under 2 × D | barely making way | +2 letters; she may box-haul instead |
| under D, or she is dismasted | without way | no helm; she lies a-hull |

- **No helm.** A ship without way does not turn on an arc. If she has a sail standing she may fall off: up to 2 points per game turn, away from the wind only, pivoting about the centre of her base and using no distance. A dismasted ship does not turn.
- **Lying a-hull.** At the end of each game turn in which she is without way, she swings 1 point towards beam-on to the wind (8 points off it); the side is random if she lies dead before the wind, or head to wind when dismasted. While this rule is applied, this replaces the turn "into the wind" of [E.2.6](../core/sails-and-masts.md).
- **Box-hauling.** A ship barely making way or without way, with a sail standing, may instead back her head yards: she turns up to 2 points, towards or away from the wind, pivoting about the centre of her base and using no distance. She makes no move that game turn, and the next she moves at most twice her drifting speed. Not while tacking, in irons, fouled or grappled, nor under full sail.
- A ship stopped head to wind is not lying a-hull: she is tacking or in irons, below. A ship at anchor, aground, fouled, grappled, under oars or under tow does not swing.

### Tacking and in irons

Neither is turned on an arc.

- **Tacking** ([D.3](../core/movement.md#tacking-and-wearing-d3)). From the game turn she begins the tack until she is on the new tack, the ship turns on the spot: she pivots about the centre of her base, with no letter, no distance used and no turn cost. She turns her turning points per game turn into the wind as in D.3 C.
- **Tacking in phases.** Her turning points are split over the five phases, largest first (8 points: 2, 2, 2, 1, 1). In the phase where she enters the drifting sector, the rest of that phase's movement is lost; from the next phase she drifts D ÷ 5 per phase. From the phase after she leaves the sector on the new tack she may sail up to (half beating speed) ÷ 5 per phase.
- **In irons** ([D.2.4](../core/movement.md#stopped-ships-d24)). The game turn after she is caught, the ship falls off on the spot, straight to the beating heading on her previous tack, whatever her turning points. The turn after that she sails from rest.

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
- Spilling the wind ([D.6.8](#spilling-the-wind-and-heaving-to-d68)), if applied, still changes the phase distance from the phase it is used in.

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

Use [turning arcs in phased movement](#turning-arcs-in-phased-movement): turns are made at the **start** of a phase, there is no limit of two turns, and the turn cost of D.2.5 replaces the per-point penalty.

## Ramming (K.4)

- **K.4.1** A ship deliberately ramming an enemy vessel causes damage to both.
- **K.4.2** The ramming ship suffers **3%** hull damage.
- **K.4.3** The target ship suffers **8%** hull damage.
- **K.4.4** Both ships become fouled and follow the rules for belligerent ships running afoul (K.2.1, [collisions](../core/collisions.md#belligerent-ships-k2)).

The source does not say what the percentages are of. By decision (gap Q23, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)) each is a percentage of the damaged ship's **own HVN**, as for every other hull damage percentage in the rules.

## Related

- Speed reduction from sail loss ("D.1.4"): [sails and masts house rules](sails-and-masts.md#speed-reduction-from-sail-loss-d14).
- Reduced sailing crew (P.4.1): [crew house rules](crew-casualties-and-assignment.md#reduced-sailing-crew-p41).
