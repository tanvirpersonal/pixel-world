export enum WaterSurfaceZone {
  Shore = 'shore',
  Lagoon = 'lagoon',
  OpenSea = 'open_sea',
  AbyssalSea = 'abyssal_sea',
}

export enum UnderwaterBiome {
  SandySeabed = 'sandy_seabed',
  CoralReef = 'coral_reef',
  KelpForest = 'kelp_forest',
  SunkenRuins = 'sunken_ruins',
  DeepTrench = 'deep_trench',
}

export type SeaResourceType = 'pearl' | 'coral_shard' | 'sea_salt' | 'kelp' | 'sunken_relic';

export type MarineSpecies =
  | 'clownfish'
  | 'blue_tang'
  | 'sea_turtle'
  | 'jellyfish'
  | 'manta_ray'
  | 'crab';

export type WaterFeatureKind =
  | 'coral_branch'
  | 'coral_brain'
  | 'anemone'
  | 'kelp_stalk'
  | 'sea_rock'
  | 'ruin_pillar'
  | 'thermal_vent'
  | 'seagrass';

export interface WaterTile {
  tx: number;
  ty: number;
  isWater: boolean;
  isDeep: boolean;
  /** Depth in meters (0 on land, 1..48 in sea). */
  depthMeters: number;
  surfaceZone: WaterSurfaceZone;
  underwaterBiome: UnderwaterBiome;
  /** Gentle ocean current vector (normalized-ish -1..1). */
  currentX: number;
  currentY: number;
  /** Shore distance in tiles (0 on land, 1 = touching land). */
  shoreDist: number;
}

export interface SeaResourceNode {
  id: string;
  type: SeaResourceType;
  tx: number;
  ty: number;
  x: number;
  y: number;
  underwaterOnly: boolean;
  underwaterBiome: UnderwaterBiome;
  quantity: number;
}

export interface MarineCreatureSpawn {
  id: string;
  species: MarineSpecies;
  tx: number;
  ty: number;
  x: number;
  y: number;
  depthLayer: 'surface' | 'underwater' | 'both';
  radiusTiles: number;
  minCount: number;
  maxCount: number;
}

export interface WaterFeature {
  id: string;
  kind: WaterFeatureKind;
  tx: number;
  ty: number;
  x: number;
  y: number;
  variant: number;
  colorSeed: number;
}

export interface WaterDepthItem {
  y: number;
  draw: () => void;
}

export interface WaterView {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WaterRect {
  minTx: number;
  minTy: number;
  maxTx: number;
  maxTy: number;
}
