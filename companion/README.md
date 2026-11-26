# Companion

The Battle Logs of a game on a tablet (iPad Mini, landscape). Design: [`../docs/companion-plan.html`](../docs/companion-plan.html).
Static page, no build step; installable from Safari ("Add to Home Screen") and usable offline after the first load.

```bash
npm start   # from the repo root, then http://localhost:8640/companion/
npm test    # from the repo root: rules engine against the wiki's tables and worked examples
```

Slices 1 to 4 of the plan: fleet manager, default rules, games and setup; turn stages with the wind check,
hidden movement orders, five phases and end-of-turn headings; gunnery and the damage check; grappling and
boarding; fire aboard; collisions. Every action is a sheet on the ship's Battle Log: what is read off the table,
the dice (typed in or rolled), then the result with its working and rule IDs. Chapters of later slices are marked
"Not in the app yet" in the rules picker.

The Rules tab, and the Rules button in a game, browse the wiki in `../rules/`: the Markdown pages are read as they
are, and the table of contents comes from `rules/index.md`. In a game, house-rule headings show whether the rule
is applied.

| File | Role |
|---|---|
| `js/rules/` | rules engine, pure functions: dice go in as numbers; each resolver returns `{ working, changes, summary }` and has a `…RollsNeeded` companion |
| `js/rules/game.js` | the game as a list of events; the state is the events replayed |
| `js/wiki/` | rules browser: reading, linking and rendering the wiki pages |
| `js/store.js` | persistence on the device (IndexedDB) |
| `js/ui/` | screens (Preact + htm and markdown-it, vendored in `vendor/`) |
| `js/ui/actions/` | the action sheets: fields, and which rules function resolves them |
| `sw.js` | offline cache, network first |
| `../shared/` | rule catalogue and tables shared with the quick reference builder |

Always phased movement (D.6.9) is built in and cannot be switched off.
