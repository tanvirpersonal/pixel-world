// Renders review sheets into ./preview.  Usage: node tools/preview.js [seed]
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { generateTree, SPECIES_NAMES, SEASONS } from '../src/generate.js';
import { createSheet, blitTree } from './sheet.js';
import { writePng } from './png.js';

const seed = Number(process.argv[2] ?? 7);
const out = fileURLToPath(new URL('../preview/', import.meta.url));
mkdirSync(out, { recursive: true });
const GROUND = { spring: [134, 170, 92], summer: [112, 152, 80], autumn: [154, 142, 86], winter: [188, 200, 216] };
const CELL = 132;

for (const season of SEASONS) {
  const sheet = createSheet(CELL * 4, CELL * 2, GROUND[season]);
  SPECIES_NAMES.forEach((species, i) => {
    const tree = generateTree({ species, season, seed });
    blitTree(sheet, tree, (i % 4) * CELL + CELL / 2, Math.floor(i / 4) * CELL + CELL - 16);
  });
  writePng(`${out}species-${season}.png`, sheet, 3);
}
console.log('preview sheets written to', out);
