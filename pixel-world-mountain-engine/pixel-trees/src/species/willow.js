// Willow: a stout trunk, arching limbs and curtains of hanging withies.

import { BARK, buildRoots, curve, limb, paintWood } from '../wood.js';
import { STAMPS, paintLobe } from '../foliage.js';
import { settleSnow } from '../snow.js';
import { MAT, clamp } from '../painter.js';

const RAMP = { spring: 'willowSpring', summer: 'willowSummer', autumn: 'willowAutumn', winter: 'willowAutumn' };

function build(rng, H, detail) {
  const trunkR = Math.max(1.8, H * 0.082 * rng.range(0.9, 1.12));
  const lean = rng.range(-0.05, 0.05) * H;
  const fork = { x: lean, y: -H * rng.range(0.32, 0.4) };
  const crown = { x: lean * 0.6, y: -H * 0.68, rx: H * rng.range(0.46, 0.55), ry: H * rng.range(0.27, 0.31) };
  const limbs = [limb(curve({ x: 0, y: 0 }, { x: -lean * 0.8, y: fork.y * 0.5 }, fork, trunkR * 1.25, trunkR * 0.85, 10), 0)];
  limbs.push(...buildRoots(rng, trunkR * 1.1));

  const arms = Math.max(4, Math.round(7 * (0.5 + detail * 0.5)));
  const lobes = [];
  const tips = [];
  for (let i = 0; i < arms; i++) {
    const u = (i / (arms - 1)) * 2 - 1 + rng.range(-0.12, 0.12);
    const end = {
      x: crown.x + u * crown.rx * 0.72,
      y: crown.y - crown.ry * (0.6 - u * u * 0.7) + rng.range(-2, 2),
    };
    const mid = { x: fork.x + u * crown.rx * 0.18, y: end.y - crown.ry * rng.range(0.25, 0.55) };
    const z = i % 2 ? 2 : -3;
    const arm = curve(fork, mid, end, trunkR * 0.6, 0.7, 12);
    limbs.push(limb(arm, z));
    tips.push(...arm.slice(6));
    for (let k = 0; k < 3; k++) {
      const node = arm[rng.int(4, 11)];
      const tip = { x: node.x + rng.range(-0.28, 0.28) * crown.rx, y: node.y - rng.range(0, 0.38) * crown.ry };
      limbs.push(limb(curve(node, { x: (node.x + tip.x) / 2, y: tip.y - 3 }, tip, Math.max(0.6, node.r * 0.6), 0.4, 6), z - 0.5));
      tips.push(tip);
    }
    lobes.push({ x: end.x, y: end.y + crown.ry * 0.12, rx: crown.rx * 0.3, ry: crown.ry * 0.42, z: z + 3 });
  }
  lobes.push({ x: crown.x, y: crown.y - crown.ry * 0.45, rx: crown.rx * 0.42, ry: crown.ry * 0.52, z: 6 });

  // Hanging strands: some from every part of the dome, longest at the edges.
  const strands = [];
  const total = Math.round(crown.rx * 2.5);
  for (let i = 0; i < total; i++) {
    const u = ((i + rng.next()) / total) * 2 - 1;
    const dome = Math.sqrt(Math.max(0, 1 - u * u));
    const x = crown.x + u * crown.rx * 0.98;
    const y = crown.y + rng.range(-0.85, 0.35) * crown.ry * dome;
    const floor = -H * (0.07 + 0.2 * dome * rng.next() + (Math.abs(u) < 0.28 ? 0.2 : 0));
    const length = Math.max(4, (floor - y) * rng.range(0.7, 1));
    strands.push({ x, y, length, sway: u * rng.range(1, 4.5), z: rng.range(-9, 14) - (Math.abs(u) < 0.25 ? 6 : 0), u });
  }
  return { limbs, lobes, strands, tips, crown, trunkR };
}

function paintStrand(painter, rng, s, ramp, crown, sparse) {
  const shade = s.z < -2 ? -1.1 : s.z > 7 ? 0.5 : 0;
  for (let k = 0; k < s.length; k++) {
    const t = k / s.length;
    const x = s.x + s.sway * Math.sin(t * Math.PI * 0.6);
    const y = s.y + k;
    const height = -(y - crown.y) / crown.ry;
    const tone = clamp(2.7 + shade + clamp(height, -1, 1) * 0.7 - s.u * 0.5, 1, 4);
    if (sparse) {
      painter.plot(x, y, ramp, k % 5 === 0 ? tone + 1 : tone - 0.4, s.z, MAT.LEAF);
      continue;
    }
    painter.plot(x, y, ramp, tone, s.z, MAT.LEAF);
    // Slim paired leaves angled downward along the withy.
    const phase = (k + Math.floor(s.x)) % 4;
    if (phase === 0) painter.plot(x - 1, y + 1, ramp, tone + 1, s.z, MAT.LEAF);
    if (phase === 2) painter.plot(x + 1, y + 1, ramp, tone - 1, s.z - 0.1, MAT.LEAF);
    if (phase === 1 && t < 0.6) painter.plot(x - 1, y + 1, ramp, tone, s.z, MAT.LEAF);
  }
}

function paint(painter, model, season, rng, seed) {
  const { limbs, lobes, strands, tips, crown } = model;
  paintWood(painter, limbs, BARK.willow, seed);
  const ramp = RAMP[season];

  if (season === 'winter') {
    settleSnow(painter, seed, { amount: 0.72, depth: 2 });
    for (const s of strands) {
      if (!rng.chance(0.75)) continue;
      // Arc out from the nearest limb, then fall.
      const from = tips.reduce((best, t) => (Math.hypot(t.x - s.x, t.y - s.y) < Math.hypot(best.x - s.x, best.y - s.y) ? t : best));
      const bend = { x: s.x, y: Math.min(from.y, s.y) - rng.range(1, 5) };
      const arc = curve(from, bend, { x: s.x, y: s.y + 3 }, 0.4, 0.4, 6);
      const z = s.z < 3 ? -6 : 6;
      paintWood(painter, [limb(arc, z)], BARK.willow, seed);
      const length = s.length * rng.range(0.4, 0.85);
      for (let k = 0; k < length; k++) {
        const x = s.x + s.sway * 0.7 * Math.sin((k / length) * Math.PI * 0.6);
        const tone = (z > 0 ? 4 : 3) + (k % 6 === 0 ? 1 : 0);
        painter.plot(x, s.y + 3 + k, rng.chance(0.07) ? 'snow' : 'barkWillow', tone, z, MAT.LEAF);
      }
    }
    return;
  }

  const ordered = [...strands].sort((a, b) => a.z - b.z);
  for (const s of ordered.filter((q) => q.z < 3)) paintStrand(painter, rng, s, ramp, crown, false);
  const style = { stamps: STAMPS.birch, ramp, spacing: 3, cover: 0.95 };
  for (const lobe of [...lobes].sort((a, b) => a.z - b.z)) paintLobe(painter, rng, lobe, crown, style);
  for (const s of ordered.filter((q) => q.z >= 3)) {
    paintStrand(painter, rng, { ...s, z: s.z + 4 }, ramp, crown, false);
  }
  painter.castShadows(6);
}

export const willow = {
  label: 'Willow', widthRatio: 1.15,
  litter: { spring: null, summer: null, autumn: ['willowAutumn'], winter: null },
  build,
  paint,
};
