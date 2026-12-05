// Pine: a straight stem carrying whorls of drooping needle boughs.

import { BARK, buildRoots, curve, limb, paintWood } from '../wood.js';
import { MAT, clamp } from '../painter.js';
import { valueNoise } from '../random.js';

const RAMP = { spring: 'pineSpring', summer: 'pineSummer', autumn: 'pineAutumn', winter: 'pineWinter' };

function build(rng, H, detail) {
  const trunkR = Math.max(1.5, H * 0.045 * rng.range(0.9, 1.15));
  const lean = rng.range(-0.02, 0.02) * H;
  const top = { x: lean, y: -H * 0.93 };
  const limbs = [limb(curve({ x: 0, y: 0 }, { x: lean * 0.2, y: -H * 0.5 }, top, trunkR * 1.15, 0.5, 14), -1)];
  limbs.push(...buildRoots(rng, trunkR));

  const halfW = H * rng.range(0.22, 0.38);
  const base = H * rng.range(0.15, 0.3);
  const fullness = rng.range(0.72, 1.12);
  const tiers = Math.max(5, Math.round((9.5 + rng.range(-2.2, 2)) * (0.45 + detail * 0.55)));
  const boughs = [];
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1); // 0 = lowest whorl
    const y = -(base + (H * 0.9 - base) * Math.pow(f, 0.94));
    const x = lean * (-y / H);
    const reach = halfW * (1 - f * 0.83) * rng.range(0.86, 1.12);
    const thick = clamp(H * 0.125 * fullness * (1 - f * 0.5), 3, 16);
    const add = (dir, length, z, drop) => boughs.push({
      x, y: y + rng.range(-1.2, 1.2), dir, length, thick, drop, z: t * 3 + z, f,
    });
    // Side boughs give the silhouette; short front boughs give volume.
    add(-1, reach * rng.range(0.9, 1.1), 0, rng.range(0.3, 0.46));
    add(1, reach * rng.range(0.9, 1.1), 0, rng.range(0.3, 0.46));
    add(rng.range(-0.55, -0.25), reach * 0.95, 4, rng.range(0.5, 0.68));
    add(rng.range(0.25, 0.55), reach * 0.95, 4, rng.range(0.5, 0.68));
    add(rng.range(-0.8, -0.65), reach * rng.range(0.7, 0.95), 2, rng.range(0.4, 0.58));
    add(rng.range(0.65, 0.8), reach * rng.range(0.7, 0.95), 2, rng.range(0.4, 0.58));
    add(rng.range(-0.15, 0.15), reach * 0.65, 6, 1.0);
  }
  return { limbs, boughs, trunkR, top, crown: { x: lean, y: -H * 0.5, rx: halfW, ry: H * 0.42 } };
}

function paintBough(painter, rng, bough, ramp, crown) {
  const { x, y, dir, length, thick, drop, z } = bough;
  const steps = Math.max(3, Math.ceil(length * Math.max(0.55, Math.abs(dir))));
  const side = dir < 0 ? -1 : 1;
  const lit = dir < -0.5 ? 0.5 : dir > 0.5 ? -0.5 : 0.1;
  const high = clamp(-(y - crown.y) / crown.ry, -1, 1) * 0.35;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const px = x + dir * length * t;
    // Sags along its length, then lifts at the tip.
    const py = y + length * drop * (t * t * 0.55 + t * 0.45) - Math.max(0, t - 0.72) * length * 0.42;
    const width = thick * (1 - t * 0.72);
    // Ragged needle fringe: alternate long and short hanging strokes.
    const hang = Math.max(1, Math.round(width * rng.range(0.45, 1.05) * (s % 2 ? 0.62 : 1)));
    const above = Math.max(0, Math.round(width * 0.3));
    for (let k = -above; k <= hang; k++) {
      const v = (k + above) / (hang + above || 1);
      let tone = 4.1 - v * 3.1 + lit + high;
      if (s % 3 === 0) tone -= 0.8;
      if (v < 0.25 && rng.chance(0.16)) tone += 1;
      const slant = k > 0 ? side * Math.floor(k / 3) : 0;
      painter.plot(px + slant, py + k, ramp, clamp(tone, 1, 5), z + length * t * 0.12 - v, MAT.LEAF);
    }
  }
}

