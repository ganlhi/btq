import { ALTERNATE_RANGES, CARRONADE_RANGES, FLEET_RANGES, HOWITZER_RANGE, LONG_GUN_RANGES } from '../../../shared/tables.js';
import { block, section, table, when } from './blocks.js';

export function gunnerySection(ctx) {
  return section('Gunnery',
    procedureBlock(ctx),
    eligibilityBlock(ctx),
    diceBlock(ctx),
    shotBlock(ctx),
    rakeBlock(ctx),
    when(ctx.has('Z.5'), windGaugeBlock(ctx)),
    when(ctx.has('Z.8'), block('Fouling {Z.8}',
      table(['Turns in a row, same arc', 'NGM'], [['1–4', '–'], ['5–9', '−0.10'], ['10–14', '−0.20'], ['15+', '−0.30']]),
      'One full turn without firing the arc resets it.')),
    when(ctx.has('H.2') || ctx.has('H.2.1'), lowFireBlock(ctx)),
    rangeBlocks(ctx),
    modifierBlock(ctx));
}

function procedureBlock(ctx) {
  if (ctx.has('P.9')) {
    return block('To fire {P.9}',
      'Declare **high / low** and shot, **then** measure. One d100 per ship. **D** = modified roll ÷ 100 (0 to 1). Point blank: all hit, D × R = 1.',
      '**GEN** = 1 − hull loss %.',
      '**Damage** = D × R × S × N × GEN × LGBWN, plus the same with CBWN.',
      'R: Close 1, Medium 0.54, Long 0.46, Extreme 0.07.');
  }
  return block('To fire',
    'Declare **high / low** and shot, **then** measure to the nearest part. Roll per calibre.',
    '**Hits** = D × R × guns, rounded. D = modified d100 ÷ 100 (0 to 1).',
    '**Damage** = hits × pounds × N × S.',
    'R: Point blank all hit; Close 1, Medium 0.54, Long 0.40, Extreme 0.07.');
}

function eligibilityBlock(ctx) {
  const isFleet = ctx.has('P.9');
  return block('Who can fire',
    `Once per turn${ctx.has('P.5') ? ' {P.5} (see Turn)' : ''}. ${ctx.has('M')
      ? 'Both broadsides allowed if manned {M}.'
      : 'One broadside per turn unless anchored.'}`,
    isFleet
      ? 'Broadside arc: 3 points each side of the beam, from the mainmast.'
      : 'Broadside arc: 3 points each side of the beam, from the mainmast. Chasers: 4 points each side of the centre line.',
    'Long and Extreme hits are **always sail damage**. Each fire aboard: one gun per side silent.',
    when(ctx.has('F.1.3'),
      '{F.1.3} Changing shot: no fire that turn. Under half the target hull in arc: damage × 0.5.'));
}

function diceBlock(ctx) {
  return block('Dice modifiers (final 0–100)', table(['', 'd100'], [
    ['Close range', '+13'],
    ['First broadside, experienced', '+50'],
    ['Firer totally dismasted', '−50% of roll'],
    ...when(ctx.has('J') || ctx.has('Q'), ['Firer at anchor', '+25']),
    ...when(ctx.has('Q'), ['Land guns', '+30']),
    ...when(ctx.has('J'), ['Firer aground', '−10']),
    ...when(ctx.has('N'), ["Target is a ship's boat", '−25']),
  ]));
}

function shotBlock(ctx) {
  const rebalanced = ctx.has('Z.3');
  const limited = ctx.has('F.4');
  const shots = [
    { name: 'Ball', s: '1.0', reach: 'Extreme', aim: 'any', limit: '–' },
    { name: 'Double', s: '1.25', reach: 'Close', aim: 'any', limit: '3 turns in a row' },
    { name: 'Dismantling', s: rebalanced ? '1.5' : '2.5', reach: 'Medium', aim: 'high', limit: '8' },
    { name: 'Grape', s: rebalanced ? '1.2' : '1.5', reach: 'Close', aim: 'crew', limit: '4' },
    { name: 'Canister', s: rebalanced ? '1.6' : '2.5', reach: 'Pt blank', aim: 'crew', limit: '4' },
  ];
  const tags = [...when(rebalanced, ' {Z.3}'), ...when(limited, ' {F.4}')].join('');
  return block(`Shot${tags}`,
    table(['Shot', 'S', 'Up to', 'Aim', ...when(limited, 'Max')],
      shots.map((shot) => [shot.name, shot.s, shot.reach, shot.aim, ...when(limited, shot.limit)])),
    when(ctx.has('Z.3.1'), '{Z.3.1} No double shot from carronades; in a mixed arc they fire ball.'));
}

