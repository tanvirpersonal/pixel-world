// Palm: a bowed, ringed trunk crowned by arching feather fronds.

import { BARK, buildRoots, curve, limb, paintWood } from '../wood.js';
import { paintFruit } from '../foliage.js';
import { settleSnow } from '../snow.js';
import { MAT, clamp } from '../painter.js';

function build(rng, H, detail) {
  const trunkR = Math.max(1.4, H * 0.042 * rng.range(0.9, 1.12));
  const lean = rng.sign() * rng.range(0.06, 0.22) * H;
  const top = { x: lean, y: -H * rng.range(0.68, 0.76) };
  const trunk = curve(
    { x: 0, y: 0 },
    { x: lean * rng.range(-0.15, 0.25), y: top.y * 0.55 },
    top, trunkR * 1.2, trunkR * 0.78, 22,
  );
  const limbs = [limb(trunk, 0), ...buildRoots(rng, trunkR * 0.9)];
  // Swollen boot at the base.
  limbs.push(limb(curve({ x: 0, y: -trunkR * 3 }, { x: 0, y: -trunkR }, { x: 0, y: -1 }, trunkR * 1.1, trunkR * 1.55, 5), 0.5));

  const fronds = [];
  const count = Math.max(6, Math.round(8 * (0.5 + detail * 0.5)) + rng.int(0, 2));
  const spin = rng.range(0, 1);
  for (let i = 0; i < count; i++) {
    // Spread across the sky, alternating front and back.
    const f = (i + spin * 0.6) / count;
    const angle = -Math.PI * 1.2 + f * Math.PI * 1.4 + rng.range(-0.12, 0.12);
    const length = H * rng.range(0.38, 0.52);
    const lift = rng.range(0.55, 1.05);
    fronds.push({
      angle, length,
      droop: rng.range(0.3, 0.62),
      lift,
      z: i % 2 ? rng.range(4, 9) : rng.range(-9, -3),
      width: length * rng.range(0.26, 0.32),
    });
  }
  // Young fronds standing upright at the heart.
  fronds.push({ angle: -Math.PI / 2 - rng.range(0.4, 0.9), length: H * 0.28, droop: 0.22, lift: 1.1, z: -2, width: H * 0.075 });
  fronds.push({ angle: -Math.PI / 2 + rng.range(0.4, 0.9), length: H * 0.28, droop: 0.22, lift: 1.1, z: -2, width: H * 0.075 });
  fronds.push({ angle: -Math.PI / 2 + rng.range(-0.3, 0.3), length: H * 0.24, droop: 0.15, lift: 1, z: -1, width: H * 0.06 });
  return { limbs, fronds, top, trunkR, crown: { x: top.x, y: top.y, rx: H * 0.42, ry: H * 0.27 } };
}

