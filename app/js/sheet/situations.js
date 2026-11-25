import { block, section, table, when } from './blocks.js';

export function situationSection(ctx) {
  const blocks = [
    ...when(ctx.has('J'), ...shallowWaterBlocks()),
    ...when(ctx.has('Q'), ...ordnanceBlocks(ctx)),
    ...when(ctx.has('N'), ...auxiliaryMovementBlocks(ctx)),
    ...when(ctx.has('L.3'), ...fireshipBlocks(ctx)),
    ...when(ctx.has('P.6'), merchantBlock()),
  ];
  return section('Situations', blocks);
}

function shallowWaterBlocks() {
  return [
    block('Shallow water',
      'Aground if too shallow (Classes, fathoms): no sail, fire −10.',
      '**Kedge off:** 5 turns boat work (launch 1, row 3, drop 1), then warp 5 (inexp. 10), 20% crew; d100 **1–60** free.',
      '**Lead:** 1 turn, once every 3 turns under way.'),
    block('Anchoring',
      '**Drop:** any point of the move, stop dead, 20% crew.',
      '**Weigh:** 3 turns (inexp. 5), 20% crew; move next turn. **Cut:** 1 turn, 5% crew.',
      '**Springs:** rig 2 turns (inexp. 4), 20% crew; pivot up to 180° over 3 turns.',
      'At anchor: both broadsides, +25.'),
  ];
}

function ordnanceBlocks(ctx) {
  return [
    block('Land guns, howitzers',
      '**Land guns:** +30, twice per turn (phased: every other phase), 4 points each side.',
      '**Howitzers:** anchored or on land. Each hit: d100 1–35 fire.'),
    block('Mortars',
      `Anchored, stationary or on land. ${ctx.distance(40)}–${ctx.distance(180)} cm, every 3 turns, 20 rounds.`,
      'A shell hits any ship whose base covers where it lands:',
      table(['d100', 'From target centre'], [
        ['91+', 'on target'],
        ['86–90 / 81–85', `${ctx.distance(15)} cm N / S`],
        ['71–80 / 61–70', `${ctx.distance(20)} cm NE / NW`],
        ['51–60 / 41–50', `${ctx.distance(20)} cm SE / SW`],
        ['31–40 / 21–30', `${ctx.distance(30)} cm N / E`],
        ['11–20 / 1–10', `${ctx.distance(30)} cm W / S`],
      ]),
      'Explodes on d100 **1–70**; then 1–35 fire. Hull / sail damage:',
      table(['', '13"', '10"', '8"', '5.8"', '4.6"'], [
        ['Expl.', '300/150', '180/90', '108/54', '60/30', '30/15'],
        ['Dud', '33/16', '16/8', '9/4', '5/2', '3/1'],
      ])),
  ];
}

function auxiliaryMovementBlocks(ctx) {
  const boatNations = ctx.nations.filter((nation) => nation.boats);
  const oaredNations = ctx.nations.filter((nation) => nation.oars);
  return [
    block('Oars (calm)',
      `Prepare or stow 2 turns (inexp. 4). Any heading; ${ctx.distance(15)} mm per point. Speed × oars manned ÷ oars (2 men each).`,
      oaredNations.map((nation) => `**${nation.name}** (mm/oars): ${convertOars(ctx, nation.oars)}.`)),
    block('Kedging, towing',
      `**Kedge** (calm or crippled): 4th rate and under, under 30 fathoms, 2 boats, 2 + 2 turns; ${ctx.speed(114)} mm. Capstan 25% (28–50 guns), smaller 40%.`,
      `**Tow:** touching or line passed, 2 turns, below Fresh breeze, rope ${ctx.distance(50)} mm. Speed = tower HVN ÷ both HVN × tower speed.`,
      `**Own boats** (calm): all boats, 2 + 2 turns; ${ctx.speed(90)} mm.`),
    block("Ship's boats",
      `HVN 10, ${ctx.speed(153)} mm, crew 10. Plus 10 men; or 5 and a kedge; or one 3#; or one 12#c. Launch or hoist 2 turns; load kedge or gun 1.`,
      when(boatNations.length > 0, table(['Rate', '1', '2', '3', '4', '5', '6', 'Unr.'],
        boatNations.map((nation) => [nation.name, ...nation.boats])))),
  ];
}

const convertOars = (ctx, oars) =>
  oars.replace(/(\d+)\/(\d+)/g, (_, speed, count) => `${ctx.speed(Number(speed))}/${count}`);

function fireshipBlocks(ctx) {
  return [
    block('Fireships',
      `Prepared before play (HVN 1440 or less). Crew leaves within ${ctx.distance(50)} cm; helm tied.`,
      'Wind shift: turns away by ½ turning capacity; if into the wind, stops and drifts.',
      'Contact: grappled, target gets **d6 fires** and may not board her. From 4th turn after abandoning: d100 **1–60** explodes each turn.'),
    block('Burning your own ship',
      'Man boats 2 turns, wounded +1 per 15% casualties, 20-man party 2 turns, wait 4; then d100 **1–60** explodes each turn.'),
  ];
}

function merchantBlock() {
  return block('Merchantmen, privateers',
    'Use their nation’s modifiers (or privateer row). Merchantmen cannot start a boarding.',
    'Unarmed: strike when fired on, grappled or fouled by an armed enemy; PVN = HVN ÷ 5.',
    'Merchant, letter of marque PVN: only guns fully manned by crew − HVN ÷ 12 count.');
}
