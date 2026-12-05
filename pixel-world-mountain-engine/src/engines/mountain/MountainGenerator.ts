import type { ResolvedMountainConfig } from './MountainConfig';
import { MountainElevation, type SpinePoint } from './MountainElevation';
import { deriveSeed, mulberry32, valueNoise } from './MountainNoise';
import type {
  Mountain,
  MountainLayout,
  MountainRange,
  MountainType,
  PeakShape,
  ResourceProfile,
} from './MountainTypes';
import { MountainZone } from './MountainTypes';

export interface MountainWorld {
  readonly layout: MountainLayout;
  readonly field: MountainElevation;
}

const EXPONENT: Record<MountainType, number> = { jagged: 1.7, alpine: 1.4, rounded: 1.0, massif: 0.8 };

function pickType(h: number, r: number): MountainType {
  if (h > 0.85) return r < 0.6 ? 'jagged' : 'alpine';
  if (h < 0.65) return r < 0.5 ? 'rounded' : 'massif';
  if (r < 0.5) return 'alpine';
  return r < 0.75 ? 'massif' : 'jagged';
}

interface PeakDraft {
  rangeIdx: number;
  peakIdx: number;
  x: number;
  y: number;
  type: MountainType;
  shape: PeakShape;
}

/**
 * Generates the macro layout (ranges, peaks) from the seed, builds the elevation field,
 * then resolves each mountain's true summit tile and elevation by sampling that field.
 * Deterministic: identical config => identical world.
 */
