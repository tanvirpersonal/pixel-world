import type { ResolvedMountainConfig } from './MountainConfig';
import type { ElevationFieldLike, StreamSourceLike } from './MountainContext';
import { MountainElevation, type ElevationSample, type SpinePoint } from './MountainElevation';
import { deriveSeed, mulberry32, valueNoise } from './MountainNoise';
import type {
  Mountain,
  MountainRange,
  MountainType,
  PeakShape,
  ResourceProfile,
  TileRect,
  WaterSource,
} from './MountainTypes';
import { MountainZone } from './MountainTypes';
import { buildRegionStreamNetwork, type RegionStreamNetwork } from './MountainWater';
import type { ZoneModel } from './MountainZones';

export const MOUNTAIN_REGION_TILES = 160;

const EXPONENT: Record<MountainType, number> = { jagged: 1.7, alpine: 1.4, rounded: 1.0, massif: 0.8 };

function pickType(h: number, r: number): MountainType {
  if (h > 0.85) return r < 0.6 ? 'jagged' : 'alpine';
  if (h < 0.65) return r < 0.5 ? 'rounded' : 'massif';
  if (r < 0.5) return 'alpine';
  return r < 0.75 ? 'massif' : 'jagged';
}

interface RegionMountainData {
  readonly rx: number;
  readonly ry: number;
  readonly field: MountainElevation;
  readonly mountains: readonly Mountain[];
  readonly ranges: readonly MountainRange[];
}

