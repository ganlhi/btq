import { block, section, table, when } from './blocks.js';

export function damageSection(ctx) {
  return section('Damage',
    block('Damage check',
      '**Low** ball, double: hull. **High:** sails. **Grape, canister:** crew.',
      '**Hull:** each full 5% of HVN = 1 SP + special damage roll.',
      ctx.has('P.9')
        ? '{P.9} Guns are not lost one by one: use GEN.'
        : '**Guns:** 1 per GDN, effective next turn. Side rolled by hull damage taken this turn; type by guns left there.',
      '**Sails:** 1 per SVN.',
      '**Crew** (if needed): (hull + crew damage) ÷ HVN = % casualties.',
      when(ctx.has('B.3'), '{B.3} Grape, canister: 3 damage points = 1 casualty.')),
    specialDamageBlock(ctx),
    sailBlock(ctx),
    when(ctx.has('Z.2.4') || ctx.has('B.2.2.1'), casualtyBlock(ctx)),
    block('Sinking', 'At 80% hull: afloat 2d10 turns (0 = 10). Abandon ship.'));
}

function specialDamageBlock(ctx) {
  const [rudder, wheel] = ctx.has('D.2.5')
    ? ['turning 50%, arc K {D.2.5}', 'turning −25%, arc +2 {D.2.5}']
    : ['turning 50%', 'turning −25%'];
  return block('Special damage (opponent, d100)', table(['d100', 'Effect'], [
    ...when(ctx.has('H.1.9'), ['1', 'Fire starts {H.1.9}']),
    ['2–3', `**Rudder:** ${rudder}, no tack, 2 SP; port repair only`],
    ['4–5', `**Wheel:** ${wheel}, no tack, 1 SP; repair 5 turns (inexp. 10)`],
  ]));
}

function sailBlock(ctx) {
  const mastRoll = ctx.has('Z.3.2')
    ? '{Z.3.2} Mast section also lost (opponent, d100): dismantling 1–40, ball 1–20, others never.'
    : 'Opponent d100 **1–35:** its mast section is lost too.';
  return block('Sails and masts',
    ctx.has('Z.3.3')
      ? '{Z.3.3} Lost sail by weight: topgallant 3, topsail 2, any other sail 1. List by weight; take entry ((d100 − 1) mod N) + 1.'
      : 'Lost sail: random among those standing.',
    mastRoll,
    'Everything above a lost section falls.',
    when(ctx.has('Z.2.2'), '{Z.2.2} Section lost: d100 1–10 an adjacent mast loses one too (no chain).'),
    '**Whole mast:** 1 SP. Falls to leeward (wind astern or ahead, d6: 1–2 port, 3–4 starboard, 5–6 leeward).',
    '**Until cut free:** speed −25%, turning ½. Cut: d6 turns (+2 inexp., +1 if along the centre line).',
    ctx.has('D.2.5')
      ? '**All masts:** drift, lying a-hull {D.2.5}, gunnery rolls −50%.'
      : '**All masts:** bow to wind, drift, gunnery rolls −50%.',
    '**Jury rig:** 20% crew, 5 turns (inexp. 10): counts as 1 sail.',
    when(ctx.has('N'), "Each mast section lost destroys a ship's boat."));
}

function casualtyBlock(ctx) {
  return block('Crew casualties',
    when(ctx.has('Z.2.4'),
      '{Z.2.4} Per mast section: 1st–3rd rate d100 ÷ 7 (max 15); 4th–6th ÷ 10 (max 10); smaller ÷ 20 (max 5). Round up.'),
    when(ctx.has('B.2.2.1'),
      '{B.2.2.1} **Per gun lost** (re-roll results above crew):',
      table(['Gun', 'Casualties'], [
        ['48, 42#', '2d8 − 2'],
        ['36–29#', '2d6 + d4 − 2, or 2d7 − 2'],
        ['24#', '2d6 − 2'],
        ['18, 12#', 'd10 − 1'],
        ['9, 8#', 'd8 − 1'],
        ['6, 4#; 68–32#c', 'd6 − 1'],
        ['3–1#; 24, 18#c', 'd4 − 1'],
        ['12#c', 'd4: 1–2 0; 3 1; 4 2'],
      ])));
}

