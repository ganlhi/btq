---
title: Play aids — Battle Logs, gauges and the companion app
layer: reference
source_sections: [A.1.1, B.0, C.3, D.2.2, Y.0, quick reference sheets]
pdf_pages: [81, 82, 83, 84, 85, 86, 87, 102, 103, 104, 105]
---

# Play aids

Up: [index](index.md)

## Battle Logs

The fields below define the per-ship state that the rules read and write. The back of the log holds written orders, with five boxes for [phased movement](core/phased-movement.md).

### Single Ship Action Log (PDF p.103)

| Field | Content |
|---|---|
| Name, Rate | identification |
| H.V.N., P.V.N., S.V.N., G.D.N. | [derived statistics](core/ship-statistics.md) |
| Crew | total crew |
| Turning points | per-turn allowance |
| Special damage | rudder / wheel |
| National gunnery modifier | NGM |
| Speed: QR, Ru, RN, B, D | maximum speeds for the current wind |
| Cannon: port broadside, starboard broadside, bow, stern | armament by arc |
| Cannon losses: port, starboard, bow, stern | guns knocked out by arc |
| Record of fires | active fires |
| Sail/mast damage | sail and mast diagram |
| Sail damage | cumulative damage points to sails |
| Hull damage | cumulative damage points to hull |
| Crew damage | cumulative damage points / casualties to crew |
| Crew assignments (optional) | allocation of crew to stations |
| Surrender points | boxes 1–10 to cross out |

### Fleet Action Log (PDF p.104)

Same as above but with **LGBWN** and **CBWN** instead of per-arc cannon lists and losses, and a **Current Hull Loss %** box ([fleet engagement](variants/fleet-engagement.md)).

## Mariner's Compass and Wind Indicator

A 32-point compass rose placed on the table to establish North, and a pointer placed at the table edge the wind comes from ([setup](core/setup.md#preparing-for-play-a3)).

## Wind Wheel

A rotating disc placed at a ship's bow that reads the ship's point of sail from the number of points between the bow and the wind (PDF p.102). Its sectors, mirrored on both sides of the bow:

| Points off the wind | Label on the wheel |
|---|---|
| 0–4 | Stopped |
| 5 | Sq. Stopped / F.A. Beating (square riggers stopped, fore-and-aft rigs beating) |
| 6–7 | Beating |
| 8–9 | Reaching |
| 10–13 | Quarter Reaching |
| 14–16 | Running |

Usage: [wind](core/wind.md#position-to-the-wind-c3-d11).

## Turning Gauge

A fan marked `00` at the centre and 1 to 10 points on each side, placed with its base line on the ship's bow (PDF p.102). Used to execute turns ([movement](core/movement.md#executing-a-turn-d22)) and to measure fire arcs ([gunnery](core/gunnery.md#eligibility-f2)). On the printed gauge the first 3 points each side are coloured and the 3-point sector carries a cannon symbol (presumably the 3-point broadside arc limit of F.2.4; the source does not explain it).

## Turning arc strips

For house rule D.2.5 ([turning arcs](house-rules/movement.md#making-the-turn)). One curved strip per arc letter, A to K, for starboard and for port; every notch is one point and shows the mm of the move used so far. Print at 100% and check the 100 mm scale bar. They are published with the official companion app and are a draft: the links always give the current version, which may be newer than the 2026-12-03 draft this wiki describes.

| Scale | Strips | Laser file | Overview sheet |
|---|---|---|---|
| 1/1200 | [PDF, A4](https://linusnapoleonicshipyard.github.io/btq-companion/docs/btq-arc-strips-1-1200-A4.pdf) | [SVG](https://linusnapoleonicshipyard.github.io/btq-companion/docs/btq-arc-strips-1-1200.svg) | [PDF, A4](https://linusnapoleonicshipyard.github.io/btq-companion/docs/btq-turning-arcs-1-1200-A4.pdf) |
| 1/700 | [PDF, A3](https://linusnapoleonicshipyard.github.io/btq-companion/docs/btq-arc-strips-1-700-A3.pdf) | [SVG](https://linusnapoleonicshipyard.github.io/btq-companion/docs/btq-arc-strips-1-700.svg) | [PDF, A3](https://linusnapoleonicshipyard.github.io/btq-companion/docs/btq-turning-arcs-1-700-A3.pdf) |

The overview sheet draws all eleven arcs from one start point, with the distance table. It places the model's centre on the arc; this wiki uses the strips.

## Ship counters

Printable 1/1200 ship cut-outs are provided so the game can be played without models.

## Quick reference sheets (PDF p.105–115)

Six sheets repeating the main tables. They differ from the main text in a few places; see [source discrepancies](source-discrepancies.md) (DISC-04, DISC-06, DISC-07, DISC-15).

## Companion app

URL: https://linusnapoleonicshipyard.github.io/Btq-companion-v8/ (repository: github.com/linusnapoleonicshipyard/Btq-companion-v8). Runs in the browser, works offline after first load, stores data locally. It replaces dice and tables; the rules stay the same.

### What it tracks

Hull damage, sail loss, crew casualties, gun availability by arc, fires, boarding actions, surrender points, ship status (Active, Struck, Captured, Sunk).

### Ship creation inputs (Y.5)

Name; class (1st/2nd Rates, 3rd Rates, 4th Rates, American 4th Rates, 5th/6th Rates, Frigates, Large Brigs/Sloops, Cutters/Brigs); tonnage; sails (1–10); crew; quality (experienced / inexperienced); nationality; broadside gun groups (auto-split port/starboard); bow chasers; stern chasers. Derived automatically: HVN, SVN, GDN, LGBWN, CBWN, PVN.

### Tabs

| Tab | Function |
|---|---|
| Ships | create ships; grapple, ungrapple, strike colours, delete |
| Movement | base speed by class, wind and point of sail; reduction for lost sails; allowed range from last move (50%–200%) |
| Gunnery | firing ship, target, arc, distance (cm), shot type, aim point (hull / rigging / crew), initial broadside checkbox |
| Damage | hull %, sails, crew, SP, fires, critical damage; fire party and flood magazine buttons; PVN surrender penalties toggle |
| Boarding | four stages: Port Bulwark, Starboard Bulwark, First Half Deck, Second Half Deck |
| Crew (optional) | assign gun crews, sailing crew, firefighting |
| Log | chronological record of every event |

### Behaviour notes that differ from or clarify the printed rules

- Points of sail are named Quarter Reach, Running, Reaching, Broad Reach (BR) and Close Hauled (CH) ([DISC-30](source-discrepancies.md#disc-30)).
- Heavy weather (Fresh breeze or Gale) closes lower-deck gunports on 1st–4th rates ([DISC-24](source-discrepancies.md#disc-24)).
- Ships at 0 SP are shown as such but the player decides when to strike ([DISC-14](source-discrepancies.md#disc-14)).
- Insufficient sailing crew reduces speed in 10% increments; zero sailing crew means drift only.
- A flooded magazine disables all guns.
- Results may differ slightly from manual calculation because of rounding or modifier order (Y.13).
- Optional toggles: Enhanced Fire system, crew assignment (per ship), PVN surrender penalties.

### Suggested first game (Y.12)

One frigate against one frigate; Enhanced Fire off; no crew assignment; no PVN surrender penalties; no boarding.
