// Content model consumed by pdf.js. Strings are bullet lines; `**x**` is bold and
// `{Z.6}` is an optional-rule tag.

export const section = (title, ...blocks) => ({ title, blocks: blocks.flat() });

export const block = (title, ...items) => ({ title, items: items.flat() });

/** `header` may be null for a table that needs no column titles. */
export const table = (header, rows) => ({ header, rows });

/** The items when the condition holds, otherwise nothing. */
export const when = (condition, ...items) => (condition ? items : []);
