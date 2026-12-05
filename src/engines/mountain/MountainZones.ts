import type { ResolvedMountainConfig, ZoneThresholds } from './MountainConfig';
import { deriveSeed, smoothstep, valueNoise } from './MountainNoise';
import { MountainZone, type MountainSeason } from './MountainTypes';

export interface ZoneInfo {
  readonly name: string;
  readonly description: string;
}

export const ZONE_INFO: Readonly<Record<MountainZone, ZoneInfo>> = {
  [MountainZone.Lowland]: { name: 'Lowland', description: 'Base level plains around the ranges.' },
  [MountainZone.Foothills]: { name: 'Foothills', description: 'Grass, flowers, bushes and gentle hills; settlement-friendly.' },
  [MountainZone.ForestMountain]: { name: 'Forest Mountain', description: 'Dense pine and birch forest with wildlife habitat.' },
  [MountainZone.RockyHighlands]: { name: 'Rocky Highlands', description: 'Exposed rock, cliffs, caves, ore and mountain passes.' },
  [MountainZone.SnowMountain]: { name: 'Snow Mountain', description: 'Snow cover, frozen rock, icy paths, snowy pines.' },
  [MountainZone.Summit]: { name: 'Summit', description: 'Sharp rock and heavy snow; rare resources, dangerous terrain.' },
};

export const ALL_ZONES: readonly MountainZone[] = [
  MountainZone.Lowland,
  MountainZone.Foothills,
  MountainZone.ForestMountain,
  MountainZone.RockyHighlands,
  MountainZone.SnowMountain,
  MountainZone.Summit,
];

const SEASON_SNOW_SHIFT: Record<MountainSeason, number> = {
  spring: -0.02,
  summer: 0,
  autumn: -0.07,
  winter: -0.24,
};

/** The elevation band [min, max) each zone nominally covers (before jitter). */
export function zoneBands(t: Readonly<ZoneThresholds>): ReadonlyArray<{ zone: MountainZone; min: number; max: number }> {
  return [
    { zone: MountainZone.Lowland, min: 0, max: t.foothills },
    { zone: MountainZone.Foothills, min: t.foothills, max: t.forest },
    { zone: MountainZone.ForestMountain, min: t.forest, max: t.rocky },
    { zone: MountainZone.RockyHighlands, min: t.rocky, max: t.snow },
    { zone: MountainZone.SnowMountain, min: t.snow, max: t.summit },
    { zone: MountainZone.Summit, min: t.summit, max: 1.0000001 },
  ];
}

export interface ZoneModel {
  readonly thresholds: Readonly<ZoneThresholds>;
  /** Smooth noise offset applied to elevation so zone borders are irregular, not contour lines. */
  jitterAt(x: number, y: number): number;
  zoneFor(elevation: number, jitter: number, season?: MountainSeason): MountainZone;
  zoneAt(elevation: number, x: number, y: number, season?: MountainSeason): MountainZone;
  /** Snow cover 0..1 from elevation and slope (steep rock sheds snow). */
  snowCoverAt(elevation: number, slope: number, x: number, y: number, season?: MountainSeason): number;
  /** Isolated snow patches below the snowline (returns true inside a patch). */
  snowPatchAt(x: number, y: number, season?: MountainSeason): boolean;
  /** Level-set trail noise; |value - 0.5| small means "on a path". */
  pathNoiseAt(x: number, y: number): number;
  /** Fades trails in and out so they form fragments instead of closed contour loops. */
  pathMaskAt(x: number, y: number): boolean;
  rockNoiseAt(x: number, y: number): number;
  dirtNoiseAt(x: number, y: number): number;
}

/** Shared by data generation and the painter so both agree on every boundary. */
export function createZoneModel(cfg: ResolvedMountainConfig): ZoneModel {
  const t = cfg.zoneThresholds;
  const sJit = deriveSeed(cfg.seed, 0x31);
  const sSnow = deriveSeed(cfg.seed, 0x32);
  const sPatch = deriveSeed(cfg.seed, 0x33);
  const sPath = deriveSeed(cfg.seed, 0x34);
  const sRock = deriveSeed(cfg.seed, 0x35);
  const sDirt = deriveSeed(cfg.seed, 0x36);
  const jitterAmp = cfg.zoneJitter;
  const cliff = cfg.slope.cliff;

  const zoneFor = (e: number, j: number, _season: MountainSeason = 'summer'): MountainZone => {
    const v = e + j;
    if (v >= t.summit) return MountainZone.Summit;
    if (v >= t.snow) return MountainZone.SnowMountain;
    if (v >= t.rocky) return MountainZone.RockyHighlands;
    if (v >= t.forest) return MountainZone.ForestMountain;
    if (v >= t.foothills) return MountainZone.Foothills;
    return MountainZone.Lowland;
  };
  const jitterAt = (x: number, y: number): number =>
    ((valueNoise(x / 6, y / 6, sJit) * 0.65 + valueNoise(x / 2.3, y / 2.3, sJit + 1) * 0.35) - 0.5) * 2 * jitterAmp;

  return {
    thresholds: t,
    jitterAt,
    zoneFor,
    zoneAt: (e, x, y, season = 'summer') => zoneFor(e, jitterAt(x, y), season),
    snowCoverAt: (e, slope, x, y, season = 'summer') => {
      const snowLine = Math.max(t.foothills + 0.04, t.snow + SEASON_SNOW_SHIFT[season]);
      const n = valueNoise(x / 4.5, y / 4.5, sSnow) * 0.65 + valueNoise(x / 1.7, y / 1.7, sSnow + 1) * 0.35;
      const v = e + (n - 0.5) * 0.07;
      const cover = smoothstep(snowLine - 0.04, snowLine + 0.09, v);
      const shedBias = season === 'winter' ? 0.14 : 0;
      return cover * (1 - smoothstep(cliff * (0.65 + shedBias), cliff * (1.15 + shedBias), slope));
    },
    snowPatchAt: (x, y, season = 'summer') => {
      const thr = season === 'winter' ? 0.36 : season === 'autumn' ? 0.58 : season === 'spring' ? 0.66 : 0.72;
      return valueNoise(x / 5, y / 5, sPatch) > thr;
    },
    pathNoiseAt: (x, y) => valueNoise(x / 11, y / 11, sPath),
    pathMaskAt: (x, y) => valueNoise(x / 17, y / 17, sPath + 7) > 0.5,
    rockNoiseAt: (x, y) => valueNoise(x / 3.2, y / 3.2, sRock) * 0.7 + valueNoise(x / 1.3, y / 1.3, sRock + 1) * 0.3,
    dirtNoiseAt: (x, y) => valueNoise(x / 4, y / 4, sDirt) * 0.7 + valueNoise(x / 1.5, y / 1.5, sDirt + 1) * 0.3,
  };
}
