// The damage check (rules/core/damage.md G.1, H.1.9, P.8; rules/core/surrender.md H.1.8; house rule
// rules/house-rules/raking.md Z.6.3–Z.6.4). It consumes the ship's pendingDamage packets.
// In a fleet engagement no gun is lost on its own: the hull loss lowers the fire instead (P.9).
//
// input: { rules, time, wind, ship, state }
// Rolls, in the order they come up ("n" counts from 1 within this check):
//   gunSide:n, gunType:n, gunCrew:n:1|2          each gun lost to hull damage
//   sail:n, mast:n, cascade:n, cascadeMast:n, cascadeSection:n, mastCrew:<sail index>, mastFall:<mast>
//   special:n                                    each Surrender Point lost to hull damage
//   sternCritical:n[:reroll1–3|:pick], rakeGunSide:n:1|2, rakeGunType:n:1|2, bowCritical:n   each rake (Z.6)
//   sinking:1, sinking:2

import { currentQuality, loseOfficer } from './boarding-state.js';
import { damageCasualties } from './crew-losses.js';
import { loseSurrenderPoints, note, pickByWeight, pickEvenly, startRun } from './damage-run.js';
import {
  BOW_RAKE_CRITICAL_UP_TO, FIRE, GUNS, OFFICER, RUDDER, SINKING_DICE, SINKING_HULL_PCT, STERN_RAKE_EFFECTS,
  STERN_RAKE_GUNS_DISMOUNTED, STERN_RAKE_REROLLS, SURRENDER_POINTS_FOR_RUDDER, SURRENDER_POINTS_FOR_WHEEL, WHEEL,
  specialDamage, sternRakeCritical,
} from './damage-tables.js';
import { withNewFire } from './fire.js';
import { STATUSES } from './statuses.js';
import { knockOutGun, loseGunsToHullDamage, sidesWithGuns, standingGuns } from './gun-loss.js';
import { BOW_RAKE, FLEET_RULE, STERN_RAKE } from './gunnery-tables.js';
import { destroySection, loseSailsToSailDamage } from './mast-loss.js';
import { SIDES } from './ship-stats.js';

const ACTIVE = STATUSES[0];
const PERCENT = 100;
const HULL_PCT_PER_SURRENDER_POINT = 5;
const BROADSIDES = ['port', 'starboard'];
const STERN = 'stern';
const FORWARD_SAIL = 0;

const EFFECT_NAMES = {
  [FIRE]: 'a fire starts',
  [RUDDER]: 'rudder shot away',
  [WHEEL]: 'wheel shot away',
  [OFFICER]: 'officer killed',
  [GUNS]: `${STERN_RAKE_GUNS_DISMOUNTED} guns dismounted`,
};

export const damageCheckRollsNeeded = (input, rolls = {}) => check(input, rolls).needed;

/**
 * Returns { working, changes, summary, complete } and the report: gunsLost [{ side, group, label }],
 * sailsLost and mastSectionsLost (sail indexes), mastsLost (names), effects (special damage and criticals),
 * crewKilled, casualties, surrenderPointsLost, startsFire, mustStrike, isSinking.
 */
export function resolveDamageCheck(input, rolls = {}) {
  const { needed, ...result } = check(input, rolls);
  return { ...result, complete: needed.length === 0 };
}

function check(input, rolls) {
  const run = startRun(input, rolls);
  const packets = input.state.pendingDamage;

  addDamagePoints(run, packets);
  const pointsLostToHull = loseSurrenderPointsToHull(run);
  if (tracksGuns(run)) loseGunsToHullDamage(run, hullBySide(packets));
  loseSailsToSailDamage(run, packets.flatMap((packet) => packet.sail));
  rollSpecialDamage(run, pointsLostToHull);
  rollRakeCriticals(run, packets);
  const { casualties } = countCasualties(run);
  checkSinking(run);
  const mustStrike = checkSurrender(run);
  run.draft.pendingDamage = [];

  const report = {
    ...run.report,
    casualties,
    surrenderPointsLost: input.state.surrenderPoints - run.draft.surrenderPoints,
    mustStrike,
    isSinking: run.draft.sinksOnTurn !== null,
  };
  return {
    needed: run.dice.needed,
    working: run.working,
    changes: { [input.ship.id]: changedFields(input.state, run.draft) },
    summary: summaryOf(input.ship, report),
    ...report,
  };
}

