#!/usr/bin/env node
// Correct the serverless function runtime in the Vercel build output.
//
// Why this exists: @astrojs/vercel v7 (the newest adapter for Astro 4) only
// knows how to emit Node 18/20 functions, and Vercel has discontinued both.
// Every build therefore produces a `nodejs18.x` function that Vercel now
// refuses, so deploys fail before anything reaches production. Until the project
// moves to Astro 5 + @astrojs/vercel v8 (which emits modern runtimes natively),
// this rewrites the emitted `.vc-config.json` to a supported runtime.
//
// Runs after `astro build` (see package.json "build"). Idempotent and safe: if
// the adapter is ever upgraded and already emits a supported runtime, this makes
// no change.

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const TARGET_RUNTIME = 'nodejs22.x';
const FUNCTIONS_DIR = '.vercel/output/functions';

async function findConfigs(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await findConfigs(p)));
    else if (entry.name === '.vc-config.json') out.push(p);
  }
  return out;
}

if (!existsSync(FUNCTIONS_DIR)) {
  console.log('[fix-vercel-runtime] no functions directory; nothing to do (static-only build).');
  process.exit(0);
}

const configs = await findConfigs(FUNCTIONS_DIR);
let changed = 0;
for (const file of configs) {
  const cfg = JSON.parse(await readFile(file, 'utf8'));
  if (cfg.runtime && cfg.runtime !== TARGET_RUNTIME && /^nodejs\d+\.x$/.test(cfg.runtime)) {
    const from = cfg.runtime;
    cfg.runtime = TARGET_RUNTIME;
    await writeFile(file, JSON.stringify(cfg, null, 2));
    console.log(`[fix-vercel-runtime] ${file}: ${from} -> ${TARGET_RUNTIME}`);
    changed++;
  }
}
console.log(`[fix-vercel-runtime] ${configs.length} function(s) checked, ${changed} rewritten.`);
