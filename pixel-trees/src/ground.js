// Everything that lies flat on the ground: the cast shadow, fallen litter and
// winter drifts. Kept as its own sprite so the game can draw it underneath
// characters and neighbouring trees.

import { Painter, MAT } from './painter.js';
import { valueNoise } from './random.js';

export function paintShadow(rng, radiusX, radiusY, seed) {
  const width = Math.ceil(radiusX * 2) + 6;
  const height = Math.ceil(radiusY * 2) + 6;
  const data = new Uint8ClampedArray(width * height * 4);
  const cx = width / 2 + radiusX * 0.06;
  const cy = height / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.hypot((x - cx) / radiusX, (y - cy) / radiusY)
        + (valueNoise(x / 3, y / 3, seed) - 0.5) * 0.35;
      let alpha = 0;
      if (d < 0.68) alpha = 90;
      else if (d < 0.86) alpha = 66;
      else if (d < 1 && (x + y) % 2 === 0) alpha = 66;
      if (!alpha) continue;
      const o = (y * width + x) * 4;
      data[o] = 16;
      data[o + 1] = 24;
      data[o + 2] = 44;
      data[o + 3] = alpha;
    }
  }
  return { width, height, anchorX: Math.round(width / 2), anchorY: Math.round(height / 2), data };
}

export function paintLitter(rng, ramps, radiusX, radiusY, season, trunkR, seed) {
  const painter = new Painter(-Math.ceil(radiusX) - 6, -Math.ceil(radiusY) - 6, Math.ceil(radiusX) * 2 + 12, Math.ceil(radiusY) * 2 + 12);
  const scatter = (count, fn) => {
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = Math.sqrt(rng.next());
      fn(Math.round(Math.cos(a) * d * radiusX), Math.round(Math.sin(a) * d * radiusY));
    }
  };

  if (season === 'winter') {
    const rx = trunkR * 3 + 4;
    const ry = trunkR + 2.5;
    for (let y = -Math.ceil(ry); y <= ry; y++) {
      for (let x = -Math.ceil(rx); x <= rx; x++) {
        const d = Math.hypot(x / rx, y / ry) + (valueNoise(x / 3, y / 3, seed) - 0.5) * 0.7;
        if (d < 1) painter.plot(x, y, 'snow', d > 0.75 ? 3 : y < 0 ? 5 : 4, 0, MAT.GRASS);
      }
    }
  }
  if (ramps) {
    scatter(Math.round((radiusX * radiusY) / 14), (x, y) => {
      const ramp = rng.pick(ramps);
      painter.plot(x, y, ramp, rng.int(3, 4), 1, MAT.GRASS);
      if (rng.chance(0.55)) painter.plot(x + 1, y, ramp, 2, 1, MAT.GRASS);
    });
  }
  return painter.toSprite();
}

/** Tufts that hug the trunk and seat it in the terrain (part of the tree body). */
export function paintTufts(painter, rng, season, trunkR) {
  const ramp = { spring: 'grassSpring', summer: 'grassSummer', autumn: 'grassAutumn', winter: 'snow' }[season];
  const count = rng.int(4, 6);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    const x = Math.round(side * rng.range(0.2, 2.2) * trunkR);
    const y = rng.int(1, 3);
    const tall = season === 'winter' ? 2 : rng.int(2, 4);
    for (let b = -2; b <= 2; b++) {
      const h = Math.max(1, tall - Math.abs(b) + rng.int(-1, 0));
      for (let k = 0; k < h; k++) {
        painter.plot(x + b, y - k, ramp, season === 'winter' ? 4 : k === h - 1 ? 4 : b > 0 ? 2 : 3, 300, MAT.GRASS);
      }
    }
  }
}