const tracksGuns = (run) => !run.rules.has(FLEET_RULE);

const sumOf = (packets, field) => packets.reduce((sum, packet) => sum + packet[field], 0);

function addDamagePoints(run, packets) {
  const received = {
    hullDamage: sumOf(packets, 'hull'),
    sailDamage: packets.flatMap((packet) => packet.sail).reduce((sum, { damage }) => sum + damage, 0),
    crewDamage: sumOf(packets, 'crew'),
  };
  for (const [field, points] of Object.entries(received)) {
    if (points > 0) {
      const column = field.replace('Damage', '');
      note(run, `${column} damage ${run.draft[field]} + ${points} = ${run.draft[field] + points}`, 'G.0');
      run.draft[field] += points;
    }
  }
  const rakeCasualties = sumOf(packets, 'casualties');
  if (rakeCasualties > 0) {
    run.draft.crewCasualties += rakeCasualties;
    note(run, `${rakeCasualties} crew casualties from raking fire`, 'Z.6.2');
  }
  run.draft.waterlineHits += packets.filter((packet) => packet.isWaterlineHit).length;
}

function hullBySide(packets) {
  const bySide = Object.fromEntries(SIDES.map((side) => [side, 0]));
  packets.filter((packet) => packet.side).forEach((packet) => { bySide[packet.side] += packet.hull; });
  return bySide;
}

/** G.1.1: one Surrender Point for every complete 5% of the HVN in hull damage. Returns the points newly lost. */
function loseSurrenderPointsToHull(run) {
  const { hvn } = run.stats;
  const stepsAt = (hullDamage) => Math.floor((hullDamage * PERCENT) / (hvn * HULL_PCT_PER_SURRENDER_POINT));
  const steps = stepsAt(run.draft.hullDamage);
  const lost = steps - stepsAt(run.state.hullDamage);
  const pct = Math.floor((run.draft.hullDamage * PERCENT) / hvn);
  const { hullDamage } = run.draft;
  note(run, `hull damage ${hullDamage} ÷ HVN ${hvn} = ${pct}%: ${steps} complete steps of 5%, ${lost} new`, 'G.1.1');
  if (lost > 0) loseSurrenderPoints(run, lost, 'hull damage', 'G.1.1');
  return lost;
}

// ---- Special damage (H.1.9) and rake criticals (Z.6) ----

function rollSpecialDamage(run, count) {
  const fireRow = run.rules.has('H.1.9') ? '1 fire, ' : '';
  for (let point = 1; point <= count; point += 1) {
    const roll = run.dice.roll({
      key: `special:${point}`,
      label: `Special damage ${point}: ${fireRow}2–3 rudder, 4–5 wheel`,
      die: PERCENT,
      byOpponent: true,
    });
    if (roll !== undefined) applySpecialDamage(run, roll);
  }
}

function applySpecialDamage(run, roll) {
  const rolled = specialDamage(roll);
  const effect = rolled === FIRE && !run.rules.has('H.1.9') ? null : rolled;
  if (effect) EFFECTS[effect](run, `special damage roll ${roll}`, 'H.1.9');
  else note(run, `special damage roll ${roll}: no special damage`, 'H.1.9');
}

function rollRakeCriticals(run, packets) {
  if (!run.rules.has('Z.6')) return;
  const rakes = packets.map((packet) => packet.rake).filter(Boolean);
  rakes.forEach((rake, index) => {
    if (rake === STERN_RAKE) rollSternRakeCritical(run, index + 1);
    if (rake === BOW_RAKE) rollBowRakeCritical(run, index + 1);
  });
}

