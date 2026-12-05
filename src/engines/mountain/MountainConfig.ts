import { hashString } from './MountainNoise';

export type MountainQuality = 'low' | 'medium' | 'high';

export interface ZoneThresholds {
  /** Normalized elevation where each zone begins (strictly ascending, inside (0, 1)). */
  foothills: number;
  forest: number;
  rocky: number;
  snow: number;
  summit: number;
}

/** Slope limits as normalized-elevation change per tile. */
export interface SlopeThresholds {
  /** Beyond this the ground is exposed rock instead of vegetation. */
  steep: number;
  /** Beyond this the terrain is a cliff. */
  cliff: number;
  /** Maximum walkable slope. */
  walkable: number;
}

export interface QualitySettings {
  /** Art pixels per tile edge (tileSize / pixelsPerTile = world px per art pixel). */
  pixelsPerTile: number;
  ambientOcclusion: boolean;
  fineDetail: boolean;
  treeShadows: boolean;
}

export const QUALITY_PRESETS: Readonly<Record<MountainQuality, QualitySettings>> = {
  low: { pixelsPerTile: 4, ambientOcclusion: false, fineDetail: false, treeShadows: false },
  medium: { pixelsPerTile: 8, ambientOcclusion: true, fineDetail: false, treeShadows: true },
  high: { pixelsPerTile: 8, ambientOcclusion: true, fineDetail: true, treeShadows: true },
};

export interface MountainConfigInput {
  /** Required. Numbers are floored to uint32; strings are hashed. */
  seed: number | string;
  widthTiles?: number;
  heightTiles?: number;
  tileSize?: number;
  /** Chunk edge in tiles; must be a multiple of 16. widthTiles/heightTiles must be multiples of it. */
  chunkTiles?: number;
  rangeCount?: number;
  peaksPerRange?: readonly [number, number];
  maxElevationMeters?: number;
  zoneThresholds?: Partial<ZoneThresholds>;
  zoneJitter?: number;
  slope?: Partial<SlopeThresholds>;
  quality?: MountainQuality;
  resourceDensity?: number;
  waterDensity?: number;
  wildlifeDensity?: number;
  vegetationDensity?: number;
  maxCachedChunks?: number;
  infinite?: boolean;
}

export interface ResolvedMountainConfig {
  readonly seed: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly tileSize: number;
  readonly chunkTiles: number;
  readonly rangeCount: number;
  readonly peaksPerRange: readonly [number, number];
  readonly maxElevationMeters: number;
  readonly zoneThresholds: Readonly<ZoneThresholds>;
  readonly zoneJitter: number;
  readonly slope: Readonly<SlopeThresholds>;
  readonly quality: MountainQuality;
  readonly render: Readonly<QualitySettings>;
  readonly resourceDensity: number;
  readonly waterDensity: number;
  readonly wildlifeDensity: number;
  readonly vegetationDensity: number;
  readonly maxCachedChunks: number;
  readonly infinite: boolean;
}

export const DEFAULT_ZONE_THRESHOLDS: Readonly<ZoneThresholds> = {
  foothills: 0.07,
  forest: 0.3,
  rocky: 0.52,
  snow: 0.73,
  summit: 0.88,
};

export const DEFAULT_SLOPE_THRESHOLDS: Readonly<SlopeThresholds> = {
  steep: 0.04,
  cliff: 0.06,
  walkable: 0.052,
};

