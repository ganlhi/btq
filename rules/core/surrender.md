---
title: Surrender
layer: core
source_sections: [H.1, P.2, P.6, P.9, T.0]
pdf_pages: [28, 29, 47, 48, 49, 67]
---

# Surrender

Up: [index](../index.md) · Related: [damage](damage.md), [ship statistics](ship-statistics.md#point-value-number-b5), [surrender house rules](../house-rules/surrender.md), [special cases](special-cases.md)

## Surrender Points (H.1)

- Every ship starts with **10 Surrender Points (SP)** unless otherwise stated.
- SP are deducted for losses to hull, sails/masts, wheel, rudder, grappling and fire.
- A ship with **zero** SP must **strike its colours immediately** (G.1.6, H.1.4). This is mandatory; only written exceptions (national rules below, scenario instructions) let a ship fight on. The companion app instead leaves the choice to the player; by decision ([DISC-14](../source-discrepancies.md#disc-14)) the printed rule stands.

Starting SP variations:

| Case | Starting SP | Source |
|---|---|---|
| Default | 10 | H.1 |
| Turkish and Tripolitan ships | +5 bonus (15) | H.1.7 (printed "F.9.7") |
| Fleet engagement flagship | 11 | P.9 |
| Scenario-specific | as listed by the scenario; special conditions may alter how SP are tallied (privateers, Turkish fleets) | H.1.2, H.1.3 |

## Surrender Points lost (H.1.8)

| Cause | SP lost |
|---|---|
| Every 5% hull damage | 1 |
| Loss of an entire mast (cascade or cumulative) | 1 |
| Loss of wheel | 1 |
| Loss of rudder | 2 |
| Being grappled or boarded | 2 |
| Ship on fire | 1 per ship, however many fires are burning |

Fire and permanence ([DISC-15](../source-discrepancies.md#disc-15), by decision): the fire penalty is 1 SP for the ship, not per fire (the quick reference sheet's "per active fire" is not used). All SP losses are **permanent**: points lost for being on fire or grappled do not come back when the fire is out or the grapples are cut. The penalty applies **each time the condition begins**: a ship that has put out all her fires and later catches fire again loses 1 SP again, and a ship that has broken free and is grappled again loses 2 SP again (decision; the source is silent). Further fires starting while she is already on fire cost nothing more.

Mast note: SP are lost only when an **entire mast** is destroyed, or when the loss of a lower section makes the upper sections cascade and fall. Individual sail or mast-section losses cost nothing unless they complete the loss of a mast.

## Pre-battle deductions by PVN ratio

Deduct these before the battle is fought (T.0 note). Ratios compare [Point Value Numbers](ship-statistics.md#point-value-number-b5).

### Single ship actions (H.1.5)

`ratio = larger PVN ÷ smaller PVN`; the **smaller** ship loses:

| Ratio (larger : smaller) | SP lost by smaller ship |
|---|---|
| 1.0 or less | 0 |
| 1.1 to 1.4 | 3 |
| 1.5 to 1.9 | 4 |
| 2.0 to 2.9 | 5 |
| 3.0 to 3.9 | 6 |
| 4.0 to 4.9 | 7 |
| 5.0 to 5.9 | 8 |
| 6.0 to 6.9 | 9 |
| 7.0 and over | 10 |

### Unsupported ship in multiple ship actions (H.1.6)

`ratio = total enemy PVN ÷ unsupported ship's PVN`, assessed once before the battle:

| Ratio | SP lost |
|---|---|
| 0.1 to 1.9 | 0 |
| 2.0 to 2.9 | 2 |
| 3.0 to 6.9 | 5 |
| 7.0 and over | 6 |

**Who is unsupported** (by decision, [DISC-16](../source-discrepancies.md#disc-16); the source does not define the term): a ship is unsupported if it is the **only ship on its side**, or if the **scenario declares it** so (as U.6.4 does). A scenario may likewise declare a lone ship "supported", which exempts it. The penalty is assessed once, before the battle, and is not recalculated as ships are lost. Appendix Z.12.2 offers a different method (side totals, every ship on the weaker side) as an optional house rule: see [surrender house rules](../house-rules/surrender.md).

### Multiple ship actions (H.1.4)

A ship with zero SP remaining must immediately strike.

## National and vessel-type exceptions

| Case | Rule | Source |
|---|---|---|
| Russians vs Turks or Barbary States | Russian ships never surrender: they fight until sunk in gunnery actions and until all are casualties in boarding. If forced back to the 2nd half of the top deck (the 2nd Half Deck and Stern Castle areas) they fight until wiped out. Against Europeans they surrender normally. | P.2 |
| Unarmed merchantmen | Automatically surrender upon being fired upon, grappled by, or run afoul of armed enemy vessels, regardless of support. | P.6.1b |
| Armed and unarmed merchantmen | Cannot initiate boarding; may only defend if boarded. | P.6.1a |
| Scenario overrides | e.g. *Natividad* will not strike due to gunnery; she must be sunk or boarded. | T.7 |

## Capture by boarding

A ship is captured when the attacker takes the last boarding area, the Stern Castle: see [boarding](boarding.md#contested-areas-i4).
