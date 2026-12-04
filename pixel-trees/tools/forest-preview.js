// Renders world scenes exactly as the placement system lays them out.
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { createForest, createGrove, generateTree } from '../src/index.js';
import { createSheet, blit } from './sheet.js';
import { writePng } from './png.js';

const out = fileURLToPath(new URL('../preview/', import.meta.url));
mkdirSync(out, { recursive: true });
const GROUND = { spring: [134, 170, 92], summer: [112, 152, 80], autumn: [154, 142, 86], winter: [188, 200, 216] };
const cache = new Map();
const art = (t, season) => {
  const key = `${t.species}${t.size}${t.seed}${season}`;
  if (!cache.has(key)) cache.set(key, generateTree({ ...t, season }));
  return cache.get(key);
};

function scene(file, trees, season, width, height, scale = 2) {
  const sheet = createSheet(width, height, GROUND[season]);
  // Speckle the ground so tree edges are judged against texture, not flat colour.
  for (let i = 0; i < width * height; i++) {
    const n = (Math.imul(i, 2654435761) >>> 0) % 97;
    if (n < 5) for (let k = 0; k < 3; k++) sheet.data[i * 4 + k] += n < 3 ? -8 : 9;
  }
  for (const t of trees) {
    blit(sheet, art(t, season).shadow, t.x, t.y);
    blit(sheet, art(t, season).litter, t.x, t.y);
  }
  for (const t of trees) blit(sheet, art(t, season), t.x, t.y);
  writePng(out + file, sheet, scale);
}

const W = 640;
const H = 400;
const view = { x: 0, y: 0, width: W, height: H };
const biomes = { summer: 'temperate', autumn: 'autumnwood', winter: 'conifer', spring: 'blossom' };
for (const [season, biome] of Object.entries(biomes)) {
  const forest = createForest({ seed: 12, biome, density: season === 'spring' ? 'normal' : 'dense' });
  scene(`forest-${season}.png`, forest.treesVisible(view), season, W, H);
}
scene('grove-summer.png', createGrove({ seed: 5, x: 200, y: 160, count: 7, radius: 120, biome: 'mixed' }), 'summer', 400, 260, 3);
console.log('scenes written to', out);
