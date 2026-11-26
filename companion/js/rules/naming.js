// Names proposed for a new game and its sides, made from the chosen ships.

const NAMED_SHIPS_PER_SIDE = 2;

const inWords = (names) => (names.length <= 1
  ? names.join('')
  : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

function shipsOfSide(shipNames) {
  if (shipNames.length <= NAMED_SHIPS_PER_SIDE) return inWords(shipNames);
  return `${shipNames[0]} and ${shipNames.length - 1} others`;
}

/** "Phoebe vs Gloire and Bellone". `shipNamesBySide` holds one list of ship names per side. */
export const gameNameFromShips = (shipNamesBySide) => shipNamesBySide.map(shipsOfSide).join(' vs ');

/**
 * Each side is named after the nations of its ships: "France", "France and Spain", or "Side 2" while
 * it has no ship. Sides that would share a name are numbered: "France 1", "France 2".
 * `nationNamesBySide` holds one list per side, one nation name per ship.
 */
export function sideNamesFromNations(nationNamesBySide) {
  const names = nationNamesBySide.map((nations, index) => inWords([...new Set(nations)]) || `Side ${index + 1}`);
  return names.map((name, index) => (names.indexOf(name) === names.lastIndexOf(name) ? name : `${name} ${index + 1}`));
}
