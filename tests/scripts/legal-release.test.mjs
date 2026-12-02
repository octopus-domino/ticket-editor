import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { publishedLegalPages } from '../../scripts/legal-release.mjs';

const routes = [{ path: '/terms/', type: 'TERMS_OF_USE' }];
const effective = '2020-01-02T00:00:00Z';
const published = '2020-01-01T00:00:00Z';

test('prerender registry exposes only the matching effective approved UTF-8 bytes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'codoc-legal-test-'));
  const manifestPath = join(root, 'release.json');
  try {
    const documents = [];
    for (const [locale, title] of [['ru', 'Синтетические условия'], ['en', 'Synthetic terms']]) {
      const file = 'fixture.' + locale + '.md';
      const text = '# ' + title + '\n\nSynthetic fixture.\n';
      await writeFile(join(root, file), text);
      documents.push({
        id: '148d3770-f834-4328-aa8e-6b1856bbcab' + documents.length,
        type: 'TERMS_OF_USE', version: '1.0', locale, file,
        sha256: createHash('sha256').update(text).digest('hex'), byteLength: Buffer.byteLength(text),
        publishedAt: published, effectiveAt: effective, requiresAcceptance: true,
      });
    }
    const manifest = {
      product: 'CODOC', status: 'APPROVED', approvalReference: 'SYNTHETIC',
      contactEmail: 'fixture@example.invalid',
      roles: { rightsholder: 'Synthetic', serviceOperator: 'Synthetic', dataController: 'Synthetic' },
      documents,
    };
    await writeFile(manifestPath, JSON.stringify(manifest));
    assert.deepEqual(await publishedLegalPages(routes, manifestPath, Date.parse(published)), []);
    const pages = await publishedLegalPages(routes, manifestPath, Date.parse(effective));
    assert.deepEqual(pages.map(page => page.path).sort(), ['/terms/', '/terms/en/']);
    assert.deepEqual(pages[0].alternatives, { en: '/terms/en/', ru: '/terms/', 'x-default': '/terms/' });

    await writeFile(manifestPath, JSON.stringify({ ...manifest, product: 'PRIVATE_JOURNEY' }));
    await assert.rejects(publishedLegalPages(routes, manifestPath), /Approved CoDoc/);
    await writeFile(manifestPath, JSON.stringify({ ...manifest, roles: { ...manifest.roles, dataController: 'Other' } }));
    await assert.rejects(publishedLegalPages(routes, manifestPath), /matching CoDoc roles/);
    await writeFile(manifestPath, JSON.stringify(manifest));

    await writeFile(join(root, 'fixture.ru.md'), '# Changed terms\n');
    await assert.rejects(publishedLegalPages(routes, manifestPath), /noncanonical or mismatched/);
    const draft = '# Synthetic terms {{REQUIRED}}\n';
    await writeFile(join(root, 'fixture.ru.md'), draft);
    documents[0].sha256 = createHash('sha256').update(draft).digest('hex');
    documents[0].byteLength = Buffer.byteLength(draft);
    await writeFile(manifestPath, JSON.stringify(manifest));
    await assert.rejects(publishedLegalPages(routes, manifestPath), /Draft/);
  } finally {
    for (const file of ['fixture.ru.md', 'fixture.en.md', 'release.json']) {
      await unlink(join(root, file)).catch(error => { if (error.code !== 'ENOENT') throw error; });
    }
    await rmdir(root);
  }
});
