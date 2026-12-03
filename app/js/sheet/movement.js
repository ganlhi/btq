import {
  ARCS, ARC_SHIFTS, ARC_TURN_COST, BASE_ARCS, MAX_ARC_POINTS, SPEED_CHARTS, WINDS, arcLength,
} from '../../../shared/tables.js';
import { block, section, table, when } from './blocks.js';

export function windSection() {
  return section('Wind',
    block('Points off the wind',
      table(['Points', 'Sailing'], [
        ['0–4', '**D** stopped: drifts downwind'],
        ['5', 'Square rig **D**; fore-and-aft, lateen **B**'],
        ['6–7', '**B** beating'],
        ['8–9', '**RN** reaching'],
        ['10–13', '**QR** quarter reaching'],
        ['14–16', '**Ru** running'],
      ])),
    block('Strength and direction (d100)',
      table(['Start', 'Slight', 'Light', 'Gentle', 'Mod.', 'Fresh'], [
        ['d100', '1–20', '21–40', '41–60', '61–80', '81–100'],
      ]),
      'Start direction: 3 numbers per point clockwise from N; N, E, S, W get 4 (N 1–4, E 26–29, S 51–54, W 76–79).',
      '**Every 10 turns:** strength 1–25 down, 76+ up. Direction 1–40 one point left, 61+ one point right.',
      '**Calm:** all stop, no drift. **Gale:** unrated ships cannot fire; multi-deckers lose lower decks, two-deckers (4th+) their largest guns.'));
}

export function movementSection(ctx) {
  const usesArcs = ctx.has('D.2.5');
  const alwaysPhased = ctx.has('D.6.9');
  const turnCost = ctx.has('D.2.1') ? '5% of speed {D.2.1}' : `${ctx.distance(15)} mm`;
  return section('Movement',
    block('Speed',
      '**Max** = lower of chart × sails left ÷ total and 2 × last move; then minus turns.',
      '**Min** = ½ last move.',
      usesArcs
        ? `{D.2.5} **Turns:** round an arc, within turning points. Per point: ${percent(ARC_TURN_COST.towardsWind)} of max towards the wind, ${percent(ARC_TURN_COST.awayFromWind)} away.`
        : `**Turns:** ${turnCost} per point. At most 2 turns, within turning points. Pivot at the stern.`,
      'Turn 1: 0 to chart max. From rest: up to ½ chart max.',
      '**Full sail:** × 2.5; sail hits doubled; change takes 2 turns (inexp. 4). Not after losing a full mast.'),
    when(usesArcs, ...turningArcBlocks(ctx)),
    block('Tacking',
      usesArcs
        ? '{D.2.5} Beat one turn first (6–7 points; fore-and-aft 5), then turn max points into the wind each turn, on the spot about her centre: no arc, no turn cost; cannot abandon.'
        : 'Beat one turn first (6–7 points; fore-and-aft 5), then turn max points into the wind each turn; cannot abandon.',
      'Through the wind: move up to ½ beating speed.',
      '**Not** with a mast section, rudder or wheel lost, or in Light breeze or less. Wearing is free.',
      usesArcs
        ? '{D.2.5} **In irons:** decelerate fully; next turn falls off on the spot to beating on her old tack, then sails from rest.'
        : '**In irons:** decelerate fully; next turn must turn away from the wind.',
      when(ctx.has('D.2.4'), '{D.2.4} Caught in irons: d100 1–30 lose a sail.')),
    block(alwaysPhased ? 'Phased: every turn {D.6.9}' : 'Phased (either player may call)',
      phasedSplit(usesArcs, alwaysPhased),
      'Move, write fire intent, fire; damage takes effect at segment end. A battery fires again after 5 segments.',
      when(ctx.has('D.6.8'),
        '{D.6.8} Spill wind: move less in a segment; the new distance holds for the rest of the turn. Total at least ½ last move.')),
    block('Collisions',
      'Friendly, each ship: d100 1–25 5% hull; else fouled. Free on 26+ after 1 turn, automatic after 2.',
      'Enemies foul: free only after boarding, taking the Bulwark, then cutting grapples.',
      'Fouled speed: average of both, halved each turn, down to drift.',
      `Line ahead under ${ctx.distance(10)} cm, if challenged: d100 1–35 follower loses bowsprit sail, leader takes ½ its SVN; else open to ${ctx.distance(10)} cm.`,
      when(ctx.has('K.4'), '{K.4} Ramming: rammer loses 3% of its own hull, target 8% of its own; both foul.')));
}

