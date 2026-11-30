#!/usr/bin/env node
// Round 9 (owner priority 0): build the owner/pilot preview of the Whiteout branch.
//
//   npm run build:preview      -> dist-preview/ (static; open with `npm run play`, or host anywhere)
//
// The preview is the production build with SKIFREE_PREVIEW=1: it defaults a first visit to Classic ·
// Whiteout Ridge · Normal · Sprint with the tutorial on, and shows a small build badge (commit and
// source hash). Save keys are unchanged. It is written to dist-preview/, never dist/ (the Pages build).
//
// After building it checks the output: build-info.json names a commit and preview: true, and nothing in
// the output is a source map, an env file, a playtest export or any file type the game does not ship.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'dist-preview');
process.env.SKIFREE_PREVIEW = '1';

const { build } = await import('vite');
// the preview host (a Claude artifact) serves no .skm files: the three rock meshes (~45 KB each) are
// inlined into the bundle as data: URLs, which scanModels.skmBytes decodes without fetching
await build({
  root: ROOT,
  logLevel: 'warn',
  build: { outDir: OUT, emptyOutDir: true, assetsInlineLimit: (file) => (file.endsWith('.skm') ? true : undefined) },
});

// only types the artifact host serves (the .skm meshes are inlined above)
const ALLOWED = new Set(['.html', '.js', '.css', '.json', '.webp']);
const files = [];
const walk = (d) => {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(relative(OUT, p).split(sep).join('/'));
  }
};
walk(OUT);

const problems = [];
for (const f of files) {
  const ext = extname(f).toLowerCase();
  if (!ALLOWED.has(ext)) problems.push(`unexpected file type: ${f}`);
  if (/(^|\/)(\.env|playtest_|P\d\.json)|\.map$/i.test(f)) problems.push(`must not ship: ${f}`);
}
let info = null;
try {
  info = JSON.parse(readFileSync(join(OUT, 'build-info.json'), 'utf8'));
} catch {
  problems.push('build-info.json missing or unreadable');
}
if (info && !/^[0-9a-f]{40}$/.test(info.gitHead)) problems.push(`build-info.json gitHead is ${info.gitHead}`);
if (info && info.preview !== true) problems.push('build-info.json is not marked preview');

let bytes = 0;
for (const f of files) bytes += statSync(join(OUT, f)).size;
console.log(`dist-preview: ${files.length} files, ${(bytes / 1048576).toFixed(1)} MB`);
if (info) console.log(`build: ${info.gitHead.slice(0, 7)} sources ${info.srcHash} built ${info.builtAt}`);
if (problems.length) {
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log('preview output checked: ok');
