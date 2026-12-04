// Shared growth model for oak, maple, birch, cherry and apple. Each species
// supplies its own proportions, crown shape, leaves, bark and seasonal habits.

import { BARK, buildRoots, curve, limb, paintWood } from '../wood.js';
import { STAMPS, paintFringe, paintFruit, paintLobe, paintSpikes, paintStamp } from '../foliage.js';
import { settleSnow } from '../snow.js';
import { MAT, clamp } from '../painter.js';

const TAU = Math.PI * 2;

/** Arrange lobes so each species keeps a recognisable crown silhouette. */
function layoutLobes(rng, spec, H, detail) {
  const crown = {
    x: rng.range(-0.04, 0.04) * H,
    y: -spec.crownY * H,
    rx: (spec.crownW * H * rng.range(0.9, 1.1)) / 2,
    ry: (spec.crownH * H * rng.range(0.92, 1.08)) / 2,
  };
  const lobes = [];
  const add = (u, v, size, z) => {
    // Taper < 0 narrows the top (maple, birch); > 0 widens it (cherry).
    const squeeze = 1 + spec.taper * -v;
    const r = size * Math.min(crown.rx, crown.ry);
    lobes.push({
      x: crown.x + u * crown.rx * squeeze,
      y: crown.y + v * crown.ry,
      rx: r * spec.lobeStretch,
      ry: r * spec.lobeSquash,
      z,
    });
  };

  if (spec.layout) {
    for (const [u, v, size, z] of spec.layout) {
      add(u + rng.range(-0.09, 0.09), v + rng.range(-0.06, 0.06), size * rng.range(0.86, 1.14), z + rng.range(-1, 1));
    }
    for (let i = 0; i < spec.backLobes; i++) {
      add(rng.range(-0.4, 0.4), rng.range(-0.1, 0.35), spec.lobeSize, rng.range(-12, -8));
    }
    return { crown, lobes };
  }

  const ring = Math.max(4, Math.round(spec.ring * detail) + rng.int(-1, 1));
  const start = -Math.PI / 2 + rng.range(-0.35, 0.35);
  for (let i = 0; i < ring; i++) {
    const a = start + (i / ring) * TAU + rng.range(-0.22, 0.22);
    const reach = rng.range(0.55, 0.72);
    add(Math.cos(a) * reach, Math.sin(a) * reach * 0.95, spec.lobeSize * rng.range(0.82, 1.15), rng.range(-3, 3));
  }
  // Heart of the crown, nearest the viewer.
  add(rng.range(-0.2, 0.05), rng.range(-0.35, -0.12), spec.lobeSize * 1.15, 7);
  add(rng.range(0.1, 0.35), rng.range(0.05, 0.28), spec.lobeSize, 5);
  if (detail > 0.7) add(rng.range(-0.4, -0.15), rng.range(0.15, 0.32), spec.lobeSize * 0.9, 4);
  // Shaded far side peeking through the gaps.
  for (let i = 0; i < spec.backLobes; i++) {
    add(rng.range(-0.55, 0.55), rng.range(-0.1, 0.45), spec.lobeSize * 1.05, rng.range(-12, -8));
  }
  return { crown, lobes };
}

