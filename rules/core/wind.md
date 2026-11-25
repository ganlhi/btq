---
title: Wind strength and direction
layer: core
source_sections: [C.1, C.2, C.3]
pdf_pages: [10, 11, 12, 102, 109, 110]
---

# Wind strength and direction

Up: [index](../index.md) · Related: [movement](movement.md), [sailing speeds](../tables/sailing-speeds.md)

## Wind strength (C.1)

Roll d100 at the start of the game:

| d100 | Wind strength |
|---|---|
| 1–20 | Slight breeze |
| 21–40 | Light breeze |
| 41–60 | Gentle breeze |
| 61–80 | Moderate breeze |
| 81–100 | Fresh breeze |

Full ladder, lowest to highest: **Calm → Slight breeze → Light breeze → Gentle breeze → Moderate breeze → Fresh breeze → Gale**. Calm and Gale can only be reached through a wind change. The wind strength table prints this lowest level as "Slight air"; by decision ([DISC-05](../source-discrepancies.md#disc-05)) the wiki calls it "Slight breeze" everywhere.

### Strength change (C.1.2)

Every ten game turns roll d100:

| d100 | Effect |
|---|---|
| 1–25 | Wind drops one level |
| 26–75 | No change |
| 76–100 | Wind increases one level |

- One level below Slight breeze is **Calm**: no movement under sail (see [oars, kedging, towing](auxiliary-movement.md)). By decision (gap Q13, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)): from the turn the calm falls, ships **stop at once and do not drift** (there is no wind to drift on and the game has no currents); they move only by oars, kedging or towing. When the wind returns they start from a standstill ([movement](movement.md#speed-d1)).
- One level above Fresh breeze is **Gale**.

## Wind direction (C.2)

The compass has 32 points; one point = 11.25°. The wind is named for the direction it comes **from**.

### Initial direction (C.2.1)

Roll d100 on the **corrected table** below. The printed table is faulty; by decision ([DISC-03](../source-discrepancies.md#disc-03)) each of the 32 points gets three numbers, except North, East, South and West which get four, using all 100 results.

| d100 | Direction | d100 | Direction | d100 | Direction | d100 | Direction |
|---|---|---|---|---|---|---|---|
| 1–4 | North | 26–29 | East | 51–54 | South | 76–79 | West |
| 5–7 | N by E | 30–32 | E by S | 55–57 | S by W | 80–82 | W by N |
| 8–10 | NNE | 33–35 | ESE | 58–60 | SSW | 83–85 | WNW |
| 11–13 | NE by N | 36–38 | SE by E | 61–63 | SW by S | 86–88 | NW by W |
| 14–16 | NE | 39–41 | SE | 64–66 | SW | 89–91 | NW |
| 17–19 | NE by E | 42–44 | SE by S | 67–69 | SW by W | 92–94 | NW by N |
| 20–22 | ENE | 45–47 | SSE | 70–72 | WSW | 95–97 | NNW |
| 23–25 | E by N | 48–50 | S by E | 73–75 | W by S | 98–100 | N by W |

#### Table as printed (not used)

Kept for traceability; rows marked ⚠ are the source error.

| d100 | Direction | d100 | Direction | d100 | Direction |
|---|---|---|---|---|---|
| 1–3 | North | 34–36 | SE by E | 67–69 | SW by W |
| 4–6 | N by E | 37–39 | SE | 70–72 | WSW |
| 7–9 | NNE | 40–42 | SE by S | 73–75 | W by S |
| 10–12 | NE by N | 43–45 | SSE | 76–78 | West |
| 13–15 | NE | 46–48 | S by E | 79–81 | W by N |
| 16–18 | NE by E | 49–51 | South | 82–84 | WNW |
| 19–21 | ENE | 52–54 | S by W | 85–87 | NW by W |
| 22–24 | E by N | 55–57 | SSW | 88–90 | NW |
| 25–27 | East | 58–60 | SW by S | 91–93 | NW by N |
| 28–30 | E by S | 61–63 | SW by S ⚠ | 94–96 | NNW |
| 31–33 | ESE | 64–66 | SSW ⚠ | 97–100 | N by W |

The printed table has 33 rows for 32 compass points: "SW" is missing and two rows are duplicated.

### Direction change (C.2.2)

Every ten game turns, after checking wind strength, roll d100 on the rules-chapter table (PDF p.11). The quick reference sheet prints a different table; by decision ([DISC-04](../source-discrepancies.md#disc-04)) the chapter table is the rule.

| d100 | Effect |
|---|---|
| 1–40 | Wind shifts one point to the left |
| 41–60 | No change |
| 61–100 | Wind shifts one point to the right |

Quick reference sheet table (PDF p.110), **not used**, kept for traceability:

| d100 | Effect |
|---|---|
| 1–5 | Wind alters 8 points right |
| 6–10 | Wind alters 8 points left |
| 11–30 | Wind alters 4 points right |
| 31–50 | Wind alters 4 points left |
| 51–100 | No change |

## Position to the wind (C.3, D.1.1)

A ship's attitude is the number of compass points between its bow and the direction the wind comes from (0 = bow pointing straight into the wind, 16 = wind dead astern). The Wind Wheel gauge reads it off directly (see [play aids](../play-aids.md#wind-wheel)).

| Points off the wind | Point of sail | Speed column |
|---|---|---|
| 0–4 | Stopped = drifting (in irons) | D |
| 5 | Square-rigged: stopped = drifting. Fore-and-aft and lateen rigged: beating | D / B |
| 6–7 | Beating | B |
| 8–9 | Reaching | RN |
| 10–13 | Quarter reaching | QR |
| 14–16 | Running | Ru |

**Stopped and drifting are the same state** (decision [DISC-30](../source-discrepancies.md#disc-30)). A ship head to wind is "in irons": it no longer makes way under sail, so it is effectively stopped, but it drifts at its D speed **in the direction the wind is blowing** (to leeward). A dismasted ship drifts the same way.

**Lateen rigs count as fore-and-aft** (same decision): xebecs, galleys, dhows, baghalahs, polaccas, batils, pattamars and gunyawls may beat at 5 points off the wind.

To use the wheel (C.3.1): place it in front of the ship with the tab's centre line on the bow, without moving the ship; rotate the moving part until its arrow points to where the wind is coming from (line it up with the Wind Indicator arrow); read the window.

## Weather effects (C.3.2, C.3.3)

Detailed weather rules are not needed outside campaigns. In a **Gale**:

- unrated ships may not fire at all;
- ships with more than one gun deck (old 44s and up) may not fire the guns on their lower gun decks;
- two-deck ships of fourth rate or above may not use their largest-calibre guns.

By decision ([DISC-24](../source-discrepancies.md#disc-24)) the standard game applies these restrictions **in a Gale only**. The companion app applies the lower-gunport restriction from Fresh breeze upward, and so does house rule Z.5.3 when the wind-gauge house rule is switched on. See also [wind-gauge house rules](../house-rules/wind-gauge.md).

## Other wind-dependent rules

- Tacking is forbidden in Calm, Slight breeze and Light breeze ([movement](movement.md#tacking-and-wearing-d3)).
- Towing can only be rigged below Fresh breeze ([auxiliary movement](auxiliary-movement.md#towing-o)).
- Fire spread chance depends on wind strength ([fire house rules](../house-rules/fire.md)).
