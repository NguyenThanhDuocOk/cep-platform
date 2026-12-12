import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require = createRequire(import.meta.url);
const cache = new Map();
export function loadWikiModule(file) {
  const path = resolve(file);
  if (cache.has(path)) return cache.get(path).exports;
  const loaded = { exports: {} };
  cache.set(path, loaded);
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  new Function('require', 'module', 'exports', compiled)(
    (name) => {
      if (name === 'server-only') return {};
      if (name.startsWith('@/')) return loadWikiModule('src/' + name.slice(2) + '.ts');
      if (name.startsWith('.')) return loadWikiModule(resolve(dirname(path), name) + '.ts');
      return require(name);
    },
    loaded,
    loaded.exports
  );
  return loaded.exports;
}
