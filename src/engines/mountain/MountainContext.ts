import type { ResolvedMountainConfig } from './MountainConfig';
import type { MountainElevation } from './MountainElevation';
import type { StreamNetwork } from './MountainWater';
import type { ZoneModel } from './MountainZones';
import type { MountainLayout } from './MountainTypes';

/** Everything chunk generation needs. Built once by the engine; all members are deterministic. */
export interface MountainContext {
  readonly cfg: ResolvedMountainConfig;
  readonly layout: MountainLayout;
  readonly field: MountainElevation;
  readonly zones: ZoneModel;
  /** Lazily built, cached global stream network. */
  streams(): StreamNetwork;
}
