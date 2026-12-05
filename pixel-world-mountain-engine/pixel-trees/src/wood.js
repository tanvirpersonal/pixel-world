// Trunks, branches and roots. A "limb" is a polyline of {x, y, r} nodes.
// All limbs are rasterised together so joints merge into one solid form,
// lit as rounded volumes, then textured with species-specific bark.

import { MAT, clamp } from './painter.js';
import { cellNoise, valueNoise } from './random.js';

const LIGHT = normalize(-0.65, -0.45, 0.6);

function normalize(x, y, z) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

/** Sample a quadratic curve into tapered limb nodes. */
export function curve(from, control, to, r0, r1, steps = 8) {
  const nodes = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    nodes.push({
      x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
      r: r0 + (r1 - r0) * t,
    });
  }
  return nodes;
}

export function limb(nodes, z = 0, extra = {}) {
  return { nodes, z, ...extra };
}

export function paintWood(painter, limbs, bark, seed) {
  const hits = new Map();
  const thin = [];

  for (const branch of limbs) {
    let along = 0;
    for (let s = 0; s < branch.nodes.length - 1; s++) {
      const a = branch.nodes[s];
      const b = branch.nodes[s + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1e-6;
      if (Math.max(a.r, b.r) < 0.8) {
        thin.push({ a, b, z: branch.z });
        along += len;
        continue;
      }
      const pad = Math.max(a.r, b.r) + 1;
      for (let y = Math.floor(Math.min(a.y, b.y) - pad); y <= Math.ceil(Math.max(a.y, b.y) + pad); y++) {
        for (let x = Math.floor(Math.min(a.x, b.x) - pad); x <= Math.ceil(Math.max(a.x, b.x) + pad); x++) {
          const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (len * len), 0, 1);
          const ox = x - (a.x + dx * t);
          const oy = y - (a.y + dy * t);
          const r = a.r + (b.r - a.r) * t;
          const d = Math.hypot(ox, oy);
          if (d > r + 0.25) continue;
          // Only roots reach below the ground line.
          if (!branch.root && y > 1) continue;
          const score = d / r - r * 0.02 - branch.z * 0.001;
          const key = painter.index(x, y);
          if (key < 0) continue;
          const old = hits.get(key);
          if (old && old.score <= score) continue;
          const side = (ox * -dy + oy * dx) / len;
          hits.set(key, {
            score, x, y, r,
            nx: ox / (r + 0.5),
            ny: oy / (r + 0.5),
            u: clamp(side / (r + 0.5), -1, 1),
            along: along + len * t,
            z: branch.z,
          });
        }
      }
      along += len;
    }
  }

  // Hairline twigs first so thick wood always sits on top of them.
  for (const { a, b, z } of thin) {
    const steps = Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))) || 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      painter.plot(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, bark.ramp, bark.twigTone ?? 2, z - 0.5, MAT.WOOD);
    }
  }

  for (const h of hits.values()) {
    const nz = Math.sqrt(Math.max(0, 1 - h.nx * h.nx - h.ny * h.ny));
    const lambert = h.nx * LIGHT[0] + h.ny * LIGHT[1] + nz * LIGHT[2];
    let tone = h.r < 1.4 ? (h.nx + h.ny < 0 ? 3 : 2) : 1.2 + clamp(lambert, 0, 1) * 3.2;
    const shaded = bark.texture(h, tone, seed);
    painter.plot(h.x, h.y, shaded.ramp ?? bark.ramp, clamp(shaded.tone, 1, 5), h.z, MAT.WOOD);
  }
}

// ---------------------------------------------------------------- bark styles

const furrows = (stretch, density, depth = 1.4) => (h, tone, seed) => {
  if (h.r < 1.8) return { tone };
  const n = valueNoise(h.u * h.r * density, h.along / stretch, seed);
  if (n < 0.34) return { tone: tone - depth };
  if (n > 0.7) return { tone: tone + 0.8 };
  return { tone };
};

export const BARK = {
  oak: { ramp: 'barkOak', texture: furrows(7, 0.75) },
  maple: { ramp: 'barkMaple', texture: furrows(9, 0.9, 1.1) },
  willow: { ramp: 'barkWillow', texture: furrows(12, 0.8, 1.6) },
  apple: {
    ramp: 'barkApple',
    // Twisting grain: shear the noise so the furrows spiral up the trunk.
    texture: (h, tone, seed) => {
      const n = valueNoise((h.u * h.r + h.along * 0.45) * 0.7, h.along / 8, seed);
      return { tone: n < 0.34 ? tone - 1.3 : n > 0.7 ? tone + 0.8 : tone };
    },
  },
  cherry: {
    ramp: 'barkCherry',
    texture: (h, tone, seed) => {
      if (h.r < 1.5) return { tone };
      const row = Math.floor(h.along / 3);
      const dash = cellNoise(Math.floor((h.u * h.r + row * 3) / 4), row, seed) > 0.68;
      if (dash && h.along % 3 < 1) return { tone: tone + 1.4 };
      return { tone: valueNoise(h.u * h.r * 0.5, h.along / 9, seed) < 0.3 ? tone - 1 : tone };
    },
  },
  birch: {
    ramp: 'barkBirch',
    twigTone: 1,
    texture: (h, tone, seed) => {
      if (h.r < 1) return { ramp: 'barkBirchMark', tone: 3 };
      const row = Math.floor(h.along / 2);
      const n = cellNoise(Math.floor((h.u * h.r + row * 5) / 3), row, seed);
      const base = h.along < 7 && valueNoise(h.u * 3, h.along / 3, seed) > h.along / 9;
      if (base || n > 0.84) return { ramp: 'barkBirchMark', tone: 1 + (h.u < 0 ? 1 : 0) };
      return { tone: tone + 0.7 };
    },
  },
  pine: {
    ramp: 'barkPine',
    texture: (h, tone, seed) => {
      const column = Math.floor((h.u * h.r + 20) / 2.5);
      const offset = cellNoise(column, 0, seed) * 5;
      if ((h.along + offset) % 5 < 1) return { tone: tone - 1.5 };
      if (Math.floor(h.u * h.r + 20) % 3 === 0) return { tone: tone - 1 };
      return { tone };
    },
  },
  palm: {
    ramp: 'barkPalm',
    // Stacked leaf-scar rings, bowed so the trunk reads as a cylinder.
    texture: (h, tone) => {
      const phase = (h.along - h.u * h.u * 2 + 40) % 4;
      if (phase < 1) return { tone: tone - 1.6 };
      if (phase < 2) return { tone: tone + 0.9 };
      return { tone };
    },
  },
};

/** Flared roots spreading from the trunk base. */
export function buildRoots(rng, trunkRadius, baseX = 0) {
  const roots = [];
  const count = rng.int(4, 5);
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const reach = trunkRadius * rng.range(1.4, 2.4) + 1;
    const drop = rng.range(0.5, 1 + trunkRadius * 0.45);
    roots.push(limb(curve(
      { x: baseX + side * trunkRadius * 0.35, y: -trunkRadius * rng.range(0.9, 1.7) },
      { x: baseX + side * trunkRadius * 1.05, y: -trunkRadius * 0.15 },
      { x: baseX + side * reach * (i > 1 ? 0.65 : 1), y: i > 1 ? drop + 1 : drop * 0.5 },
      trunkRadius * 0.55, 0.6, 6,
    ), i > 1 ? 1 : -1, { root: true }));
  }
  return roots;
}
