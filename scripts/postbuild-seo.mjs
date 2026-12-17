#!/usr/bin/env node
/**
 * Build-time SEO step. Runs automatically after `vite build` (npm "postbuild").
 *
 * The app is a client-rendered SPA, so every URL used to receive the same index.html: the homepage's
 * title, description and canonical, and an empty <div id="root">. This script turns that single shell
 * into one real HTML file per route, using the copy in src/seo/routes.json:
 *
 *   dist/index.html                       -> /
 *   dist/classroom-schedule-maker.html    -> /classroom-schedule-maker   (served with 200, no redirect)
 *   dist/blog/<slug>.html                 -> /blog/<slug>
 *
 * Each file gets its own <title>, meta description, canonical, Open Graph / Twitter tags and JSON-LD in
 * the raw HTML, plus an <h1>, a summary and a link list inside #root. React replaces that content when
 * it mounts, so users see the normal app while crawlers (and previews, and AI tools) get real content.
 *
 * It also writes sitemap.xml, 404.html (noindex) and tiny redirect stubs for retired URLs, then
 * validates the output and exits non-zero if anything is inconsistent, so CI catches SEO regressions.
 *
 * Usage: node scripts/postbuild-seo.mjs [distDir] [--write-public]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const distDir = path.resolve(root, args.find((a) => !a.startsWith('--')) ?? 'dist');
const writePublic = args.includes('--write-public');

const data = JSON.parse(fs.readFileSync(path.join(root, 'src/seo/routes.json'), 'utf8'));
const { site, siteName, ogImage, routes, redirects } = data;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonScript = (obj) =>
  `<script type="application/ld+json" data-seo="1">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const canonical = (p) => site + (p === '/' ? '/' : p);
const fileFor = (p) => (p === '/' ? 'index.html' : p.replace(/^\//, '') + '.html');

const templatePath = path.join(distDir, 'index.html');
if (!fs.existsSync(templatePath)) {
  console.error(`postbuild-seo: ${templatePath} not found. Run "vite build" first.`);
  process.exit(1);
}
const template = fs.readFileSync(templatePath, 'utf8');

// Full-page renderer from `vite build --ssr src/entry-server.tsx --outDir dist-ssr` (see package.json).
// When present, each page's real content goes into #root, so crawlers that do not run JavaScript
// (ChatGPT, Perplexity) read the whole page. If it is missing or a page fails to render, that page
// keeps the short summary fallback, so a rendering problem can never break the build or the site.
const ssrEntry = path.join(root, 'dist-ssr', 'entry-server.js');
let renderPage = null;
if (fs.existsSync(ssrEntry)) {
  try {
    ({ render: renderPage } = await import(pathToFileURL(ssrEntry).href));
  } catch (err) {
    console.warn(`postbuild-seo: could not load ${path.relative(root, ssrEntry)}: ${err?.message ?? err}`);
  }
}
const rendered = new Set();
const fullHtmlFor = (route) => {
  if (!renderPage) return null;
  try {
    const html = renderPage(route.path);
    if (typeof html !== 'string' || !/<h1[ >]/.test(html)) {
      console.warn(`postbuild-seo: ${route.path} rendered without an <h1>; using the summary fallback`);
      return null;
    }
    rendered.add(route.path);
    return `<!--ssr-->${html}<!--/ssr-->`;
  } catch (err) {
    console.warn(`postbuild-seo: ${route.path} failed to render (${err?.message ?? err}); using the summary fallback`);
    return null;
  }
};
if (/<div id="root">\s*<main data-seo-fallback>/.test(template)) {
  console.log('postbuild-seo: dist/index.html was already processed; regenerating from it.');
}

/** Remove every tag we are about to regenerate so nothing is duplicated or left pointing at the homepage. */
const stripManagedHead = (html) => {
  // Each pattern also eats the tag's leading indent and trailing newline, so re-running never accumulates whitespace.
  const line = (re) => new RegExp(`[ \\t]*${re}[ \\t]*\\r?\\n?`, 'gi');
  return html
    .replace(line('<title>[\\s\\S]*?<\\/title>'), '')
    .replace(line('<meta\\s+name="(?:description|keywords|robots|twitter:[^"]*)"[^>]*>'), '')
    .replace(line('<meta\\s+property="og:[^"]*"[^>]*>'), '')
    .replace(line('<link\\s+rel="canonical"[^>]*>'), '')
    .replace(line('<script\\s+type="application\\/ld\\+json"[\\s\\S]*?<\\/script>'), '')
    .replace(line('<style>\\[data-seo-fallback\\][\\s\\S]*?<\\/style>'), '')
    // Drop fallback content from a previous run so #root is empty again.
    .replace(/<div id="root">\s*<main data-seo-fallback>[\s\S]*?<\/main>\s*<\/div>/i, '<div id="root"></div>')
    .replace(/<div id="root"><!--ssr-->[\s\S]*?<!--\/ssr--><\/div>/i, '<div id="root"></div>');
};