/** Z.6.3: an effect that cannot apply is re-rolled up to three times, then picked among those that can. */
function rollSternRakeCritical(run, rake) {
  const cause = (roll) => `stern-rake critical roll ${roll}`;
  for (let attempt = 0; attempt <= STERN_RAKE_REROLLS; attempt += 1) {
    const roll = run.dice.roll({
      key: `sternCritical:${rake}${attempt > 0 ? `:reroll${attempt}` : ''}`,
      label: `Stern-rake critical ${rake}${attempt > 0 ? `, re-roll ${attempt}` : ''}`,
      die: PERCENT,
    });
    if (roll === undefined) return;
    const effect = sternRakeCritical(roll);
    if (!effect) {
      note(run, `${cause(roll)}: no catastrophic effect`, 'Z.6.3');
      return;
    }
    if (canApply(run, effect)) {
      EFFECTS[effect](run, cause(roll), 'Z.6.3', rake);
      return;
    }
    note(run, `${cause(roll)}: ${EFFECT_NAMES[effect]} cannot apply`, 'Z.6.3');
  }
  const applicable = STERN_RAKE_EFFECTS.filter((effect) => canApply(run, effect));
  if (applicable.length === 0) {
    note(run, `stern-rake critical ${rake}: no effect can apply`, 'Z.6.3');
    return;
  }
  const effect = pickEvenly(
    run,
    applicable.map((entry) => ({ value: entry, name: EFFECT_NAMES[entry] })),
    { key: `sternCritical:${rake}:pick`, label: `Stern-rake critical ${rake}, effect picked at random` },
  );
  if (effect !== undefined) EFFECTS[effect](run, `stern-rake critical ${rake}, picked at random`, 'Z.6.3', rake);
}

function canApply(run, effect) {
  if (effect === RUDDER) return !run.draft.rudderLost;
  if (effect === WHEEL) return !run.draft.wheelLost;
  if (effect === OFFICER) return hasATierToLose(run);
  return tracksGuns(run) && sidesWithGuns(run).length > 0;
}

/** Tried on a copy of the draft: the lowest tier depends on the rules in use (Z.1.3). */
function hasATierToLose({ ship, draft, time, rules }) {
  const trial = { ship, state: { ...draft } };
  loseOfficer(trial, time.turn, rules);
  return currentQuality(ship, trial.state, time.turn, rules) !== currentQuality(ship, draft, time.turn, rules);
}

/** Z.6.4: on 1–3 the bowsprit goes, and the jib with it. */
function rollBowRakeCritical(run, rake) {
  const roll = run.dice.roll({
    key: `bowCritical:${rake}`,
    label: `Bow-rake critical ${rake}: bowsprit on 1–${BOW_RAKE_CRITICAL_UP_TO}`,
    die: PERCENT,
  });
  if (roll === undefined) return;
  const isHit = roll <= BOW_RAKE_CRITICAL_UP_TO && !run.draft.mastSectionsLost.includes(FORWARD_SAIL);
  note(run, `bow-rake critical roll ${roll}: ${isHit ? 'the forward sail section is lost' : 'no effect'}`, 'Z.6.4');
  if (isHit) destroySection(run, FORWARD_SAIL);
}

const EFFECTS = {
  [FIRE]: startFire,
  [RUDDER]: loseRudder,
  [WHEEL]: loseWheel,
  [OFFICER]: killAnOfficer,
  [GUNS]: dismountRearGuns,
};

function startFire(run, cause, rule) {
  const before = run.draft.surrenderPoints;
  Object.assign(run.draft, withNewFire(run.draft, run.rules));
  run.report.startsFire = true;
  run.report.effects.push(FIRE);
  note(run, `${cause}: a fire starts, Surrender Points ${before} → ${run.draft.surrenderPoints}`, rule);
}

function loseRudder(run, cause, rule) {
  if (run.draft.rudderLost) {
    note(run, `${cause}: the rudder is already shot away`, rule);
    return;
  }
  run.draft.rudderLost = true;
  run.report.effects.push(RUDDER);
  loseSurrenderPoints(run, SURRENDER_POINTS_FOR_RUDDER, `${cause}, rudder shot away`, rule);
}

