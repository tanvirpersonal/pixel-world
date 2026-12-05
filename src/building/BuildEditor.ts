import type { StructureKind } from '../world/Structures';

export type BuildTool = 'move' | 'road' | StructureKind | 'erase';

export const BUILD_TOOLS: readonly BuildTool[] = ['move', 'road', 'cabin', 'campfire', 'erase'];

/** Editor camera speed in screen pixels per second. */
export const EDITOR_PAN_SPEED = 360;

export const isBuildTool = (value: unknown): value is BuildTool => BUILD_TOOLS.includes(value as BuildTool);

/** Minimum distance in pixels between two placed structures. */
export const STRUCTURE_SPACING = 28;