const FALLBACK_STYLE =
  '<style>[data-seo-fallback]{max-width:48rem;margin:0 auto;padding:2rem 1rem;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6;color:#1f2937}' +
  '[data-seo-fallback] h1{font-size:1.875rem;line-height:1.2;margin:0 0 1rem}[data-seo-fallback] a{color:#2563eb}</style>';

const navLinks = routes
  .map((r) => `<li><a href="${esc(r.path)}">${esc(r.label)}</a></li>`)
  .join('');

const fallbackFor = (route) =>
  `<main data-seo-fallback><h1>${esc(route.h1)}</h1><p>${esc(route.summary)}</p>` +
  `<nav aria-label="ClassroomBuilder pages"><ul>${navLinks}</ul></nav></main>`;

const headBlock = (route) =>
  [
    `<title>${esc(route.title)}</title>`,
    `<meta name="description" content="${esc(route.description)}" />`,
    `<link rel="canonical" href="${esc(canonical(route.path))}" />`,
    `<meta property="og:type" content="${route.type}" />`,
    `<meta property="og:site_name" content="${esc(siteName)}" />`,
    `<meta property="og:title" content="${esc(route.title)}" />`,
    `<meta property="og:description" content="${esc(route.description)}" />`,
    `<meta property="og:url" content="${esc(canonical(route.path))}" />`,
    `<meta property="og:image" content="${esc(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(route.title)}" />`,
    `<meta name="twitter:description" content="${esc(route.description)}" />`,
    `<meta name="twitter:image" content="${esc(ogImage)}" />`,
    ...route.jsonLd.map(jsonScript),
    FALLBACK_STYLE,
  ]
    .map((l) => '    ' + l)
    .join('\n');

/** Insert `block` just before </head> and `rootHtml` inside <div id="root">. Function replacers avoid "$" pitfalls. */
const assemble = (head, block, rootHtml) => {
  let html = stripManagedHead(template);
  html = html.replace(/[ \t]*<\/head>/, () => `${block}\n  </head>`);
  if (rootHtml !== null) {
    if (!/<div id="root"><\/div>/.test(html)) throw new Error('Could not find an empty <div id="root"></div> in dist/index.html');
    html = html.replace('<div id="root"></div>', () => `<div id="root">${rootHtml}</div>`);
  }
  return html;
};

const write = (rel, content) => {
  const out = path.join(distDir, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, content);
};

// 1. One HTML file per route
for (const route of routes) {
  write(fileFor(route.path), assemble(route, headBlock(route), fullHtmlFor(route) ?? fallbackFor(route)));
}

// 2. Redirect stubs for retired URLs (meta refresh + canonical; also add real 301s in vercel.json)
for (const { from, to } of redirects) {
  const target = canonical(to);
  write(
    fileFor(from),
    `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>Redirecting…</title>` +
      `<link rel="canonical" href="${esc(target)}" /><meta http-equiv="refresh" content="0; url=${esc(target)}" />` +
      `<meta name="viewport" content="width=device-width, initial-scale=1" /></head>` +
      `<body><p>This page has moved to <a href="${esc(target)}">${esc(target)}</a>.</p></body></html>\n`,
  );
}

