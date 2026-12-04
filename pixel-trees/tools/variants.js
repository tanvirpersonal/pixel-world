// Review sheet: one species per row across seeds and sizes.
// Usage: node tools/variants.js oak,pine summer
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { generateTree, SPECIES_NAMES } from '../src/generate.js';
import { createSheet, blitTree } from './sheet.js';
import { writePng } from './png.js';

const species = (process.argv[2] ?? SPECIES_NAMES.join(',')).split(',');
const season = process.argv[3] ?? 'summer';
const out = process.argv[4] ?? fileURLToPath(new URL('../preview/variants.png', import.meta.url));
mkdirSync(fileURLToPath(new URL('../preview/', import.meta.url)), { recursive: true });
const columns = [['sapling', 1], ['small', 2], ['medium', 3], ['medium', 4], ['medium', 5], ['large', 6]];
const widths = [60, 90, 134, 134, 134, 170];
const ROW = 150;
const sheet = createSheet(widths.reduce((a, b) => a + b), ROW * species.length, season === 'winter' ? [188, 200, 216] : [112, 152, 80]);
species.forEach((name, row) => {
  let x = 0;
  columns.forEach(([size, seed], i) => {
    blitTree(sheet, generateTree({ species: name, season, size, seed: seed * 101 }), x + widths[i] / 2, row * ROW + ROW - 12);
    x += widths[i];
  });
});
writePng(out, sheet, 2);
