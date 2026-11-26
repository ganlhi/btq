# Quick reference builder

Pick the optional rules and the nations in play, download an A5 PDF quick reference sheet.
Static page, no build step; it runs offline (pdfmake 0.3.15 and its fonts are in `vendor/`).

```bash
npm start   # http://localhost:8640
npm test    # checks the data against ../rules and every rule toggle
```

| File | Role |
|---|---|
| `js/options.js` | catalogue of selectable rules, dependencies, presets |
| `js/tables.js`, `js/nations.js` | data transcribed from the wiki |
| `js/sheet/` | sheet content, one builder per chapter |
| `js/pdf.js` | layout (pdfmake, A5, two columns) |

Not selectable because they change nothing on the sheet: D.1.4 and Z.2.1 (restate core rules), Z.10 (already the
core boarding table), Z.13 (reprints M), and E.2.3 and L.4 (superseded by Z.2.4 and Z.11).

Editorial choices, not in the source, for rules the source never combines:

- Z.3 shot multipliers also apply to fleet engagement.
- D.2.5 lets a crew shortage scale agility under Z.9 as well as under P.4.
- With the 1½-minute turn, the American and British modifiers of P.5 replace those of every other table.
