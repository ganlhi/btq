const SCALE_1_700 = 1200 / 700;
const SHORT_TURN_SPEED_DIVISOR = 3;
const SHORT_TURN_NBCF_FACTOR = 3;

/** What the sheet builders need: the applied rules, the nations in play, and unit conversions. */
export function createContext(rules, nations) {
  const has = (id) => rules.has(id);
  const scale = has('A.2') ? SCALE_1_700 : 1;
  const speedDivisor = has('P.5') ? SHORT_TURN_SPEED_DIVISOR : 1;
  return {
    has,
    nations,
    plays: (nationId) => nations.some((nation) => nation.id === nationId),
    distance: Object.assign((value) => Math.round(value * scale), { exact: (value) => value * scale }),
    speed: (value) => Math.round((value * scale) / speedDivisor),
    nbcf: (factor) => factor * (has('P.5') ? SHORT_TURN_NBCF_FACTOR : 1),
  };
}