function rakeBlock(ctx) {
  const enhanced = ctx.has('Z.6');
  const [bow, stern] = enhanced ? ['1.25', '1.50'] : ['1.10', '1.25'];
  const chasers = ctx.has('P.9') ? '' : ' Chasers too.';
  const basics = `Ball, Close or nearer, within 3 points each side of target's bow or stern: damage × **${bow} bow, ${stern} stern**.${chasers}`;
  if (!enhanced) return block('Raking', basics);
  return block('Raking {Z.6}',
    basics,
    'Extra crew casualties: bow 5%, stern 15% of damage (round up).',
    '**Each stern rake, d100:**',
    table(['d100', 'Critical'], [
      ['1–5', 'Rudder destroyed (2 SP)'],
      ['6–8', 'Wheel destroyed (1 SP)'],
      ['9–12', 'Officer killed: quality −1 tier'],
      ['13–15', '2 more guns lost: stern chasers, then a random broadside'],
    ]),
    'Impossible result: re-roll up to 3 times, then pick at random among those possible.',
    '**Each bow rake:** d100 1–3 lose the jib (or fore staysail).');
}

function windGaugeBlock(ctx) {
  const usesLowFire = ctx.has('H.2') || ctx.has('H.2.1');
  return block('Wind gauge {Z.5}',
    table(['Firer is', 'Windward', 'Leeward'], [
      ['NGM at hull', '+0.10', '−0.10'],
      ['NGM at rigging', '−0.10', '+0.10'],
      ['NGM at crew', '+0.05', '–'],
      ['NGM, Long / Extreme', '–', '−0.05'],
      ...when(usesLowFire, ['Low fire going high', '−10%', '+15%']),
      ['Lower ports, Fresh or Gale', 'closed', 'open'],
    ]),
    'Windward hull fire at Close or nearer: d100 1–10 **waterline hit**, hull damage +25%, mark 1. From 3 marks, sinks at turn start on d100 up to 5 × marks.');
}

function lowFireBlock(ctx) {
  if (ctx.has('H.2')) {
    return block('Low fire going high {H.2}',
      table(['Range', 'd6: share to sails'], [
        ['Medium to Extreme', '1: 5%; 2–3: 10%; 4–5: 15%; 6: 20%'],
        ['Close', '1–4: 5%; 5–6: 10%'],
        ['Point blank', 'none'],
      ]));
  }
  return block('Low fire going high {H.2.1}',
    'd100 per broadside = % of damage to sails, capped:',
    table(['Pt blank', 'Close', 'Med.', 'Long', 'Extr.'], [['0%', '5%', '15%', '30%', '50%']]));
}

function rangeBlocks(ctx) {
  const header = ['Up to (cm)', 'PB', 'Close', 'Med', 'Long*', 'Ext*'];
  const ranges = (rows) => table(header, rows.map(([gun, ...limits]) =>
    [gun, ctx.distance(2), ...limits.map(ctx.distance)]));
  const note = '* sail damage only';
  const howitzers = ctx.has('Q') ? [HOWITZER_RANGE] : [];
  if (ctx.has('P.9')) return [block('Ranges {P.9}', ranges([...FLEET_RANGES, ...howitzers]), note)];
  if (ctx.has('Z.4')) {
    return [block('Ranges {Z.4}', ranges([...ALTERNATE_RANGES.map(shortenGunName), ...howitzers]), note)];
  }
  return [
    block('Long gun ranges', ranges([...LONG_GUN_RANGES, ...howitzers]), note),
    block('Carronade ranges', ranges(CARRONADE_RANGES), note),
  ];
}

const shortenGunName = ([gun, ...limits]) =>
  [gun.replace(' long (= 38#)', '').replace(' long', '').replace(' carronade', 'c').replace(' gun', ''), ...limits];

function modifierBlock(ctx) {
  const captains = ctx.nations.filter((nation) => nation.specialCaptain).map((nation) => nation.specialCaptain);
  const showsCaptains = ctx.has('Z.14') && !ctx.has('U') && !ctx.has('P.9') && captains.length > 0;
  return block('Nationality gunnery modifier N (NGM)',
    table(['Nation', 'N'], [...ctx.nations.flatMap((nation) => modifierRows(ctx, nation)), ...when(showsCaptains, ...captains)]),
    when(ctx.has('Z.14'), '{Z.14} Merchants −0.30 (min 0).'),
    when(ctx.has('Z.1'), '{Z.1} Crack +0.20, Untrained −0.20.'));
}

function modifierRows(ctx, nation) {
  if (ctx.has('P.5') && nation.shortTurn) return [[nation.name, nation.shortTurn]];
  if (ctx.has('P.9')) return [[nation.name, nation.fleet]];
  if (ctx.has('U')) return [[nation.name, nation.revolution]];
  return nation.napoleonic.map(([force, modifier]) => [`${nation.name}: ${force}`, modifier]);
}
