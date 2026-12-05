import type { ResolvedMountainConfig } from './MountainConfig';
import type { ElevationFieldLike, StreamSourceLike } from './MountainContext';
import { deriveSeed, hash01, valueNoise } from './MountainNoise';
import type { TileRect, WaterSource } from './MountainTypes';
import type { ZoneModel } from './MountainZones';

const SOURCE_CELL = 16;
const MAX_STEPS = 500;
const MAX_SOURCES = 600;

/**
 * World-level water network: springs and snowmelt sources are placed on a coarse grid, then
 * followed downhill (steepest descent on the elevation field) to form streams and valley routes.
 * Built globally (not per chunk) so streams cross chunk borders seamlessly; cost is a few
 * hundred field samples per source, computed once and cached by the engine.
 */
export class StreamNetwork implements StreamSourceLike {
  readonly sources: readonly WaterSource[];
  private readonly counts: Map<number, number>;
  private readonly width: number;

  constructor(width: number, sources: readonly WaterSource[], counts: Map<number, number>) {
    this.width = width;
    this.sources = sources;
    this.counts = counts;
  }

  /** Stream width class at a tile: 0 none, 1 trickle, 2 stream, 3 wide stream. */
  flowAt(tx: number, ty: number): number {
    const c = this.counts.get(ty * this.width + tx);
    if (c === undefined) return 0;
    return c >= 6 ? 3 : c >= 3 ? 2 : 1;
  }

  get streamTileCount(): number {
    return this.counts.size;
  }

  sourcesIn(rect: TileRect): WaterSource[] {
    return this.sources.filter((s) => s.tx >= rect.minTx && s.tx <= rect.maxTx && s.ty >= rect.minTy && s.ty <= rect.maxTy);
  }
}

export class RegionStreamNetwork implements StreamSourceLike {
  constructor(
    readonly sources: readonly WaterSource[],
    private readonly cols: Map<number, Map<number, number>>,
  ) {}

  get streamTileCount(): number {
    let total = 0;
    for (const col of this.cols.values()) total += col.size;
    return total;
  }

  flowAt(tx: number, ty: number): number {
    const c = this.cols.get(tx)?.get(ty);
    if (c === undefined) return 0;
    return c >= 6 ? 3 : c >= 3 ? 2 : 1;
  }

  sourcesIn(rect: TileRect): WaterSource[] {
    return this.sources.filter((s) => s.tx >= rect.minTx && s.tx <= rect.maxTx && s.ty >= rect.minTy && s.ty <= rect.maxTy);
  }
}

