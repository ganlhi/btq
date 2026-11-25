---
title: Oars, kedging, towing and ships' boats
layer: core
source_sections: [D.8, D.9, N.1, N.2, O.1, O.2]
pdf_pages: [16, 44, 45, 46]
---

# Oars, kedging, towing and ships' boats

Up: [index](../index.md) · Related: [movement](movement.md), [oared vessel data](../data/oared-vessels.md), [shallow water and anchoring](shallow-water-and-anchoring.md)

D.8 and D.9 are printed as C.8 and C.9 in the source ([DISC-01](../source-discrepancies.md#disc-01)).

## Movement under oars (D.8)

- **D.8.1** During a **calm**, certain small craft may row with oars or sweeps.

| Crew | Turns to prepare oars | First turn of movement |
|---|---|---|
| Experienced | 2 | 3rd |
| Inexperienced | 4 | 5th |

- Turning-point allowances are the same as under sail.
- **D.8.2** Two crewmen work each oar. Without enough men, speed is "reduced considerably"; the source gives no figure. By decision (gap Q8, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)) speed is proportional to the oars manned:

```
oars_manned = floor(rowers ÷ 2)
speed = listed rowing speed × (oars_manned ÷ total oars)
```

  Example: a cutter with 16 oars (171 mm) and 20 rowers mans 10 oars and moves 171 × 10 ÷ 16 = 107 mm. When the wind returns, it takes 2 turns (experienced) or 4 turns (inexperienced) to stow the oars and proceed under sail.
- **D.8.3** Under oars a ship may row directly into the wind (it is calm) with no speed loss and no tacking. Deduct **15 mm per point turned** from possible speed.
- **D.8.4** Typical oared types: xebecs, gunboats, and oared vessels of the Baltic navies. Speeds and oar counts by nation: [oared vessels](../data/oared-vessels.md).

## Kedging to move the ship (D.9)

Used in calm or for crippled ships: two boats, each with a kedge anchor, row ahead, drop the anchor, and the capstan crew hauls the ship up to it.

| Rule | Value |
|---|---|
| D.9.2 Launch the boats | 2 game turns |
| D.9.2 Prepare the tow | 2 more game turns |
| D.9.2 Boat crews | each boat has a full crew (10 men, N.1.3) |
| D.9.3 Maximum depth | less than 30 fathoms |
| D.9.4 Eligible ships | 4th rates and under |
| D.9.5 Capstan crew | 25% of crew on 28–50 gun ships; 40% of crew on smaller ships |
| D.9.6 Speed while kedging | 114 mm per game turn |

Kedging a **grounded** ship free uses a different procedure (J.3): see [shallow water](shallow-water-and-anchoring.md#kedging-off-j3) and [DISC-31](../source-discrepancies.md#disc-31).

## Ships' boats (N)

### Capabilities (N.1)

| Rule | Value |
|---|---|
| N.1.1 HVN | 10 |
| N.1.2 Oars / maximum speed | 8 oars / 153 mm |
| N.1.3 Crew | 10 men |
| N.1.3 Extra load (one of) | 10 passengers; or 5 passengers + one kedge anchor; or one 3# long gun; or one 12#c |
| N.1.4 Attrition | one boat is destroyed for every mast section the ship loses |
| N.1.5 Load/unload a kedge anchor or gun | 1 game turn |
| N.1.6 Launch a boat or hoist it aboard | 2 game turns |
| N.1.7 Being shot at | enemy guns firing at ships' boats deduct 25 from their dice rolls |

### Number of boats carried (N.2)

| Rate | Russia / Denmark / Sweden | Holland | United States | France / Venice / Islamic Powers | Great Britain / Bombay Marine | Spain / Portugal / Naples |
|---|---|---|---|---|---|---|
| 1st | 14 | — | — | 17 | 15 | 17 |
| 2nd | — | — | — | — | 13 | — |
| 3rd | 11 | 8 | 13 | 13 | 10 | 13 |
| 4th | 7 | 5 | 8 | 8 | 6 | 8 |
| 5th | 5 | 4 | 6 | 6 | 5 | 6 |
| 6th | 3 | 3 | 4 | 4 | — | 4 |
| Unrated | — | 2 | 3 | — | — | — |

"—" = not listed in the source.

## Towing (O)

### Ship towing ship (O.1)

- **O.1.1** The two vessels must be touching, or a small boat must pass the tow line.
- **O.1.2** Rigging a tow takes **2 game turns** and is only possible in wind strengths **below Fresh breeze**.
- **O.1.3** The tow rope is at most **50 mm** long.
- **O.1.4** Maximum speed of both vessels:

```
tow_speed = X ÷ (X + Y) × Z
X = HVN of the towing vessel
Y = HVN of the vessel under tow
Z = normal maximum speed of the towing vessel when not towing
```

Example: HMS *Lightning* (sloop, HVN 862, 462 mm running in a Moderate breeze under battle sail) tows HMS *Ceylon* (5th rate, HVN 1276): 862 ÷ (862 + 1276) × 462 = 186 mm.

- Rigging or casting off a tow is a written order ([turn sequence](turn-sequence.md#orders-step-b)).

### Boats towing the mother ship (O.2)

- **O.2.1** During a **Calm**, a ship's boats may tow it. This takes **all** of the ship's boats, fully manned. 2 game turns to launch the boats + 2 game turns to rig the tow; the ship then moves at **90 mm per game turn**.
