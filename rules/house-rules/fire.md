---
title: House rules — detailed and enhanced fire
layer: house-rule
source_sections: [L.4, Z.11, Z.13.3, Y.4.4]
pdf_pages: [39, 40, 41, 128, 129]
---

# House rules — fire

Up: [house rules](index.md) · Core rule: [fire](../core/fire.md)

Two formulations exist:

- **L.4** "Detailed Fire Mechanics" (2025 main text).
- **Z.11** "Enhanced Fire Rules" (2026 appendix), declared the canonical, app-equivalent version where they overlap.

They differ in several numbers. By decision ([DISC-21](../source-discrepancies.md#disc-21)) **Z.11 is the advanced fire house rule and L.4 is superseded**; L.4 is kept below for reference only and none of its extra effects (smoke, burning sails, gun and speed penalties, spread modifiers) apply. One number is imported from L.4: fire hull damage is 5% / 10% of the hull per turn, because Z.11's printed "+1 / +3 hull damage" is negligible if read as damage points.

## Z.11 — Enhanced fire rules (canonical)

Track every fire as a counter on the affected section with its **age in turns**. Each turn, in this order:

1. spread check;
2. intensity update;
3. magazine check;
4. suppression rolls by fire parties.

### Fire intensity by age (Z.11.1)

| Age (turns burning) | Intensity | Effect |
|---|---|---|
| 1–2 | Minor | −1 SP, no damage yet |
| 3–5 | Major | −1 SP each new turn; hull damage of **5% of HVN** per turn (printed: "+1 hull damage per turn") |
| 6+ | Conflagration | −2 SP each new turn; hull damage of **10% of HVN** per turn (printed: "+3 hull damage per turn"); magazine roll |

### Fire spread (Z.11.2)

Roll d100 per active fire per turn; the fire spreads on a roll ≤ the value:

| Wind strength | Spread on d100 ≤ |
|---|---|
| Slight breeze | 15 |
| Light breeze | 25 |
| Gentle breeze | 35 |
| Moderate breeze | 45 |
| Fresh breeze | 60 |
| Gale | 60 |

On success the fire spreads to an adjacent section: downwind first; if no downwind section remains, the next most flammable (sails > rigging > deck > hull). The new fire starts at age 1.

### Magazine explosion risk (Z.11.3)

Each turn that any fire on the ship is age 4 or older, roll d100. On a roll ≤ the value the magazine explodes: ship destroyed, SP → 0, all fires cleared, status = Exploded.

| Fire age (turns) | Explosion chance |
|---|---|
| 1–3 | 0% |
| 4 | 5% |
| 5 | 10% |
| 6 | 20% |
| 7 | 35% |
| 8 or more | 50% |

### Flooding the magazine (Z.11.4)

A 1-turn action costing **20% of crew** for that turn. From the next turn no magazine roll is ever required, but **no gun on the ship may fire again** this action. Permanent.

### Organised fire parties (Z.11.5)

A captain may permanently assign **15% of crew** to firefighting. Those men cannot man guns, sail or board. The ship gets **+10** on every extinguishing roll. Crack and Experienced crews add a further **+5**.

### Extinguishing procedure (Z.11.5)

Each turn, for each active fire, roll d100:

| Situation | Success on |
|---|---|
| No fire party | 1–30 |
| With organised fire party | 1–40 |
| Crack / Experienced bonus | +5 to the threshold |

- On success, reduce the fire's **age by 1**; if the age reaches 0 the fire is out.
- On a natural **1** the fire is out regardless of intensity.

Regular firefighting still needs 10% of crew per active fire, separate from the organised party (Z.13.3).

### Z.11 and the core fire rules

The source does not say which core rules remain in force under Z.11. By decision (gaps Q19–Q21, [open questions](../source-discrepancies.md#open-questions-gaps-in-the-source)):

- **L.2.3 does not apply.** The crew is not forced to abandon ship at the start of fire turn 7; the age of the fire already drives conflagration and the magazine roll.
- **L.2.4 still applies.** For each active fire, whatever its age, the ship cannot fire one gun from each side.
- **A magazine explosion (Z.11.3) has a blast.** Apply the core explosion rule ([L.3.3](../core/fire.md#fire-ships-l3)) to every ship within 15 cm.

## L.4 — Detailed fire mechanics (2025 text)

**Superseded by Z.11 (decision DISC-21). Reference only, not in force.**

### Fire spreading (L.4.1)

- **L.4.1.1** At the end of each game turn in which a fire is burning and not extinguished, roll d100 per fire:

| Wind condition | Fire spreads on |
|---|---|
| Calm / Slight breeze (printed "Slight air") | 1–15 |
| Light breeze | 1–25 |
| Gentle breeze | 1–35 |
| Moderate breeze | 1–45 |
| Fresh breeze / Gale | 1–60 |

- **L.4.1.2** A spread creates a new, separate fire that must also be fought; track each fire individually.
- **L.4.1.3** Modifiers to the spread roll (as printed, "+N to spread roll"; since low rolls spread, the intent is presumably +N to the spread chance):

| Condition | Modifier |
|---|---|
| Ship is grappled or afoul | +10 |
| Ship has lost 50% or more of its masts | +15 |
| Ship has suffered 40% or more hull damage | +10 |
| Multiple fires already burning | +5 per additional fire |

### Fire intensity (L.4.2)

| Intensity | Age | Effects |
|---|---|---|
| Minor fire | 1–2 game turns | no penalties beyond the normal fire rules; one gun per side cannot fire |
| Major fire | 3–5 game turns | 5% hull damage per game turn; two guns per side cannot fire; all crew tasks take 50% longer; ship speed −25% |
| Conflagration | 6+ game turns | 10% hull damage per game turn; no guns may fire; all crew must fight the fire or abandon ship; ship speed −50% |

- **L.4.2.2** Track each fire's age separately; a spread fire starts at age 1.

### Magazine explosion risk (L.4.3)

- **L.4.3.1** Per-turn explosion risk by fire age:

| Fire age | Explosion on |
|---|---|
| Game turns 1–3 | none |
| Game turn 4 | 1–5 |
| Game turn 5 | 1–10 |
| Game turn 6 | 1–20 |
| Game turn 7 | 1–35 |
| Game turn 8+ | 1–50 |

- **L.4.3.2** A magazine explosion destroys the ship instantly; all crew aboard are casualties. Ships within 15 cm suffer fire and damage as per the fireship explosion rule ([L.3.3](../core/fire.md#fire-ships-l3)).
- **L.4.3.3** Flooding the magazine takes 1 game turn and 20% of the crew. Afterwards the ship cannot fire any guns for the rest of the scenario; explosion risk is eliminated.

### Smoke effects (L.4.4)

- **L.4.4.1** Ships with Major fires or Conflagrations generate heavy smoke.
- **L.4.4.2** A ship with a Major fire or Conflagration: −20% to all gunnery dice rolls; crew suffers −10% to all task completion rolls.
- **L.4.4.3** Firing through smoke: −10% to gunnery if the burning ship is directly between firer and target.

### Fire damage to rigging (L.4.5)

| Fire | Roll each game turn | Result |
|---|---|---|
| Any fire (L.4.5.1) | 1d6 | 6: one sail lost (as if the SVN were reached) |
| Major fire (L.4.5.2) | 1d6 | 4–6: one sail lost |
| Conflagration (L.4.5.3) | none | automatically lose one sail per turn |

### Organised fire parties (L.4.6)

- **L.4.6.1** Designated before the game or during play (1 game turn to organise): 15% of crew permanently on firefighting, +10 to fire-fighting rolls, no other duties.
- **L.4.6.2** Ships with fire pumps (most 3rd rates and above) get an additional +5 when parties are assigned.

## Differences at a glance

| Topic | L.4 | Z.11 |
|---|---|---|
| Hull damage, Major | 5% per turn | printed "+1 per turn"; 5% of HVN by decision |
| Hull damage, Conflagration | 10% per turn | printed "+3 per turn"; 10% of HVN by decision |
| Surrender Points | core rule (−1 for being on fire) | −1 / −1 per turn / −2 per turn by intensity |
| Extinguishing | core L.2.2 roll (1–50 / 1–40), fire out on success | 1–30 (1–40 with party), success reduces age by 1 |
| Extra +5 | ships with fire pumps | Crack / Experienced crews |
| Spread modifiers | grappled, masts, hull, multiple fires | none listed; spread direction rule |
| Smoke, rigging damage, gun restrictions | yes | not mentioned |
