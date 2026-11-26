// Turns sheet sections into a pdfmake document definition (A5, two columns).

const BODY_SIZE = 6.8;
const COLORS = { ink: '#1b1f27', navy: '#1d3557', optional: '#a4262c', rule: '#b9c0ca', muted: '#5b6472' };
const PAGE_MARGINS = [20, 20, 20, 24];
const LONG_BLOCK_LINES = 18;
const MARKUP = /(\*\*[^*]+\*\*|\{[^}]+\})/;

const DICE_RANGE = /^\d+–\d+$/;

const TABLE_LAYOUT = {
  hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0 : 0.4),
  vLineWidth: () => 0,
  hLineColor: () => COLORS.rule,
  paddingLeft: (i) => (i === 0 ? 0 : 4),
  paddingRight: () => 0,
  paddingTop: () => 0.6,
  paddingBottom: () => 0.6,
};

export function buildDocument(sections, appliedRules) {
  return {
    pageSize: 'A5',
    pageMargins: PAGE_MARGINS,
    info: { title: 'Beat to Quarters – Quick reference' },
    defaultStyle: { font: 'Roboto', fontSize: BODY_SIZE, color: COLORS.ink, lineHeight: 1.05 },
    content: [
      titleBlock(appliedRules),
      {
        columns: [{ width: '*', stack: sections.flatMap(renderSection) }, { width: '*', text: '' }],
        columnGap: 12,
        snakingColumns: true,
      },
    ],
    footer: (page, pages) => ({
      text: `Beat to Quarters – Quick reference    ${page} / ${pages}`,
      alignment: 'center',
      fontSize: 6,
      color: COLORS.muted,
      margin: [0, 8, 0, 0],
    }),
  };
}

function titleBlock(appliedRules) {
  const rules = appliedRules.length
    ? appliedRules.flatMap(({ id, name }, i) => [
      { text: `${id} `, color: COLORS.optional, bold: true },
      `${name}${i < appliedRules.length - 1 ? '  ·  ' : ''}`,
    ])
    : ['Core rules only'];
  return {
    stack: [
      { text: 'Beat to Quarters – Quick reference', fontSize: 12, bold: true, color: COLORS.navy },
      { text: rules, fontSize: 6.2, color: COLORS.muted, margin: [0, 1, 0, 0] },
    ],
    margin: [0, 0, 0, 6],
  };
}

function renderSection({ title, blocks }) {
  return blocks.map((block, i) => ({
    stack: [...(i === 0 ? [sectionHeading(title)] : []), ...renderBlock(block)],
    unbreakable: lineCount(block) <= LONG_BLOCK_LINES,
    margin: [0, 0, 0, 5],
  }));
}

const lineCount = ({ items }) =>
  items.reduce((total, item) => total + (typeof item === 'string' ? 2 : item.rows.length), 0);

const sectionHeading = (title) => ({
  table: { widths: ['*'], body: [[{ text: title.toUpperCase(), bold: true, color: 'white', fillColor: COLORS.navy }]] },
  layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingTop: () => 1.5, paddingBottom: () => 1 },
  margin: [0, 1, 0, 3],
});

const renderBlock = ({ title, items }) => [
  { text: richText(title), bold: true, fontSize: BODY_SIZE + 0.7, color: COLORS.navy, margin: [0, 0, 0, 1] },
  ...items.map((item) => (typeof item === 'string' ? renderLine(item) : renderTable(item))),
];

const renderLine = (line) => ({ text: richText(line), margin: [0, 0.4, 0, 0.8] });

function renderTable({ header, rows }) {
  const headerRows = header ? [header.map(renderHeaderCell)] : [];
  return {
    table: {
      widths: columnWidths(rows),
      headerRows: headerRows.length,
      body: [...headerRows, ...rows.map((row) => row.map(renderCell))],
    },
    layout: TABLE_LAYOUT,
    margin: [0, 0, 0, 1.5],
  };
}

const renderHeaderCell = (cell) => ({ text: cell, bold: true, color: COLORS.muted, fontSize: BODY_SIZE - 0.6 });

const renderCell = (cell) => ({ stack: String(cell).split('\n').map((line) => ({ text: richText(line), noWrap: DICE_RANGE.test(line) })) });

/** One-row lookups and number grids share the width evenly; otherwise the wordiest column takes the slack. */
function columnWidths(rows) {
  const isNumberGrid = rows.flat().every((cell) => typeof cell === 'number');
  if (rows.length === 1 || isNumberGrid) return rows[0].map(() => '*');
  const lengths = rows[0].map((_, i) => Math.max(...rows.map((row) => String(row[i]).length)));
  const wordiest = lengths.indexOf(Math.max(...lengths));
  return lengths.map((_, i) => (i === wordiest ? '*' : 'auto'));
}

function richText(text) {
  return text.split(MARKUP).filter(Boolean).map((part) => {
    if (part.startsWith('**')) {
      const text = part.slice(2, -2);
      return { text, bold: true, noWrap: DICE_RANGE.test(text) };
    }
    if (part.startsWith('{')) return { text: part.slice(1, -1), color: COLORS.optional, bold: true };
    return { text: part };
  });
}