export function buildRegionStreamNetwork(
  cfg: ResolvedMountainConfig,
  field: ElevationFieldLike,
  zones: ZoneModel,
  ox: number,
  oy: number,
  regionTiles: number,
): RegionStreamNetwork {
  const t = cfg.zoneThresholds;
  const sd = deriveSeed(cfg.seed, 0x71);
  const sWobble = deriveSeed(cfg.seed, 0x72);
  const T = cfg.tileSize;

  const slopeAt = (x: number, y: number): number => {
    const dx = field.sample(x + 0.5, y) - field.sample(x - 0.5, y);
    const dy = field.sample(x, y + 0.5) - field.sample(x, y - 0.5);
    return Math.hypot(dx, dy);
  };

  interface Seed {
    kind: 'spring' | 'snowmelt';
    tx: number;
    ty: number;
  }
  const seeds: Seed[] = [];
  const startCi = Math.floor(ox / SOURCE_CELL);
  const startCj = Math.floor(oy / SOURCE_CELL);
  const cells = Math.ceil(regionTiles / SOURCE_CELL);
  for (let dj = 0; dj < cells && seeds.length < 180; dj++) {
    for (let di = 0; di < cells && seeds.length < 180; di++) {
      const ci = startCi + di;
      const cj = startCj + dj;
      for (const kind of ['spring', 'snowmelt'] as const) {
        const salt = kind === 'spring' ? 1 : 2;
        const prob = (kind === 'spring' ? 0.5 : 0.55) * cfg.waterDensity;
        if (hash01(ci, cj, sd + salt) >= prob) continue;
        for (let k = 0; k < 4; k++) {
          const tx = ci * SOURCE_CELL + Math.floor(hash01(ci * 4 + k, cj, sd + salt * 10) * SOURCE_CELL);
          const ty = cj * SOURCE_CELL + Math.floor(hash01(ci, cj * 4 + k, sd + salt * 20) * SOURCE_CELL);
          const e = field.sample(tx + 0.5, ty + 0.5);
          const slope = slopeAt(tx + 0.5, ty + 0.5);
          const ok =
            kind === 'spring'
              ? e >= t.forest * 0.85 && e <= t.rocky + 0.1 && slope < cfg.slope.steep
              : e >= t.snow - 0.02 && e <= t.snow + 0.08 && slope < cfg.slope.cliff * 0.9;
          if (ok) {
            seeds.push({ kind, tx, ty });
            break;
          }
        }
      }
    }
  }

  const cols = new Map<number, Map<number, number>>();
  const incCount = (tx: number, ty: number) => {
    let col = cols.get(tx);
    if (!col) {
      col = new Map();
      cols.set(tx, col);
    }
    col.set(ty, (col.get(ty) ?? 0) + 1);
  };
  const getCount = (tx: number, ty: number) => cols.get(tx)?.get(ty) ?? 0;

  const falls: Array<{ tx: number; ty: number }> = [];
  const fallSet = new Set<string>();

  for (const s of seeds) {
    let x = s.tx + 0.5;
    let y = s.ty + 0.5;
    let dirX = 0;
    let dirY = 0;
    const visited = new Set<string>();
    const startKey = `${s.tx},${s.ty}`;
    visited.add(startKey);
    incCount(s.tx, s.ty);
    let lastKey = startKey;
    let inFall = false;
    let fallsHere = 0;
    for (let step = 0; step < 260; step++) {
      const e = field.sample(x, y);
      if (step > 2 && e < t.foothills * 0.55) break;
      const gx = field.sample(x + 0.75, y) - field.sample(x - 0.75, y);
      const gy = field.sample(x, y + 0.75) - field.sample(x, y - 0.75);
      const gl = Math.hypot(gx, gy);
      let ndx = dirX;
      let ndy = dirY;
      if (gl > 1e-5) {
        ndx = -gx / gl;
        ndy = -gy / gl;
      } else if (ndx === 0 && ndy === 0) {
        const a = hash01(s.tx, s.ty, sd + 99) * Math.PI * 2;
        ndx = Math.cos(a);
        ndy = Math.sin(a);
      }
      const wob = (valueNoise(x / 5, y / 5, sWobble) - 0.5) * 0.9;
      const cw = Math.cos(wob);
      const sw = Math.sin(wob);
      const rx = ndx * cw - ndy * sw;
      const ry = ndx * sw + ndy * cw;
      let mx = rx * 0.65 + dirX * 0.35;
      let my = ry * 0.65 + dirY * 0.35;
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
      dirX = mx;
      dirY = my;
      x += mx;
      y += my;
      const tx = Math.floor(x);
      const ty = Math.floor(y);
      const key = `${tx},${ty}`;
      if (key !== lastKey) {
        const seen = visited.has(key);
        if (!seen) {
          visited.add(key);
          incCount(tx, ty);
        }
        lastKey = key;
        if (seen && visited.size < step / 3) break;
      }
      const sl = slopeAt(x, y);
      if (!inFall && sl >= cfg.slope.cliff * 0.85 && fallsHere < 2) {
        inFall = true;
        fallsHere++;
        if (!fallSet.has(key)) {
          fallSet.add(key);
          falls.push({ tx, ty });
        }
      } else if (inFall && sl < cfg.slope.cliff * 0.5) {
        inFall = false;
      }
    }
  }

  const classOf = (tx: number, ty: number): number => {
    const c = getCount(tx, ty);
    return c === 0 ? 0 : c >= 6 ? 3 : c >= 3 ? 2 : 1;
  };
  const make = (kind: WaterSource['kind'], tx: number, ty: number): WaterSource => {
    const e = field.sample(tx + 0.5, ty + 0.5);
    return {
      id: `src-${kind}-${tx}-${ty}`,
      kind,
      tx,
      ty,
      x: (tx + 0.5) * T,
      y: (ty + 0.5) * T,
      zone: zones.zoneAt(e, tx + 0.5, ty + 0.5),
      flow: Math.max(1, classOf(tx, ty)),
    };
  };
  const sources: WaterSource[] = [
    ...seeds.map((s) => make(s.kind, s.tx, s.ty)),
    ...falls.map((f) => make('waterfall', f.tx, f.ty)),
  ];
  return new RegionStreamNetwork(sources, cols);
}

