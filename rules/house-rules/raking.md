---
title: House rule — enhanced raking fire ("Storm of Splinters")
layer: house-rule
source_sections: [Z.6]
pdf_pages: [123]
---

# House rule — enhanced raking fire (Z.6)

Up: [house rules](index.md) · Core rule: [raking](../core/gunnery.md#raking-f62-p1)

After Sam Willis, *Fighting at Sea in the 18th Century*.

## Adjusted multipliers (Z.6.1)

| Rake type | Standard multiplier | Z.6 multiplier |
|---|---|---|
| Bow rake | 1.10× | 1.25× |
| Stern rake | 1.25× | 1.50× |

The main-text table F.6.2 prints 1.25 / 1.5; by decision ([DISC-06](../source-discrepancies.md#disc-06)) those are treated as this house rule's values and the core game uses 1.10 / 1.25. The multiplier applies to the damage points of the raking broadside.

## Automatic crew casualties on every rake (Z.6.2)

Regardless of aim, after computing damage, inflict an extra flat crew toll, rounded up:

| Rake | Extra crew casualties |
|---|---|
| Bow | 5% of damage |
| Stern | 15% of damage |

## Catastrophic stern-rake critical (Z.6.3)

Each stern rake additionally rolls d100:

| d100 | Effect |
|---|---|
| 1–5 | Rudder destroyed (−2 SP) |
| 6–8 | Wheel destroyed (−1 SP) |
| 9–12 | Officer killed: degrade crew quality by one tier ([Z.1.3](crew-quality.md#officer-casualties-and-quality-degradation-z13)) |
| 13–15 | Double gun dismount: lose 2 additional guns in the rear arc |
| 16–100 | No catastrophic effect |

**Rear arc** (decision on gap Q22, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source); the source does not define it): the two guns are taken from the stern chasers first. Each gun still owed comes from a broadside: roll port or starboard at random (50/50), then the gun type with the normal [gun-type roll](../core/ship-statistics.md#guns-and-the-gunnery-damage-number-b2) for that side.

**Re-roll rule:** if the rolled effect is impossible (e.g. rudder already destroyed), re-roll up to 3 times. If all three re-rolls remain impossible, randomly select any remaining applicable effect; if none remain, skip the critical.

Rudder and wheel effects are those of [special damage](../core/damage.md#special-damage-h19).

## Bow-rake critical (Z.6.4)

Each bow rake rolls d100; on **1–3** the bowsprit and jibs are damaged: lose one forward sail section (the jib if rigged with jibs, otherwise the foremast staysail). No other critical is generated on a bow rake.
