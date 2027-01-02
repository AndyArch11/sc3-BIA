// @vitest-environment node
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

test('the patched archiver dependency handles directories and globs', async () => {
  const require = createRequire(import.meta.resolve('exceljs-community/package.json'));
  const { ZipArchive } = await import(pathToFileURL(require.resolve('archiver')).href);
  const unzipper = require('unzipper');
  const directory = path.resolve('public');
  const archive = new ZipArchive();
  const chunks = [];
  archive.on('data', chunk => chunks.push(chunk));
  const finished = once(archive, 'end');

  archive.directory(directory, 'directory');
  archive.glob('*.txt', { cwd: directory }, { prefix: 'glob' });
  await archive.finalize();
  await finished;

  const zip = await unzipper.Open.buffer(Buffer.concat(chunks));
  const expected = await readFile(path.join(directory, 'robots.txt'), 'utf8');
  for (const name of ['directory/robots.txt', 'glob/robots.txt']) {
    const file = zip.files.find(entry => entry.path === name);
    expect(file).toBeDefined();
    expect((await file.buffer()).toString('utf8')).toBe(expected);
  }
});
