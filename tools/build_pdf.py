"""Build a single, book-structured PDF from the rules wiki.

Usage: python tools/build_pdf.py [output.pdf]
Requires: markdown-it-py, mdit-py-plugins, pypdf, and Google Chrome.

Chapter order and parts are read from rules/index.md, so the PDF follows the wiki.
The PDF is rendered twice: the first pass tells us which page each chapter lands on,
the second pass prints those page numbers in the table of contents.
"""

import html
import re
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from pathlib import Path, PurePosixPath
from posixpath import normpath

from markdown_it import MarkdownIt
from pypdf import PdfReader

REPO_ROOT = Path(__file__).resolve().parent.parent
RULES_DIR = REPO_ROOT / "rules"
STYLESHEET = Path(__file__).with_name("pdf.css")
DEFAULT_OUTPUT = REPO_ROOT / "beat-to-quarters-rules.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

BOOK_TITLE = "Beat to Quarters"
BOOK_SUBTITLE = "Age of Sail naval warfare rules for 1/1200 and 1/700 miniatures"
INDEX_PAGE = "index.md"
INTRODUCTION_TITLE = "Introduction and conventions"
# index.md sections whose links define the parts of the book, in order.
PART_HEADINGS = ["Core rules", "Variants", "House rules", "Reference tables", "Data", "Reference"]

FRONT_MATTER = re.compile(r"\A---\n(.*?)\n---\n", re.S)
NAVIGATION_LINE = re.compile(r"^Up: \[index\]\([^)]*\)(?: · )?(.*)$", re.M)
MARKDOWN_LINK_TARGET = re.compile(r"\]\(([^)#\s]+\.md)(?:#[^)]*)?\)")
PAGE_NUMBER_PLACEHOLDER = "{{{{page:{anchor}}}}}"


@dataclass
class Chapter:
    path: str
    title: str
    meta: dict
    body: str

    @property
    def anchor(self):
        return re.sub(r"[^a-z0-9]+", "-", self.path.removesuffix(".md"))


@dataclass
class Part:
    title: str
    chapters: list = field(default_factory=list)

    @property
    def anchor(self):
        return "part-" + slugify(self.title)


def main():
    output = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_OUTPUT
    introduction = load_chapter(INDEX_PAGE)
    introduction.title = INTRODUCTION_TITLE
    parts = load_parts()
    report_unlisted_pages(parts)

    book_html = render_book(introduction, parts)
    with tempfile.TemporaryDirectory() as workdir:
        html_file = Path(workdir) / "book.html"
        draft_pdf = Path(workdir) / "draft.pdf"

        html_file.write_text(fill_page_numbers(book_html, {}), encoding="utf-8")
        print_to_pdf(html_file, draft_pdf)

        html_file.write_text(fill_page_numbers(book_html, anchor_pages(draft_pdf)), encoding="utf-8")
        print_to_pdf(html_file, output)
    print(f"{output} ({len(PdfReader(output).pages)} pages)")


def load_parts():
    index_text = (RULES_DIR / INDEX_PAGE).read_text(encoding="utf-8")
    sections = re.split(r"^## (.+)$", index_text, flags=re.M)
    links_by_heading = dict(zip(sections[1::2], sections[2::2]))
    parts = []
    for heading in PART_HEADINGS:
        paths = dict.fromkeys(MARKDOWN_LINK_TARGET.findall(links_by_heading[heading]))
        parts.append(Part(heading, [load_chapter(path) for path in paths]))
    return parts


def load_chapter(path):
    text = (RULES_DIR / path).read_text(encoding="utf-8")
    front_matter = FRONT_MATTER.match(text)
    meta = parse_front_matter(front_matter.group(1))
    body = text[front_matter.end():]
    body = re.sub(r"\A\s*# .+\n", "", body, count=1)
    return Chapter(path, meta["title"], meta, body)


def parse_front_matter(block):
    meta = {}
    for line in block.splitlines():
        key, _, value = line.partition(":")
        meta[key.strip()] = value.strip().strip('"')
    return meta