function phasedSplit(usesArcs, alwaysPhased) {
  if (usesArcs) {
    return '{D.2.5} All turns ordered up front. 5 segments of move ÷ 5 (after turn cost), largest first. Each: turn first, then straight. Arc within the segment; if 1 point does not fit, it carries over. Tack: points split over 5, largest first.';
  }
  if (alwaysPhased) {
    return '{D.6.9} 5 segments of move ÷ 5 (after turn penalty), largest first. Turns at the end of a segment; at most 2.';
  }
  return '5 segments. No turn: move ÷ 5. Turn in 1: ÷ 4. In 2 (max): ÷ 3. No forward move in a turn segment.';
}

const percent = (share) => `${share * 100}%`;
const signed = (shift) => (shift > 0 ? `+${shift}` : `−${-shift}`);

function turningArcBlocks(ctx) {
  const points = Array.from({ length: MAX_ARC_POINTS }, (_, index) => index + 1);
  // The official 1/700 strips work each distance from the converted radius, not from the 1/1200 distance.
  const arcRows = ARCS.map(([letter, radius]) =>
    [letter, ctx.distance(radius), ...points.map((count) => arcLength(count, ctx.distance.exact(radius)))]);
  return [
    block('Turning arcs {D.2.5}',
      '**Base arc:**',
      table(['Class', 'Arc'], BASE_ARCS.map(([classes, , letter]) => [classes, letter])),
      `**Per point:** towards the wind ${signed(ARC_SHIFTS.towardsWind)}, away ${signed(ARC_SHIFTS.awayFromWind)}; barely making way ${signed(ARC_SHIFTS.barelyMakingWay)}; wheel ${signed(ARC_SHIFTS.wheelLost)}; head canvas lost, turning away ${signed(ARC_SHIFTS.headCanvasLostTurningAway)}; after canvas lost, turning towards ${signed(ARC_SHIFTS.afterCanvasLostTurningTowards)}. A to K only. **Rudder:** always K.`,
      'Head canvas: jib or a foremast section. After canvas: driver or a section of the aftermost mast.',
      'Strip inside the turn, tail against the base, START at her bow; slide her to the notch. The arc counts as movement. Any number of turns.'),
    block('Arc radius and mm used, by points {D.2.5}', table(['', 'R', ...points], arcRows)),
    block('Little or no way on {D.2.5}',
      '**Max under 2 × D:** barely making way. May box-haul instead: up to 2 points either way on the spot, no move; next turn at most 2 × D.',
      '**Max under D, or dismasted:** no helm. With a sail standing: up to 2 points a turn away from the wind, on the spot.',
      '**Lying a-hull:** without way, at the end of the turn she swings 1 point towards beam-on (dead before the wind: random side).'),
  ];
}

export function speedSection(ctx) {
  const header = ['', 'QR', 'Ru', 'RN', 'B', 'D'];
  return section('Speed charts (mm, fighting sail)',
    block('By analogy',
      'Large frigate, razee: 4th rates (American: own chart). Hemena: 5th and 6th. Turuma: sloops. Udema: brigs. Pattamar, gunyawl: schooners.'),
    SPEED_CHARTS.map((chart) => block(chart.title, table(header,
      chart.rows.map((row, i) => [WINDS[i].replace(' breeze', ''), ...row.map(ctx.speed)])))));
}
