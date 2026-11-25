---
title: Fire, fireships and explosions
layer: core
source_sections: [L.1, L.2, L.3, H.1.8, H.1.9]
pdf_pages: [38]
---

# Fire, fireships and explosions

Up: [index](../index.md) · Related: [special ordnance](special-ordnance.md), [surrender](surrender.md), [fire house rules](../house-rules/fire.md)

These are the standard fire rules (L.1–L.3), recommended for introductory games. The detailed fire house rules (L.4 and Z.11) are in [fire house rules](../house-rules/fire.md).

## How fires start

| Cause | Chance | Source |
|---|---|---|
| Hit by an exploding mortar or howitzer shell | d100 1–35 per hit | L.1.2 |
| Contact with a fireship | d6 fires | L.3.2 |
| Within 15 cm of an exploding ship | see explosion | L.3.3 |
| Firing through a fallen mast | no fire risk (the source refers to a check that does not exist; decided as no effect, gap Q9) | E.2.5 |
| Special damage roll of 01 (house rule) | 1 fire | H.1.9 |
| Scenario instruction | e.g. *Bonhomme Richard* | [scenarios](../data/scenarios.md) |

### Fires from shells (L.1.2)

For each hit with an exploding shell from a mortar or howitzer roll d100: 1–35 a fire starts; 36–100 no fire.

## Burning your own ship (L.1.1)

| Step | Duration |
|---|---|
| Man the boats | 2 game turns |
| Unload the wounded | +1 game turn for each 15% casualties |
| Fire party (20 crewmen, one boat left alongside) places the combustibles | 2 game turns, then they abandon ship |
| Wait | 4 game turns after they abandon ship |
| Explosion roll | d100 1–60 the ship explodes; roll again each game turn until it blows up |

## Fighting fires (L.2)

- **L.2.1** Once a fire has started, by any means, the crew must fight it (written order).
- **L.2.2** Assign **10% of the crew per fire**. At the end of each game turn roll d100:

| Crew | Fire extinguished on |
|---|---|
| Experienced | 1–50 |
| Inexperienced | 1–40 |

- **L.2.3** Keep rolling each game turn until the beginning of game turn **7** of the fire; then the crew must abandon ship.
- **L.2.4** For each fire burning, the ship cannot fire **one gun from each side**.
- A ship on fire loses 1 Surrender Point, once for the ship whatever the number of fires, does not regain it when the fire is out, and loses 1 more if she later catches fire again after all fires were out ([surrender](surrender.md#surrender-points-lost-h18)).

## Fire ships (L.3)

- **L.3.1** Fireships must be prepared **before the game begins**. Generally small frigates (HVN 1440) or lesser vessels. A minimal crew sails the vessel.
  - When within **50 cm** of the target, the crew must abandon the fireship; the helm is tied so it keeps its last course.
  - If the wind shifts after the crew leaves, the fireship changes course **away from the wind by ½ of its full turning capacity**.
  - If the shift would put it travelling into the wind, it stops immediately and on later turns drifts to leeward at drifting speed.
- **L.3.2** If the fireship's base touches a target it is **automatically grappled** to it.
  - The target rolls **d6** for the number of fires started.
  - The target's crew may fight the fires on their own ship but may not board the fireship.
  - From the **4th game turn** after the crew abandoned the fireship, and each turn after, its owner rolls d100: 1–60 the fireship explodes.
- **L.3.3 Explosion.** When a ship explodes, any ship within **15 cm** catches fire: roll one percentage die (d10) and divide by two, rounding down, for the number of fires. Add 2 to the die roll for every 25 mm under 15 cm that the target was from the exploding ship.

```
fires = floor((d10 + 2 × floor((150 mm − distance_mm) ÷ 25)) ÷ 2)
```

Launching a fireship is a written order ([turn sequence](turn-sequence.md#orders-step-b)).
