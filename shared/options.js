// Every selectable rule. Ids are the wiki's rule ids; the sheet builders test them with ctx.has(id).
// `requires`: needs another rule on. `noEffectWith`: meaningless while that rule is on.
// `forbiddenWith`: the wiki forbids combining them.

export const CHOICES = [
  {
    title: 'Period',
    options: [
      { id: null, name: 'Napoleonic, 1788–1815' },
      { id: 'U', name: 'American Revolution, 1775–1783' },
    ],
  },
  {
    title: 'Gunnery',
    options: [
      { id: null, name: 'Ship to ship (standard)' },
      { id: 'P.9', name: 'Fleet engagement', hint: 'For more than 2–3 ships per side' },
    ],
  },
  {
    title: 'Game turn',
    options: [
      { id: null, name: '4½ minutes (standard)' },
      { id: 'P.5', name: '1½ minutes' },
    ],
  },
  {
    title: 'Distances',
    options: [
      { id: null, name: '1/1200, as printed' },
      { id: 'A.2', name: 'Converted to 1/700', hint: 'Distances × 1.714' },
    ],
  },
  {
    title: 'Speed lost per point turned',
    options: [
      { id: null, name: '15 mm (standard)' },
      { id: 'D.2.1', name: '5% of speed', noEffectWith: 'D.2.5' },
    ],
  },
  {
    title: 'Low fire going high',
    options: [
      { id: null, name: 'Not used' },
      { id: 'H.2', name: 'Standard optional rule (d6)' },
      { id: 'H.2.1', name: 'House rule (d100)' },
    ],
  },
];

export const TOGGLE_GROUPS = [
  {
    title: 'Situational chapters',
    situational: true,
    hint: 'Core rules that only some scenarios need.',
    options: [
      { id: 'J', name: 'Shallow water and anchoring' },
      { id: 'Q', name: 'Land guns, howitzers, mortars' },
      { id: 'N', name: 'Oars, kedging, towing, boats' },
      { id: 'L.3', name: 'Fireships and burning your own ship' },
      { id: 'P.6', name: 'Merchantmen and privateers' },
    ],
  },
  {
    title: 'Crew',
    options: [
      { id: 'M', name: 'Crew assignment', hint: 'Core optional rule (M.2–M.5, P.4)' },
      { id: 'P.4.1', name: 'Reduced sailing crew, HVN ÷ 30', requires: 'M' },
      { id: 'Z.9', name: 'Undermanning sliding scale', requires: 'M' },
      { id: 'Z.1', name: 'Crack and Untrained crews' },
      { id: 'B.3', name: 'Crew damage: 3 points = 1 casualty', appDefault: true },
      { id: 'B.2.2.1', name: 'Gun crew casualties', noEffectWith: 'P.9' },
      { id: 'Z.2.4', name: 'Falling-mast casualties', recommended: true },
    ],
  },
  {
    title: 'Movement',
    options: [
      { id: 'D.2.4', name: 'In irons: 30% risk of losing a sail' },
      { id: 'D.2.5', name: 'Turning arcs', hint: 'Own house rule', forbiddenWith: 'P.5' },
      { id: 'D.6.8', name: 'Spilling the wind' },
      { id: 'D.6.9', name: 'Always phased movement', hint: 'Own house rule' },
      { id: 'K.4', name: 'Ramming' },
    ],
  },
  {
    title: 'Gunnery',
    options: [
      { id: 'F.1.3', name: 'Shot changes and partial broadsides' },
      { id: 'Z.3', name: 'Rebalanced shot multipliers' },
      { id: 'F.4', name: 'Ammunition limits' },
      { id: 'Z.3.1', name: 'No carronade double shot' },
      { id: 'Z.4', name: 'Alternate ranges', noEffectWith: 'P.9' },
      { id: 'Z.5', name: 'Wind-gauge effects' },
      { id: 'Z.6', name: 'Enhanced raking' },
      { id: 'Z.8', name: 'Gun fouling' },
      { id: 'Z.14', name: 'Merchant and special-captain modifiers' },
    ],
  },
  {
    title: 'Sails and masts',
    options: [
      { id: 'Z.2.2', name: 'Dismasting cascade', recommended: true },
      { id: 'Z.3.2', name: 'Mast loss by shot type' },
      { id: 'Z.3.3', name: 'Weighted sail hits' },
    ],
  },
  {
    title: 'Boarding',
    options: [
      { id: 'Z.2.3', name: 'Grapple size penalty', recommended: true },
      { id: 'Z.7', name: 'Expanded boarding combat' },
    ],
  },
  {
    title: 'Fire, surrender, rating',
    options: [
      { id: 'H.1.9', name: 'Special damage 01 starts a fire' },
      { id: 'Z.11', name: 'Enhanced fire' },
      { id: 'Z.12', name: 'Surrender penalty by side totals' },
      { id: 'P.7', name: 'Performance rating', hint: 'Core optional rule' },
    ],
  },
];

const TOGGLES = TOGGLE_GROUPS.flatMap((group) => group.options);

/** Every option that has an id, that is, all but the standard choices. */
export const SELECTABLE_OPTIONS = [...CHOICES.flatMap((choice) => choice.options), ...TOGGLES].filter((option) => option.id);

const idsOf = (options) => options.map((option) => option.id);

export const PRESETS = [
  { name: 'Core only', ids: [] },
  { name: 'Recommended house rules', ids: idsOf(TOGGLES.filter((o) => o.recommended)) },
  {
    name: 'Companion app defaults',
    ids: idsOf(TOGGLES.filter((o) => o.recommended || o.appDefault)),
  },
];

/** Why an option cannot apply under the current selection, or null when it can. */
export function unavailableReason(option, selected) {
  if (option.requires && !isActive(option.requires, selected)) {
    return `Needs ${nameOf(option.requires)}`;
  }
  if (option.noEffectWith && isActive(option.noEffectWith, selected)) {
    return `No effect with ${nameOf(option.noEffectWith)}`;
  }
  if (option.forbiddenWith && isActive(option.forbiddenWith, selected)) {
    return `Cannot be combined with ${nameOf(option.forbiddenWith)}`;
  }
  return null;
}

/** The selection minus the options that cannot apply. */
export function effectiveRules(selected) {
  return new Set([...selected].filter((id) => isActive(id, selected)));
}

/** Selected rules as { id, name }, in catalogue order. */
export function appliedRules(rules) {
  const choices = CHOICES.flatMap(({ title, options }) =>
    options.map(({ id, name }) => ({ id, name: `${title}: ${name}` })));
  return [...choices, ...TOGGLES].filter((option) => option.id && rules.has(option.id));
}

function isActive(id, selected) {
  return selected.has(id) && unavailableReason(optionOf(id), selected) === null;
}

function optionOf(id) {
  return SELECTABLE_OPTIONS.find((option) => option.id === id);
}

function nameOf(id) {
  return optionOf(id).name;
}
