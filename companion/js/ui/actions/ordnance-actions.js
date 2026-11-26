// Action sheets for land guns, howitzers and mortars (F.7, F.8, Q). A battery is not a unit of the game:
// each sheet is opened on the ship fired on and asks for the battery. See ../action-screen.js.

import { NATIONS } from '../../../../shared/nations.js';
import { QUALITY_LADDER } from '../../rules/boarding-tables.js';
import { AIM_HIGH, AIM_LOW, BALL, BOW_RAKE, STERN_RAKE } from '../../rules/gunnery-tables.js';
import {
  MORTAR_CALIBRES, MORTAR_MAX_RANGE_CM, MORTAR_MIN_RANGE_CM, MORTAR_ROUNDS, ON_ANCHORED_SHIP, ON_LAND,
  SPECIAL_ORDNANCE, howitzerFireProblem, howitzerFireRollsNeeded, landGunCalibres, landGunFireProblem,
  landGunFireRollsNeeded, mortarHitRollsNeeded, mortarShotProblem, mortarShotRollsNeeded, resolveHowitzerFire,
  resolveLandGunFire, resolveMortarHit, resolveMortarShot,
} from '../../rules/special-ordnance.js';
import { shotOptions } from '../batteries.js';

const GROUP = 'Land guns and mortars';
const CREW_QUALITY_RULE = 'Z.1';
const DEFAULT_QUALITY = 'experienced';
const SERVICE_SEPARATOR = '|';
const TARGET_SIDES = [['port', 'Port'], ['starboard', 'Starboard'], ['bow', 'Bow'], ['stern', 'Stern']];
const AIM_OPTIONS = [[AIM_LOW, 'Low'], [AIM_HIGH, 'High']];
const RAKE_OPTIONS = [[null, 'No rake'], [BOW_RAKE, 'Bow rake'], [STERN_RAKE, 'Stern rake']];
const PLATFORMS = [[ON_LAND, 'On land'], [ON_ANCHORED_SHIP, 'Anchored ship']];
const QUALITY_OPTIONS = QUALITY_LADDER.map((quality) => [quality, quality]);
const SERVICE_OPTIONS = NATIONS.flatMap((nation) => nation.napoleonic.map(
  ([service]) => [`${nation.id}${SERVICE_SEPARATOR}${service}`, `${nation.name}: ${service}`]));

const usesSpecialOrdnance = ({ rules }) => rules.has(SPECIAL_ORDNANCE);

/** The gunners are most often those of the other side: the service of the first enemy ship. */
function enemyService({ game, ship }) {
  const enemy = game.ships.find((other) => other.side !== ship.side);
  return enemy ? `${enemy.nation}${SERVICE_SEPARATOR}${enemy.service}` : SERVICE_OPTIONS[0][0];
}

const gunCount = (label) => ({ name: 'guns', kind: 'number', label, initial: 0, isRequired: true });
const gunners = { name: 'service', kind: 'select', label: 'Gunners', options: () => SERVICE_OPTIONS, initial: enemyService };
const aim = { name: 'aim', kind: 'choice', label: 'Aim', options: AIM_OPTIONS };
const range = { name: 'rangeCm', kind: 'number', label: 'Range, cm', initial: 0, isRequired: true };
const targetSide = { name: 'targetSide', kind: 'select', label: 'Side of the ship hit', options: () => TARGET_SIDES };
const mortarCalibre = {
  name: 'calibre', kind: 'select', label: 'Mortar', options: () => MORTAR_CALIBRES.map((calibre) => [calibre, calibre]),
};

function batteryOf(form) {
  const [nation, service] = form.service.split(SERVICE_SEPARATOR);
  return { guns: form.guns, pounds: form.pounds, nation, service, quality: form.quality };
}

/** An action whose rules module exports a problem, the rolls needed and a resolver for one input. */
function resolvedBy({ input, problem, rollsNeeded, resolve }) {
  return {
    blockedReason: (context, form) => problem(input(context, form)),
    prepare: (context, form) => {
      const built = input(context, form);
      return { rollsNeeded: (rolls) => rollsNeeded(built, rolls), resolve: (rolls) => resolve(built, rolls) };
    },
  };
}

