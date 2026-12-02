import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LegalMarkdown } from '../../src/shared/legal/LegalMarkdown';

describe('legal document rendering', () => {
  it('escapes HTML, refuses unsafe link schemes and preserves HTTPS links', () => {
    const markup = renderToStaticMarkup(<LegalMarkdown text={[
      '# Synthetic terms',
      '<img src=x onerror=alert(1)>',
      '[Invalid](javascript:alert(1))',
      '[Website](https://example.invalid/terms)',
    ].join('\n\n')} />);
    expect(markup).toContain('<h1>Synthetic terms</h1>');
    expect(markup).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(markup).toContain('href="https://example.invalid/terms"');
    expect(markup).not.toContain('href="javascript:');
    expect(markup).not.toContain('<img');
  });

  it('preserves section headings, emphasis and privacy-table headers', () => {
    const markup = renderToStaticMarkup(<LegalMarkdown text={[
      '# Synthetic privacy',
      '### Categories',
      '| Category | Status |\n|---|---|\n| Account | **Synthetic** |',
    ].join('\n\n')} />);
    expect(markup).toContain('<h2>Categories</h2>');
    expect(markup).toContain('<th scope="col">Category</th>');
    expect(markup).toContain('<strong>Synthetic</strong>');
  });
});
