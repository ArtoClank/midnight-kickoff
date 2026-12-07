// Midnight Kickoff — main.ts (the hand-in program, Node 22, stdlib only)
// The game is plain static files under game/ and the screenshots under
// screenshots/. This program copies both to /output and writes
// /output/dossier.json with the kit's vendored library, exactly as the
// scorer expects. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the scorer would refuse, so a local run
// fails loudly here instead of at submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every plain file under a directory, with sizes, walked recursively. */
function walkFiles(dir: string, base = ''): { path: string; bytes: number }[] {
  const found: { path: string; bytes: number }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = base === '' ? entry.name : `${base}/${entry.name}`;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walkFiles(full, rel));
    else if (entry.isFile()) found.push({ path: rel, bytes: lstatSync(full).size });
    else found.push({ path: rel, bytes: -1 }); // symlink or special file: refused below
  }
  return found;
}

/** Plain-language list of every cap this entry breaks, before we build. */
function findProblems(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
  }
  const gameFiles = existsSync(gameDir) ? walkFiles(gameDir) : [];
  const bad = gameFiles.filter((f) => f.bytes < 0);
  for (const f of bad) problems.push(`game/${f.path} is a symbolic link or special file (game/ holds plain files only)`);
  const total = gameFiles.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);
  if (gameFiles.length > caps.game_max_files) problems.push(`game/ has ${gameFiles.length} files (max ${caps.game_max_files})`);
  if (total > caps.game_max_bytes) problems.push(`game/ comes to ${total} bytes (max ${caps.game_max_bytes})`);
  const long = gameFiles.filter((f) => Buffer.byteLength(f.path) > caps.game_path_max_bytes);
  for (const f of long.slice(0, 3)) problems.push(`game/${f.path} is over ${caps.game_path_max_bytes} bytes long as a path`);
  const index = gameFiles.find((f) => f.path === 'index.html');
  if (index && index.bytes > 1048576) problems.push(`game/index.html is ${index.bytes} bytes (max 1048576)`);
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing (it holds 3 or 4 PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name (letters, digits and . _ -, not starting with . or -)`);
    }
  }
  return problems;
}

const problems = findProblems();
if (problems.length > 0) {
  console.error('main.ts: refusing to build the dossier:');
  for (const p of problems) console.error(`  ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
    const gameCount = walkFiles(join(out, 'game')).length;
    console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossierBytes} bytes, ${gameCount} game files)`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
