// World placement. A forest is an infinite, deterministic field of trees: any
// rectangle can be queried in any order and always yields the same trees, with
// no seams between chunks. Only the player's changes need saving.

import { cellNoise, createRandom, hashSeed, valueNoise } from './random.js';
import { GENERATOR_VERSION, SPECIES_NAMES, SIZES } from './generate.js';

export const BIOMES = {
  temperate: { oak: 4, maple: 2, birch: 2 },
  conifer: { pine: 6, birch: 1 },
  birchwood: { birch: 5, pine: 1, maple: 1 },
  autumnwood: { maple: 4, oak: 2, birch: 2 },
  orchard: { apple: 4, cherry: 1 },
  blossom: { cherry: 5, maple: 1 },
  riverside: { willow: 3, birch: 2, oak: 1 },
  tropical: { palm: 1 },
  mixed: { oak: 3, pine: 2, birch: 2, maple: 2, apple: 1, cherry: 1, willow: 1 },
};

export const DENSITIES = {
  sparse: { fill: 0.16, clearing: 0.35, spacing: 1.5 },
  normal: { fill: 0.55, clearing: 0.3, spacing: 1.15 },
  dense: { fill: 0.95, clearing: 0.16, spacing: 0.85 },
};

const DEFAULT_SIZES = { sapling: 1, small: 3, medium: 5, large: 2 };
/** Ground radius each size claims, in art pixels. */
const FOOTPRINT = { sapling: 9, small: 14, medium: 22, large: 30 };
const CELL = 24;

function weighted(weights, roll) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  let remaining = roll * entries.reduce((sum, [, w]) => sum + w, 0);
  for (const [name, w] of entries) {
    remaining -= w;
    if (remaining <= 0) return name;
  }
  return entries[entries.length - 1][0];
}

function checkWeights(weights, known, kind) {
  const entries = Object.entries(weights);
  for (const [name, w] of entries) {
    if (!known.includes(name)) throw new RangeError(`Unknown ${kind}: ${name}`);
    if (!(w >= 0)) throw new RangeError(`Weight for ${name} must be a positive number`);
  }
  if (!entries.some(([, w]) => w > 0)) throw new RangeError(`No ${kind} has a positive weight`);
}

function resolveMix(biome) {
  const mix = typeof biome === 'string' ? (Object.hasOwn(BIOMES, biome) ? BIOMES[biome] : null) : biome;
  if (!mix) throw new RangeError(`Unknown biome: ${biome}`);
  checkWeights(mix, SPECIES_NAMES, 'species');
  return mix;
}

/** A pool of `variants` seeds per species and size keeps sprite memory bounded. */
function treeSeed(worldSeed, species, size, rng, variants) {
  return variants > 0
    ? hashSeed(worldSeed, species, size, rng.int(0, variants - 1))
    : hashSeed(worldSeed, species, size, 'unique', rng.next());
}

/**
 * @param options  seed, biome, density, sizes, variants (0 = every tree unique)
 * @param hooks    canPlace(tree) -> boolean, to keep trees off water, paths, etc.
 *                 It only hides trees, so changing it never makes others move.
 */