function paint(painter, model, season, rng, seed) {
  const { limbs, boughs, top, crown } = model;
  paintWood(painter, limbs, BARK.pine, seed);
  const ramp = RAMP[season];
  for (const bough of [...boughs].sort((a, b) => a.z - b.z)) paintBough(painter, rng, bough, ramp, crown);

  // Leader shoot.
  const peak = Math.round(top.y);
  for (let k = -5; k <= 7; k++) {
    const half = Math.max(0, Math.floor((k + 4) / 3.5));
    for (let dx = -half; dx <= half; dx++) {
      painter.plot(top.x + dx, peak + k + Math.abs(dx), ramp, dx < 0 ? 4 : dx > 0 ? 2 : 3, 200, MAT.LEAF);
    }
  }
  painter.castShadows(2.5);

  if (season === 'spring') {
    // Pale new growth at the bough tips.
    for (const b of boughs) {
      if (b.z % 3 !== 0 && !rng.chance(0.6)) continue;
      const tx = b.x + b.dir * b.length;
      const ty = b.y + b.length * b.drop - b.length * 0.118;
      for (let k = 0; k < 3; k++) painter.plot(tx - Math.sign(b.dir) * k, ty - (k === 1 ? 1 : 0), 'oakSpring', 4, b.z + 20, MAT.LEAF);
    }
  }
  if (season === 'autumn') {
    // Cones.
    for (const b of boughs) {
      if (!rng.chance(0.16)) continue;
      const cx = b.x + b.dir * b.length * 0.7;
      const cy = b.y + b.length * b.drop * 0.7 + b.thick * 0.5;
      const i = painter.index(cx, cy);
      if (i < 0 || painter.mat[i] !== MAT.LEAF) continue;
      const z = painter.depth[i] + 1;
      [4, 3, 2].forEach((tone, k) => {
        painter.plot(cx, cy + k, 'barkPine', tone, z, MAT.DETAIL);
        painter.plot(cx + 1, cy + k, 'barkPine', tone - 1, z, MAT.DETAIL);
      });
    }
  }
  if (season === 'winter') {
    snowBoughs(painter, rng, boughs, seed);
    for (let k = -4; k <= 5; k += 3) {
      const half = Math.floor((k + 5) / 4);
      for (let dx = -half; dx <= half; dx++) painter.plot(top.x + dx, peak + k + Math.abs(dx), 'snow', dx > 0 ? 3 : 5, 201, MAT.SNOW);
    }
  }
}

// Snow lies along the top of every bough, not only on the outer silhouette.
function snowBoughs(painter, rng, boughs, seed) {
  for (const b of boughs) {
    // Boughs pointing at the viewer would stack into a white stripe.
    if (Math.abs(b.dir) < 0.2) continue;
    const steps = Math.ceil(b.length);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = b.x + b.dir * b.length * t;
      const width = b.thick * (1 - t * 0.72);
      const py = b.y + b.length * b.drop * (t * t * 0.55 + t * 0.45)
        - Math.max(0, t - 0.72) * b.length * 0.42 - Math.round(width * 0.3);
      const n = valueNoise(px / 3.5, py / 3.5, seed);
      if (n > 0.76) continue;
      const i = painter.index(px, py);
      if (i < 0) continue;
      // Skip snow that a nearer bough would hide.
      const z = b.z + b.length * t * 0.12 + 0.2;
      if (painter.depth[i] > z + 0.5) continue;
      const deep = n < 0.42 && width > 2.5;
      painter.plot(px, py, 'snow', rng.chance(0.3) ? 4 : 5, z, MAT.SNOW);
      painter.plot(px, py + 1, 'snow', b.dir < 0 ? 4 : 3, z, MAT.SNOW);
      if (deep) painter.plot(px, py + 2, 'snow', 2, z, MAT.SNOW);
    }
  }
}

export const pine = {
  label: 'Pine', widthRatio: 0.66,
  litter: { spring: null, summer: ['barkPine'], autumn: ['barkPine'], winter: null },
  build,
  paint,
};
