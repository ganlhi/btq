// The rules wiki as the app reads it: parsing pages, the table of contents, links between pages, rendering.
// A page is named by its path without ".md" ("core/movement"); a location is a page plus an optional
// heading anchor ("core/movement#tacking-d3").

export const INDEX_PAGE = 'index';
/** Sections of index.md whose links are the wiki's pages, in reading order. */
const PARTS = ['Core rules', 'Variants', 'House rules', 'Reference tables', 'Data', 'Reference'];
const HOUSE_RULE_LAYER = 'house-rule';

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n/;
const LINK_TO_PAGE = /\[([^\]]+)\]\(([^)#\s]+)\.md\)/g;
const TRAILING_PARENTHESIS = /\(([^()]*)\)\s*$/;
const RULE_ID = /[A-Z](?:\.\d+)*/g;

export function parsePage(text) {
  const frontMatter = text.match(FRONT_MATTER);
  if (!frontMatter) return { meta: {}, body: text };
  const meta = Object.fromEntries(frontMatter[1].split('\n').map((line) => {
    const separator = line.indexOf(':');
    return [line.slice(0, separator).trim(), line.slice(separator + 1).trim().replace(/^"|"$/g, '')];
  }));
  return { meta, body: text.slice(frontMatter[0].length) };
}

/** The parts of the wiki as [{ title, pages: [{ page, title }] }], read from the body of index.md. */
export function tableOfContents(indexBody) {
  const sections = indexBody.split(/^## (.+)$/m);
  return PARTS.map((title) => {
    const links = [...sections[sections.indexOf(title) + 1].matchAll(LINK_TO_PAGE)];
    const pages = [];
    for (const [, linkTitle, page] of links) {
      if (!pages.some((entry) => entry.page === page)) pages.push({ page, title: linkTitle });
    }
    return { title, pages };
  });
}

export function parseLocation(location) {
  const [page, anchor = ''] = location.split('#');
  return { page: page || INDEX_PAGE, anchor };
}

/** Where a link written in `fromPage` leads, as a location. */
export function resolveLink(fromPage, href) {
  const [target, anchor = ''] = href.split('#');
  const page = target === ''
    ? fromPage
    : new URL(target, `http://wiki/${fromPage}`).pathname.slice(1).replace(/\.md$/, '');
  return anchor ? `${page}#${anchor}` : page;
}

// A link with a scheme leaves the wiki (the play aids published with the official companion app).
const EXTERNAL_LINK = /^[a-z]+:/;

/** GitHub-style heading anchors, which is what the wiki's links use. */
export const slugify = (text) => text.trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replaceAll(' ', '-');

/**
 * Returns render(page, { meta, body }, isApplied) → HTML. Links within the wiki carry their location in `data-wiki`.
 * `isApplied(ruleId)`, when given, answers true or false for a rule of the catalogue and undefined for
 * anything else; house-rule headings then show whether their rule is applied.
 */
export function wikiRenderer(markdownIt) {
  const markdown = markdownIt();
  const { rules } = markdown.renderer;
  const headingText = (inline) => inline.children
    .filter((child) => child.type === 'text' || child.type === 'code_inline').map((child) => child.content).join('');

  rules.heading_open = (tokens, index, options, env, self) => {
    tokens[index].attrSet('id', slugify(headingText(tokens[index + 1])));
    return self.renderToken(tokens, index, options);
  };
  rules.heading_close = (tokens, index, options, env, self) =>
    appliedMarkers(headingText(tokens[index - 1]), env.isApplied) + self.renderToken(tokens, index, options);
  rules.link_open = (tokens, index, options, env, self) => {
    if (EXTERNAL_LINK.test(tokens[index].attrGet('href'))) {
      tokens[index].attrSet('target', '_blank');
      tokens[index].attrSet('rel', 'noopener');
      return self.renderToken(tokens, index, options);
    }
    const location = resolveLink(env.page, tokens[index].attrGet('href'));
    tokens[index].attrSet('href', `#rules/${location}`);
    tokens[index].attrSet('data-wiki', location);
    return self.renderToken(tokens, index, options);
  };

  return (page, { meta, body }, isApplied) =>
    markdown.render(body, { page, isApplied: meta.layer === HOUSE_RULE_LAYER ? isApplied : undefined });
}

function appliedMarkers(heading, isApplied) {
  if (!isApplied) return '';
  const ruleIds = heading.match(TRAILING_PARENTHESIS)?.[1].match(RULE_ID) ?? [];
  return ruleIds.filter((id) => isApplied(id) !== undefined).map((id) => (isApplied(id)
    ? ` <span class="pill ok">${id} applied</span>`
    : ` <span class="pill">${id} not applied</span>`)).join('');
}