def report_unlisted_pages(parts):
    listed = {chapter.path for part in parts for chapter in part.chapters} | {INDEX_PAGE}
    on_disk = {p.relative_to(RULES_DIR).as_posix() for p in RULES_DIR.rglob("*.md")}
    if on_disk - listed:
        sys.exit(f"Pages not linked from a part of {INDEX_PAGE}: {sorted(on_disk - listed)}")


def render_book(introduction, parts):
    chapters = [introduction] + [chapter for part in parts for chapter in part.chapters]
    anchors_by_path = {chapter.path: chapter.anchor for chapter in chapters}
    known_ids = set()
    chapter_html = {c.path: render_chapter(c, anchors_by_path, known_ids) for c in chapters}
    report_broken_links("".join(chapter_html.values()), known_ids)

    sections = [render_cover(introduction), render_contents(introduction, parts), chapter_html[INDEX_PAGE]]
    for number, part in enumerate(parts, start=1):
        sections.append(render_part_divider(number, part))
        sections.extend(chapter_html[chapter.path] for chapter in part.chapters)

    return (
        "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
        f"<title>{BOOK_TITLE} — rules</title>"
        f"<style>{STYLESHEET.read_text(encoding='utf-8')}\n{running_header_css(chapters)}</style>"
        f"</head><body>{''.join(sections)}</body></html>"
    )


def render_cover(introduction):
    return (
        "<section class='cover'>"
        "<p class='cover-kicker'>Rules compendium</p>"
        f"<h1 class='cover-title'>{BOOK_TITLE}</h1>"
        f"<p class='cover-subtitle'>{BOOK_SUBTITLE}</p>"
        "<p class='cover-period'>Revolutionary and Napoleonic Wars</p>"
        f"<p class='cover-source'>Generated from the rules wiki. Source: {html.escape(introduction.meta['source'])}</p>"
        "</section>"
    )


def render_contents(introduction, parts):
    rows = [contents_row("toc-chapter", introduction.anchor, introduction.title)]
    for number, part in enumerate(parts, start=1):
        rows.append(contents_row("toc-part", part.anchor, f"Part {roman(number)} — {part.title}"))
        rows.extend(contents_row("toc-chapter", c.anchor, c.title) for c in part.chapters)
    return f"<section class='contents'><h1>Contents</h1><ul>{''.join(rows)}</ul></section>"


def contents_row(css_class, anchor, title):
    page = PAGE_NUMBER_PLACEHOLDER.format(anchor=anchor)
    return (
        f"<li class='{css_class}'><a href='#{anchor}'>"
        f"<span class='toc-title'>{html.escape(title)}</span><span class='toc-dots'></span>"
        f"<span class='toc-page'>{page}</span></a></li>"
    )


def render_part_divider(number, part):
    chapter_items = "".join(
        f"<li><a href='#{c.anchor}'>{html.escape(c.title)}</a></li>" for c in part.chapters
    )
    return (
        f"<section class='part' id='{part.anchor}'>"
        f"<p class='part-number'>Part {roman(number)}</p><h1>{html.escape(part.title)}</h1>"
        f"<ul>{chapter_items}</ul></section>"
    )


def render_chapter(chapter, anchors_by_path, known_ids):
    markdown = MarkdownIt("commonmark").enable("table")
    tokens = markdown.parse(strip_navigation(chapter.body))
    known_ids.add(chapter.anchor)
    for index, token in enumerate(tokens):
        if token.type == "heading_open":
            demote_heading(token, tokens[index + 2])
            heading_id = f"{chapter.anchor}--{slugify(plain_text(tokens[index + 1]))}"
            token.attrSet("id", heading_id)
            known_ids.add(heading_id)
        for child in token.children or []:
            if child.type == "link_open":
                child.attrSet("href", internal_href(child.attrGet("href"), chapter, anchors_by_path))
    body_html = markdown.renderer.render(tokens, markdown.options, {})
    return (
        f"<section class='chapter' style='page: {chapter.anchor}'>"
        f"<h2 class='chapter-title' id='{chapter.anchor}'>{html.escape(chapter.title)}</h2>"
        f"{render_chapter_meta(chapter.meta)}{body_html}</section>"
    )


