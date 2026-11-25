import { boardingSection } from './boarding.js';
import { createContext } from './context.js';
import { crewSection } from './crew.js';
import { damageSection, fireSection, surrenderSection } from './damage.js';
import { gunnerySection } from './gunnery.js';
import { movementSection, speedSection, windSection } from './movement.js';
import { shipSection, turnSection } from './ship.js';
import { situationSection } from './situations.js';

const SECTION_BUILDERS = [
  turnSection, shipSection, windSection, movementSection, gunnerySection, damageSection,
  surrenderSection, fireSection, boardingSection, crewSection, situationSection, speedSection,
];

/** The sheet's sections for these rules and nations, leaving out empty ones. */
export function buildSheet(rules, nations) {
  const ctx = createContext(rules, nations);
  return SECTION_BUILDERS.map((build) => build(ctx)).filter((section) => section.blocks.length > 0);
}
