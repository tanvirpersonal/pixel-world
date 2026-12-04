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

  function prewarm(trees, season = 'summer', budgetMs = 6) {
    const wanted = new Map();
    for (const tree of trees) {
      if (wanted.size >= maxEntries) break;
      wanted.set(keyOf(tree, season), tree);
    }
    const missing = [];
    for (const [key, tree] of wanted) {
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

/** Draw trees depth-sorted with entities; a deterministic breeze gently sways each crown. */
export function drawTrees(ctx, trees, {
  cache, season = 'summer', camera = { x: 0, y: 0 }, entities = [], focus = null,
  windTime = 0, windStrength = 0,
}) {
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
    const phase = (tree.x * 0.013 + tree.y * 0.007) % (Math.PI * 2);
    const sway = Math.sin(windTime * 1.15 + phase) * 0.022 * Math.max(0, Math.min(1, windStrength));
    const drawX = Math.round(tree.x) - camX;
    const drawY = Math.round(tree.y) - camY;
    if (sway) {
      ctx.save();
      ctx.translate(drawX, drawY);
      ctx.rotate(sway);
      ctx.drawImage(body.image, -body.anchorX, -body.anchorY);
      ctx.restore();
    } else {
      blit(ctx, body, drawX, drawY);
    }
    ctx.globalAlpha = alpha;
  }
}
