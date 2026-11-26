---
title: House rules — sails and masts
layer: house-rule
source_sections: [D.1.4, Z.2.2, Z.3.2, Z.3.3]
pdf_pages: [17, 119, 120]
---

# House rules — sails and masts

Up: [house rules](index.md) · Core rule: [sails and masts](../core/sails-and-masts.md)

## Speed reduction from sail loss (D.1.4)

Printed inside chapter E under the label "D.1.4".

```
sail_penalty = base_speed × (sails_lost ÷ total_sails)
max_speed    = base_speed − sail_penalty
```

Order of operations: applied **after** calculating base speed from wind and point of sail, and **before** turn penalties. 10% of sails lost = 10% of maximum speed lost.

## Dismasting cascade to an adjacent mast (Z.2.2) — recommended always-on

When a mast section is destroyed, roll d100. On **1–10** the falling rigging snags an adjacent mast and brings down one of its sections too.

- Adjacency: foremast ↔ mainmast, mainmast ↔ mizzen.
- The cascaded section suffers its own sail loss, its own SP cost, its own falling-mast crew casualties ([Z.2.4](crew-casualties-and-assignment.md#falling-mast-crew-casualties-e23--z24), if in force) and its own same-mast cascade per the base rule.
- No chain reactions: only **one level** of adjacent cascade per original kill.

## Shot-type mast destruction (Z.3.2)

Replaces the flat 35% mast-section destruction chance (E.2.1) with one keyed to shot type:

| Shot type | Chance per qualifying hit |
|---|---|
| Dismantling | 40% |
| Ball | 20% |
| Double / grape / canister | 0% |

## Weighted sail hits (Z.3.3)

When a sail loss is generated, choose which sail falls with weights instead of uniformly:

| Sail kind | Weight |
|---|---|
| Topgallants | ×3 |
| Topsails | ×2 |
| Courses | ×1 |

Procedure: list each remaining sail as many times as its weight, number the list 1–N, roll d100 and take entry `((roll − 1) mod N) + 1`. The source gives no weight for jibs, drivers and other sails. By decision (gap Q17, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)) every sail that is not a topgallant or a topsail weighs **×1**, like a course: jib, driver or spanker, staysails, lateen and fore-and-aft sails.

## Related

- Falling-mast crew casualties: [crew house rules](crew-casualties-and-assignment.md#falling-mast-crew-casualties-e23--z24).
- Fire damage to rigging: [fire house rules](fire.md).
- Bow-rake bowsprit critical: [raking](raking.md).
