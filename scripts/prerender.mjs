import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { Link } from 'react-router-dom';
import { publishedLegalPages } from './legal-release.mjs';

// The same component supplies both crawlable HTML and the interactive landing.
// No browser, backend or additional SSR service is needed at deployment time.
const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  mode: 'production',
});
try {
  const { LandingPage } = await vite.ssrLoadModule('/src/marketing/LandingPage.tsx');
  const { SearchLandingPage, NotFoundPage } = await vite.ssrLoadModule(
    '/src/marketing/SearchLandingPage.tsx',
  );
  const { SEARCH_PAGES } = await vite.ssrLoadModule('/src/marketing/searchPages.ts');
  const { JOURNEY_PAGES } = await vite.ssrLoadModule('/src/marketing/journeyPages.ts');
  const { JourneyMarketingPage } = await vite.ssrLoadModule('/src/marketing/JourneyMarketingPage.tsx');
  const { getPageMetadata, renderSeoHead, SITE_URL } =
    await vite.ssrLoadModule('/src/marketing/seo.ts');
  const template = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  if (!template.includes('<div id="root"></div>') || !template.includes('<!-- codoc-seo:start -->'))
    throw new Error('Prerender placeholders missing');
  // Dynamic routes must start with an empty shell, never the homepage markup.
  // Keep prerendered marketing pages independent for search engines.
  await writeFile(new URL('../dist/app.html', import.meta.url), template.replace(
    /<meta name="robots" content="[^"]*"\s*\/>/,
    '<meta name="robots" content="noindex, follow" />',
  ));
  const { LEGAL_ROUTES } = await vite.ssrLoadModule('/src/shared/legal/routes.ts');
  const { LegalMarkdown } = await vite.ssrLoadModule('/src/shared/legal/LegalMarkdown.tsx');
  const legal = await publishedLegalPages(LEGAL_ROUTES);
  const element = React.createElement;
  const pages = [
    ...legal.map(page => ({
      path: page.path,
      legal: page,
      Component: () => element('main', { className: 'legal-page' },
        element(Link, { to: '/' }, 'CoDoc'),
        element('article', { lang: page.document.version.locale }, element(LegalMarkdown, { text: page.document.content }))),
    })),
    { path: '/', Component: LandingPage },
    ...SEARCH_PAGES.map((page) => ({ path: page.path, Component: SearchLandingPage })),
    ...JOURNEY_PAGES.map(page => ({path:page.path,Component:JourneyMarketingPage})),
    { path: '/404/', Component: NotFoundPage },
  ];
  for (const { path, Component, legal: release } of pages) {
    const markup = renderToString(
      React.createElement(
        StaticRouter,
        { location: vite.config.base + path.slice(1), basename: vite.config.base },
        React.createElement(Component),
      ),
    );
    const metadata = release
      ? { path, title: release.title, description: release.description, index: true }
      : getPageMetadata(path);
    const head = renderSeoHead(metadata) + (release ? '\n' + Object.entries(release.alternatives)
      .map(([language, href]) => `<link rel="alternate" hreflang="${language}" href="${SITE_URL}${href}" />`).join('\n') : '');
    const serialized = release ? JSON.stringify(release.document).replace(/</gu, '\\u003c') : '';
    const runtimeDocument = release
      ? `<script type="application/json" id="codoc-approved-legal" data-path="${path}">${serialized}</script>` : '';
    const html = template
      .replace(
        /<!-- codoc-seo:start -->[\s\S]*?<!-- codoc-seo:end -->/,
        () => `<!-- codoc-seo:start -->\n${head}\n<!-- codoc-seo:end -->`,
      )
      .replace('<div id="root"></div>', () => `<div id="root">${markup}</div>${runtimeDocument}`)
      .replace('<html lang="ru">', `<html lang="${release?.document.version.locale ?? 'ru'}">`);
    const directory = new URL(path === '/404/' ? '../dist/' : `../dist${path}`, import.meta.url);
    await mkdir(directory, { recursive: true });
    await writeFile(new URL(path === '/404/' ? '404.html' : 'index.html', directory), html);
  }
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .filter((page) => page.path !== '/404/')
    .map((page) => `  <url><loc>${SITE_URL}${page.path}</loc><lastmod>${new Date().toISOString().slice(0,10)}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`;
  await writeFile(new URL('../dist/sitemap.xml', import.meta.url), sitemap);
  console.log(`Prerendered ${pages.length - 1} public pages, 404 page and sitemap`);
} finally {
  await vite.close();
}