export const ORDNANCE_ACTIONS = [
  {
    id: 'land-gun-fire', group: GROUP, title: 'Fired on by land guns', rule: 'F.7.2',
    isOffered: usesSpecialOrdnance,
    note: () => 'A battery fires every other phase, twice a turn at most, within four points either side of '
      + 'the perpendicular to its face (F.7.2, F.7.4): the app does not keep count.',
    fields: [
      gunCount('Guns firing'),
      {
        name: 'pounds', kind: 'select', label: 'Calibre',
        options: ({ rules }) => landGunCalibres(rules).map((pounds) => [pounds, `${pounds}#`]),
      },
      gunners,
      {
        name: 'quality', kind: 'select', label: 'Gun crews', options: () => QUALITY_OPTIONS, initial: DEFAULT_QUALITY,
        isShown: ({ rules }) => rules.has(CREW_QUALITY_RULE),
      },
      aim,
      { name: 'shot', kind: 'select', label: 'Shot', options: () => shotOptions, initial: BALL },
      range,
      targetSide,
      { name: 'rake', kind: 'select', label: 'Rake', options: () => RAKE_OPTIONS },
    ],
    ...resolvedBy({
      input: ({ rules, time, table, ship, state }, form) => ({
        rules, time, wind: table.wind, target: ship, targetState: state, battery: batteryOf(form),
        aim: form.aim, shot: form.shot, rangeCm: form.rangeCm, targetSide: form.targetSide, rake: form.rake,
      }),
      problem: landGunFireProblem, rollsNeeded: landGunFireRollsNeeded, resolve: resolveLandGunFire,
    }),
  },
  {
    id: 'howitzer-fire', group: GROUP, title: 'Fired on by howitzers', rule: 'F.8',
    isOffered: usesSpecialOrdnance,
    note: () => 'Howitzers fire from land or from an anchored ship, at the rate of cannon. '
      + 'Every hit may start a fire (L.1.2).',
    fields: [
      gunCount('Howitzers firing'),
      { name: 'pounds', kind: 'number', label: 'Calibre, pounds', initial: 0, isRequired: true },
      gunners,
      { name: 'platform', kind: 'choice', label: 'Mounted', options: PLATFORMS },
      aim,
      range,
      targetSide,
    ],
    ...resolvedBy({
      input: ({ rules, ship, state }, form) => ({
        rules, target: ship, targetState: state, battery: batteryOf(form), platform: form.platform,
        aim: form.aim, rangeCm: form.rangeCm, targetSide: form.targetSide,
      }),
      problem: howitzerFireProblem, rollsNeeded: howitzerFireRollsNeeded, resolve: resolveHowitzerFire,
    }),
  },
  {
    id: 'mortar-shot', group: GROUP, title: 'Fired on by a mortar', rule: 'Q.2',
    isOffered: usesSpecialOrdnance,
    note: () => `One shell, aimed at the centre of this ship, from ${MORTAR_MIN_RANGE_CM} to ${MORTAR_MAX_RANGE_CM} cm. `
      + `A mortar fires from land or from an anchored ship, once in 3 turns, and has ${MORTAR_ROUNDS} rounds: `
      + 'copy its count and its last turn of fire from its previous shot in the log.',
    fields: [
      mortarCalibre,
      range,
      { name: 'roundsFired', kind: 'number', label: 'Rounds it has fired before', initial: 0 },
      { name: 'lastFiredTurn', kind: 'number', label: 'Turn of its previous shot', initial: 0 },
    ],
    ...resolvedBy({
      input: ({ rules, time, ship, state }, form) => ({
        ship, state, rules, time, calibre: form.calibre, rangeCm: form.rangeCm,
        roundsFired: form.roundsFired, lastFiredTurn: form.lastFiredTurn,
      }),
      problem: mortarShotProblem, rollsNeeded: mortarShotRollsNeeded, resolve: resolveMortarShot,
    }),
  },
  {
    id: 'mortar-hit', group: GROUP, title: 'Hit by a scattered mortar shell', rule: 'Q.2',
    isOffered: usesSpecialOrdnance,
    note: () => 'A shell aimed elsewhere has landed on the base of this ship.',
    fields: [mortarCalibre],
    ...resolvedBy({
      input: ({ rules, ship, state }, form) => ({ ship, state, rules, calibre: form.calibre }),
      problem: () => null, rollsNeeded: mortarHitRollsNeeded, resolve: resolveMortarHit,
    }),
  },
];
