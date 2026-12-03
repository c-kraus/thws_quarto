// Post-render script for Quarto books and websites in the moodle-html format.
//
// Use in _quarto.yml:
//   project:
//     post-render: _extensions/c-kraus/moodle/strip_prev_links.ts
//
// Why: Quarto adds <link rel="prev" href="./<previous>.html"> to every page of a
// book or website. moodle-html is self-contained, so pandoc embeds every <link>
// it can resolve, and the previous page already exists when the next one is
// rendered. Each page then carries the whole previous page (which carries its
// own predecessor) as a data: URI, and pages grow chapter by chapter
// (a 12-chapter book reached 99 MB in chapter 12 and 126 MB in the appendix).
// This script restores the plain link after rendering. The visible prev/next
// buttons at the bottom of the page and all embedded widgets are untouched.

const outDir = Deno.env.get("QUARTO_PROJECT_OUTPUT_DIR") ?? "_site";
const embeddedPrev = /<link\b[^>]*?\bhref="data:[^"]*"[^>]*?\brel="prev"[^>]*>/g;
const prevButton = /class="nav-page nav-page-previous">\s*<a href="([^"]+)"/;

function* htmlFiles(dir: string): Generator<string> {
  for (const entry of Deno.readDirSync(dir)) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory) yield* htmlFiles(path);
    else if (entry.isFile && entry.name.endsWith(".html")) yield path;
  }
}

for (const path of htmlFiles(outDir)) {
  const html = Deno.readTextFileSync(path);
  if (!html.includes('rel="prev"') || html.search(embeddedPrev) < 0) continue;
  const prev = html.match(prevButton)?.[1];
  const fixed = html.replace(
    embeddedPrev,
    prev ? `<link href="${prev}" rel="prev">` : "",
  );
  Deno.writeTextFileSync(path, fixed);
  const mb = (s: string) => (new TextEncoder().encode(s).length / 1e6).toFixed(1);
  console.log(`strip_prev_links: ${path} ${mb(html)} -> ${mb(fixed)} MB`);
}
