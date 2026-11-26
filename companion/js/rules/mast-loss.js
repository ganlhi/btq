// Sails and mast sections lost in a damage check (rules/core/sails-and-masts.md E.1.2, E.2; house rules
// sails-and-masts.md Z.2.2, Z.3.2, Z.3.3 and crew-casualties-and-assignment.md Z.2.4).

import { COMPASS_POINTS } from './compass.js';
import {
  ADJACENT_CASCADE_UP_TO, MAST_FALLS, MAST_SECTION_CHANCE, SURRENDER_POINTS_FOR_MAST, mastSectionChanceFor, mastToll,
} from './damage-tables.js';
import { killCrew, loseSail, loseSurrenderPoints, note, pickEvenly, sailName } from './damage-run.js';
import {
  adjacentMasts, isMastLost, mastCarrying, mastPlan, sailWeight, sectionsFrom, standingSails, standingSections,
} from './sail-plan.js';
import { CALM } from './wind.js';

const PERCENT_DIE = 100;
const WIND_ASTERN = COMPASS_POINTS.length / 2;

/** `sailDamage` is the list of { shot, damage } received in this check, in the order it was inflicted. */
export function loseSailsToSailDamage(run, sailDamage) {
  const { svn } = run.stats;
  const lostBefore = Math.floor(run.state.sailDamage / svn);
  const lostSoFar = Math.floor(run.draft.sailDamage / svn);
  const owed = lostSoFar - lostBefore;
  if (owed === 0) return;
  note(run, `sails lost = sail damage ${run.draft.sailDamage} ÷ SVN ${svn} = ${lostSoFar}, ${owed} of them new`, 'G.1.4');
  for (let loss = 1; loss <= owed; loss += 1) {
    const threshold = (lostBefore + loss) * svn;
    loseASail(run, loss, shotReaching(sailDamage, threshold - run.state.sailDamage));
  }
}

/** The shot whose damage brought the sail damage of this check up to `points`. */
function shotReaching(sailDamage, points) {
  let received = 0;
  return sailDamage.find(({ damage }) => {
    received += damage;
    return received >= points;
  }).shot;
}

function loseASail(run, loss, shot) {
  const standing = standingSails(run.ship, run.draft);
  if (standing.length === 0) {
    note(run, `sail loss ${loss}: no sail left to lose`, 'G.1.4');
    return;
  }
  const sail = run.rules.has('Z.3.3') ? rollWeightedSail(run, loss, standing) : rollSail(run, loss, standing);
  if (sail === undefined) return;
  loseSail(run, sail, `sail loss ${loss}`, 'E.1.2');
  rollMastSection(run, loss, sail, shot);
}

/** Evenly among the sails still standing (gap Q5). */
function rollSail(run, loss, standing) {
  const options = standing.map((sail) => ({ value: sail, name: sailName(run, sail) }));
  return pickEvenly(run, options, { key: `sail:${loss}`, label: `Sail lost (${loss})` });
}

/** Z.3.3: each standing sail is listed as many times as its weight; the d100 wraps round the list. */
function rollWeightedSail(run, loss, standing) {
  if (standing.length === 1) return standing[0];
  const list = standing.flatMap((sail) => Array(sailWeight(sailName(run, sail))).fill(sail));
  const roll = run.dice.roll({
    key: `sail:${loss}`, label: `Sail lost (${loss}), weighted list of ${list.length}`, die: PERCENT_DIE,
  });
  if (roll === undefined) return undefined;
  const entry = ((roll - 1) % list.length) + 1;
  note(run, `sail loss ${loss}: roll ${roll} is entry ${entry} of ${list.length}`, 'Z.3.3');
  return list[entry - 1];
}

function rollMastSection(run, loss, sail, shot) {
  const [chance, rule] = run.rules.has('Z.3.2')
    ? [mastSectionChanceFor(shot), 'Z.3.2']
    : [MAST_SECTION_CHANCE, 'E.2.1'];
  const name = sailName(run, sail);
  if (chance === 0) {
    note(run, `${name}: ${shot} shot cannot bring down a mast section`, rule);
    return;
  }
  const roll = run.dice.roll({
    key: `mast:${loss}`, label: `Mast section of the ${name} lost on 1–${chance}`, die: PERCENT_DIE, byOpponent: true,
  });
  if (roll === undefined) return;
  if (roll > chance) {
    note(run, `${name}: mast roll ${roll} is over ${chance}, the mast section stands`, rule);
    return;
  }
  note(run, `${name}: mast roll ${roll} is within ${chance}, the mast section is lost`, rule);
  destroySection(run, sail);
  if (run.rules.has('Z.2.2')) rollAdjacentCascade(run, loss, sail);
}

