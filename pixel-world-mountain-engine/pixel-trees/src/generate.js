// descriptor -> sprite. Pure and deterministic: no globals, no Math.random.

import { SPECIES } from './species/index.js';
import { Painter } from './painter.js';
import { createRandom, hashSeed } from './random.js';
import { paintLitter, paintShadow, paintTufts } from './ground.js';

/** Bump when a change would alter how existing seeds look. */
export const GENERATOR_VERSION = 1;

export const SPECIES_NAMES = Object.keys(SPECIES);
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

/** Nominal heights in art pixels. Leaf size is the same at every tree size. */
export const SIZES = { sapling: 38, small: 58, medium: 84, large: 112 };

/** Grow the skeleton only. Cheap, and identical for every season. */
function grow(species, seed, size) {
  const spec = Object.hasOwn(SPECIES, species) ? SPECIES[species] : null;
  if (!spec) throw new RangeError(`Unknown tree species: ${species}`);
  if (!Object.hasOwn(SIZES, size)) throw new RangeError(`Unknown size: ${size}`);

  // Structure never depends on the season, so a tree keeps its shape all year.
  const shape = createRandom(seed, species, size, 'shape');
  const H = SIZES[size] * shape.range(0.9, 1.1);
  const detail = Math.min(1, H / SIZES.medium);
  return { spec, H, model: spec.build(shape, H, detail) };
}

const colliderFor = ({ trunkR }) => ({
  x: -Math.ceil(trunkR * 1.2),
  y: -Math.ceil(trunkR * 1.4),
  width: Math.ceil(trunkR * 1.2) * 2,
  height: Math.ceil(trunkR * 1.4) + 1,
});

/** Solid trunk footprint relative to the anchor, without rendering the tree. */
export function getTreeCollider({ species = 'oak', seed = 0, size = 'medium' } = {}) {
  return colliderFor(grow(species, seed, size).model);
}

export function generateTree({ species = 'oak', seed = 0, size = 'medium', season = 'summer' } = {}) {
  if (!SEASONS.includes(season)) throw new RangeError(`Unknown season: ${season}`);
  const { spec, H, model } = grow(species, seed, size);

  const left = -Math.ceil(H * 0.95);
  const top = -Math.ceil(H * 1.3);
  const painter = new Painter(left, top, -left * 2, -top + 20);
  const noiseSeed = hashSeed(seed, species, 'noise');
  const dress = createRandom(seed, species, size, season);

  spec.paint(painter, model, season, dress, noiseSeed);
  painter.outline();
  paintTufts(painter, createRandom(seed, species, size, 'tufts'), season, model.trunkR);
  const body = painter.toSprite();

  const radiusX = Math.max(6, model.crown.rx * (season === 'winter' && species !== 'pine' ? 0.72 : 0.9));
  const radiusY = Math.max(3, radiusX * 0.3);
  const ground = createRandom(seed, species, size, season, 'ground');

  return {
    species, seed, size, season,
    version: GENERATOR_VERSION,
    ...body,
    shadow: paintShadow(ground, radiusX, radiusY, noiseSeed),
    litter: paintLitter(ground, spec.litter[season], radiusX, radiusY * 1.15, season, model.trunkR, noiseSeed),
    /** Solid footprint relative to the anchor: only the trunk blocks movement. */
    collider: colliderFor(model),
  };
}