function buildRegionMountains(cfg: ResolvedMountainConfig, rx: number, ry: number): RegionMountainData {
  const R = MOUNTAIN_REGION_TILES;
  const ox = rx * R;
  const oy = ry * R;
  const regHash = (Math.imul(rx, 374761393) ^ Math.imul(ry, 668265263)) >>> 0;
  const regSeed = deriveSeed(cfg.seed, 0x51a0 ^ regHash);
  const rng = mulberry32(regSeed);

  // Leave ~25% of distant regions without towering ranges so plains & seas breathe naturally;
  // region (0, 0) always generates a scenic nearby mountain range so summits are reachable early.
  if ((rx !== 0 || ry !== 0) && rng() < 0.25) {
    return {
      rx,
      ry,
      field: new MountainElevation({ ranges: [], peaks: [] }, cfg.seed),
      mountains: [],
      ranges: [],
    };
  }

  const margin = 24;
  const clampX = (v: number) => Math.min(ox + R - margin, Math.max(ox + margin, v));
  const clampY = (v: number) => Math.min(oy + R - margin, Math.max(oy + margin, v));

  // Region (0, 0) pushes its range slightly off origin (0, 0) so spawn stays lowland/forest.
  let cx = ox + R * (0.28 + 0.44 * rng());
  let cy = oy + R * (0.28 + 0.44 * rng());
  if (rx === 0 && ry === 0) {
    const sideX = rng() > 0.5 ? 1 : -1;
    const sideY = rng() > 0.5 ? 1 : -1;
    cx = sideX * (42 + rng() * 24);
    cy = sideY * (42 + rng() * 24);
  }

  const angle = rng() * Math.PI;
  const length = R * (0.48 + 0.24 * rng());
  const halfWidth = 18 + rng() * 8;
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const N = 7;
  const spine: SpinePoint[] = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1) - 0.5;
    const off = (valueNoise(i * 0.9 + rx * 7, ry * 3.1, regSeed + 101) - 0.5) * 1.1 * halfWidth;
    spine.push({
      x: clampX(cx + dirX * t * length - dirY * off),
      y: clampY(cy + dirY * t * length + dirX * off),
      h: 0.16 + 0.18 * valueNoise(i * 0.8, ry * 5.3 + rx, regSeed + 211),
    });
  }

  const peakDrafts: Array<{ x: number; y: number; type: MountainType; shape: PeakShape; pIdx: number }> = [];
  const count = 3 + Math.floor(rng() * 3);
  for (let p = 0; p < count; p++) {
    const t = (p + 0.22 + 0.55 * rng()) / count;
    const fi = t * (N - 1);
    const i0 = Math.min(N - 2, Math.floor(fi));
    const f = fi - i0;
    const a = spine[i0];
    const b = spine[i0 + 1];
    const sx = a.x + (b.x - a.x) * f;
    const sy = a.y + (b.y - a.y) * f;
    const off = (rng() - 0.5) * 0.5 * halfWidth;
    const height = p === 0 ? 0.82 + 0.14 * rng() : 0.42 + 0.54 * Math.pow(rng(), 1.15);
    const type = pickType(height, rng());
    const radius = Math.max(13, halfWidth * (0.7 + 0.45 * rng()));
    const aspect = 0.65 + 0.35 * rng();
    peakDrafts.push({
      x: clampX(sx - dirY * off),
      y: clampY(sy + dirX * off),
      type,
      pIdx: p,
      shape: {
        height: Math.min(0.96, height),
        radiusX: radius,
        radiusY: radius * aspect,
        rotation: angle + (rng() - 0.5) * 0.6,
        exponent: EXPONENT[type],
        noiseSeed: deriveSeed(regSeed, 0x1000 + p),
      },
    });
  }

  const field = new MountainElevation(
    {
      ranges: [{ spine, halfWidth }],
      peaks: peakDrafts.map((p) => ({ x: p.x, y: p.y, shape: p.shape })),
    },
    cfg.seed,
  );

  const zt = cfg.zoneThresholds;
  const zoneStarts: Array<[MountainZone, number]> = [
    [MountainZone.Foothills, zt.foothills],
    [MountainZone.ForestMountain, zt.forest],
    [MountainZone.RockyHighlands, zt.rocky],
    [MountainZone.SnowMountain, zt.snow],
    [MountainZone.Summit, zt.summit],
  ];
  const regTag = `${rx}_${ry}`;
  const seedHex = cfg.seed.toString(16).padStart(8, '0');
  const rangeId = `rng-${seedHex}-${regTag}`;

  const mountains: Mountain[] = peakDrafts.map((d) => {
    let bestTx = Math.floor(d.x);
    let bestTy = Math.floor(d.y);
    let bestE = -1;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const tx = Math.floor(d.x) + dx;
        const ty = Math.floor(d.y) + dy;
        const e = field.sample(tx + 0.5, ty + 0.5);
        if (e > bestE) {
          bestE = e;
          bestTx = tx;
          bestTy = ty;
        }
      }
    }
    const mSeed = deriveSeed(regSeed, 0x2000 + d.pIdx);
    const pr = mulberry32(mSeed);
    const reach = Math.max(d.shape.radiusX, d.shape.radiusY) * 1.3;
    const zones: MountainZone[] = [MountainZone.Lowland];
    for (const [zone, start] of zoneStarts) if (bestE >= start) zones.push(zone);

    const resourceProfile: ResourceProfile = {
      stone: 0.7 + 0.8 * pr(),
      iron: 0.4 + 1.4 * pr(),
      gold: 0.3 + 1.4 * pr(),
      coal: 0.4 + 1.4 * pr(),
      snow_water: 0.7 + 0.6 * pr(),
    };

    return {
      id: `mtn-${seedHex}-${regTag}-p${d.pIdx}`,
      rangeId,
      seed: mSeed,
      type: d.type,
      position: { tx: bestTx, ty: bestTy },
      dimensions: {
        radiusX: d.shape.radiusX,
        radiusY: d.shape.radiusY,
        rotation: d.shape.rotation,
        bounds: {
          minTx: Math.floor(d.x - reach),
          minTy: Math.floor(d.y - reach),
          maxTx: Math.ceil(d.x + reach),
          maxTy: Math.ceil(d.y + reach),
        },
      },
      elevation: { peak: bestE, meters: bestE * cfg.maxElevationMeters },
      zones,
      resourceProfile,
      shape: d.shape,
    };
  });

  const ranges: MountainRange[] = [
    {
      id: rangeId,
      spine,
      halfWidth,
      mountainIds: mountains.map((mt) => mt.id),
    },
  ];

  return { rx, ry, field, mountains, ranges };
}

class RegionCache<T> {
  private readonly map = new Map<string, T>();
  constructor(private readonly maxEntries: number) {}

