import { readdir, rename, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Next.js 16 can export nested segment paths on Windows while the router
// always requests the corresponding dot-separated filenames.
const output = fileURLToPath(new URL('../out/', import.meta.url));

async function flattenSegments(route, directory, parts) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const source = join(directory, entry.name);
    const segment = [...parts, entry.name];
    if (entry.isDirectory()) await flattenSegments(route, source, segment);
    else if (entry.isFile() && entry.name.endsWith('.txt')) await rename(source, join(route, segment.join('.')));
  }
  await rmdir(directory);
}

async function visitRoutes(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const child = join(directory, entry.name);
    if (entry.name.startsWith('__next.')) await flattenSegments(directory, child, [entry.name]);
    else if (entry.name !== '_next') await visitRoutes(child);
  }
}

if (process.platform === 'win32') await visitRoutes(output);
