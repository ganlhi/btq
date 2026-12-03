// What a ship does in one phase of her order, as the words shown on the table and on her page.

const pointsTo = (points) => `${Math.abs(points)} ${Math.abs(points) === 1 ? 'point' : 'points'} to ${points < 0 ? 'port' : 'starboard'}`;

/** The arcs of a turn, as "G × 3", or "G × 2 + F × 1" when the letter changes on the way. */
export const arcsText = (runs) => runs.map((run) => `${run.letter} × ${run.points}`).join(' + ');

/** `order` is a locked or drafted order; one with a `helmPlan` turns at the start of the phase (D.2.5). */
export function phaseLine(order, phase) {
  const move = order.phaseMoves[phase - 1];
  if (!order.helmPlan) return `move ${move} mm${turnAfter(order, phase)}`;
  const { pivot, arc } = order.helmPlan[phase - 1];
  if (pivot) return `turn ${pointsTo(pivot)} on the spot, then move ${move} mm`;
  if (!arc) return `move ${move} mm`;
  const straight = `then ${Math.max(0, move - arc.ridden)} mm straight`;
  const on = `on arc ${arcsText(arc.runs)}`;
  if (arc.isStart && arc.isEnd) return `turn ${pointsTo(arc.points)} ${on} (${arc.mm} mm), ${straight}`;
  if (arc.isStart) return `start ${pointsTo(arc.points)} ${on}: ${arc.ridden} of ${arc.mm} mm`;
  if (!arc.isEnd) return `${arc.ridden} mm more ${on}`;
  return `${arc.ridden} mm more ${on}: ${pointsTo(arc.points)} gained, ${straight}`;
}

function turnAfter(order, phase) {
  const turn = order.turns.find((entry) => entry.phase === phase);
  return turn ? `, then turn ${pointsTo(turn.points)}` : '';
}
