/**
 * Public data types of the Mountain Engine.
 * Tile coordinates (tx, ty) use the game's top-down grid: +x east, +y south,
 * one tile = `tileSize` world pixels (16 in Pixel World). No projection is applied.
 */

export type MountainType = 'alpine' | 'jagged' | 'massif' | 'rounded';
export type MountainSeason = 'spring' | 'summer' | 'autumn' | 'winter';

/** Elevation zones. `Lowland` is the non-mountain base level around the ranges. */
export enum MountainZone {
  Lowland = 0,
  Foothills = 1,
  ForestMountain = 2,
  RockyHighlands = 3,
  SnowMountain = 4,
  Summit = 5,
}

export enum GroundKind {
  Grass,
  Meadow,
  ForestFloor,
  Dirt,
  Rock,
  Scree,
  Cliff,
  Snow,
  Ice,
  FrozenRock,
  Water,
}

/** Bit flags stored per tile. */
export enum TileFlag {
  Ridge = 1,
  Cliff = 2,
  Valley = 4,
  Pass = 8,
  Terrace = 16,
  SnowPatch = 32,
  Path = 64,
  Stream = 128,
}

export type ResourceType = 'stone' | 'iron' | 'gold' | 'coal' | 'snow_water';
export type ResourceRarity = 'common' | 'uncommon' | 'rare' | 'epic';
export type ExtractionBlock = 'too_steep' | 'submerged';
export type ResourceHazard = 'none' | 'cold' | 'extreme';

export type WaterSourceKind = 'spring' | 'snowmelt' | 'waterfall';
export type WildlifeSpecies =
  | 'mountain_goat'
  | 'eagle'
  | 'bear'
  | 'deer'
  | 'wolf'
  | 'marmot'
  | 'snow_hare';
export type WildlifeHabitat = 'cliff' | 'nest' | 'forest' | 'meadow' | 'alpine' | 'snowfield';
export type VegetationKind = 'pine' | 'birch' | 'bush' | 'alpine_plant';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TileRect {
  minTx: number;
  minTy: number;
  maxTx: number; // inclusive
  maxTy: number; // inclusive
}

export interface PeakShape {
  height: number; // normalized contribution of this peak, 0..1
  radiusX: number; // tiles
  radiusY: number; // tiles
  rotation: number; // radians
  exponent: number; // profile sharpness: >1 pointy, <1 broad
  noiseSeed: number;
}

export type ResourceProfile = Readonly<Record<ResourceType, number>>;

export interface Mountain {
  readonly id: string;
  readonly rangeId: string;
  readonly seed: number;
  readonly type: MountainType;
  /** Summit tile. */
  readonly position: Readonly<{ tx: number; ty: number }>;
  readonly dimensions: Readonly<{ radiusX: number; radiusY: number; rotation: number; bounds: TileRect }>;
  readonly elevation: Readonly<{ peak: number; meters: number }>;
  /** Zones this mountain actually reaches, lowest to highest. */
  readonly zones: readonly MountainZone[];
  /** Per-mountain multipliers applied to resource placement probability. */
  readonly resourceProfile: ResourceProfile;
  readonly shape: Readonly<PeakShape>;
}

export interface MountainRange {
  readonly id: string;
  readonly spine: readonly Readonly<{ x: number; y: number; h: number }>[];
  readonly halfWidth: number;
  readonly mountainIds: readonly string[];
}

export interface MountainLayout {
  readonly ranges: readonly MountainRange[];
  readonly mountains: readonly Mountain[];
}

export interface ResourceDeposit {
  readonly id: string;
  readonly type: ResourceType;
  readonly tx: number;
  readonly ty: number;
  /** Tile center in world pixels. */
  readonly x: number;
  readonly y: number;
  readonly zone: MountainZone;
  readonly quantity: number;
  readonly rarity: ResourceRarity;
  readonly extractable: boolean;
  readonly blockedReason: ExtractionBlock | null;
  readonly hazard: ResourceHazard;
  readonly mountainId: string | null;
}

