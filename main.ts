// Golden Hour Fishing — the entrypoint (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output (or MAKEFUN_OUTPUT_DIR outside the grader), writes
// /output/dossier.json with the vendored make.fun library, then reads the
// output back and validates it, so a bad hand-in fails here and not at the
// gate. The two grader runs must write the same bytes.
//
// Run it locally before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: the text budget shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; game/ over 993 files, 48 MiB, or a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every plain file under a directory, as paths relative to it. */
function listFiles(dir: string, base = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(dir, base), { withFileTypes: true })) {
    const rel = base === '' ? entry.name : `${base}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listFiles(dir, rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found.sort();
}

/**
 * Read the output back and check it is a hand-in worth submitting: the
 * dossier parses and carries the cover plus every screenshot, the game tree
 * in /output is the game tree beside this file, and nothing is missing.
 * Returns the problems found, if any.
 */
function validateEntry(): string[] {
  const problems: string[] = [];
  const dossierPath = join(out, 'dossier.json');
  if (!existsSync(dossierPath)) return ['dossier.json is missing'];
  let dossier: { cover?: number; images?: { name: string }[]; text?: string };
  try {
    dossier = JSON.parse(readFileSync(dossierPath, 'utf8'));
  } catch {
    return ['dossier.json does not parse'];
  }
  const shots = existsSync(join(here, 'screenshots'))
    ? listFiles(join(here, 'screenshots'))
    : [];
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  const names = (dossier.images ?? []).map((image) => image.name);
  for (const shot of shots) {
    if (!names.includes(shot)) problems.push(`dossier.json is missing screenshot ${shot}`);
  }
  // cover is the index of the cover image in images, so 0 is a valid cover.
  if (typeof dossier.cover !== 'number' || dossier.cover < 0 || dossier.cover >= names.length) {
    problems.push('dossier.json has no cover image');
  }
  if (!dossier.text || !dossier.text.includes('game/src/main.js')) {
    problems.push('dossier.json text does not carry the game sources');
  }
  const repoGame = listFiles(join(here, 'game'));
  const outGame = listFiles(join(out, 'game'));
  if (JSON.stringify(repoGame) !== JSON.stringify(outGame)) {
    problems.push('game/ in /output is not the game/ beside main.ts');
  }
  for (const shot of shots) {
    const bytes = statSync(join(out, 'screenshots', shot)).size;
    if (bytes > 262144) problems.push(`screenshots/${shot} is ${bytes} bytes (max 262144)`);
  }
  return problems;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

if (process.exitCode !== 1) {
  const problems = validateEntry();
  if (problems.length > 0) {
    for (const problem of problems) console.error(`main.ts: ${problem}`);
    process.exitCode = 1;
  } else {
    const gameFiles = listFiles(join(out, 'game')).length;
    const shotCount = listFiles(join(out, 'screenshots')).length;
    const dossierBytes = statSync(join(out, 'dossier.json')).size;
    console.log(`main.ts: handed in ${gameFiles} game files, ${shotCount} screenshots, dossier ${dossierBytes} bytes`);
  }
}
