import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const preview = await readFile(new URL('../src/shared/legal/previewFixtures.ts', import.meta.url), 'utf8');
const marker = 'CODOC_SYNTHETIC_EDITOR_PREVIEW';
assert.ok(preview.includes(marker));

if (process.argv.includes('--dist')) {
  const dist = new URL('../dist/', import.meta.url);
  const walk = async (directory) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
      if (entry.isDirectory()) await walk(file);
      else if (/\.(?:html|js|json|map|xml)$/u.test(entry.name)) {
        const content = await readFile(file, 'utf8');
        assert.ok(!content.includes(marker), `Development preview in ${file.pathname}`);
      }
    }
  };
  await walk(dist);
  console.log('Verified public build contains no development legal preview');
}
