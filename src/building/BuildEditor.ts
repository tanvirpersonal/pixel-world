import type { StructureKind } from '../world/Structures';
import type { PaintableTerrain } from '../world/TerrainEdits';

export type BuildTool = 'move' | 'road' | StructureKind | PaintableTerrain | 'erase';
export type BuildCostMode = 'free' | 'survival';

export const BUILD_TOOLS: readonly BuildTool[] = [
  'move',
  'road',
  'cabin',
  'campfire',
  'grass',
  'sand',
  'water',
  'erase',
];

/** Editor camera speed in screen pixels per second. */
export const EDITOR_PAN_SPEED = 360;

export const isBuildTool = (value: unknown): value is BuildTool => BUILD_TOOLS.includes(value as BuildTool);

export const isTerrainBrush = (tool: BuildTool): tool is PaintableTerrain =>
  tool === 'grass' || tool === 'sand' || tool === 'water' || tool === 'forest';

/** Minimum distance in pixels between two placed structures. */
export const STRUCTURE_SPACING = 56;

export interface BuildToolCost {
  readonly wood?: number;
  readonly stone?: number;
}

export const BUILD_COSTS: Partial<Record<BuildTool, BuildToolCost>> = {
  road: { stone: 1 },
  campfire: { wood: 4, stone: 2 },
  cabin: { wood: 10, stone: 4 },
  grass: { wood: 1 },
  sand: { stone: 1 },
  water: { stone: 1 },
};

export function canAffordBuild(
  tool: BuildTool,
  mode: BuildCostMode,
  wallet: { wood: number; stone: number },
): boolean {
  if (mode === 'free') return true;
  const cost = BUILD_COSTS[tool];
  if (!cost) return true;
  return wallet.wood >= (cost.wood ?? 0) && wallet.stone >= (cost.stone ?? 0);
}

export function formatBuildCost(tool: BuildTool): string {
  const cost = BUILD_COSTS[tool];
  if (!cost) return '';
  const parts: string[] = [];
  if (cost.wood) parts.push(`${cost.wood} Wood`);
  if (cost.stone) parts.push(`${cost.stone} Stone`);
  return parts.join(' + ');
}
