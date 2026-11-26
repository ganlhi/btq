import { SHIP_CLASSES } from '../../../shared/tables.js';
import { block, section, table, when } from './blocks.js';

export function turnSection(ctx) {
  return section('Turn',
    block('Sequence',
      table(null, [
        ['A', 'Wind check, every 10 turns'],
        ['B', 'Secret written orders (1½ min)'],
        ['C', 'Simultaneous movement; collisions'],
        ['D', 'Grapple, cut grapples, clear wreckage'],
        ['E', 'Fire'],
        ['F', 'Damage check; does she strike?'],
        ['G', 'Boarding: one melee round, after 1 turn of contact'],
        ['H', 'Record melee losses'],
      ]),
      '**Write orders for:** moves and turns, sail state, anchor, tow, jury rig, fires, crew transfers, lead, fireships.',
      'Round to nearest, ½ up. Thresholds count full multiples only.'),
    when(ctx.has('P.5'), block('1½-minute turn {P.5}',
      'HVN × 1.5, speeds ÷ 3, boarding factors × 3: **already applied on this sheet**.',
      'US, British, Bombay Marine fire every turn; **others every other turn**.',
      'All crew tasks take **3×** the turns listed. Turning points unchanged, but at most 50% of them in one segment.')),
    when(ctx.has('A.2'), block('1/700 scale {A.2}', 'Every distance and speed here is already × 1.714.')));
}

export function shipSection(ctx) {
  return section('Ship',
    block('Values',
      table(['', 'Formula', 'Each multiple of damage'], [
        ['HVN', `tons × ${ctx.has('P.5') ? '3 (2 × 1.5)' : '2'}`, '5% hull: 1 SP'],
        ...when(!ctx.has('P.9'), ['GDN', 'HVN ÷ guns', '1 gun lost']),
        ['SVN', 'HVN ÷ (sails × 1.3)', '1 sail lost'],
      ]),
      '**PVN** = round(broadside lb, carronades ½, × NGM) × tons. Use the current NGM.',
      when(ctx.has('P.9'),
        '{P.9} **LGBWN / CBWN** = weight of one full broadside, long guns / carronades. Flagship: **11 SP**. No chasers.')),
    block('Classes', classTable(ctx),
      'Turuma, udema 9; hemena 8; all others turn 10. Sails: snow, udema 8; lugger 7; bomb ketch 6.'));
}

function classTable(ctx) {
  const columns = [
    ['Class', 'name'],
    ['Turn', 'turn'],
    ['Sails', 'sails'],
    ...when(ctx.has('J'), ['Fath.', 'depth']),
    ...when(ctx.has('Z.2.3'), ['Rank', 'rank']),
    ...when(ctx.has('Z.7'), ['Volley', 'volley']),
  ];
  return table(
    columns.map(([label]) => label),
    SHIP_CLASSES.map((shipClass) => columns.map(([, key]) => shipClass[key])),
  );
}