export function surrenderSection(ctx) {
  return section('Surrender',
    block('Surrender Points',
      `Start with **10**${ctx.has('P.9') ? ' (flagship 11 {P.9})' : ''}. At **0, strike at once**. Losses are permanent.`,
      table(['Cause', 'SP'], [
        ['Each 5% hull', '1'],
        ['Whole mast', '1'],
        ['Wheel / rudder', '1 / 2'],
        ['Grappled or boarded', '2'],
        ctx.has('Z.11') ? ['Fire {Z.11}', 'see Fire'] : ['On fire (per ship)', '1'],
      ]),
      ctx.has('Z.11')
        ? 'Grappled again after breaking free: pay again.'
        : 'On fire again, or grappled again: pay again.',
      when(ctx.plays('islamic'), 'Turkish and Tripolitan ships: +5 SP.'),
      when(ctx.plays('ru'), 'Russians never strike to Turks or Barbary States.')),
    block(`Before battle, by PVN${ctx.has('Z.12') ? ' {Z.12}' : ''}`, ...deductions(ctx)));
}

function deductions(ctx) {
  const duel = [
    'Duel, smaller ship (larger ÷ smaller):',
    table(['1.1', '1.5', '2', '3', '4', '5', '6', '7+'], [['3', '4', '5', '6', '7', '8', '9', '10']]),
  ];
  if (ctx.has('Z.12')) {
    return [...duel,
      'Several ships: each ship of the weaker side (enemy ÷ own side total):',
      table(['2', '3', '4', '5+'], [['2', '3', '4', '5']]),
      'Merchants count 0. Once, never recomputed.'];
  }
  return [...duel,
    'Unsupported (only ship on its side in a multi-ship action, or so declared), all enemies ÷ own:',
    table(['2', '3', '7+'], [['2', '5', '6']]),
    'Once, before the battle.'];
}

export function fireSection(ctx) {
  return section('Fire',
    ctx.has('Z.11') ? enhancedFireBlocks() : standardFireBlock(),
    when(ctx.has('Z.11') || ctx.has('L.3'), block('Explosion',
      `Ships within ${ctx.distance(15)} cm: fires = (d10 + 2 per full ${ctx.distance(25)} mm closer) ÷ 2, round down.`)));
}

function standardFireBlock() {
  return [block('Fighting fires',
    'Must be fought: **10% of crew** per fire. End of turn, d100: out on **1–50** (inexp. 1–40).',
    'Fire reaching turn 7: abandon ship.',
    'Each fire silences one gun per side.')];
}

function enhancedFireBlocks() {
  return [
    block('Each turn {Z.11}',
      'In order: spread, intensity, magazine, fire parties. 10% of crew per fire; each fire silences one gun per side.',
      table(['Age', 'Intensity', 'Effect'], [
        ['1–2', 'Minor', '1 SP'],
        ['3–5', 'Major', '1 SP, 5% hull per turn'],
        ['6+', 'Conflagration', '2 SP, 10% hull per turn'],
      ]),
      '**Spread** (per fire, d100; downwind section first):',
      table(['Slight', 'Light', 'Gentle', 'Mod.', 'Fresh, Gale'], [['15', '25', '35', '45', '60']]),
      '**Magazine** (oldest fire age, d100): ship explodes',
      table(['4', '5', '6', '7', '8+'], [['5', '10', '20', '35', '50']])),
    block('Fire parties {Z.11}',
      '**Extinguish** (per fire, d100): 1–30; with party 1–40; Crack or Experienced +5. Success: age −1, out at 0. Natural 1: out.',
      '**Party:** 15% of crew, permanent, no other duty.',
      '**Flood magazine:** 1 turn, 20% of crew; no more magazine rolls, no more guns.'),
  ];
}
