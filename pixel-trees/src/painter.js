// A tiny indexed-colour pixel buffer with depth. Species code paints
// (ramp, tone, depth) triples; colours are only resolved at the very end, so
// shading passes can move a pixel up or down its own ramp without ever
// introducing an off-palette colour.

import { RAMPS } from './palettes.js';

export const MAT = { EMPTY: 0, WOOD: 1, LEAF: 2, DETAIL: 3, SNOW: 4, GRASS: 5 };

const RAMP_NAMES = Object.keys(RAMPS);
const RAMP_ID = Object.fromEntries(RAMP_NAMES.map((name, i) => [name, i]));

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class Painter {
  /** Coordinates are tree-local: (0, 0) is the trunk base, negative y is up. */
  constructor(left, top, width, height) {
    this.left = left;
    this.top = top;
    this.width = width;
    this.height = height;
    const n = width * height;
    this.mat = new Uint8Array(n);
    this.ramp = new Uint8Array(n);
    this.tone = new Uint8Array(n);
    this.depth = new Float32Array(n);
    /** Paint calls that fell outside the buffer (should stay zero). */
    this.clipped = 0;
  }

  index(x, y) {
    const px = Math.round(x) - this.left;
    const py = Math.round(y) - this.top;
    if (px < 1 || py < 1 || px >= this.width - 1 || py >= this.height - 1) return -1;
    return py * this.width + px;
  }

  plot(x, y, ramp, tone, z = 0, mat = MAT.LEAF) {
    const i = this.index(x, y);
    if (i < 0) {
      this.clipped++;
      return;
    }
    if (this.mat[i] !== MAT.EMPTY && z < this.depth[i]) return;
    this.mat[i] = mat;
    this.ramp[i] = RAMP_ID[ramp];
    this.tone[i] = clamp(Math.round(tone), 0, 5);
    this.depth[i] = z;
  }

  matAt(x, y) {
    const i = this.index(x, y);
    return i < 0 ? MAT.EMPTY : this.mat[i];
  }

  /** Darken foliage tucked under something much nearer (up and to the left). */
  castShadows(threshold = 5) {
    const { width: w, height: h, mat, tone, depth } = this;
    const darken = new Uint8Array(w * h);
    for (let y = 3; y < h - 1; y++) {
      for (let x = 3; x < w - 1; x++) {
        const i = y * w + x;
        if (mat[i] !== MAT.LEAF && mat[i] !== MAT.WOOD) continue;
        const a = i - 2 * w - 1;
        const b = i - 3 * w - 2;
        if ((mat[a] === MAT.LEAF && depth[a] - depth[i] > threshold) ||
            (mat[b] === MAT.LEAF && depth[b] - depth[i] > threshold)) darken[i] = 1;
      }
    }
    for (let i = 0; i < darken.length; i++) if (darken[i] && tone[i] > 1) tone[i] -= 1;
  }

  /** Close one-pixel pinholes so dense canopies do not sparkle. */
  fillPinholes() {
    const { width: w, height: h, mat, ramp, tone, depth } = this;
    const fills = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (mat[i] !== MAT.EMPTY) continue;
        const leaves = [i - 1, i + 1, i - w, i + w].filter((j) => mat[j] === MAT.LEAF);
        if (leaves.length >= 3) fills.push([i, leaves[0]]);
      }
    }
    for (const [i, j] of fills) {
      mat[i] = MAT.LEAF;
      ramp[i] = ramp[j];
      tone[i] = Math.max(1, tone[j] - 1);
      depth[i] = depth[j] - 1;
    }
  }

  /** Selective outline: heavy on the shaded side, soft on the lit side. */
  outline() {
    const { width: w, height: h, mat, tone } = this;
    const next = new Uint8Array(tone);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (mat[i] === MAT.EMPTY || mat[i] === MAT.GRASS) continue;
        const below = mat[i + w] === MAT.EMPTY;
        const right = mat[i + 1] === MAT.EMPTY;
        const above = mat[i - w] === MAT.EMPTY;
        const left = mat[i - 1] === MAT.EMPTY;
        // Hairline twigs and strands keep their own tone, or they turn black.
        if ((left && right) || (above && below)) continue;
        if (mat[i] === MAT.SNOW) {
          if (below || right) next[i] = Math.max(1, tone[i] - 2);
        } else if (below || right) {
          next[i] = tone[i] >= 4 ? 1 : 0;
        } else if (above || left) {
          next[i] = Math.max(1, tone[i] - 1);
        }
      }
    }
    this.tone.set(next);
  }

  /** Crop to content and resolve to RGBA. */
  toSprite() {
    const { width: w, height: h, mat } = this;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (mat[y * w + x] === MAT.EMPTY) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return { width: 1, height: 1, anchorX: 0, anchorY: 0, data: new Uint8ClampedArray(4) };
    const width = x1 - x0 + 1;
    const height = y1 - y0 + 1;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y + y0) * w + (x + x0);
        if (mat[i] === MAT.EMPTY) continue;
        const color = RAMPS[RAMP_NAMES[this.ramp[i]]][this.tone[i]];
        const o = (y * width + x) * 4;
        data[o] = color[0];
        data[o + 1] = color[1];
        data[o + 2] = color[2];
        data[o + 3] = 255;
      }
    }
    return { width, height, anchorX: -(this.left + x0), anchorY: -(this.top + y0), data, clipped: this.clipped };
  }
}
