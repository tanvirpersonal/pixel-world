import { deriveSeed, fbm, lerp, ridged, smoothstep, valueNoise } from './MountainNoise';
import type { PeakShape } from './MountainTypes';

export interface SpinePoint {
  x: number;
  y: number;
  h: number;
}

export interface ElevationInput {
  ranges: readonly { spine: readonly SpinePoint[]; halfWidth: number }[];
  peaks: readonly { x: number; y: number; shape: PeakShape }[];
}

export interface ElevationSample {
  elevation: number;
  /** Index of the dominant peak (matches layout.mountains order), or -1. */
  ownerIndex: number;
}

interface Segment {
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  len2: number;
  ha: number;
  hb: number;
  hw: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface PeakRuntime {
  cx: number;
  cy: number;
  cos: number;
  sin: number;
  invRx: number;
  invRy: number;
  h: number;
  p: number;
  seed: number;
  maxR2: number;
}

/** Compresses values above 0.86 smoothly toward 1 so summits keep relief instead of clipping into plateaus. */
function softLimit(e: number): number {
  if (e <= 0) return 0;
  if (e <= 0.86) return e;
  return 0.86 + 0.14 * Math.tanh((e - 0.86) / 0.14);
}

/**
 * Continuous, deterministic elevation field in normalized units (0 = lowland, 1 = tallest summit).
 * Pure function of (layout, seed, x, y): any tile can be sampled independently,
 * which is what makes chunked, lazy generation seamless.
 * Coordinates are in tile units (tile centers at integer + 0.5).
 */
export class MountainElevation {
  private readonly segments: Segment[] = [];
  private readonly peaks: PeakRuntime[] = [];
  private readonly sRidge: number;
  private readonly sHills: number;
  private readonly sTerrace: number;

  constructor(input: ElevationInput, seed: number) {
    this.sRidge = deriveSeed(seed, 0xe1);
    this.sHills = deriveSeed(seed, 0xe2);
    this.sTerrace = deriveSeed(seed, 0xe3);

    for (const range of input.ranges) {
      const pts = range.spine;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        this.segments.push({
          ax: a.x,
          ay: a.y,
          dx,
          dy,
          len2: dx * dx + dy * dy || 1,
          ha: a.h,
          hb: b.h,
          hw: range.halfWidth,
          minX: Math.min(a.x, b.x) - range.halfWidth,
          maxX: Math.max(a.x, b.x) + range.halfWidth,
          minY: Math.min(a.y, b.y) - range.halfWidth,
          maxY: Math.max(a.y, b.y) + range.halfWidth,
        });
      }
    }

    for (const peak of input.peaks) {
      const s = peak.shape;
      const maxR = Math.max(s.radiusX, s.radiusY) * 1.2;
      this.peaks.push({
        cx: peak.x,
        cy: peak.y,
        cos: Math.cos(s.rotation),
        sin: Math.sin(s.rotation),
        invRx: 1 / s.radiusX,
        invRy: 1 / s.radiusY,
        h: s.height,
        p: s.exponent,
        seed: s.noiseSeed,
        maxR2: maxR * maxR,
      });
    }
  }

  sample(x: number, y: number): number {
    const out: ElevationSample = { elevation: 0, ownerIndex: -1 };
    this.sampleWithOwner(x, y, out);
    return out.elevation;
  }

  /** Accumulate this field's multiplicative range/peak attenuation and dominant local peak index. */
  accumulateRaw(x: number, y: number, state: { inv: number; best: number; bestIdx: number }): void {
    for (let i = 0; i < this.segments.length; i++) {
      const s = this.segments[i];
      if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
      const px = x - s.ax;
      const py = y - s.ay;
      let t = (px * s.dx + py * s.dy) / s.len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - s.dx * t;
      const qy = py - s.dy * t;
      const d = Math.sqrt(qx * qx + qy * qy);
      if (d >= s.hw) continue;
      state.inv *= 1 - (s.ha + (s.hb - s.ha) * t) * Math.pow(1 - d / s.hw, 1.35);
    }

    for (let i = 0; i < this.peaks.length; i++) {
      const p = this.peaks[i];
      const dx = x - p.cx;
      const dy = y - p.cy;
      if (dx * dx + dy * dy > p.maxR2) continue;
      const rx = (dx * p.cos + dy * p.sin) * p.invRx;
      const ry = (-dx * p.sin + dy * p.cos) * p.invRy;
      let r = Math.sqrt(rx * rx + ry * ry);
      r *= 0.82 + 0.36 * valueNoise(x / 11, y / 11, p.seed);
      if (r >= 1) continue;
      const c = p.h * Math.pow(1 - r, p.p);
      state.inv *= 1 - c;
      if (c > state.best) {
        state.best = c;
        state.bestIdx = i;
      }
    }
  }

  /** Apply shared ridge, hill, terrace, and softLimit shaping to accumulated inv attenuation. */
  finalizeElevation(x: number, y: number, inv: number): number {
    const e0 = 1 - inv;
    const gate = smoothstep(0.04, 0.35, e0);
    const ridge = ridged(x / 14, y / 14, this.sRidge);
    const hills = fbm(x / 22, y / 22, this.sHills, 3);
    let e = e0 + (ridge - 0.45) * 0.26 * gate + (hills - 0.5) * 0.06 * (0.35 + gate) + 0.09 * hills * (1 - gate);

    // Natural terraces: stepped shelves in the mid/upper elevations, patchy via noise.
    const k = this.terraceStrength(x, y, e);
    if (k > 0) {
      const q = e * 14;
      const fl = Math.floor(q);
      const stepped = (fl + smoothstep(0.3, 0.7, q - fl)) / 14;
      e = lerp(e, stepped, k);
    }

    return softLimit(e);
  }

  sampleWithOwner(x: number, y: number, out: ElevationSample): void {
    const state = { inv: 1, best: 0, bestIdx: -1 };
    this.accumulateRaw(x, y, state);
    out.elevation = this.finalizeElevation(x, y, state.inv);
    out.ownerIndex = state.best > 0.02 ? state.bestIdx : -1;
  }

  /** 0..0.55 strength of terracing at a location (used for both shaping and tile flags). */
  terraceStrength(x: number, y: number, e: number): number {
    const band = smoothstep(0.34, 0.45, e) * (1 - smoothstep(0.76, 0.88, e));
    if (band <= 0) return 0;
    return band * smoothstep(0.56, 0.72, valueNoise(x / 23, y / 23, this.sTerrace)) * 0.42;
  }
}
