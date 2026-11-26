// A selection of optional rules, on top of the shared catalogue. D.6.9 is part of this app, not a choice.

import { SELECTABLE_OPTIONS, TOGGLE_GROUPS, effectiveRules } from '../../../shared/options.js';

export const ALWAYS_ON = 'D.6.9';

const toggleIds = TOGGLE_GROUPS.flatMap((group) => group.options).map((option) => option.id);

export const emptySelection = () => [ALWAYS_ON];

export function withToggle(selection, id, isOn) {
  if (id === ALWAYS_ON) return selection;
  const others = selection.filter((selected) => selected !== id);
  return isOn ? [...others, id] : others;
}

/** Picks one option of a choice; the standard option has a null id and selects nothing. */
export function withChoice(selection, choice, id) {
  const choiceIds = choice.options.map((option) => option.id);
  const others = selection.filter((selected) => !choiceIds.includes(selected));
  return id === null ? others : [...others, id];
}

export function chosenOption(selection, choice) {
  return choice.options.find((option) => selection.includes(option.id))?.id ?? null;
}

/** A preset sets the toggles only and leaves the choices as they are. */
export function withPreset(selection, preset) {
  const choices = selection.filter((id) => !toggleIds.includes(id));
  return [...new Set([...choices, ...preset.ids, ALWAYS_ON])];
}

/** The rules actually applied: the selection minus the options that cannot apply. */
export const appliedRuleIds = (selection) => [...effectiveRules(new Set(selection))];

/** For a game's applied rules: id → true or false for a rule of the catalogue, undefined for anything else. */
export const appliedLookup = (appliedIds) => (id) => (
  SELECTABLE_OPTIONS.some((option) => option.id === id) ? appliedIds.includes(id) : undefined);

export const sameSelection = (a, b) => a.length === b.length && a.every((id) => b.includes(id));