function build(rng, spec, H, detail) {
  const { crown, lobes } = layoutLobes(rng, spec, H, detail);
  const trunkR = Math.max(1.5, spec.trunkR * H * rng.range(0.88, 1.14));
  const lean = rng.range(-1, 1) * spec.lean * H;
  const fork = { x: lean, y: -spec.trunkH * H * rng.range(0.9, 1.12) };
  const limbs = [];
  const sprigs = [];

  limbs.push(limb(curve(
    { x: 0, y: 0 },
    { x: lean * -0.3 + rng.range(-1, 1) * trunkR * spec.gnarl, y: fork.y * 0.5 },
    fork, trunkR * 1.12, trunkR * 0.8, 10,
  ), 0));
  limbs.push(...buildRoots(rng, trunkR));

  // A central leader continues up through the crown.
  const apex = { x: crown.x + rng.range(-0.1, 0.1) * crown.rx, y: crown.y - crown.ry * spec.leader };
  const leaderBend = { x: fork.x + rng.range(-2, 2) * spec.gnarl, y: (fork.y + apex.y) / 2 };
  const leader = curve(fork, leaderBend, apex, trunkR * spec.leaderR, 0.6, 10);
  limbs.push(limb(leader, 0));

  for (const lobe of lobes) {
    // Higher lobes spring from higher on the leader.
    const climb = clamp((fork.y - lobe.y) / (fork.y - apex.y || -1), 0, 1);
    const from = leader[Math.floor(climb * spec.attach * (leader.length - 1))];
    const end = { x: lobe.x, y: lobe.y + lobe.ry * 0.1 };
    const mid = {
      x: from.x + (end.x - from.x) * 0.55 + rng.range(-2.5, 2.5) * spec.gnarl,
      y: from.y + (end.y - from.y) * 0.35 - spec.arch * H * 0.1 + rng.range(-2, 2) * spec.gnarl,
    };
    const r0 = Math.max(0.9, Math.min(from.r * 0.8, trunkR * 0.55));
    const z = clamp(lobe.z * 0.6, -8, 3);
    const main = curve(from, mid, end, r0, 0.7, 9);
    limbs.push(limb(main, z));

    // Secondary branches and twigs: the winter silhouette lives here.
    const count = Math.max(2, Math.round(lobe.rx / 3.5));
    for (let i = 0; i < count; i++) {
      const node = main[rng.int(3, main.length - 1)];
      const a = -Math.PI / 2 + ((i + rng.next()) / count - 0.5) * 4.4;
      const tip = {
        x: lobe.x + Math.cos(a) * lobe.rx * rng.range(0.6, 0.98),
        y: lobe.y + Math.sin(a) * lobe.ry * rng.range(0.6, 0.98),
      };
      const bend = {
        x: (node.x + tip.x) / 2 + rng.range(-2.5, 2.5),
        y: (node.y + tip.y) / 2 + rng.range(-2.5, 1.5),
      };
      const branch = curve(node, bend, tip, Math.max(0.6, node.r * 0.65), 0.4, 6);
      limbs.push(limb(branch, z - 0.2));
      sprigs.push(tip);
      for (let k = 0; k < 2; k++) {
        const base = branch[rng.int(2, 5)];
        const twigTip = {
          x: base.x + rng.range(-1, 1) * lobe.rx * 0.38,
          y: base.y + rng.range(-1, 0.35) * lobe.ry * 0.42,
        };
        limbs.push(limb(curve(base, {
          x: (base.x + twigTip.x) / 2 + rng.range(-1.5, 1.5),
          y: (base.y + twigTip.y) / 2,
        }, twigTip, 0.45, 0.35, 3), z - 0.4));
        sprigs.push(twigTip);
      }
    }
  }

  // Birches often grow a slimmer second stem from the same stool.
  if (spec.twinChance && rng.chance(spec.twinChance)) {
    const side = rng.sign();
    const top = { x: side * crown.rx * 0.55, y: crown.y + crown.ry * rng.range(-0.1, 0.25) };
    limbs.push(limb(curve(
      { x: side * trunkR * 0.8, y: 0 },
      { x: side * trunkR * 2.8, y: top.y * 0.4 },
      top, trunkR * 0.7, 0.6, 12,
    ), -2));
  }

  return { crown, lobes, limbs, sprigs, trunkR };
}

function paint(painter, model, spec, season, rng, seed) {
  const { crown, limbs, sprigs } = model;
  const look = spec.seasons[season];
  paintWood(painter, limbs, BARK[spec.bark], seed);

  if (look.bare) {
    // A few stubborn dead leaves where the species holds on to them.
    for (const tip of sprigs) {
      if (rng.chance(look.deadLeaves ?? 0)) {
        painter.plot(tip.x, tip.y, 'oakBrown', rng.int(2, 4), 4, MAT.DETAIL);
        painter.plot(tip.x + rng.sign(), tip.y + 1, 'oakBrown', rng.int(1, 3), 4, MAT.DETAIL);
      }
    }
    settleSnow(painter, seed, { amount: 0.74, depth: 2 });
    return;
  }

  // Each lobe may take its own colour, which is what makes autumn crowns sing.
  const lobes = model.lobes.map((lobe) => ({ ...lobe, ramp: rng.pick(look.ramps) }));
  const style = {
    stamps: STAMPS[look.stamps ?? spec.stamps],
    ramp: look.ramps[0],
    spacing: spec.spacing,
    cover: look.cover ?? 1,
    droop: spec.droop ?? 0,
  };
  for (const lobe of [...lobes].sort((a, b) => a.z - b.z)) {
    paintLobe(painter, rng, lobe, crown, style);
    paintFringe(painter, rng, lobe, crown, style, Math.round(lobe.rx * spec.fringe));
    if (spec.spikes) paintSpikes(painter, rng, lobe, crown, style, Math.round(lobe.rx * spec.spikes * 0.7));
  }
  painter.fillPinholes();
  painter.castShadows(4.5);

  const front = (count, fn) => {
    for (let n = 0; n < count; n++) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const lobe = rng.pick(lobes);
        const x = Math.round(lobe.x + rng.range(-0.8, 0.8) * lobe.rx);
        const y = Math.round(lobe.y + rng.range(-0.7, 0.85) * lobe.ry);
        const i = painter.index(x, y);
        if (i < 0 || painter.mat[i] !== MAT.LEAF) continue;
        fn(x, y, painter.depth[i] + 0.5, lobe);
        break;
      }
    }
  };
  const area = (crown.rx * crown.ry) / 100;

  if (look.flowers) {
    front(Math.round(area * look.flowers.density), (x, y, z) => {
      paintStamp(painter, rng.pick(STAMPS.blossom), x, y, look.flowers.ramp, y < crown.y ? 4 : 3, z, MAT.DETAIL);
    });
  }
  if (look.fruit) {
    front(Math.max(4, Math.round(area * look.fruit.density)), (x, y, z) => {
      paintFruit(painter, x, y, rng.pick(look.fruit.ramps), z + 1, look.fruit.big && crown.rx > 18);
    });
  }
}

export function broadleaf(spec) {
  return {
    ...spec,
    build: (rng, H, detail) => build(rng, spec, H, detail),
    paint: (painter, model, season, rng, seed) => paint(painter, model, spec, season, rng, seed),
  };
}
