import { block, section, table, when } from './blocks.js';

export function crewSection(ctx) {
  return section('Crew',
    qualityBlock(ctx),
    when(ctx.has('M'), ...assignmentBlocks(ctx)),
    when(ctx.has('P.7'), block('Performance rating {P.7} (reconstructed)',
      'Factor = broadside lb × NGM ÷ its guns. Paper duel: each round deal factor × guns left; guns lost = damage ÷ GDN.',
      'Stop before modelled damage on the first ship to strike exceeds its actual hull + sail damage.',
      'Rating = (own modelled ÷ own actual) × (enemy actual ÷ enemy modelled).')));
}

function qualityBlock(ctx) {
  const experienced = ctx.nations
    .filter((nation) => (ctx.has('U') ? nation.experiencedInRevolution : nation.experienced))
    .map((nation) => (nation.id === 'gb' ? 'Great Britain, Bombay Marine' : nation.name));
  return block('Quality',
    `Experienced: ${experienced.length ? experienced.join(', ') : 'none of these nations'}. Others inexperienced, unless the scenario says otherwise.`,
    table(['Turns', 'Exp.', 'Inexp.'], [
      ['Change sail state', '2', '4'],
      ['Cut wreckage', 'd6', 'd6 + 2'],
      ['Repair wheel, jury rig', '5', '10'],
      ...when(ctx.has('J'), ['Weigh anchor', '3', '5'], ['Rig springs', '2', '4'], ['Warp off', '5', '10']),
      ...when(ctx.has('N'), ['Prepare / stow oars', '2', '4']),
    ]));
}

function assignmentBlocks(ctx) {
  return [
    block('Crew for tasks {M}', table(['Task', 'Crew'], [
      ['Change sail state', '30%; under 74 guns 38%'],
      ['Clear wreckage, jury rig', '20%'],
      ['Each fire', '10%'],
      ...when(ctx.has('J'), ['Anchor, springs, kedge off', '20%'], ['Cut cable', '5%']),
      ...when(ctx.has('N'), ['Kedge (propulsion)', '25% 28–50 guns; smaller 40%']),
      ['Prize crew', 'prize HVN ÷ 12'],
    ])),
    block('Gun crews {M}', table(['Long', 'Men', 'Carr.', 'Men'], [
      ['48, 42#', '14', '68, 42, 36, 32#', '4'],
      ['36–29#', '12', '24, 18#', '3'],
      ['24#', '10', '12#', '2'],
      ['18, 12#', '8', '', ''],
      ['9, 8#', '6', '', ''],
      ['6, 4#', '4', '', ''],
      ['3–1#', '3', '', ''],
    ])),
    block('Assignment {M}',
      `Sailing crew: ${ctx.has('P.4.1') ? 'HVN ÷ 30 {P.4.1}' : 'HVN ÷ 12'}. Reassigning takes 1 turn, no duties meanwhile.`,
      ctx.has('Z.9')
        ? [
          '{Z.9} **Guns:** −1% to hit per 1% short; 50% short: none. Guns not fully crewed do not fire.',
          '{Z.9} **Speed and turning:** −10% per 10% short (speed penalty rounds up, turning down); 90% short: drift.',
        ]
        : '**Short:** 75% crew: −25% to hit, speed 75%. 50%: −50%, speed 50%. Less: no fire, no way.',
      'Or 1/2, 1/3, 1/4 gun crews fire every 2nd, 3rd, 4th turn.'),
  ];
}
