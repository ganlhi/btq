// Surrender Points deducted before the battle from the PVN ratio (rules/core/surrender.md H.1.5, H.1.6;
// rules/house-rules/surrender.md Z.12). Each table row is [minimum ratio, points lost], highest first.

export const STARTING_SURRENDER_POINTS = 10;

const SINGLE_SHIP = [[7, 10], [6, 9], [5, 8], [4, 7], [3, 6], [2, 5], [1.5, 4], [1.1, 3]];
const UNSUPPORTED_SHIP = [[7, 6], [3, 5], [2, 2]];
const WEAKER_SIDE = [[5, 5], [4, 4], [3, 3], [2, 2]];

const pointsLost = (table, ratio) => table.find(([minimum]) => ratio >= minimum)?.[1] ?? 0;
const total = (ships) => ships.reduce((sum, ship) => sum + ship.pvn, 0);

/**
 * Deductions for a two-sided action. `sides` is two lists of { id, pvn }.
 * Returns one { id, lost, rule, ratio } per penalised ship. A side worth nothing is never penalised:
 * its ratio cannot be computed.
 */
export function preBattleDeductions(sides, usesSideTotals) {
  const [first, second] = sides;
  return [...deductionsFor(first, second, usesSideTotals), ...deductionsFor(second, first, usesSideTotals)];
}

function deductionsFor(own, enemy, usesSideTotals) {
  const ownTotal = total(own);
  if (ownTotal === 0 || own.length === 0 || enemy.length === 0) return [];
  const ratio = total(enemy) / ownTotal;
  const penalise = (table, rule) => {
    const lost = pointsLost(table, ratio);
    return lost === 0 ? [] : own.map((ship) => ({ id: ship.id, lost, rule, ratio }));
  };

  if (own.length === 1 && enemy.length === 1) return penalise(SINGLE_SHIP, 'H.1.5');
  if (usesSideTotals) return penalise(WEAKER_SIDE, 'Z.12.2');
  if (own.length === 1) return penalise(UNSUPPORTED_SHIP, 'H.1.6');
  return [];
}
