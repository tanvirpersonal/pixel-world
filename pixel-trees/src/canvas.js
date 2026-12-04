// Browser side: sprite caching and drawing onto a 2D canvas. The generator
// itself never touches the DOM, so it also runs in workers and on servers.

import { generateTree } from './generate.js';

function defaultSurface(width, height) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function toCanvas(sprite, createSurface = defaultSurface) {
  const canvas = createSurface(sprite.width, sprite.height);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(sprite.width, sprite.height);
  image.data.set(sprite.data);
  ctx.putImageData(image, 0, 0);
  return { image: canvas, width: sprite.width, height: sprite.height, anchorX: sprite.anchorX, anchorY: sprite.anchorY };
}

const keyOf = (t, season) => `${t.species}|${t.size}|${t.seed}|${season}`;

/** Least-recently-used cache of rendered trees. */
export function createTreeCache({ maxEntries = 600, createSurface = defaultSurface } = {}) {
  const entries = new Map();

  function get(tree, season = 'summer') {
    const key = keyOf(tree, season);
    let entry = entries.get(key);
    if (entry) {
      entries.delete(key);
      entries.set(key, entry);
      return entry;
    }
    const made = generateTree({ species: tree.species, size: tree.size, seed: tree.seed, season });
    entry = {
      body: toCanvas(made, createSurface),
      shadow: toCanvas(made.shadow, createSurface),
      litter: toCanvas(made.litter, createSurface),
      collider: made.collider,
    };
    entries.set(key, entry);
    while (entries.size > maxEntries) entries.delete(entries.keys().next().value);
    return entry;
  }

  /**
   * Render missing sprites within a time budget, e.g. during loading or ahead of
   * the camera. Returns how many are still missing, so calling until 0 always
   * ends: requests beyond the cache's capacity are ignored.
   */
  function prewarm(trees, season = 'summer', budgetMs = 6) {
    const wanted = new Map();
    for (const tree of trees) {
      if (wanted.size >= maxEntries) break;
      wanted.set(keyOf(tree, season), tree);
    }
    const missing = [];
    for (const [key, tree] of wanted) {
      // Refresh what is already here so new sprites do not evict it.
      if (entries.has(key)) get(tree, season);
      else missing.push(tree);
    }
    const start = performance.now();
    let made = 0;
    while (made < missing.length && (made === 0 || performance.now() - start < budgetMs)) {
      get(missing[made++], season);
    }
    return missing.length - made;
  }

  return { get, prewarm, clear: () => entries.clear(), get size() { return entries.size; } };
}

const blit = (ctx, sprite, x, y) => ctx.drawImage(sprite.image, x - sprite.anchorX, y - sprite.anchorY);

/**
 * Draw trees in two passes: everything flat on the ground, then trunks and
 * crowns depth-sorted together with the game's own entities.
 *
 * @param camera    world position of the canvas' top-left corner, in art pixels
 * @param entities  [{ y, draw(ctx, camera) }] to interleave by y
 * @param focus     {x, y} world point (usually the player); trees that would
 *                  hide it turn translucent
 */
export function drawTrees(ctx, trees, { cache, season = 'summer', camera = { x: 0, y: 0 }, entities = [], focus = null }) {
  ctx.imageSmoothingEnabled = false;
  const camX = Math.round(camera.x);
  const camY = Math.round(camera.y);
  const placed = trees.map((tree) => ({ tree, y: tree.y, art: cache.get(tree, season) }));

  for (const { tree, art } of placed) {
    blit(ctx, art.shadow, Math.round(tree.x) - camX, Math.round(tree.y) - camY);
    blit(ctx, art.litter, Math.round(tree.x) - camX, Math.round(tree.y) - camY);
  }

  const queue = [...placed, ...entities.map((entity) => ({ entity, y: entity.y }))].sort((a, b) => a.y - b.y);
  for (const item of queue) {
    if (item.entity) {
      item.entity.draw(ctx, camera);
      continue;
    }
    const { tree, art } = item;
    const { body } = art;
    const left = tree.x - body.anchorX;
    const top = tree.y - body.anchorY;
    const hides = focus && focus.y < tree.y
      && focus.x > left + body.width * 0.12 && focus.x < left + body.width * 0.88
      && focus.y > top;
    const alpha = ctx.globalAlpha;
    if (hides) ctx.globalAlpha = alpha * 0.45;
    blit(ctx, body, Math.round(tree.x) - camX, Math.round(tree.y) - camY);
    ctx.globalAlpha = alpha;
  }
}