def strip_navigation(body):
    """Drop the wiki's 'Up: index' breadcrumb but keep its 'Related:' cross-references."""
    return NAVIGATION_LINE.sub(lambda match: match.group(1), body)


def demote_heading(open_token, close_token):
    """Wiki pages start at h1/h2; in the book the chapter title is h2, so shift by one."""
    level = min(int(open_token.tag[1]) + 1, 6)
    open_token.tag = close_token.tag = f"h{level}"


def plain_text(inline_token):
    return "".join(c.content for c in inline_token.children if c.type in ("text", "code_inline"))


def slugify(text):
    """GitHub-style heading anchors, which is what the wiki's links use."""
    return re.sub(r"[^\w\- ]", "", text.strip().lower()).replace(" ", "-")


def internal_href(href, chapter, anchors_by_path):
    if re.match(r"[a-z]+:", href):
        return href
    target_path, _, fragment = href.partition("#")
    if target_path:
        resolved = normpath(str(PurePosixPath(chapter.path).parent / target_path))
        target_anchor = anchors_by_path.get(resolved, f"missing-{resolved}")
    else:
        target_anchor = chapter.anchor
    return f"#{target_anchor}--{fragment}" if fragment else f"#{target_anchor}"


def render_chapter_meta(meta):
    labels = {"layer": "Layer", "source_sections": "Source sections", "pdf_pages": "Source PDF pages"}
    entries = []
    for key, label in labels.items():
        if key in meta:
            value = meta[key].strip("[]")
            if key == "pdf_pages":
                value = collapse_page_ranges(value)
            entries.append(f"<span><b>{label}</b> {html.escape(value)}</span>")
    return f"<p class='chapter-meta'>{''.join(entries)}</p>" if entries else ""


def collapse_page_ranges(page_list):
    pages = sorted({int(page) for page in re.findall(r"\d+", page_list)})
    ranges = []
    for page in pages:
        if ranges and page == ranges[-1][1] + 1:
            ranges[-1][1] = page
        else:
            ranges.append([page, page])
    return ", ".join(str(a) if a == b else f"{a}–{b}" for a, b in ranges)


def report_broken_links(body_html, known_ids):
    targets = set(re.findall(r'href="#([^"]+)"', body_html))
    broken = sorted(targets - known_ids)
    if broken:
        print(f"warning: {len(broken)} internal link(s) have no target:", file=sys.stderr)
        for target in broken:
            print(f"  #{target}", file=sys.stderr)


def running_header_css(chapters):
    """One named page per chapter: Chrome has no string-set, so this is how the
    chapter title reaches the page header."""
    rules = []
    for chapter in chapters:
        title = chapter.title.replace("\\", "\\\\").replace('"', '\\"')
        rules.append(f'@page {chapter.anchor} {{ @top-right {{ content: "{title}"; }} }}')
    return "\n".join(rules)


def roman(number):
    return ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][number - 1]


def fill_page_numbers(book_html, pages_by_anchor):
    return re.sub(r"\{\{page:([^}]+)\}\}", lambda m: str(pages_by_anchor.get(m.group(1), "")), book_html)


def anchor_pages(pdf_path):
    reader = PdfReader(pdf_path)
    return {
        name.lstrip("/"): reader.get_destination_page_number(destination) + 1
        for name, destination in reader.named_destinations.items()
    }


def print_to_pdf(html_file, pdf_file):
    subprocess.run(
        [
            CHROME,
            "--headless",
            "--disable-gpu",
            "--no-pdf-header-footer",
            "--generate-pdf-document-outline",
            f"--print-to-pdf={pdf_file}",
            html_file.as_uri(),
        ],
        check=True,
        capture_output=True,
    )


if __name__ == "__main__":
    main()