function paintFrond(painter, rng, frond, origin, ramp, bias) {
  const { angle, length, droop, lift, z, width } = frond;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const control = {
    x: origin.x + cos * length * 0.55,
    y: origin.y + sin * length * 0.6 * lift - length * 0.1,
  };
  const end = {
    x: origin.x + cos * length,
    y: origin.y + sin * length * 0.45 * lift + length * droop,
  };
  const spine = curve(origin, control, end, 1, 0.4, Math.ceil(length * 1.2));
  const shade = (z < 0 ? -1.2 : 0) + bias;

  // Shade whatever lies directly beneath, so overlapping fronds stay readable.
  const cells = [];
  const put = (x, y, tone, depth) => cells.push([x, y, tone, depth]);

  for (let i = 2; i < spine.length; i += 3) {
    const t = i / (spine.length - 1);
    const p = spine[i];
    const q = spine[i - 2];
    let tx = p.x - q.x;
    let ty = p.y - q.y;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const size = width * Math.sin(Math.PI * clamp(t * 0.86 + 0.1, 0, 1)) * rng.range(0.85, 1.1);
    for (const side of [-1, 1]) {
      // Leaflets sweep toward the tip and sag under their own weight.
      let lx = -ty * side * 0.75 + tx * 0.7;
      let ly = tx * side * 0.75 + ty * 0.7 + 0.38;
      const m = Math.hypot(lx, ly) || 1;
      lx /= m;
      ly /= m;
      const upper = ly < 0.35;
      for (let k = 1; k <= size; k++) {
        const v = k / size;
        const sag = v * v * size * 0.18;
        const tone = clamp((upper ? 4 : 2.4) + shade + (v > 0.7 ? -0.5 : 0.2) + (cos < 0 ? 0.35 : -0.25), 1, 5);
        const x = p.x + lx * k;
        const y = p.y + ly * k + sag;
        put(x, y, tone, z - v * 0.5);
        if (v < 0.62) put(x, y + 1, clamp(tone - 1, 1, 5), z - v * 0.5 - 0.1);
      }
    }
  }
  for (const p of spine) put(p.x, p.y, clamp(4.4 + shade, 1, 5), z + 0.4);

  for (const [x, y] of cells) {
    for (const [ox, oy] of [[0, 1], [0, 2], [1, 1]]) {
      const j = painter.index(x + ox, y + oy);
      if (j >= 0 && painter.mat[j] === MAT.LEAF && painter.depth[j] < z - 1) painter.tone[j] = 1;
    }
  }
  for (const [x, y, tone, depth] of cells) painter.plot(x, y, ramp, tone, depth, MAT.LEAF);
}

function paint(painter, model, season, rng, seed) {
  const { limbs, fronds, top, trunkR, crown } = model;
  paintWood(painter, limbs, BARK.palm, seed);
  const ramp = season === 'winter' ? 'palmDusty' : 'palmGreen';
  const origin = { x: top.x, y: top.y };

  // Dead fronds hang like a skirt in the cooler months.
  const dead = season === 'autumn' ? 3 : season === 'winter' ? 2 : 1;
  for (let i = 0; i < dead; i++) {
    const side = i % 2 ? 1 : -1;
    paintFrond(painter, rng, {
      angle: Math.PI / 2 + side * rng.range(0.5, 0.95), length: crown.ry * rng.range(0.75, 1.05),
      droop: 0.55, lift: 0.3, z: -12, width: crown.ry * 0.2,
    }, origin, 'palmDry', 0.4);
  }

  for (const frond of [...fronds].sort((a, b) => a.z - b.z)) {
    const yellow = season === 'autumn' && rng.chance(0.3);
    const bright = season === 'spring' ? 0.45 : 0;
    paintFrond(painter, rng, frond, origin, yellow ? 'palmDusty' : ramp, bright);
  }

  // Crown shaft and coconuts.
  const r = Math.max(2, Math.round(trunkR * 1.1));
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const cross = (dx + dy * 2 + 40) % 3 === 0;
      painter.plot(top.x + dx, top.y + dy, 'barkPalm', clamp(3 - dx / r - dy / r - (cross ? 1 : 0), 1, 5), 11, MAT.WOOD);
    }
  }
  if (season === 'summer' || season === 'autumn') {
    const nuts = rng.int(2, 4);
    const ripe = season === 'summer' && rng.chance(0.4) ? 'fruitGreen' : 'fruitCoconut';
    const spots = [[-3, 2], [1, 3], [4, 1], [-1, 5]];
    for (let i = 0; i < nuts; i++) paintFruit(painter, Math.round(top.x) + spots[i][0], Math.round(top.y) + spots[i][1], ripe, 13 + i, trunkR > 2);
  }
  if (season === 'winter') settleSnow(painter, seed, { mats: [MAT.LEAF], amount: 0.55, depth: 1 });
}

export const palm = {
  label: 'Palm', widthRatio: 1.0,
  litter: { spring: null, summer: null, autumn: ['palmDry'], winter: ['palmDry'] },
  noGrass: false,
  build,
  paint,
};
