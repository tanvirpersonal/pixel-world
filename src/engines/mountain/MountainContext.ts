import type { ResolvedMountainConfig } from './MountainConfig';
import type { ElevationSample } from './MountainElevation';
import type { Mountain, MountainLayout, TileRect, WaterSource } from './MountainTypes';
import type { ZoneModel } from './MountainZones';

export interface ElevationFieldLike {
  sample(x: number, y: number): number;
  sampleWithOwner(x: number, y: number, out: ElevationSample): void;
  terraceStrength(x: number, y: number, e: number): number;
}

export interface StreamSourceLike {
  readonly sources: readonly WaterSource[];
  readonly streamTileCount: number;
  flowAt(tx: number, ty: number): number;
  sourcesIn(rect: TileRect): WaterSource[];
}

/** Everything chunk generation needs. Built once by the engine; all members are deterministic. */
export interface MountainContext {
  readonly cfg: ResolvedMountainConfig;
  readonly layout: MountainLayout;
  readonly field: ElevationFieldLike;
  readonly zones: ZoneModel;
  /** Lazily built, cached stream network or regional infinite stream provider. */
  streams(): StreamSourceLike;
  /** Optional infinite-world owner resolver by tile coordinate. */
  mountainAt?(tx: number, ty: number): Mountain | null;
}
