import { registerHooks } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'src');

function resolveFileWithExtensions(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.mjs`,
    `${basePath}.js`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
    path.join(basePath, 'index.js'),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // ignore fs probe error
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const rel = specifier.slice(2);
      const resolved = resolveFileWithExtensions(path.join(srcDir, rel));
      if (resolved) {
        return nextResolve(pathToFileURL(resolved).href, context);
      }
    }

    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
      try {
        const parentPath = fileURLToPath(context.parentURL);
        const basePath = path.resolve(path.dirname(parentPath), specifier);
        const resolved = resolveFileWithExtensions(basePath);
        if (resolved) {
          return nextResolve(pathToFileURL(resolved).href, context);
        }
      } catch {
        // fallback to default resolution
      }
    }

    return nextResolve(specifier, context);
  },
});
