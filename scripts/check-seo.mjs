import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { publishedLegalPages } from './legal-release.mjs';

const root = new URL('../dist/', import.meta.url);
const appShell = await readFile(new URL('app.html', root), 'utf8');
assert.match(appShell, /<div id="root"><\/div>/, 'Dynamic routes must not flash the homepage');
assert.doesNotMatch(appShell, /<h1(?:\s|>)/, 'App shell must not contain marketing content');
assert.match(appShell, /name="robots" content="noindex, follow"/);
const sitemap = await readFile(new URL('sitemap.xml', root), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
const registry = await createServer({ server: { middlewareMode: true }, appType: 'custom', mode: 'production' });
const builderHref = `${registry.config.base}sites/new`;
let expectedPaths; let approved;
try {
  const { SEARCH_PAGES } = await registry.ssrLoadModule('/src/marketing/searchPages.ts');
  const { JOURNEY_PAGES } = await registry.ssrLoadModule('/src/marketing/journeyPages.ts');
  const { LEGAL_ROUTES } = await registry.ssrLoadModule('/src/shared/legal/routes.ts');
  approved = await publishedLegalPages(LEGAL_ROUTES);
  expectedPaths = [...approved.map(page => page.path), '/', ...SEARCH_PAGES.map(page => page.path), ...JOURNEY_PAGES.map(page => page.path)];
} finally { await registry.close(); }
assert.deepEqual(urls.map(url => url.pathname).sort(), expectedPaths.sort(), 'Sitemap must cover every registered public page exactly once');
for (const path of ['/solutions/','/website-builder/','/invitations-online/','/certificates-with-qr/','/qr-menu/', '/qr-business-cards/', '/product-labels/', '/price-tags-with-reviews/', '/property-cards/', '/travel-itineraries/']) {
  assert.ok(urls.some(url=>url.pathname===path),`Missing discoverable service page: ${path}`);
}
const titles = new Set(),
  descriptions = new Set();
for (const url of urls) {
  assert.equal(url.origin, 'https://www.codoc.site');
  const html = await readFile(new URL(`${url.pathname.slice(1)}index.html`, root), 'utf8');
  const release = approved.find(page => page.path === url.pathname);
  assert.ok(html.includes(`<html lang="${release?.document.version.locale ?? 'ru'}">`));
  if (release) {
    for (const [locale, path] of Object.entries(release.alternatives))
      assert.ok(html.includes(`hreflang="${locale}" href="${new URL(path, url.origin).href}"`));
    assert.ok(html.includes(release.document.version.contentHash));
  }
  assert.equal(
    (html.match(/<h1(?:\s|>)/g) ?? []).length,
    1,
    `${url.pathname}: expected one static H1`,
  );
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
  assert.ok(title && description, `${url.pathname}: missing metadata`);
  assert.ok(!titles.has(title) && !descriptions.has(description), 'Public metadata must be unique');
  titles.add(title);
  descriptions.add(description);
  assert.ok(html.includes(`<link rel="canonical" href="${url.href}"`));
  assert.ok(html.includes('name="robots" content="index, follow"'));
  const data = html.match(
    /<script id="codoc-structured-data" type="application\/ld\+json">([\s\S]+?)<\/script>/,
  )?.[1];
  assert.ok(data, 'Structured data missing');
  const structured = JSON.parse(data);
  if (['/solutions/','/website-builder/','/invitations-online/','/certificates-with-qr/','/qr-menu/'].includes(url.pathname)) {
    assert.ok(structured['@graph'].some(item=>item['@type']==='WebApplication'),'Service application markup missing');
    assert.ok(structured['@graph'].some(item=>item['@type']==='FAQPage'),'Visible FAQ markup missing');
    assert.ok(html.includes(`href="${builderHref}"`),'Constructor must be discoverable in static HTML');
  }
  assert.ok(
    !/<link[^>]+(?:konva-vendor|tiptap-vendor|WorkspaceRuntime|Editor-)/.test(html),
    'Editor code should not be preloaded on a public page',
  );
  assert.ok(html.includes('href="/"') || html.includes('CoDoc'));
}
const missing = await readFile(new URL('404.html', root), 'utf8');
assert.ok(missing.includes('name="robots" content="noindex, nofollow"'));
assert.ok(!missing.includes('rel="canonical"'));
console.log(
  `SEO checks passed: ${urls.length} static public pages, unique metadata, canonical URLs, JSON-LD and 404`,
);
