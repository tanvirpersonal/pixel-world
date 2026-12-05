// Snow settles on any surface that faces the sky.

import { MAT } from './painter.js';
import { valueNoise } from './random.js';

export function settleSnow(painter, seed, { mats = [MAT.WOOD], amount = 0.8, depth = 2 } = {}) {
  const { width: w, height: h, left, top } = painter;
  const caps = [];
  for (let y = 2; y < h - 2; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!mats.includes(painter.mat[i]) || painter.mat[i - w] !== MAT.EMPTY) continue;
      if (y + top > -4) continue;
      const n = valueNoise((x + left) / 4, (y + top) / 4, seed);
      if (n > amount) continue;
      const thick = n < amount * 0.55 ? depth : 1;
      caps.push([x + left, y + top, thick, painter.depth[i]]);
    }
  }
  for (const [x, y, thick, z] of caps) {
    painter.plot(x, y, 'snow', thick > 1 ? 3 : 4, z + 0.3, MAT.SNOW);
    painter.plot(x, y - 1, 'snow', thick > 1 ? 5 : 4, z + 0.3, MAT.SNOW);
    if (thick > 2) painter.plot(x, y - 2, 'snow', 5, z + 0.3, MAT.SNOW);
  }
}