// 3. 404 page: noindex, no canonical, React renders <NotFound /> for the unknown path
{
  const block = [
    // No static noindex here on purpose: some hosts serve 404.html as the fallback for every URL, and a
    // noindex in it would de-index the whole site. <NotFound /> adds noindex at runtime instead, only
    // when the route really does not exist.
    '<title>ClassroomBuilder</title>',
  ]
    .map((l) => '    ' + l)
    .join('\n');
  write('404.html', assemble(null, block, null));
}

// 3b. _redirects for hosts that read it (Netlify, Cloudflare Pages and similar). public/_redirects is a
// plain "/* /index.html 200" SPA fallback, which is the safe default when this script does not run. Once
// it has run, that rule would serve the homepage's HTML (and canonical) for every URL, so map each page
// to its own file instead.
{
  const lines = [
    ...redirects.map(({ from, to }) => `${from}  ${to}  301`),
    ...routes.filter((r) => r.path !== '/').map((r) => `${r.path}  /${fileFor(r.path)}  200`),
    '/*  /404.html  404',
  ];
  write('_redirects', lines.join('\n') + '\n');
}

// 4. sitemap.xml generated from the same route list, so it can never drift from the pages that exist
const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  routes
    .map(
      (r) =>
        `  <url>\n    <loc>${canonical(r.path)}</loc>\n` +
        (r.lastmod ? `    <lastmod>${r.lastmod}</lastmod>\n` : '') +
        `    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority.toFixed(1)}</priority>\n  </url>`,
    )
    .join('\n') +
  '\n</urlset>\n';
write('sitemap.xml', sitemap);
if (writePublic) fs.writeFileSync(path.join(root, 'public/sitemap.xml'), sitemap);

// 5. Validate what we just wrote
const problems = [];
const count = (html, re) => (html.match(re) ?? []).length;
for (const route of routes) {
  const file = path.join(distDir, fileFor(route.path));
  const html = fs.readFileSync(file, 'utf8');
  const where = `${route.path} (${path.relative(distDir, file)})`;
  if (count(html, /<title>/g) !== 1) problems.push(`${where}: expected exactly one <title>`);
  if (count(html, /rel="canonical"/g) !== 1) problems.push(`${where}: expected exactly one canonical`);
  if (!html.includes(`<link rel="canonical" href="${canonical(route.path)}" />`)) problems.push(`${where}: wrong canonical`);
  if (count(html, /<h1[ >]/g) !== 1) problems.push(`${where}: expected exactly one <h1>`);
  if (count(html, /name="description"/g) !== 1) problems.push(`${where}: expected exactly one meta description`);
  if (route.title.length > 62) problems.push(`${where}: title is ${route.title.length} chars (keep it under ~60)`);
  if (route.description.length > 160) problems.push(`${where}: description is ${route.description.length} chars (keep it under ~155)`);
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1].replace(/\\u003c/g, '<')); } catch { problems.push(`${where}: invalid JSON-LD`); }
  }
}
const titles = new Map();
for (const r of routes) {
  if (titles.has(r.title)) problems.push(`duplicate title: ${r.path} and ${titles.get(r.title)}`);
  titles.set(r.title, r.path);
}
for (const { from, to } of redirects) {
  if (!routes.some((r) => r.path === to)) problems.push(`redirect ${from} -> ${to}: target is not a route`);
}

if (process.env.SEO_REQUIRE_FULL_HTML === '1') {
  const missing = routes.filter((r) => !rendered.has(r.path)).map((r) => r.path);
  if (!renderPage) problems.push(`full-page renderer not found at ${path.relative(root, ssrEntry)}`);
  else if (missing.length) problems.push(`these pages fell back to the summary: ${missing.join(', ')}`);
}

if (problems.length) {
  console.error('postbuild-seo: found problems:\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log(
  `postbuild-seo: wrote ${routes.length} pages (${rendered.size} with full page text), ${redirects.length} redirect stub(s), 404.html, _redirects and sitemap.xml to ${path.relative(root, distDir) || '.'}`,
);
