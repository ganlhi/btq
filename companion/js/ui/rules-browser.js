import { html, useEffect, useMemo, useRef, useState } from '../../vendor/preact-htm.js';
import { loadContents, loadPage } from '../wiki/library.js';
import { INDEX_PAGE, parseLocation, wikiRenderer } from '../wiki/pages.js';

const renderPage = wikiRenderer(globalThis.markdownit);

/**
 * The rules wiki: table of contents and one page. `location` is a wiki location ("" for the index);
 * `onNavigate(location)` is called when a link is followed. `isApplied` is passed on to the renderer.
 */
export function RulesBrowser({ location, onNavigate, isApplied }) {
  const { page, anchor } = parseLocation(location);
  const [contents, setContents] = useState([]);
  const [loaded, setLoaded] = useState(null);
  const article = useRef(null);

  useEffect(() => { loadContents().then(setContents, () => setContents([])); }, []);
  useEffect(() => {
    let isCurrent = true;
    loadPage(page).then(
      (content) => isCurrent && setLoaded({ page, content }),
      () => isCurrent && setLoaded({ page, content: null }),
    );
    return () => { isCurrent = false; };
  }, [page]);

  const isReady = loaded?.page === page;
  const pageHtml = useMemo(
    () => (isReady && loaded.content ? renderPage(page, loaded.content, isApplied) : ''),
    [loaded, isReady, isApplied],
  );

  useEffect(() => {
    const heading = anchor && article.current?.querySelector(`#${CSS.escape(anchor)}`);
    if (heading) heading.scrollIntoView();
    else if (article.current) article.current.scrollTop = 0;
  }, [pageHtml, anchor]);

  const followLink = (event) => {
    const link = event.target.closest('a[data-wiki]');
    if (!link) return;
    event.preventDefault();
    onNavigate(link.dataset.wiki);
  };

  return html`
    <nav class="rail" onClick=${followLink}>
      <a href="#rules" data-wiki=${INDEX_PAGE} class=${page === INDEX_PAGE ? 'on' : ''}>Overview</a>
      ${contents.map((part) => html`
        <span class="label pad">${part.title}</span>
        ${part.pages.map((entry) => html`
          <a href="#rules/${entry.page}" data-wiki=${entry.page} class=${entry.page === page ? 'on' : ''}>${entry.title}</a>`)}`)}
    </nav>
    ${isReady && !loaded.content
      ? html`<main class="col grow"><p class="note">This rules page could not be loaded.</p></main>`
      : html`<main class="col grow wiki" ref=${article} onClick=${followLink} dangerouslySetInnerHTML=${{ __html: pageHtml }}></main>`}`;
}

/** The rules browser over a game screen, which stays as it was underneath. */
export function RulesOverlay({ location, onNavigate, onClose, isApplied }) {
  return html`<div class="overlay">
    <header class="bar">
      <button type="button" onClick=${onClose}>‹ Back to the game</button>
      <b>Rules</b>
    </header>
    <div class="body"><${RulesBrowser} location=${location} onNavigate=${onNavigate} isApplied=${isApplied} /></div>
  </div>`;
}
