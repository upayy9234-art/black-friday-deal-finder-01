// DealVerdict entrypoint (Node 22, standard library only).
//
// The entry is a static Black Friday / Cyber Monday deal finder. The site
// itself lives in app/ as plain files with no build step and no network
// requests at runtime; every deal it shows is data in app/data.js, checked
// by hand against store pages and live deals roundups on 28 Nov 2026.
//
// This program hands the site in: it verifies the pieces the bounty asks
// for are present, copies app/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally), and writes
// dossier.json with the vendored make.fun library so the judge reads
// exactly the screenshots and source that were submitted.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function requireFile(relativePath: string): void {
  if (!existsSync(join(root, relativePath))) {
    throw new Error(`missing required entry file: ${relativePath}`);
  }
}

requireFile('app/index.html');
requireFile('app/data.js');
requireFile('vendor/makefun-frontend.ts');

const shots = existsSync(join(root, 'screenshots'))
  ? readdirSync(join(root, 'screenshots')).filter((name) => /\.(png|jpe?g)$/i.test(name))
  : [];
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
}

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'app'), join(outDir, 'app'), { recursive: true });
cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`DealVerdict handed in: app/ + ${shots.length} screenshots -> ${outDir}`);
