export type Species = 'oak' | 'pine' | 'birch' | 'palm' | 'cherry' | 'apple' | 'willow' | 'maple';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type TreeSize = 'sapling' | 'small' | 'medium' | 'large';
export type Biome =
  | 'temperate' | 'conifer' | 'birchwood' | 'autumnwood' | 'orchard'
  | 'blossom' | 'riverside' | 'tropical' | 'mixed';
export type Density = 'sparse' | 'normal' | 'dense';

export interface Sprite {
  width: number; height: number; anchorX: number; anchorY: number;
  data: Uint8ClampedArray; clipped?: number;
}
export interface Rect { x: number; y: number; width: number; height: number }
export interface TreeDescriptor { species?: Species; seed?: number | string; size?: TreeSize; season?: Season }
export interface Tree extends Sprite {
  species: Species; seed: number | string; size: TreeSize; season: Season; version: number;
  shadow: Sprite; litter: Sprite; collider: Rect;
}
export interface TreeInstance { id: string; x: number; y: number; species: Species; size: TreeSize; seed: number; season?: Season }
export interface ForestOptions {
  seed?: number | string; biome?: Biome | Partial<Record<Species, number>>; density?: Density;
  sizes?: Partial<Record<TreeSize, number>>; variants?: number; removed?: string[];
}
export interface PlacementHooks { canPlace?: (tree: TreeInstance) => boolean }
export interface Forest {
  treesIn(x: number, y: number, width: number, height: number): TreeInstance[];
  treesVisible(view: Rect): TreeInstance[];
  remove(id: string): void; restore(id: string): void;
  toJSON(): ForestOptions & { version: number };
}
export interface CanvasSprite { image: CanvasImageSource; width: number; height: number; anchorX: number; anchorY: number }
export interface CachedTree { body: CanvasSprite; shadow: CanvasSprite; litter: CanvasSprite; collider: Rect }
export interface TreeCache {
  get(tree: TreeDescriptor, season?: Season): CachedTree;
  prewarm(trees: TreeDescriptor[], season?: Season, budgetMs?: number): number;
  clear(): void; readonly size: number;
}
export const GENERATOR_VERSION: number;
export const SPECIES_NAMES: Species[];
export const SEASONS: Season[];
export const SIZES: Record<TreeSize, number>;
export const BIOMES: Record<Biome, Partial<Record<Species, number>>>;
export const DENSITIES: Record<Density, { fill: number; clearing: number; spacing: number }>;
export function generateTree(descriptor?: TreeDescriptor): Tree;
export function getTreeCollider(descriptor?: TreeDescriptor): Rect;
export function createForest(options?: ForestOptions, hooks?: PlacementHooks): Forest;
export function createGrove(options?: {
  seed?: number | string; x?: number; y?: number; count?: number; radius?: number;
  biome?: ForestOptions['biome']; sizes?: ForestOptions['sizes']; variants?: number;
}, hooks?: PlacementHooks): TreeInstance[];
export function createTreeCache(options?: {
  maxEntries?: number; createSurface?: (width: number, height: number) => HTMLCanvasElement | OffscreenCanvas;
}): TreeCache;
export function toCanvas(sprite: Sprite, createSurface?: (width: number, height: number) => HTMLCanvasElement | OffscreenCanvas): CanvasSprite;
export type TreeAnimationType = 'species' | 'breeze' | 'gust' | 'storm' | 'ripple' | 'classic' | 'still';
export interface TreeInteraction {
  shakeX?: number;
  shakeY?: number;
  fallAngle?: number;
  alpha?: number;
}
export interface SpeciesAnimationProfile {
  stiffBase: number; power: number; freq: number; amp: number;
  tipWhip: number; flutter: number; waveK: number; squash: number;
  splitCurtain: boolean; frondSnap: boolean;
}
export interface TreeMotion {
  mode: 'still' | 'classic' | 'bands';
  bands: number; scaleX: number; scaleY: number; rotation: number; alpha: number;
  shadowShiftX: number; shadowShiftY: number;
  curtainSplit: boolean; trunkHalfRatio: number; curtainTopH: number;
  evalBandOffset: (h: number) => number;
  evalCurtainOffset: (h: number, side: number) => number;
}
export const TREE_ANIMATION_TYPES: TreeAnimationType[];
export const SPECIES_ANIMATION_PROFILES: Record<Species, SpeciesAnimationProfile>;
export const SIZE_MOTION_SCALE: Record<TreeSize, { freq: number; amp: number }>;
export function sampleWindField(
  x: number, y: number, windTime: number, windStrength?: number, windAngle?: number,
): { force: number; gust: number; dirX: number; dirY: number };
export function computeTreeMotion(
  tree: Pick<TreeInstance, 'x' | 'y' | 'species' | 'size' | 'seed'>,
  options?: {
    windTime?: number; windStrength?: number; animationType?: TreeAnimationType;
    previousAnimationType?: TreeAnimationType; animationBlend?: number;
    windAngle?: number; interaction?: TreeInteraction | null;
  },
): TreeMotion;
export function drawTrees(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  trees: TreeInstance[],
  options: {
    cache: TreeCache; season?: Season; camera?: { x: number; y: number };
    entities?: { y: number; draw: (ctx: any, camera: { x: number; y: number }) => void }[];
    focus?: { x: number; y: number } | null; windTime?: number; windStrength?: number;
    animationType?: TreeAnimationType; previousAnimationType?: TreeAnimationType;
    animationBlend?: number; windAngle?: number;
    interactions?: Map<string, TreeInteraction> | Record<string, TreeInteraction> | null;
  },
): void;