export function buildMountainWorld(cfg: ResolvedMountainConfig): MountainWorld {
  const W = cfg.widthTiles;
  const H = cfg.heightTiles;
  const m = Math.min(W, H);
  const margin = m * 0.1;
  const rng = mulberry32(deriveSeed(cfg.seed, 0x51));
  const clampX = (v: number) => Math.min(W - margin, Math.max(margin, v));
  const clampY = (v: number) => Math.min(H - margin, Math.max(margin, v));

  const centers: Array<{ x: number; y: number }> = [];
  const rangeDrafts: Array<{ spine: SpinePoint[]; halfWidth: number; angle: number }> = [];
  const peakDrafts: PeakDraft[] = [];

  for (let r = 0; r < cfg.rangeCount; r++) {
    let cx = W * 0.5;
    let cy = H * 0.5;
    for (let attempt = 0; attempt < 60; attempt++) {
      cx = W * (0.2 + 0.6 * rng());
      cy = H * (0.2 + 0.6 * rng());
      if (centers.every((c) => Math.hypot(c.x - cx, c.y - cy) >= m * 0.4)) break;
    }
    centers.push({ x: cx, y: cy });

    const angle = rng() * Math.PI;
    const length = m * (0.5 + 0.25 * rng());
    const halfWidth = Math.max(18, m * (0.11 + 0.04 * rng()));
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const N = 9;
    const spine: SpinePoint[] = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1) - 0.5;
      const off = (valueNoise(i * 0.9 + r * 7, r * 3.1, cfg.seed + 101) - 0.5) * 1.2 * halfWidth;
      spine.push({
        x: clampX(cx + dirX * t * length - dirY * off),
        y: clampY(cy + dirY * t * length + dirX * off),
        h: 0.16 + 0.2 * valueNoise(i * 0.8, r * 5.3, cfg.seed + 211),
      });
    }
    rangeDrafts.push({ spine, halfWidth, angle });

    const n = cfg.peaksPerRange[0] + Math.floor(rng() * (cfg.peaksPerRange[1] - cfg.peaksPerRange[0] + 1));
    for (let p = 0; p < n; p++) {
      const t = (p + 0.25 + 0.5 * rng()) / n;
      const fi = t * (N - 1);
      const i0 = Math.min(N - 2, Math.floor(fi));
      const f = fi - i0;
      const a = spine[i0];
      const b = spine[i0 + 1];
      const sx = a.x + (b.x - a.x) * f;
      const sy = a.y + (b.y - a.y) * f;
      const off = (rng() - 0.5) * 0.5 * halfWidth;
      const height = 0.35 + 0.65 * Math.pow(rng(), 1.2);
      const type = pickType(height, rng());
      const radius = Math.max(12, halfWidth * (0.7 + 0.5 * rng()));
      const aspect = 0.65 + 0.35 * rng();
      peakDrafts.push({
        rangeIdx: r,
        peakIdx: p,
        x: clampX(sx - dirY * off),
        y: clampY(sy + dirX * off),
        type,
        shape: {
          height,
          radiusX: radius,
          radiusY: radius * aspect,
          rotation: angle + (rng() - 0.5) * 0.6,
          exponent: EXPONENT[type],
          noiseSeed: deriveSeed(cfg.seed, 0x1000 + r * 64 + p),
        },
      });
    }
  }

  // Lift all peaks so the tallest reaches ~1.0 of the normalized scale.
  const tallest = peakDrafts.reduce((mx, p) => Math.max(mx, p.shape.height), 0);
  const lift = tallest > 0 ? 0.95 / tallest : 1;
  for (const p of peakDrafts) p.shape = { ...p.shape, height: Math.min(1, p.shape.height * lift) };

  const field = new MountainElevation(
    {
      ranges: rangeDrafts.map((r) => ({ spine: r.spine, halfWidth: r.halfWidth })),
      peaks: peakDrafts.map((p) => ({ x: p.x, y: p.y, shape: p.shape })),
    },
    cfg.seed,
  );

  const seedHex = cfg.seed.toString(16).padStart(8, '0');
  const t = cfg.zoneThresholds;
  const zoneStarts: Array<[MountainZone, number]> = [
    [MountainZone.Foothills, t.foothills],
    [MountainZone.ForestMountain, t.forest],
    [MountainZone.RockyHighlands, t.rocky],
    [MountainZone.SnowMountain, t.snow],
    [MountainZone.Summit, t.summit],
  ];

  const mountains: Mountain[] = peakDrafts.map((d) => {
    // Resolve the true summit tile: highest tile within a few tiles of the peak center.
    let bestTx = Math.floor(d.x);
    let bestTy = Math.floor(d.y);
    let bestE = -1;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const tx = Math.floor(d.x) + dx;
        const ty = Math.floor(d.y) + dy;
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        const e = field.sample(tx + 0.5, ty + 0.5);
        if (e > bestE) {
          bestE = e;
          bestTx = tx;
          bestTy = ty;
        }
      }
    }
    const id = `mtn-${seedHex}-r${d.rangeIdx}p${d.peakIdx}`;
    const mSeed = deriveSeed(cfg.seed, 0x2000 + d.rangeIdx * 64 + d.peakIdx);
    const pr = mulberry32(mSeed);
    const resourceProfile: ResourceProfile = {
      stone: 0.7 + 0.8 * pr(),
      iron: 0.4 + 1.4 * pr(),
      gold: 0.3 + 1.4 * pr(),
      coal: 0.4 + 1.4 * pr(),
      snow_water: 0.7 + 0.6 * pr(),
    };
    const reach = Math.max(d.shape.radiusX, d.shape.radiusY) * 1.3;
    const zones: MountainZone[] = [MountainZone.Lowland];
    for (const [zone, start] of zoneStarts) if (bestE >= start) zones.push(zone);
    return {
      id,
      rangeId: `rng-${seedHex}-${d.rangeIdx}`,
      seed: mSeed,
      type: d.type,
      position: { tx: bestTx, ty: bestTy },
      dimensions: {
        radiusX: d.shape.radiusX,
        radiusY: d.shape.radiusY,
        rotation: d.shape.rotation,
        bounds: {
          minTx: Math.max(0, Math.floor(d.x - reach)),
          minTy: Math.max(0, Math.floor(d.y - reach)),
          maxTx: Math.min(W - 1, Math.ceil(d.x + reach)),
          maxTy: Math.min(H - 1, Math.ceil(d.y + reach)),
        },
      },
      elevation: { peak: bestE, meters: bestE * cfg.maxElevationMeters },
      zones,
      resourceProfile,
      shape: d.shape,
    };
  });

  const ranges: MountainRange[] = rangeDrafts.map((r, i) => ({
    id: `rng-${seedHex}-${i}`,
    spine: r.spine,
    halfWidth: r.halfWidth,
    mountainIds: mountains.filter((mt) => mt.rangeId === `rng-${seedHex}-${i}`).map((mt) => mt.id),
  }));

  return { layout: { ranges, mountains }, field };
}
