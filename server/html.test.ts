import { describe, expect, test } from "bun:test";
import { renderBookListPage, renderLandingPage } from "./html.ts";
import type { AppConfig, AppState, BookEntry, Library } from "../types.ts";
import type { PageInfo } from "../util/pagination.ts";

const entry: BookEntry = {
  uid: "main:7",
  librarySlug: "main",
  libraryName: "Main",
  bookId: 7,
  title: "Dune",
  authors: ["Frank Herbert"],
  series: "Dune",
  description: "Epic science fiction novel on Arrakis.",
  publishedAt: "1965-01-01T00:00:00.000Z",
  tags: ["science fiction", "classic"],
  bookPath: "Herbert, Frank/Dune (7)",
  formats: ["EPUB", "PDF", "CBZ", "CBR"],
  epubPath: "/books/dune.epub",
  pdfPath: "/books/dune.pdf",
  cbzPath: "/books/dune.cbz",
  cbrPath: "/books/dune.cbr",
  coverPath: "/books/cover.jpg",
  addedAt: "2026-04-01T00:00:00.000Z",
  updatedAt: "2026-04-02T00:00:00.000Z",
};

const pageInfo: PageInfo = {
  page: 1,
  pageSize: 100,
  offset: 0,
  totalPages: 2,
  totalItems: 150,
};

describe("renderBookListPage", () => {
  test("renders constrained covers, metadata, and download link", () => {
    const html = renderBookListPage("Recent", [entry], pageInfo, "/browse/recent");
    expect(html).toContain("Download EPUB");
    expect(html).toContain("Download PDF");
    expect(html).toContain("Download CBZ");
    expect(html).toContain("Download CBR");
    expect(html).toContain("Frank Herbert");
    expect(html).toContain("Series:");
    expect(html).toContain("science fiction");
    expect(html).toContain("Formats:");
    expect(html).toContain("max-height: 144px");
    expect(html).toContain("/download/main/7/epub");
    expect(html).toContain("/download/main/7/pdf");
    expect(html).toContain("/download/main/7/cbz");
    expect(html).toContain("/download/main/7/cbr");
  });

  test("decodes stored HTML entities before rendering titles and metadata", () => {
    const html = renderBookListPage("Recent", [{
      ...entry,
      title: "Tom &amp; Jerry",
      authors: ["A &amp; B"],
      libraryName: "Main &amp; More",
      tags: ["fish &amp; chips"],
    }], pageInfo, "/browse/recent");

    expect(html).toContain("Tom &amp; Jerry");
    expect(html).not.toContain("Tom &amp;amp; Jerry");
    expect(html).toContain("A &amp; B");
    expect(html).not.toContain("A &amp;amp; B");
    expect(html).toContain("Main &amp; More");
    expect(html).not.toContain("Main &amp;amp; More");
  });

  test("decodes description entities and safely escapes the resulting text", () => {
    const html = renderBookListPage("Recent", [{
      ...entry,
      description: "Fish &amp;amp; Chips &amp;quot;Best&amp;quot; &amp;#39;ever&amp;#39; &amp;lt;script&amp;gt;alert(1)&amp;lt;/script&amp;gt;",
    }], pageInfo, "/browse/recent");

    expect(html).toContain("Fish &amp; Chips &quot;Best&quot; &#39;ever&#39; &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("&amp;amp;");
    expect(html).not.toContain("<script>");
  });
});

describe("shared navigation", () => {
  const libraries: Library[] = [
    { slug: "main", name: "Main", root: "/books/main", dbPath: "/books/main/metadata.db" } as Library,
    { slug: "comics", name: "Comics & More", root: "/books/comics", dbPath: "/books/comics/metadata.db" } as Library,
  ];
  const state: AppState = { libraries, books: [entry], recentAdded: [entry], recentUpdated: [entry] };
  const config = { baseUrl: "http://example.test" } as AppConfig;

  function header(html: string): string {
    return html.slice(html.indexOf("<header"), html.indexOf("</header>"));
  }

  test("landing and library pages share the same header", () => {
    const home = header(renderLandingPage(config, state)).replace(' aria-current="page"', "");
    const library = header(renderBookListPage("Library: Main", [entry], pageInfo, "/library/main", { libraries }))
      .replace(' aria-current="page"', "");
    expect(library).toBe(home);
    expect(home).toContain('href="/browse/recent"');
    expect(home).toContain('href="/library/comics"');
    expect(home).toContain("Comics &amp; More");
    expect(home).toContain('action="/search"');
  });

  test("landing page browse links use HTML pages, not OPDS feeds", () => {
    const home = renderLandingPage(config, state);
    const browse = home.slice(home.indexOf("<h2>Browse</h2>"), home.indexOf("<h2>Libraries</h2>"));
    expect(browse).toContain('href="/browse/recent"');
    expect(browse).toContain('href="/browse/updated"');
    expect(browse).not.toContain("/opds");
  });

  test("marks the current library and keeps the search query", () => {
    const html = renderBookListPage("Search: x", [], pageInfo, "/search?q=a%22b", { libraries, query: 'a"b' });
    expect(html).toContain('value="a&quot;b"');
    const lib = renderBookListPage("Library: Main", [], pageInfo, "/library/main", { libraries });
    expect(lib).toContain('<a href="/library/main" aria-current="page">Main</a>');
  });
});
