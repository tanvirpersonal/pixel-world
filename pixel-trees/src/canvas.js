// Browser side: sprite caching and drawing onto a 2D canvas. The generator
// itself never touches the DOM, so it also runs in workers and on servers.

import { generateTree } from './generate.js';
import { computeTreeMotion } from './animation.js';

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
const snapHalf = (v) => Math.round(v * 2) * 0.5;
const getInteraction = (interactions, id) => {
  if (!interactions) return null;
  return typeof interactions.get === 'function' ? interactions.get(id) ?? null : interactions[id] ?? null;
};

function drawBandTree(ctx, body, drawX, drawY, motion) {
  const { width: w, height: h, anchorX, anchorY, image } = body;
  const { bands, scaleX, scaleY, rotation, curtainSplit, trunkHalfRatio, curtainTopH } = motion;

  ctx.save();
  ctx.translate(drawX, drawY);
  if (rotation) ctx.rotate(rotation);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);

  const trunkHalf = Math.max(2, Math.round(w * trunkHalfRatio));
  const trunkL = Math.max(0, Math.round(anchorX - trunkHalf));
  const trunkR = Math.min(w, Math.round(anchorX + trunkHalf));

  for (let b = 0; b < bands; b++) {
    const sy = Math.floor((b * h) / bands);
    const sh = Math.floor(((b + 1) * h) / bands) - sy;
    if (sh <= 0) continue;
    const midY = sy + sh * 0.5;
    const normH = Math.max(0, Math.min(1, (anchorY - midY) / Math.max(1, anchorY)));
    const dy = -anchorY + sy;

    if (curtainSplit && normH > 0.05 && normH < curtainTopH) {
      const leftDx = snapHalf(motion.evalCurtainOffset(normH, -1));
      const trunkDx = snapHalf(motion.evalBandOffset(normH));
      const rightDx = snapHalf(motion.evalCurtainOffset(normH, 1));
      if (trunkL > 0) {
        ctx.drawImage(image, 0, sy, trunkL, sh, -anchorX + leftDx, dy, trunkL, sh);
      }
      const trunkW = trunkR - trunkL;
      if (trunkW > 0) {
        ctx.drawImage(image, trunkL, sy, trunkW, sh, -anchorX + trunkL + trunkDx, dy, trunkW, sh);
      }
      const rightW = w - trunkR;
      if (rightW > 0) {
        ctx.drawImage(image, trunkR, sy, rightW, sh, -anchorX + trunkR + rightDx, dy, rightW, sh);
      }
    } else {
      const dx = snapHalf(motion.evalBandOffset(normH));
      ctx.drawImage(image, 0, sy, w, sh, -anchorX + dx, dy, w, sh);
    }
  }
  ctx.restore();
}

/** Draw trees depth-sorted with entities; species-aware wind and interactions animate each crown. */
export function drawTrees(ctx, trees, {
  cache, season = 'summer', camera = { x: 0, y: 0 }, entities = [], focus = null,
  windTime = 0, windStrength = 0,
  animationType = 'species', previousAnimationType = animationType, animationBlend = 1,
  windAngle = 0.28, interactions = null,
}) {
  ctx.imageSmoothingEnabled = false;
  const camX = Math.round(camera.x);
  const camY = Math.round(camera.y);
  const placed = trees.map((tree) => {
    const art = cache.get(tree, tree.season ?? season);
    const motion = computeTreeMotion(tree, {
      windTime,
      windStrength,
      animationType,
      previousAnimationType,
      animationBlend,
      windAngle,
      interaction: getInteraction(interactions, tree.id),
    });
    return { tree, y: tree.y, art, motion };
  });

  for (const { tree, art, motion } of placed) {
    const baseAlpha = ctx.globalAlpha;
    if (motion.alpha < 1) ctx.globalAlpha = baseAlpha * motion.alpha;
    blit(
      ctx,
      art.shadow,
      Math.round(tree.x + motion.shadowShiftX) - camX,
      Math.round(tree.y + motion.shadowShiftY) - camY,
    );
    ctx.globalAlpha = baseAlpha;
    blit(ctx, art.litter, Math.round(tree.x) - camX, Math.round(tree.y) - camY);
  }

  const queue = [...placed, ...entities.map((entity) => ({ entity, y: entity.y }))].sort((a, b) => a.y - b.y);
  for (const item of queue) {
    if (item.entity) {
      item.entity.draw(ctx, camera);
      continue;
    }
    const { tree, art, motion } = item;
    const { body } = art;
    const left = tree.x - body.anchorX;
    const top = tree.y - body.anchorY;
    const hides = focus && focus.y < tree.y
      && focus.x > left + body.width * 0.12 && focus.x < left + body.width * 0.88
      && focus.y > top;
    const alpha = ctx.globalAlpha;
    let nextAlpha = alpha * motion.alpha;
    if (hides) nextAlpha *= 0.45;
    if (nextAlpha !== alpha) ctx.globalAlpha = nextAlpha;

    const drawX = Math.round(tree.x) - camX;
    const drawY = Math.round(tree.y) - camY;
    if (motion.mode === 'still') {
      blit(ctx, body, drawX, drawY);
    } else if (motion.mode === 'classic') {
      ctx.save();
      ctx.translate(drawX, drawY);
      ctx.rotate(motion.rotation);
      ctx.drawImage(body.image, -body.anchorX, -body.anchorY);
      ctx.restore();
    } else {
      drawBandTree(ctx, body, drawX, drawY, motion);
    }
    ctx.globalAlpha = alpha;
  }
}
