// Leaf clusters. Canopies are never filled shapes: they are hundreds of small
// hand-drawn clumps arranged over overlapping lobes. Each clump is lit by where
// it sits on its lobe and on the whole crown.

import { MAT, clamp } from './painter.js';

// H +2, h +1, m base, s -1, d -2, y accent, . empty
const stamps = (...list) => list.map((text) => {
  const rows = text.split('/');
  const cells = [];
  const ox = rows[0].length >> 1;
  const oy = rows.length >> 1;
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '.') cells.push({ dx: x - ox, dy: y - oy, c });
  }));
  return cells;
});

export const STAMPS = {
  oak: stamps(
    '..hh.../.hHhmm./hHhmmmm/hmmmsms/.mmsssd/..sd.d.',
    '...hh../.mhHhm./hHhmhhm/mhmmmms/smmsmsd/.d.ssd.',
    '.hHh../hHmmm./hmmhHm/.mmmms/..ssd.',
  ),
  maple: stamps(
    '...H.../.h.h.m./hHhhmms/.hmmms./mmsmssd/.s.sd../...d...',
    '..h..../..Hh.h./h.hhmm./.hHmmss/..mmsd./.ms.d../.d.....',
    '..H../h.h.m/.hmm./mmsms/.s.d.',
  ),
  birch: stamps(
    '.h../hHm./.mms/..s.',
    '..hh./hHmm./.ms.s/..d..',
    '.H./hmm/.ms/..d',
  ),
  apple: stamps(
    '..hh../.hHhm./hHhmms/.hmmss/..msd./...d..',
    '.hh.hh./hHmhHms/.mmsms./..sd.d.',
    '.hH./hhmm/mmms/.sd.',
  ),
  cherryLeaf: stamps(
    '.hh.../hHmm../.msmhh./..sHmms/...msd./....d..',
    '..hh./.hHms/hhms./msd../d....',
  ),
  blossom: stamps(
    '.hh.../hHHhh./hHyHmm/.hhhms/..mms.',
    '..HH./.HhhH/hhymm/hmmms/.s.s.',
    '.Hh./Hymm/hmms/.ss.',
  ),
};

const OFFSET = { H: 2, h: 1, m: 0, s: -1, d: -2, y: -2 };

export function paintStamp(painter, cells, x, y, ramp, tone, z, mat = MAT.LEAF) {
  const px = Math.round(x);
  const py = Math.round(y);
  for (const { dx, dy, c } of cells) {
    painter.plot(px + dx, py + dy, ramp, clamp(tone + OFFSET[c], 1, 5), z + (c === 'd' ? -0.2 : 0), mat);
  }
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * Paint one lobe: a ragged ellipsoid of leaf clumps.
 * lobe  = {x, y, rx, ry, z, ramp?}
 * crown = {x, y, rx, ry} for the large-scale top-light / under-shade gradient
 */
export function paintLobe(painter, rng, lobe, crown, style) {
  const { stamps: set, spacing = 3.4, cover = 1, droop = 0 } = style;
  const ramp = lobe.ramp ?? style.ramp;
  const count = Math.max(3, Math.round((Math.PI * lobe.rx * lobe.ry) / (spacing * spacing) * cover));
  const phase = rng.range(0, Math.PI * 2);
  const clumps = [];
  for (let i = 0; i < count; i++) {
    const radius = Math.sqrt((i + 0.5) / count);
    const angle = phase + i * GOLDEN;
    const u = Math.cos(angle) * radius + rng.range(-0.1, 0.1);
    const v = Math.sin(angle) * radius + rng.range(-0.1, 0.1);
    const nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    clumps.push({
      x: lobe.x + u * lobe.rx * 0.94,
      y: lobe.y + v * lobe.ry * 0.94 + droop * u * u * lobe.ry,
      z: lobe.z + nz * Math.min(lobe.rx, lobe.ry),
      u, v, nz,
    });
  }
  clumps.sort((a, b) => a.z - b.z);
  for (const c of clumps) {
    // Local form: light from the upper left across the lobe.
    const local = -0.4 * c.u - 0.75 * c.v + 0.42 * c.nz;
    // Global form: the crown as a whole is bright on top, shaded underneath.
    const global = -0.5 * ((c.y - crown.y) / crown.ry) - 0.22 * ((c.x - crown.x) / crown.rx);
    const back = lobe.z < -4 ? -0.7 : 0;
    const tone = 2.35 + local * 1.45 + global * 1.15 + back + rng.range(-0.4, 0.4);
    paintStamp(painter, rng.pick(set), c.x, c.y, ramp, clamp(Math.round(tone), 1, 4), c.z);
  }
}

/** Loose clumps just outside the lobe so silhouettes stay ragged and organic. */
export function paintFringe(painter, rng, lobe, crown, style, amount = 5) {
  const ramp = lobe.ramp ?? style.ramp;
  for (let i = 0; i < amount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const x = lobe.x + Math.cos(angle) * lobe.rx * rng.range(0.96, 1.12);
    const y = lobe.y + Math.sin(angle) * lobe.ry * rng.range(0.96, 1.12);
    const tone = y < crown.y ? 3 : 2;
    paintStamp(painter, style.stamps[style.stamps.length - 1], x, y, ramp, tone, lobe.z - 0.5);
  }
}

/** Little three-pronged points bristling outward: the maple leaf signature. */
export function paintSpikes(painter, rng, lobe, crown, style, amount) {
  const ramp = lobe.ramp ?? style.ramp;
  for (let i = 0; i < amount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const x = lobe.x + dx * lobe.rx * 0.98;
    const y = lobe.y + dy * lobe.ry * 0.98;
    const tone = y < crown.y ? (x < crown.x ? 4 : 3) : 2;
    for (let k = 0; k <= 4; k++) painter.plot(x + dx * k, y + dy * k, ramp, tone, lobe.z - 0.4);
    for (const turn of [-1, 1]) {
      painter.plot(x - dy * turn * 2 + dx, y + dx * turn * 2 + dy, ramp, tone - 1, lobe.z - 0.4);
      painter.plot(x - dy * turn, y + dx * turn, ramp, tone, lobe.z - 0.4);
    }
  }
}

/** Fruit: shaded little spheres with a glint. */
export function paintFruit(painter, x, y, ramp, z, big) {
  const rows = big ? ['.34.', '4533', '3322', '.21.'] : ['45.', '332', '.2.'];
  rows.forEach((row, dy) => [...row].forEach((c, dx) => {
    if (c !== '.') painter.plot(x + dx - 1, y + dy - 1, ramp, Number(c), z, MAT.DETAIL);
  }));
  // A dark crescent below separates the fruit from the leaves behind it.
  const base = rows.length - 1;
  painter.plot(x, y + base, ramp, 0, z, MAT.DETAIL);
  if (big) painter.plot(x + 1, y + base, ramp, 0, z, MAT.DETAIL);
}
