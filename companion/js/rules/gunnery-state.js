// The Battle Log fields kept for gunnery, the damage check and repairs, on top of those of game.js.

import { SIDES } from './ship-stats.js';
import { BALL } from './gunnery-tables.js';

const forEachSide = (value) => Object.fromEntries(SIDES.map((side) => [side, value]));

export function initialGunneryState() {
  return {
    pendingDamage: [],
    readyToFireTick: forEachSide(0),
    lastFiredTurn: forEachSide(0),
    hasFiredBroadside: false,
    loadedShot: forEachSide(BALL),
    shotChangedTurn: forEachSide(0),
    shotsFired: { dismantling: 0, grape: 0, canister: 0 },
    doubleShotStreak: 0,
    lastDoubleShotTurn: 0,
    foulingStreak: forEachSide(0),
    crewCasualties: 0,
    mastSectionsLost: [],
    wreckage: [],
    juryRiggedMasts: [],
    tasks: [],
    waterlineHits: 0,
    sinksOnTurn: null,
  };
}

/**
 * Damage waiting for the target's damage check. `side` is the side of the target that was hit; `sail` lists
 * sail damage by the shot that caused it (null when it was not gunfire), which Z.3.2 needs.
 */
export function damagePacket({
  from = null, side = null, hull = 0, sail = [], crew = 0, casualties = 0, rake = null, isWaterlineHit = false,
}) {
  return { from, side, hull, sail, crew, casualties, rake, isWaterlineHit };
}
