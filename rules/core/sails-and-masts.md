---
title: Sails and masts
layer: core
source_sections: [E.1, E.2, E.3, G.1.4]
pdf_pages: [17, 18, 27]
---

# Sails and masts

Up: [index](../index.md) · Related: [ship statistics](ship-statistics.md#sail-value-number-b4), [damage](damage.md), [sail and mast house rules](../house-rules/sails-and-masts.md)

## Model

- A ship carries N sails (see the [sail count table](ship-statistics.md#sail-value-number-b4)). Each sail is attached to exactly **one mast section**; a mast is a vertical stack of sections (masts were stepped in sections, E.2.2).
- **E.1.1** Before play, diagram each ship's masts and sails (or use the provided diagrams).

Example sail plan (brig, 7 sails, numbering from the source diagram):

| # | Sail | Mast |
|---|---|---|
| 1 | Jib | bowsprit |
| 2 | Fore topgallant | foremast (top) |
| 3 | Fore topsail | foremast (middle) |
| 4 | Fore course | foremast (bottom) |
| 5 | Main topgallant | mainmast (top) |
| 6 | Main topsail | mainmast (bottom) |
| 7 | Driver / spanker | mainmast (aft) |

The assignment of numbers to sail names is read from the diagram and B.4 example; the source text describes the brig as "3 on the fore mast, 2 on the mizzen, a jib and a spanker".

## Losing sails (E.1.2)

- Sail damage accumulates from fire aimed high, from hits at long/extreme range, and (optionally) from low fire going high ([damage](damage.md#low-fire-going-high-h2-optional)).
- Each time cumulative sail damage reaches another multiple of the **SVN**, one sail is lost. `sails_lost_total = floor(sail_damage ÷ SVN)`.
- Roll a die to determine which sail. If the sail rolled is already lost, re-roll. A sail is always lost when the threshold is reached. In effect: pick **evenly at random among the sails still standing**, with any die that fits (the source names no die; gap Q5).
- Hits against sails are doubled while the target is under full sail ([movement](movement.md#full-sail-d5)).

### Sail loss and speed (E.1.3)

Each sail is worth `1 ÷ total_sails` of the ship's speed capacity. A brig (7 sails) loses 1/7 of its total speed capacity per sail lost.

```
max_speed = chart_speed × (sails_remaining ÷ total_sails)
```

The house rule printed as "D.1.4" restates this and fixes the order of operations: see [sail and mast house rules](../house-rules/sails-and-masts.md#speed-reduction-from-sail-loss-d14).

## Mast destruction (E.2)

- **E.2.1** Each time a sail is lost through the SVN, there is a **35%** chance (d100 ≤ 35) that the mast section it was attached to is lost as well. The **opponent** rolls (G.1.4).
- **Cascade note:** if the lost sail is not the uppermost on its mast and the mast roll succeeds, that sail and mast section are destroyed **and all sails and mast sections above it** are lost too.
- **E.2.4** When **all** sections of a mast are lost, the mast falls to leeward (away from the wind). If the wind is from astern or the ship is heading into the wind, roll d6:

| d6 | Mast falls |
|---|---|
| 1–2 | Port |
| 3–4 | Starboard |
| 5–6 | Leeward |

- **E.2.5** Until the wreckage is cut free:
  - speed is reduced by **25%**, in addition to the speed lost with the mast's sails;
  - turning points are **halved** (round to nearest whole number);
  - the source adds "if firing through the masts, check the fire rules to see if any fires are caused", but the fire rules contain no such check; by decision (gap Q9, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)) firing through a fallen mast has **no effect**.
- **E.2.6** On the game turn after a ship loses **all** its standing masts it begins to turn its bow into the wind and moves at drifting speed until jury rigged. Under house rule D.2.5 it swings beam-on instead ([lying a-hull](../house-rules/movement.md#little-or-no-way-on)).
- **E.2.7** A totally dismasted ship deducts **50%** from all gunnery rolls, even after it is jury rigged.
- **E.2.8** When the lower portion of a full mast is hit and the mast is fouled, roll d6 for the number of turns the crew needs to cut the wreckage free:

```
turns = d6 + 2 (if inexperienced crew) + 1 (if the mast fouled along the centre line rather than to port or starboard)
```

Clearing wreckage happens in step D of the [turn sequence](turn-sequence.md) and needs 20% of the crew under the optional crew rules ([crew](crew.md#crew-required-for-tasks-m2)).

### Other consequences of mast loss

| Consequence | Rule |
|---|---|
| Loss of an entire mast costs 1 Surrender Point | [surrender](surrender.md#surrender-points-lost-h18) |
| Any mast-section loss forbids tacking | [movement](movement.md#tacking-and-wearing-d3) |
| Loss of one full mast forbids full sail | [movement](movement.md#full-sail-d5) |
| One ship's boat is destroyed per mast section lost | [boats](auxiliary-movement.md#ships-boats-n) |
| Crew casualties from falling masts (house rule) | [crew casualties](../house-rules/crew-casualties-and-assignment.md#falling-mast-crew-casualties-e23--z24) |

## Jury rigging (E.3)

- **E.3.1** A ship's boat mast or spare spar may be stepped on the stub of a mast that has lost all its sections. The source says it takes "1/5 of the original amount of crew time (turns)" and that once done "it will equal the value of one mast"; neither phrase can be applied as written. By decision (gap Q10, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)):
  - **Cost:** 20% of the ship's original crew work on it for **5 game turns** (experienced crew) or **10 game turns** (inexperienced), the same duration as repairing a wheel at sea.
  - **Result:** the jury mast counts as **one sail**: the ship regains one sail's share of her speed (`1 ÷ total sails`) and is no longer limited to drifting.
  - Still in force afterwards: no full sail (D.5.2), no tacking (D.3), and −50% to gunnery rolls if the ship had been totally dismasted (E.2.7).
- Jury rigging is a written order ([turn sequence](turn-sequence.md#orders-step-b)).
