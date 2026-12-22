// main.ts — hand-in program for Ember Coast Grand Prix.
// Copies game/ and screenshots/ to /output (or MAKEFUN_OUTPUT_DIR outside
// the grader) and writes dossier.json with the kit's buildDossier.
// Deterministic: sorted walks, no timestamps, byte-identical repeat runs.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps from this competition's gate (see kit RULES.txt).
const DOSSIER_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTreeSorted(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyTreeSorted(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
    } else {
      throw new Error(`refusing to copy non-regular file: ${relative(repoRoot, from)}`);
    }
  }
}

function main(): void {
  for (const required of ['game/index.html', 'screenshots']) {
    if (!existsSync(join(repoRoot, required))) {
      throw new Error(`missing ${required} next to main.ts`);
    }
  }
  // Start from a clean output so stale files can never leak into an entry.
  for (const name of ['game', 'screenshots', 'dossier.json']) {
    rmSync(join(outputDir, name), { recursive: true, force: true });
  }
  mkdirSync(outputDir, { recursive: true });
  copyTreeSorted(join(repoRoot, 'game'), join(outputDir, 'game'));
  copyTreeSorted(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(repoRoot, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`wrote ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
}

main();