export function buildStreamNetwork(cfg: ResolvedMountainConfig, field: ElevationFieldLike, zones: ZoneModel): StreamNetwork {
  const W = cfg.widthTiles;
  const H = cfg.heightTiles;
  const t = cfg.zoneThresholds;
  const sd = deriveSeed(cfg.seed, 0x71);
  const sWobble = deriveSeed(cfg.seed, 0x72);
  const T = cfg.tileSize;

  const slopeAt = (x: number, y: number): number => {
    const dx = field.sample(x + 0.5, y) - field.sample(x - 0.5, y);
    const dy = field.sample(x, y + 0.5) - field.sample(x, y - 0.5);
    return Math.hypot(dx, dy);
  };

  interface Seed {
    kind: 'spring' | 'snowmelt';
    tx: number;
    ty: number;
  }
  const seeds: Seed[] = [];
  const cellsX = Math.ceil(W / SOURCE_CELL);
  const cellsY = Math.ceil(H / SOURCE_CELL);
  for (let cj = 0; cj < cellsY && seeds.length < MAX_SOURCES; cj++) {
    for (let ci = 0; ci < cellsX && seeds.length < MAX_SOURCES; ci++) {
      for (const kind of ['spring', 'snowmelt'] as const) {
        const salt = kind === 'spring' ? 1 : 2;
        const prob = (kind === 'spring' ? 0.5 : 0.55) * cfg.waterDensity;
        if (hash01(ci, cj, sd + salt) >= prob) continue;
        for (let k = 0; k < 4; k++) {
          const tx = ci * SOURCE_CELL + Math.floor(hash01(ci * 4 + k, cj, sd + salt * 10) * SOURCE_CELL);
          const ty = cj * SOURCE_CELL + Math.floor(hash01(ci, cj * 4 + k, sd + salt * 20) * SOURCE_CELL);
          if (tx >= W || ty >= H) continue;
          const e = field.sample(tx + 0.5, ty + 0.5);
          const slope = slopeAt(tx + 0.5, ty + 0.5);
          const ok =
            kind === 'spring'
              ? e >= t.forest * 0.85 && e <= t.rocky + 0.1 && slope < cfg.slope.steep
              : e >= t.snow - 0.02 && e <= t.snow + 0.08 && slope < cfg.slope.cliff * 0.9;
          if (ok) {
            seeds.push({ kind, tx, ty });
            break;
          }
        }
      }
    }
  }

  const counts = new Map<number, number>();
  const falls: Array<{ tx: number; ty: number }> = [];
  const fallTiles = new Set<number>();

  for (const s of seeds) {
    let x = s.tx + 0.5;
    let y = s.ty + 0.5;
    let dirX = 0;
    let dirY = 0;
    const visited = new Set<number>();
    const startIdx = s.ty * W + s.tx;
    visited.add(startIdx);
    counts.set(startIdx, (counts.get(startIdx) ?? 0) + 1);
    let last = startIdx;
    let inFall = false;
    let fallsHere = 0;
    for (let step = 0; step < MAX_STEPS; step++) {
      const e = field.sample(x, y);
      if (step > 2 && e < t.foothills * 0.55) break;
      const gx = field.sample(x + 0.75, y) - field.sample(x - 0.75, y);
      const gy = field.sample(x, y + 0.75) - field.sample(x, y - 0.75);
      const gl = Math.hypot(gx, gy);
      let ndx = dirX;
      let ndy = dirY;
      if (gl > 1e-5) {
        ndx = -gx / gl;
        ndy = -gy / gl;
      } else if (ndx === 0 && ndy === 0) {
        const a = hash01(s.tx, s.ty, sd + 99) * Math.PI * 2;
        ndx = Math.cos(a);
        ndy = Math.sin(a);
      }
      const wob = (valueNoise(x / 5, y / 5, sWobble) - 0.5) * 0.9;
      const cw = Math.cos(wob);
      const sw = Math.sin(wob);
      const rx = ndx * cw - ndy * sw;
      const ry = ndx * sw + ndy * cw;
      let mx = rx * 0.65 + dirX * 0.35;
      let my = ry * 0.65 + dirY * 0.35;
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
      dirX = mx;
      dirY = my;
      x += mx;
      y += my;
      const tx = Math.floor(x);
      const ty = Math.floor(y);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) break;
      const idx = ty * W + tx;
      if (idx !== last) {
        const seen = visited.has(idx);
        if (!seen) {
          visited.add(idx);
          counts.set(idx, (counts.get(idx) ?? 0) + 1);
        }
        last = idx;
        if (seen && visited.size < step / 3) break; // circling in a basin
      }
      const sl = slopeAt(x, y);
      if (!inFall && sl >= cfg.slope.cliff * 0.85 && fallsHere < 2) {
        inFall = true;
        fallsHere++;
        if (!fallTiles.has(idx)) {
          fallTiles.add(idx);
          falls.push({ tx, ty });
        }
      } else if (inFall && sl < cfg.slope.cliff * 0.5) {
        inFall = false;
      }
    }
  }

  const classOf = (idx: number): number => {
    const c = counts.get(idx) ?? 0;
    return c === 0 ? 0 : c >= 6 ? 3 : c >= 3 ? 2 : 1;
  };
  const make = (kind: WaterSource['kind'], tx: number, ty: number): WaterSource => {
    const e = field.sample(tx + 0.5, ty + 0.5);
    return {
      id: `src-${kind}-${tx}-${ty}`,
      kind,
      tx,
      ty,
      x: (tx + 0.5) * T,
      y: (ty + 0.5) * T,
      zone: zones.zoneAt(e, tx + 0.5, ty + 0.5),
      flow: Math.max(1, classOf(ty * W + tx)),
    };
  };
  const sources: WaterSource[] = [
    ...seeds.map((s) => make(s.kind, s.tx, s.ty)),
    ...falls.map((f) => make('waterfall', f.tx, f.ty)),
  ];
  return new StreamNetwork(W, sources, counts);
}
