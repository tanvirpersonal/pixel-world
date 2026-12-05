/**
 * Mountain Engine public API.
 * Independent module: not imported by the game. See README.md.
 */
export { MountainEngine } from './MountainEngine';
export {
  DEFAULT_SLOPE_THRESHOLDS,
  DEFAULT_ZONE_THRESHOLDS,
  MountainConfigError,
  QUALITY_PRESETS,
  resolveMountainConfig,
} from './MountainConfig';
export type {
  MountainConfigInput,
  MountainQuality,
  QualitySettings,
  ResolvedMountainConfig,
  SlopeThresholds,
  ZoneThresholds,
} from './MountainConfig';
export { ALL_ZONES, ZONE_INFO, createZoneModel, zoneBands } from './MountainZones';
export type { ZoneInfo, ZoneModel } from './MountainZones';
export { MountainElevation } from './MountainElevation';
export { buildMountainWorld } from './MountainGenerator';
export { generateChunk } from './MountainChunk';
export { StreamNetwork } from './MountainWater';
export { createMountainIntegrationApi } from './MountainIntegration';
export { MountainRenderer, defaultSurfaceFactory } from './MountainRenderer';
export type {
  MarkerOptions,
  MountainDepthItem,
  MountainRendererOptions,
  MountainSurface,
  MountainView,
  PrepareResult,
  SurfaceFactory,
} from './MountainRenderer';
export { paintChunkPixels, RAMPS } from './MountainPainter';
export { buildSprite, downsampleSprite } from './MountainSprites';
export type { PixelSprite } from './MountainSprites';
export { GroundKind, MountainZone, TileFlag } from './MountainTypes';
export type {
  CaveEntrance,
  ExtractionBlock,
  Mountain,
  MountainChunkData,
  MountainIntegrationApi,
  MountainLayout,
  MountainRange,
  MountainSeason,
  MountainSummary,
  MountainTile,
  MountainType,
  PeakShape,
  ResourceDeposit,
  ResourceHazard,
  ResourceProfile,
  ResourceRarity,
  ResourceType,
  TileRect,
  VegetationInstance,
  VegetationKind,
  WaterSource,
  WaterSourceKind,
  WildlifeHabitat,
  WildlifeSpawn,
  WildlifeSpecies,
} from './MountainTypes';