/** Brings down the mast section of `sail` and every section above it, with their sails (E.2.1). */
export function destroySection(run, sail) {
  const plan = mastPlan(run.ship.sails);
  const mast = plan && mastCarrying(plan, sail);
  const falling = (mast ? sectionsFrom(mast, sail) : [sail])
    .filter((section) => !run.draft.mastSectionsLost.includes(section));
  for (const section of falling) {
    run.draft.mastSectionsLost.push(section);
    run.report.mastSectionsLost.push(section);
    if (!run.draft.sailsLost.includes(section)) loseSail(run, section, 'falls with the mast section', 'E.2.1');
    if (run.rules.has('Z.2.4')) rollMastToll(run, section);
  }
  if (!plan) note(run, 'no mast diagram for this sail plan: apply the loss of a whole mast by hand', 'E.2.4');
  if (mast?.isMast && falling.length > 0 && isMastLost(mast, run.draft.mastSectionsLost)) loseWholeMast(run, mast);
}

function rollMastToll(run, section) {
  const { divisor, cap } = mastToll(run.ship.className);
  const name = sailName(run, section);
  const roll = run.dice.roll({
    key: `mastCrew:${section}`, label: `Crew killed by the falling ${name} section`, die: PERCENT_DIE,
  });
  if (roll === undefined) return;
  const killed = Math.min(cap, Math.ceil(roll / divisor));
  killCrew(run, killed, `${name} section falls, roll ${roll} ÷ ${divisor} rounded up, at most ${cap}`, 'Z.2.4');
}

function loseWholeMast(run, mast) {
  run.report.mastsLost.push(mast.name);
  loseSurrenderPoints(run, SURRENDER_POINTS_FOR_MAST, `the ${mast.name} is lost`, 'H.1.8');
  const fell = fallOf(run, mast);
  if (fell === undefined) return;
  run.draft.wreckage.push({ mast: mast.name, fell });
  note(run, `the ${mast.name} falls to ${fell} and fouls the ship until cut free`, 'E.2.4');
}

/** To leeward; with the wind dead ahead or astern, or none, a d6 decides (E.2.4). */
function fallOf(run, mast) {
  const leeward = leewardSide(run.wind, run.draft.heading);
  if (leeward) return leeward;
  const roll = run.dice.roll({
    key: `mastFall:${mast.name}`,
    label: `Where the ${mast.name} falls: 1–2 port, 3–4 starboard, 5–6 along the centre line`,
    die: MAST_FALLS.length,
  });
  return roll === undefined ? undefined : MAST_FALLS[roll - 1];
}

function leewardSide(wind, heading) {
  if (wind.strength === CALM) return null;
  const windClockwiseOffBow = (wind.from - heading + COMPASS_POINTS.length) % COMPASS_POINTS.length;
  if (windClockwiseOffBow % WIND_ASTERN === 0) return null;
  return windClockwiseOffBow < WIND_ASTERN ? 'port' : 'starboard';
}

/** Z.2.2: one section of a neighbouring mast may come down too; that fall cascades no further. */
function rollAdjacentCascade(run, loss, sail) {
  const plan = mastPlan(run.ship.sails);
  if (!plan) return;
  const neighbours = adjacentMasts(plan, mastCarrying(plan, sail))
    .filter((mast) => !isMastLost(mast, run.draft.mastSectionsLost));
  if (neighbours.length === 0) return;
  const roll = run.dice.roll({
    key: `cascade:${loss}`,
    label: `Falling rigging snags an adjacent mast on 1–${ADJACENT_CASCADE_UP_TO}`,
    die: PERCENT_DIE,
  });
  if (roll === undefined) return;
  if (roll > ADJACENT_CASCADE_UP_TO) {
    note(run, `cascade roll ${roll}: no adjacent mast is snagged`, 'Z.2.2');
    return;
  }
  const mast = pickEvenly(
    run,
    neighbours.map((neighbour) => ({ value: neighbour, name: neighbour.name })),
    { key: `cascadeMast:${loss}`, label: 'Mast snagged' },
  );
  if (mast === undefined) return;
  const section = pickEvenly(
    run,
    standingSections(mast, run.draft.mastSectionsLost).map((entry) => ({ value: entry, name: sailName(run, entry) })),
    { key: `cascadeSection:${loss}`, label: `Section of the ${mast.name} brought down` },
  );
  if (section === undefined) return;
  note(run, `cascade roll ${roll}: the ${mast.name} is snagged at the ${sailName(run, section)} section`, 'Z.2.2');
  destroySection(run, section);
}