export interface WaterSource {
  readonly id: string;
  readonly kind: WaterSourceKind;
  readonly tx: number;
  readonly ty: number;
  readonly x: number;
  readonly y: number;
  readonly zone: MountainZone;
  /** Stream width class 1..3 at this location. */
  readonly flow: number;
}

export interface CaveEntrance {
  readonly id: string;
  readonly tx: number;
  readonly ty: number;
  readonly x: number;
  readonly y: number;
  readonly zone: MountainZone;
  /** Direction the opening faces (radians, 0 = east, +y south). */
  readonly facing: number;
  readonly size: 1 | 2;
}

export interface WildlifeSpawn {
  readonly id: string;
  readonly species: WildlifeSpecies;
  readonly habitat: WildlifeHabitat;
  readonly tx: number;
  readonly ty: number;
  readonly x: number;
  readonly y: number;
  readonly zone: MountainZone;
  readonly radiusTiles: number;
  readonly minCount: number;
  readonly maxCount: number;
}

export interface VegetationInstance {
  readonly kind: VegetationKind;
  readonly tx: number;
  readonly ty: number;
  /** World-pixel position of the plant's base (with sub-tile offset). */
  readonly x: number;
  readonly y: number;
  readonly size: 0 | 1 | 2;
  readonly variant: number;
  readonly snowCovered: boolean;
  readonly zone: MountainZone;
}

/** Query result for a single tile. */
export interface MountainTile {
  readonly tx: number;
  readonly ty: number;
  readonly elevation: number;
  readonly meters: number;
  readonly slope: number;
  readonly zone: MountainZone;
  readonly ground: GroundKind;
  readonly flags: number;
  readonly snow: number; // 0..1
  readonly walkable: boolean;
  readonly streamFlow: number; // 0 none, 1..3 width class
  readonly mountainId: string | null;
}

/** Per-chunk simulation data. Rendering never mutates it. */
export interface MountainChunkData {
  readonly cx: number;
  readonly cy: number;
  /** Chunk edge length in tiles. */
  readonly size: number;
  /** World tile of the chunk's top-left tile. */
  readonly originTx: number;
  readonly originTy: number;
  /** Elevation samples at tile centers incl. an apron of `apron` tiles on each side. */
  readonly apron: number;
  readonly stride: number;
  readonly elevationGrid: Float32Array;
  readonly slope: Float32Array;
  readonly zone: Uint8Array;
  readonly ground: Uint8Array;
  readonly flags: Uint8Array;
  readonly snow: Uint8Array; // 0..255
  readonly walkable: Uint8Array;
  readonly streamFlow: Uint8Array;
  /** Index into layout.mountains, or -1. */
  readonly owner: Int16Array;
  readonly hasWater: boolean;
  readonly resources: readonly ResourceDeposit[];
  readonly waterSources: readonly WaterSource[];
  readonly caves: readonly CaveEntrance[];
  readonly wildlife: readonly WildlifeSpawn[];
  /** Sorted by y (draw order). */
  readonly vegetation: readonly VegetationInstance[];
}

export interface MountainSummary {
  readonly mountainId: string;
  readonly tileCount: number;
  readonly zoneTiles: Readonly<Record<MountainZone, number>>;
  readonly resources: Readonly<Record<ResourceType, number>>;
  readonly waterSources: number;
  readonly caves: number;
}

/**
 * Future integration contract. NOT wired into the game: nothing under src/game or
 * src/world imports it. A host maps mountain tiles into game tiles through `offset`.
 */
export interface MountainIntegrationApi {
  readonly active: false;
  readonly tileSize: number;
  readonly offset: Readonly<{ tx: number; ty: number }>;
  isWalkable(gameTx: number, gameTy: number): boolean;
  tileAt(gameTx: number, gameTy: number): MountainTile | null;
  resourcesIn(rect: TileRect): readonly ResourceDeposit[];
  wildlifeIn(rect: TileRect): readonly WildlifeSpawn[];
  waterSourcesIn(rect: TileRect): readonly WaterSource[];
}