export class MountainConfigError extends Error {
  readonly issues: readonly string[];
  constructor(issues: readonly string[]) {
    super(`Invalid Mountain Engine configuration: ${issues.join('; ')}`);
    this.name = 'MountainConfigError';
    this.issues = issues;
  }
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Validate and complete a configuration. Throws MountainConfigError listing every problem. */
export function resolveMountainConfig(input: MountainConfigInput | null | undefined): ResolvedMountainConfig {
  if (input === null || input === undefined || typeof input !== 'object') {
    throw new MountainConfigError(['configuration object is required']);
  }
  const issues: string[] = [];

  let seed = 0;
  if (typeof input.seed === 'string') {
    if (input.seed.length === 0) issues.push('seed must not be an empty string');
    seed = hashString(input.seed);
  } else if (isFiniteNumber(input.seed)) {
    seed = Math.floor(input.seed) >>> 0;
  } else {
    issues.push('seed is required and must be a finite number or non-empty string');
  }

  const intIn = (name: string, v: number | undefined, def: number, min: number, max: number): number => {
    const value = v === undefined ? def : v;
    if (!isFiniteNumber(value) || !Number.isInteger(value) || value < min || value > max) {
      issues.push(`${name} must be an integer in [${min}, ${max}] (got ${String(v)})`);
      return def;
    }
    return value;
  };
  const numIn = (name: string, v: number | undefined, def: number, min: number, max: number): number => {
    const value = v === undefined ? def : v;
    if (!isFiniteNumber(value) || value < min || value > max) {
      issues.push(`${name} must be a number in [${min}, ${max}] (got ${String(v)})`);
      return def;
    }
    return value;
  };

  const widthTiles = intIn('widthTiles', input.widthTiles, 256, 64, 4096);
  const heightTiles = intIn('heightTiles', input.heightTiles, 256, 64, 4096);
  const tileSize = intIn('tileSize', input.tileSize, 16, 8, 64);
  const chunkTiles = intIn('chunkTiles', input.chunkTiles, 16, 16, 128);
  if (chunkTiles % 16 !== 0) issues.push(`chunkTiles must be a multiple of 16 (got ${chunkTiles})`);
  if (widthTiles % chunkTiles !== 0) issues.push(`widthTiles must be a multiple of chunkTiles (${widthTiles} % ${chunkTiles} != 0)`);
  if (heightTiles % chunkTiles !== 0) issues.push(`heightTiles must be a multiple of chunkTiles (${heightTiles} % ${chunkTiles} != 0)`);
  const rangeCount = intIn('rangeCount', input.rangeCount, 2, 1, 8);

  const peaks = input.peaksPerRange ?? ([3, 6] as const);
  let peaksPerRange: readonly [number, number] = [3, 6];
  if (
    !Array.isArray(peaks) ||
    peaks.length !== 2 ||
    !peaks.every((p) => isFiniteNumber(p) && Number.isInteger(p)) ||
    peaks[0] < 1 ||
    peaks[1] < peaks[0] ||
    peaks[1] > 16
  ) {
    issues.push('peaksPerRange must be [min, max] integers with 1 <= min <= max <= 16');
  } else {
    peaksPerRange = [peaks[0], peaks[1]];
  }

  const maxElevationMeters = numIn('maxElevationMeters', input.maxElevationMeters, 4200, 100, 20000);
  const zoneJitter = numIn('zoneJitter', input.zoneJitter, 0.025, 0, 0.08);

  const zoneThresholds: ZoneThresholds = { ...DEFAULT_ZONE_THRESHOLDS, ...(input.zoneThresholds ?? {}) };
  const zt = [
    zoneThresholds.foothills,
    zoneThresholds.forest,
    zoneThresholds.rocky,
    zoneThresholds.snow,
    zoneThresholds.summit,
  ];
  if (!zt.every(isFiniteNumber) || zt[0] <= 0 || zt[4] >= 1) {
    issues.push('zoneThresholds must be finite numbers inside (0, 1)');
  } else {
    for (let i = 1; i < zt.length; i++) {
      if (zt[i] <= zt[i - 1]) {
        issues.push('zoneThresholds must be strictly ascending: foothills < forest < rocky < snow < summit');
        break;
      }
    }
  }

  const slope: SlopeThresholds = { ...DEFAULT_SLOPE_THRESHOLDS, ...(input.slope ?? {}) };
  if (
    !isFiniteNumber(slope.steep) ||
    !isFiniteNumber(slope.cliff) ||
    !isFiniteNumber(slope.walkable) ||
    slope.steep <= 0 ||
    slope.cliff <= slope.steep ||
    slope.walkable <= 0
  ) {
    issues.push('slope thresholds must satisfy 0 < steep < cliff and walkable > 0');
  }

  const quality = input.quality ?? 'medium';
  if (!(quality in QUALITY_PRESETS)) issues.push(`quality must be one of low, medium, high (got ${String(quality)})`);

  const resourceDensity = numIn('resourceDensity', input.resourceDensity, 1, 0, 5);
  const waterDensity = numIn('waterDensity', input.waterDensity, 1, 0, 5);
  const wildlifeDensity = numIn('wildlifeDensity', input.wildlifeDensity, 1, 0, 5);
  const vegetationDensity = numIn('vegetationDensity', input.vegetationDensity, 1, 0, 3);
  const maxCachedChunks = intIn('maxCachedChunks', input.maxCachedChunks, 96, 4, 4096);
  const infinite = Boolean(input.infinite);

  if (issues.length > 0) throw new MountainConfigError(issues);

  return Object.freeze({
    seed,
    widthTiles,
    heightTiles,
    tileSize,
    chunkTiles,
    rangeCount,
    peaksPerRange,
    maxElevationMeters,
    zoneThresholds: Object.freeze(zoneThresholds),
    zoneJitter,
    slope: Object.freeze(slope),
    quality,
    render: QUALITY_PRESETS[quality],
    resourceDensity,
    waterDensity,
    wildlifeDensity,
    vegetationDensity,
    maxCachedChunks,
    infinite,
  });
}
