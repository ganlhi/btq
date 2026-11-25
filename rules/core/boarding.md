---
title: Grappling and boarding
layer: core
source_sections: [I.1, I.2, I.3, I.4, I.5, P.2, P.6]
pdf_pages: [32, 33, 47, 48]
---

# Grappling and boarding

Up: [index](../index.md) · Related: [collisions](collisions.md), [surrender](surrender.md), [nationality modifiers](../tables/nationality-modifiers.md#boarding-casualty-factors-nbcf), [boarding house rules](../house-rules/boarding.md)

## Grappling (I.1)

- Ships in physical contact, or **20 mm or less apart**, may grapple. Attempts are made in step D of the [turn sequence](turn-sequence.md).

| Relative heading | Result |
|---|---|
| Same direction | automatic: one side simply announces it is grappling |
| Opposite directions | d100 1–50 = successful grapple |

- **I.1.1** Once grappled, ships stay locked together until one side cuts the grapples or one ship is captured.
- Being grappled or boarded costs **2 Surrender Points** ([surrender](surrender.md#surrender-points-lost-h18)).
- A fireship touching a target is automatically grappled ([fire](fire.md#fire-ships-l3)).

## Boarding procedure (I.2)

- **I.2.1** Boarding may take place after **one game turn of contact**. Only **one round of melee** is fought per game turn, in the boarding step (G).
- **I.2.2** Each side counts its available crew: total crew minus casualties from damage checks ([damage](damage.md#procedure-g1)).
- **I.2.3** Each side rolls d100 and reads its nation's column of the Nationality Boarding Casualty Factor (N.B.C.F.) table.
- Melee losses are recorded on the Battle Log in step H.

### Resolving a melee round

The core text never states how the factor converts into casualties. By decision ([DISC-18](../source-discrepancies.md#disc-18)) the standard game borrows the formula of Z.7.5, and nothing else from the expanded boarding house rule:

1. Each side rolls d100, applies the dice modifiers below, and reads its own nation's factor.
2. Each side inflicts casualties on the enemy:

```
casualties_inflicted = ceil(own_available_crew ÷ own_NBCF)     # a lower factor is better
```

3. The side that loses **fewer** men wins the contested area. Equal losses: the area stays contested and is fought again next turn.
4. One area is decided per melee round, and there is one round per game turn.

Example: 200 British roll a factor of 6 and inflict ceil(200 ÷ 6) = 34 casualties.

## N.B.C.F. table (I.3, as corrected by Z.10)

The chapter's table (I.3) and Appendix Z.10 give the same factors with different dice bands. By decision ([DISC-18](../source-discrepancies.md#disc-18)) the **Z.10 version is used for all boarding**; each nation has its own bands. The I.3 printing is kept in [nationality modifiers](../tables/nationality-modifiers.md#boarding-casualty-factors-nbcf) for reference.

| Factor rank | United States | Great Britain | France / Holland | Spain / Portugal | Sweden / Denmark / Russia | Default (all others) |
|---|---|---|---|---|---|---|
| Best | 76–100 → 2 | 82–100 → 3 | 82–100 → 9 | 84–100 → 9 | 82–100 → 6 | 81–100 → 15 |
| 2nd | 56–75 → 3 | 34–81 → 6 | 73–81 → 15 | 67–83 → 24 | 34–81 → 9 | 61–80 → 30 |
| 3rd | 26–55 → 6 | 25–33 → 9 | 37–72 → 18 | 50–66 → 30 | 25–33 → 11 | 41–60 → 39 |
| Worst | 1–25 → 12 | 1–24 → 12 | 1–36 → 39 | 1–49 → 45 | 1–24 → 18 | 1–40 → 45 |

Each cell reads `d100 band → factor`. Italian States, Islamic Powers and Austria, which had their own column in I.3, use the Default column.

### Dice modifiers (I.3.1)

| Condition | Modifier to the N.B.C.F. roll |
|---|---|
| British naval vessel under 12 guns (no marines) | −10 |
| Any nation: soldiers make up at least 10% of total crew | +5 |
| Any nation: soldiers make up at least 20% of total crew | +10 |

Privateers, pirates, letters of marque and merchantmen use the N.B.C.F. of their nationality (P.6). In the American Revolution period some nations use the British table ([American Revolution](../variants/american-revolution.md)).

## Contested areas (I.4)

Boarding is fought over four areas of the defending ship, in this order. By decision ([DISC-19](../source-discrepancies.md#disc-19)) the list of Appendix Z.7.2 is used for **all** boarding, standard and expanded:

1. Bulwark
2. 1st Half Deck
3. 2nd Half Deck
4. Stern Castle

- **I.4.1 (adapted)** The attacker must win the **Bulwark** before contesting the deck.
- **I.4.2 (adapted)** Once the attacker takes the **Stern Castle**, the defending ship has struck and is captured.
- One area is decided per melee round (see above), so a capture takes at least four rounds.

The chapter as printed lists instead: Bulwarks Starboard, Bulwarks Port, 1st ½ of Top Deck, 2nd ½ of Top Deck, with "both bulwarks" and "both halves of the top deck" as the two thresholds. Those references are mapped to the Bulwark and to the Stern Castle respectively.

## Cutting grapples and clearing wreckage (I.5)

- **I.5.1** A ship may attempt to cut grapples if it has not been boarded, or if the attacker has not gained control of the Bulwark (printed: "both bulwarks").
- **I.5.2** Roll d100: 1–30 grapples cut and the ships separate; 31–100 grapples remain.
- **I.5.3** One attempt per game turn, in step D.
- Belligerent ships that have run afoul use the same roll to break free, but only after one side has boarded and gained the Bulwark ([collisions](collisions.md#belligerent-ships-k2)).

## Restrictions and exceptions

- Armed and unarmed merchantmen cannot initiate boarding and can only defend (P.6.1a).
- The crew of a ship struck by a fireship may not board the fireship (L.3.2).
- Russians boarded by Turks or Barbary forces never stop fighting (P.2, [surrender](surrender.md#national-and-vessel-type-exceptions)).
- Prize crew: put `HVN of the prize ÷ 12` men aboard to work a captured vessel (M.2, [crew](crew.md#crew-required-for-tasks-m2)).
