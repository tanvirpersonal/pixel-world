// One chart of every species (columns) in every season (rows).
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { generateTree, SPECIES_NAMES, SEASONS } from '../src/index.js';
import { createSheet, blit, blitTree } from './sheet.js';
import { writePng } from './png.js';

const out = fileURLToPath(new URL('../preview/', import.meta.url));
mkdirSync(out, { recursive: true });
const GROUND = { spring: [134, 170, 92], summer: [112, 152, 80], autumn: [154, 142, 86], winter: [188, 200, 216] };
const W = 124;
const H = 122;
const sheet = createSheet(W * SPECIES_NAMES.length, H * SEASONS.length, [0, 0, 0]);
SEASONS.forEach((season, row) => {
  const band = createSheet(sheet.width, H, GROUND[season]);
  blit(sheet, { ...band, anchorX: 0, anchorY: 0 }, 0, row * H);
  SPECIES_NAMES.forEach((species, col) => {
    blitTree(sheet, generateTree({ species, season, seed: 7 }), col * W + W / 2, row * H + H - 12);
  });
});
writePng(`${out}all-species-all-seasons.png`, sheet, 2);