function loseWheel(run, cause, rule) {
  if (run.draft.wheelLost) {
    note(run, `${cause}: the wheel is already shot away`, rule);
    return;
  }
  run.draft.wheelLost = true;
  run.report.effects.push(WHEEL);
  loseSurrenderPoints(run, SURRENDER_POINTS_FOR_WHEEL, `${cause}, wheel shot away`, rule);
}

function killAnOfficer(run, cause, rule) {
  const { ship, draft, time, rules } = run;
  run.report.effects.push(OFFICER);
  note(run, `${cause}: ${loseOfficer({ ship, state: draft }, time.turn, rules)}`, rule);
}

/** Q22: stern chasers first, then a broadside picked 50/50; the type by the usual roll for that side. */
function dismountRearGuns(run, cause, rule, rake) {
  run.report.effects.push(GUNS);
  note(run, `${cause}: ${EFFECT_NAMES[GUNS]} in the rear arc`, rule);
  for (let gun = 1; gun <= STERN_RAKE_GUNS_DISMOUNTED; gun += 1) {
    const side = rearArcSide(run, `rakeGunSide:${rake}:${gun}`);
    if (side === undefined) return;
    knockOutGun(run, side, { key: `rakeGunType:${rake}:${gun}`, rule });
  }
}

function rearArcSide(run, key) {
  const standing = standingGuns(run);
  const hasGuns = (side) => standing[side].some((count) => count > 0);
  if (hasGuns(STERN)) return STERN;
  const broadsides = BROADSIDES.filter(hasGuns).map((side) => ({ value: side, name: side, weight: 1 }));
  if (broadsides.length === 0) return undefined;
  return pickByWeight(run, broadsides, { key, label: 'Broadside losing a gun to the stern rake' });
}

// ---- Crew, sinking, surrender ----

function countCasualties(run) {
  const losses = damageCasualties(run.ship, run.draft, run.rules);
  run.working.push(...losses.working);
  return losses;
}

/** P.8: from 80% of the HVN the ship sinks after as many turns as two d10 added together. */
function checkSinking(run) {
  const { draft, stats, time } = run;
  if (draft.hullDamage * PERCENT < stats.hvn * SINKING_HULL_PCT || draft.sinksOnTurn !== null) return;
  const rolls = SINKING_DICE.map((die, index) => run.dice.roll({
    key: `sinking:${index + 1}`,
    label: `Turns afloat, d10 ${index + 1} of ${SINKING_DICE.length} (a 0 counts as 10)`,
    die,
  }));
  if (rolls.includes(undefined)) return;
  const turnsAfloat = rolls.reduce((sum, roll) => sum + roll, 0);
  draft.sinksOnTurn = time.turn + turnsAfloat;
  note(
    run,
    `hull damage ${draft.hullDamage} is ${SINKING_HULL_PCT}% of the HVN or more: she sinks in ${rolls.join(' + ')}`
      + ` = ${turnsAfloat} turns, at the end of turn ${draft.sinksOnTurn}`,
    'P.8',
  );
}

function checkSurrender(run) {
  const mustStrike = run.draft.surrenderPoints === 0 && run.draft.status === ACTIVE;
  if (mustStrike) note(run, `no Surrender Point left: ${run.ship.name} must strike her colours`, 'G.1.6');
  return mustStrike;
}

function changedFields(before, after) {
  const isChanged = ([field, value]) => JSON.stringify(value) !== JSON.stringify(before[field]);
  return Object.fromEntries(Object.entries(after).filter(isChanged));
}

function summaryOf(ship, report) {
  const count = (items, noun) => (
    items.length > 0 ? [`${items.length} ${noun}${items.length > 1 ? 's' : ''} lost`] : []);
  const parts = [
    ...(report.surrenderPointsLost > 0 ? [`${report.surrenderPointsLost} SP lost`] : []),
    ...count(report.gunsLost, 'gun'),
    ...count(report.sailsLost, 'sail'),
    ...report.mastsLost.map((mast) => `${mast} lost`),
    ...report.effects.map((effect) => EFFECT_NAMES[effect]),
    ...(report.isSinking ? ['sinking'] : []),
    ...(report.mustStrike ? ['must strike'] : []),
  ];
  return `${ship.name} damage check: ${parts.join(', ') || 'no loss'}`;
}
