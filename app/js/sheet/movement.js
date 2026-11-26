import { MAX_ARC_POINTS, MINIMUM_RADII, RADIUS_LADDER, SPEED_CHARTS, WINDS, arcLength } from '../../../shared/tables.js';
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
      `**Max** = lower of chart × sails left ÷ total and 2 × last move${usesArcs ? '' : '; then minus turns'}.`,
      '**Min** = ½ last move.',
      usesArcs
        ? '{D.2.5} **Turns:** along an arc, see Turning arcs.'
        : `**Turns:** ${turnCost} per point. At most 2 turns, within turning points. Pivot at the stern.`,
      'Turn 1: 0 to chart max. From rest: up to ½ chart max.',
      '**Full sail:** × 2.5; sail hits doubled; change takes 2 turns (inexp. 4). Not after losing a full mast.'),
    when(usesArcs, ...turningArcBlocks(ctx)),
    block('Tacking',
      usesArcs
        ? '{D.2.5} Beat one turn first (6–7 points; fore-and-aft 5), arc into the drifting sector, turn in place through the wind; cannot abandon.'
        : 'Beat one turn first (6–7 points; fore-and-aft 5), then turn max points into the wind each turn; cannot abandon.',
      'Through the wind: move up to ½ beating speed.',
      '**Not** with a mast section, rudder or wheel lost, or in Light breeze or less. Wearing is free.',
      '**In irons:** decelerate fully; next turn must turn away from the wind.',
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
    return '{D.2.5} 5 segments of move ÷ 5, largest first. Each: turn one way, then straight. Arc within the segment; if 1 point does not fit, it carries over.';
  }
  if (alwaysPhased) {
    return '{D.6.9} 5 segments of move ÷ 5 (after turn penalty), largest first. Turns at the end of a segment; at most 2.';
  }
  return '5 segments. No turn: move ÷ 5. Turn in 1: ÷ 4. In 2 (max): ÷ 3. No forward move in a turn segment.';
}

function turningArcBlocks(ctx) {
  const radii = RADIUS_LADDER.map(ctx.distance);
  const pointRows = Array.from({ length: MAX_ARC_POINTS }, (_, i) =>
    [i + 1, ...radii.map((radius) => arcLength(i + 1, radius))]);
  return [
    block('Turning arcs {D.2.5}',
      'Minimum radius (mm) by total move and agility (undamaged turning points):',
      table(['Move up to', '3–4', '5–6', '7–8', '9–10'],
        MINIMUM_RADII.map((row) => row.map(ctx.distance))),
      'Faster: last row. **+1 step each:** wheel gone, rudder gone, fouled mast, turning towards the wind (wearing: only after the stern passes it).',
      `Steps: ${radii.join(', ')}. Past the last: straight only.`,
      'Larger radius always allowed. Arc length counts as movement. No cap on points or turns. Rear base corner inside the turn follows the arc.',
      when(ctx.has('M'), 'Crew shortage scales agility (below 3: column 3–4).')),
    block('Arc length by points and radius (mm) {D.2.5}', table(['', ...radii], pointRows)),
    block('Drifting turns {D.2.5}',
      'Turns in place about its centre: agility per turn (rudder ½, wheel −25%, fouled mast ½).',
      '**Phased:** drift and points split over 5, largest first. Entering: rest of segment lost, then drift. Leaving: next segment up to (½ beating) ÷ 5.',
      '**Unphased:** entering ends the move, drift next turn. Leaving: drift this turn, then up to ½ beating.'),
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
