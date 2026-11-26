import { NBCF_TABLES } from '../../../shared/nations.js';
import { block, section, table, when } from './blocks.js';

export function boardingSection(ctx) {
  return section('Boarding',
    block('Grappling',
      `Within ${ctx.distance(20)} mm. Same heading: automatic. Opposite: d100 **1–50**.`,
      when(ctx.has('Z.2.3'), '{Z.2.3} −15 per rank of difference beyond 1 (ranks: Classes). Same heading is then d100 ≤ 100 − penalty.'),
      'Cut grapples: d100 **1–30**, once per turn, not once the Bulwark is lost.'),
    block('Factor (d100, own nation; lower is better)', factorTable(ctx),
      ctx.has('Z.7') ? [] : coreModifiers(ctx),
      when(ctx.has('Z.7') || ctx.has('Z.1'), qualityModifiers(ctx))),
    ctx.has('Z.7') ? expandedMeleeBlocks() : meleeBlock(),
    when(ctx.has('Z.1') || ctx.has('Z.6') || ctx.has('Z.7'), block('Officer killed',
      `Quality −1 tier${ctx.has('Z.1') ? ' (Crack, Experienced, Inexperienced, Untrained)' : ''}. One tier back after 5 turns; a second kill recovers 5 turns after the first recovery.`)));
}

function factorTable(ctx) {
  const tables = new Map();
  for (const nation of ctx.nations) {
    const key = (ctx.has('U') && nation.revolutionBoarding) || nation.boarding;
    tables.set(key, [...(tables.get(key) ?? []), nation.name]);
  }
  return table(['Nation', 'Best', '2nd', '3rd', 'Worst'], [...tables].map(([key, names]) => [
    names.join(', '),
    ...NBCF_TABLES[key].map(([band, factor]) => `${band}\n**${ctx.nbcf(factor)}**`),
  ]));
}

function coreModifiers(ctx) {
  return [
    'Soldiers 10% of crew +5, 20% +10.',
    ...when(ctx.plays('gb'), 'British navy under 12 guns −10.'),
  ];
}

function qualityModifiers(ctx) {
  const tiers = ctx.has('Z.1')
    ? 'Crack +10, Experienced 0, Inexperienced −10, Untrained −15'
    : 'Experienced 0, Inexperienced −10';
  const merchants = ctx.has('Z.7') ? ' Merchant attacking −20.' : '';
  return `{${ctx.has('Z.1') ? 'Z.1' : 'Z.7'}} ${tiers}.${merchants}`;
}

function meleeBlock() {
  return [block('Melee',
    '**Casualties inflicted** = own crew ÷ own factor, round up. Fewer losses wins the area; tie: fight again.',
    'Areas, one per turn: **Bulwark, 1st Half Deck, 2nd Half Deck, Stern Castle** (captured).')];
}

function expandedMeleeBlocks() {
  return [
    block('Crew split {Z.7}',
      table(['', 'Party', 'Defend', 'Reserve'], [['Attacker', '70%', '20%', '10%'], ['Defender', '0%', '70%', '30%']]),
      'Losses: engaged group first, then Reserve. One board **or** counter-board per ship per turn.'),
    block('Melee round {Z.7}',
      '**Turns 1–2, volley:** d100 1–25 (1–35 with 20% soldiers) inflicts volley dice (Classes); 1–5 also kills an officer. Merchants cannot volley.',
      '**Casualties inflicted** = committed crew ÷ own factor, round up. Fewer losses wins; tie: contested.',
      'Then each side d100 1–3: enemy officer killed.',
      'Areas: **Bulwark, 1st Half Deck, 2nd Half Deck, Stern Castle** (captured).'),
    block('Counter-board {Z.7}',
      'With Reserve, at Bulwark or 1st Half Deck. Both roll factors: Party loses Reserve ÷ your factor; Reserve loses Party ÷ its factor.',
      'Fewer losses: attacker loses deepest area. Fail: Reserve joins Defenders, no more counter-boarding.'),
    block('Morale {Z.7}',
      'Round loser with 50% of original crew lost: d100 up to base − 5 per area lost. Base: Crack 60, Exp. 50, Inexp. 40, Untr. 20.',
      '**Attacker breaks:** party back, areas reset. **Defender:** into Reserve, no counter-boarding; no Reserve: strikes.'),
    block('Prize crew {Z.7}', '10–25% of captor crew (min 10); operational on turn 3.'),
  ];
}