  getOrBuild(rx: number, ry: number, build: () => T): T {
    const key = `${rx},${ry}`;
    const hit = this.map.get(key);
    if (hit) {
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const created = build();
    this.map.set(key, created);
    if (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    return created;
  }
}

/**
 * Infinite regional mountain field & stream provider. Evaluates only the 3x3 neighboring
 * 160x160-tile macro regions around any coordinate so memory and CPU stay O(1) forever.
 */
export class InfiniteMountainWorld implements ElevationFieldLike, StreamSourceLike {
  readonly sources: readonly WaterSource[] = [];
  readonly streamTileCount = 0;
  private readonly regions = new RegionCache<RegionMountainData>(32);
  private readonly streamRegions = new RegionCache<RegionStreamNetwork>(16);
  private readonly baseField: MountainElevation;

  constructor(
    private readonly cfg: ResolvedMountainConfig,
    private readonly zones: ZoneModel,
  ) {
    this.baseField = new MountainElevation({ ranges: [], peaks: [] }, cfg.seed);
  }

  private getRegion(rx: number, ry: number): RegionMountainData {
    return this.regions.getOrBuild(rx, ry, () => buildRegionMountains(this.cfg, rx, ry));
  }

  private sampleCore(x: number, y: number): { elevation: number; owner: Mountain | null } {
    const rx = Math.floor(x / MOUNTAIN_REGION_TILES);
    const ry = Math.floor(y / MOUNTAIN_REGION_TILES);
    let inv = 1;
    let best = 0;
    let bestMountain: Mountain | null = null;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const reg = this.getRegion(rx + dx, ry + dy);
        if (reg.mountains.length === 0) continue;
        const st = { inv: 1, best: 0, bestIdx: -1 };
        reg.field.accumulateRaw(x, y, st);
        inv *= st.inv;
        if (st.best > best && st.bestIdx >= 0) {
          best = st.best;
          bestMountain = reg.mountains[st.bestIdx] ?? null;
        }
      }
    }

    return {
      elevation: this.baseField.finalizeElevation(x, y, inv),
      owner: best > 0.02 ? bestMountain : null,
    };
  }

  sample(x: number, y: number): number {
    return this.sampleCore(x, y).elevation;
  }

  sampleWithOwner(x: number, y: number, out: ElevationSample): void {
    const res = this.sampleCore(x, y);
    out.elevation = res.elevation;
    out.ownerIndex = res.owner ? 0 : -1;
  }

  mountainAt = (tx: number, ty: number): Mountain | null => {
    return this.sampleCore(tx + 0.5, ty + 0.5).owner;
  };

  terraceStrength(x: number, y: number, e: number): number {
    return this.baseField.terraceStrength(x, y, e);
  }

  mountainsNear(tx: number, ty: number): readonly Mountain[] {
    const rx = Math.floor(tx / MOUNTAIN_REGION_TILES);
    const ry = Math.floor(ty / MOUNTAIN_REGION_TILES);
    const out: Mountain[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        out.push(...this.getRegion(rx + dx, ry + dy).mountains);
      }
    }
    return out;
  }

  getMountainById(id: string): Mountain | undefined {
    const m = /^mtn-[0-9a-f]+-(-?\d+)_(-?\d+)-p\d+$/.exec(id);
    if (!m) return undefined;
    const rx = Number(m[1]);
    const ry = Number(m[2]);
    return this.getRegion(rx, ry).mountains.find((mt) => mt.id === id);
  }

  private getRegionStreams(rx: number, ry: number): RegionStreamNetwork {
    return this.streamRegions.getOrBuild(rx, ry, () =>
      buildRegionStreamNetwork(
        this.cfg,
        this,
        this.zones,
        rx * MOUNTAIN_REGION_TILES,
        ry * MOUNTAIN_REGION_TILES,
        MOUNTAIN_REGION_TILES,
      ),
    );
  }

  flowAt(tx: number, ty: number): number {
    const rx = Math.floor(tx / MOUNTAIN_REGION_TILES);
    const ry = Math.floor(ty / MOUNTAIN_REGION_TILES);
    let maxFlow = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const reg = this.getRegion(rx + dx, ry + dy);
        if (reg.mountains.length === 0) continue;
        const f = this.getRegionStreams(rx + dx, ry + dy).flowAt(tx, ty);
        if (f > maxFlow) maxFlow = f;
      }
    }
    return maxFlow;
  }

  sourcesIn(rect: TileRect): WaterSource[] {
    const rx0 = Math.floor(rect.minTx / MOUNTAIN_REGION_TILES) - 1;
    const rx1 = Math.floor(rect.maxTx / MOUNTAIN_REGION_TILES) + 1;
    const ry0 = Math.floor(rect.minTy / MOUNTAIN_REGION_TILES) - 1;
    const ry1 = Math.floor(rect.maxTy / MOUNTAIN_REGION_TILES) + 1;
    const out: WaterSource[] = [];
    for (let ry = ry0; ry <= ry1; ry++) {
      for (let rx = rx0; rx <= rx1; rx++) {
        const reg = this.getRegion(rx, ry);
        if (reg.mountains.length === 0) continue;
        out.push(...this.getRegionStreams(rx, ry).sourcesIn(rect));
      }
    }
    return out;
  }
}