export function createForest(options = {}, { canPlace } = {}) {
  const {
    seed = 1, biome = 'temperate', density = 'normal', sizes = DEFAULT_SIZES, variants = 16,
  } = options;
  const mix = resolveMix(biome);
  checkWeights(sizes, Object.keys(SIZES), 'size');
  if (!Object.hasOwn(DENSITIES, density)) throw new RangeError(`Unknown density: ${density}`);
  const profile = DENSITIES[density];
  const salt = hashSeed(seed, 'forest');
  const removed = new Set(options.removed ?? []);
  const cache = new Map();
  const reach = Math.ceil((FOOTPRINT.large * 2 * profile.spacing) / CELL) + 1;

  function candidate(cx, cy) {
    const key = `${cx},${cy}`;
    let tree = cache.get(key);
    if (tree !== undefined) return tree;
    const rng = createRandom(salt, cx, cy);
    const x = Math.floor((cx + rng.next()) * CELL);
    const y = Math.floor((cy + rng.next()) * CELL);
    const priority = rng.next();
    tree = null;
    // Large-scale noise opens clearings and thickens stands.
    const cover = valueNoise(x / 260, y / 260, salt) * 0.7 + valueNoise(x / 90, y / 90, salt + 1) * 0.3;
    if (cover > profile.clearing && rng.next() < profile.fill) {
      // Per-species noise makes like trees gather together.
      const local = {};
      Object.entries(mix).forEach(([name, w], i) => {
        const n = valueNoise(x / 170, y / 170, salt + 17 + i);
        local[name] = w * (0.08 + n * n * n * 2);
      });
      const species = weighted(local, rng.next());
      const size = weighted(sizes, rng.next());
      tree = { id: key, x, y, species, size, seed: treeSeed(seed, species, size, rng, variants), priority };
    }
    if (cache.size > 50000) cache.clear();
    cache.set(key, tree);
    return tree;
  }

  function isCrowded(tree, cx, cy) {
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if (!dx && !dy) continue;
        const other = candidate(cx + dx, cy + dy);
        if (!other || other.priority < tree.priority) continue;
        if (other.priority === tree.priority && cellNoise(cx, cy) < cellNoise(cx + dx, cy + dy)) continue;
        const gap = (FOOTPRINT[tree.size] + FOOTPRINT[other.size]) * profile.spacing;
        if (Math.hypot(other.x - tree.x, (other.y - tree.y) * 1.25) < gap) return true;
      }
    }
    return false;
  }

  /** Trees whose trunk base lies in [x, x+width) x [y, y+height), back to front. */
  function treesIn(x, y, width, height) {
    const found = [];
    for (let cy = Math.floor(y / CELL); cy <= Math.floor((y + height) / CELL); cy++) {
      for (let cx = Math.floor(x / CELL); cx <= Math.floor((x + width) / CELL); cx++) {
        const tree = candidate(cx, cy);
        if (!tree || removed.has(tree.id)) continue;
        if (tree.x < x || tree.x >= x + width || tree.y < y || tree.y >= y + height) continue;
        if (isCrowded(tree, cx, cy)) continue;
        const { priority, ...instance } = tree;
        if (canPlace && !canPlace(instance)) continue;
        found.push(instance);
      }
    }
    return found.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  return {
    treesIn,
    /** Trees that can show in a camera view, including ones rooted just outside it. */
    treesVisible: ({ x, y, width, height }) => treesIn(x - 110, y - 16, width + 220, height + 180),
    remove: (id) => void removed.add(id),
    restore: (id) => void removed.delete(id),
    /** Everything needed to rebuild this forest. Pass back to createForest. */
    toJSON: () => ({
      version: GENERATOR_VERSION, seed, biome, density, sizes, variants, removed: [...removed],
    }),
  };
}

/** A cluster of trees around a point, sorted back to front. */
export function createGrove({
  seed = 1, x = 0, y = 0, count = 5, radius = 90, biome = 'temperate', sizes = DEFAULT_SIZES, variants = 0,
} = {}, { canPlace } = {}) {
  const mix = resolveMix(biome);
  checkWeights(sizes, Object.keys(SIZES), 'size');
  const rng = createRandom(seed, 'grove');
  const trees = [];
  for (let attempt = 0; attempt < count * 40 && trees.length < count; attempt++) {
    const angle = rng.range(0, Math.PI * 2);
    const distance = Math.sqrt(rng.next()) * radius;
    const species = weighted(mix, rng.next());
    const size = weighted(sizes, rng.next());
    const tree = {
      id: `grove:${seed}:${trees.length}`,
      x: Math.round(x + Math.cos(angle) * distance),
      y: Math.round(y + Math.sin(angle) * distance * 0.65),
      species,
      size,
      seed: treeSeed(seed, species, size, rng, variants),
    };
    const clear = trees.every((o) =>
      Math.hypot(o.x - tree.x, (o.y - tree.y) * 1.25) >= (FOOTPRINT[o.size] + FOOTPRINT[size]) * 0.8);
    if (clear && (!canPlace || canPlace(tree))) trees.push(tree);
  }
  return trees.sort((a, b) => a.y - b.y || a.x - b.x);
}
