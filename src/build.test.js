// @vitest-environment node
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { vi } from 'vitest';
import { build } from 'vite';

const testFile = /(?:^|\/)(?:test|tests|__tests__|e2e|playwright-report|test-results)\/|(?:^|\/)(?:playwright\.config\.[cm]?[jt]s|setupTests\.[jt]sx?|test-format\.js)$|(?:^|\/)[^/]+\.(?:test|spec|e2e)\.[cm]?[jt]sx?$/i;
const testDependency = /(?:^|\/)node_modules\/(?:@playwright\/|playwright(?:-core|-test)?\/|@vitest\/|vitest\/|@testing-library\/)/;
const normalise = file => file.replace(/\\/g, '/').split('?')[0];

const publicFiles = async directory => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? publicFiles(file) : [file];
  }));
  return files.flat();
};

test('production build excludes test files and test dependencies', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  try {
    const result = await build({ configFile: path.resolve('vite.config.mjs'), build: { write: false }, logLevel: 'silent' });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap(bundle => bundle.output);
    const modules = outputs.flatMap(output => output.type === 'chunk' ? Object.keys(output.modules) : []).map(normalise);
    const files = [...outputs.map(output => output.fileName), ...await publicFiles(path.resolve('public'))].map(normalise);

    expect(modules.some(module => module.endsWith('/src/App.jsx'))).toBe(true);
    expect(modules.filter(module => testFile.test(module) || testDependency.test(module))).toEqual([]);
    expect(files.filter(file => testFile.test(file) || testDependency.test(file))).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
  }
}, 30000);
