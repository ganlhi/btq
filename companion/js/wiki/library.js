// Fetches the wiki's Markdown pages from ../rules/. Each page is fetched once and kept in memory.

import { INDEX_PAGE, parsePage, tableOfContents } from './pages.js';

const WIKI_URL = new URL('../../../rules/', import.meta.url);
const pages = new Map();

/** Resolves to { meta, body }. */
export function loadPage(page) {
  if (!pages.has(page)) {
    const loading = fetch(new URL(`${page}.md`, WIKI_URL))
      .then((response) => {
        if (!response.ok) throw new Error(`No rules page "${page}"`);
        return response.text();
      })
      .then(parsePage);
    loading.catch(() => pages.delete(page));
    pages.set(page, loading);
  }
  return pages.get(page);
}

export const loadContents = () => loadPage(INDEX_PAGE).then((index) => tableOfContents(index.body));

/** Fetches every page, so that the offline cache holds the whole wiki. */
export async function loadWholeWiki() {
  const contents = await loadContents();
  await Promise.all(contents.flatMap((part) => part.pages).map(({ page }) => loadPage(page)));
}
