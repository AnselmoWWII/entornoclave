// Temporary compile diagnostic: batches of four, no artifacts written. Not a backend test.

import { build } from 'esbuild';
import { readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const apiRoot = path.join(projectRoot, 'api');
const outputRoot = path.join((await import('node:os')).tmpdir(), 'entornoclave-memory-diagnostic');

// ── Pass 1: TypeScript handlers in subdirectories ─────────────────────────
async function findTsHandlers(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const handlers = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      handlers.push(...await findTsHandlers(fullPath));
    } else if (
      entry.name.endsWith('.ts') &&
      !entry.name.startsWith('_') &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.d.ts')
    ) {
      handlers.push(fullPath);
    }
  }
  return handlers;
}

// ── Pass 2: Plain JS handlers at api/ root level ──────────────────────────
// NOTE: This pass only re-bundles JS files at the api/ root level (not subdirs).
// If TS handlers are ever added at the api/ root (not under api/<domain>/v1/),
// they would need to be handled in Pass 1 instead.
async function findJsHandlers(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter(e =>
      e.isFile() &&
      e.name.endsWith('.js') &&
      !e.name.startsWith('_') &&
      !e.name.endsWith('.test.js') &&
      !e.name.endsWith('.test.mjs')
    )
    .map(e => path.join(dir, e.name));
}

async function compileHandlers(handlers, label) {
  if (handlers.length === 0) {
    console.log(`${label}: nothing to compile`);
    return 0;
  }

  const results = await Promise.allSettled(
    handlers.map(async (entryPoint) => {
    const outfile = path.join(outputRoot, path.relative(apiRoot, entryPoint).replace(/\.ts$/, '.js'));
      const result = await build({
        logLevel: 'silent',
        write: false,
        entryPoints: [entryPoint],
        outfile,
        bundle: true,
        format: 'esm',
        platform: 'node',
        target: 'node20',
        treeShaking: true,
        allowOverwrite: true,
        loader: { '.ts': 'ts' },
      });
      const size = result.outputFiles[0].contents.byteLength;
      return { file: path.relative(projectRoot, outfile), size };
    })
  );

  let ok = 0, failed = 0;
  for (const result of results) {
    if (result.status === 'fulfilled') {
      const { file, size } = result.value;
      ok++;
    } else {
      failed++;
    }
  }
  return failed;
}

const tsHandlers = await findTsHandlers(apiRoot);
const jsHandlers = await findJsHandlers(apiRoot);

async function compileInBatches(handlers, label) {
  let failed = 0;
  for (let i = 0; i < handlers.length; i += 4) {
    failed += await compileHandlers(handlers.slice(i, i + 4), label);
  }
  return failed;
}
const tsFailed = await compileInBatches(tsHandlers, 'build-handlers [TS]');
const jsFailed = await compileInBatches(jsHandlers, 'build-handlers [JS]');

console.log('diagnostic-input-counts', tsHandlers.length, jsHandlers.length);
const totalFailed = tsFailed + jsFailed;
console.log(`\nbuild-handlers: complete (${totalFailed} failures)`);
console.log('diagnostic-node-maxrss-kib', process.resourceUsage().maxRSS);
const peak = await (await import('node:fs/promises')).readFile('/sys/fs/cgroup/memory.peak', 'utf8').then(s => Number.parseInt(s, 10)).catch(() => null);
console.log('diagnostic-cgroup-peak-bytes', peak);
if (totalFailed > 0) throw new Error('diagnostic failures');

