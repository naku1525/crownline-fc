// Entrypoint for Crownline FC (Node 22, standard library only).
// Copies static game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output)
// and generates a deterministic /output/dossier.json via vendor/makefun-game.ts.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTreeClean(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true, mode: 0o755 });
  try {
    chmodSync(dstDir, 0o755);
  } catch {
    // Windows ignores POSIX chmod bits safely.
  }
  const entries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = join(srcDir, entry.name);
    const dstPath = join(dstDir, entry.name);
    const st = statSync(srcPath);
    if (st.isDirectory()) {
      copyTreeClean(srcPath, dstPath);
    } else if (st.isFile()) {
      const content = readFileSync(srcPath);
      writeFileSync(dstPath, content, { mode: 0o644 });
      try {
        chmodSync(dstPath, 0o644);
      } catch {
        // Ignore on Windows.
      }
    }
  }
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyTreeClean(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  const shotsDst = join(OUTPUT_DIR, 'screenshots');
  mkdirSync(shotsDst, { recursive: true, mode: 0o755 });
  if (existsSync(shotsSrc)) {
    copyTreeClean(shotsSrc, shotsDst);
  }

  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, CAPS);
    const dossierPath = join(OUTPUT_DIR, 'dossier.json');
    writeFileSync(dossierPath, dossierBytes, { mode: 0o644 });
    try {
      chmodSync(dossierPath, 0o644);
    } catch {
      // Ignore on Windows.
    }
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Crownline FC dossier error (${err.limit ?? 'validation'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
