import type { MountainContext } from './MountainContext';
import { generateResources } from './MountainResources';
import { buildTerrainGrid, generateCaves } from './MountainTerrain';
import { generateVegetation } from './MountainVegetation';
import { generateWildlife } from './MountainWildlife';
import type { MountainChunkData } from './MountainTypes';

/** Generate one chunk (pure and deterministic for a given context and coordinates). */
export function generateChunk(ctx: MountainContext, cx: number, cy: number): MountainChunkData {
  const S = ctx.cfg.chunkTiles;
  const maxCx = ctx.cfg.widthTiles / S;
  const maxCy = ctx.cfg.heightTiles / S;
  if (!Number.isInteger(cx) || !Number.isInteger(cy)) {
    throw new RangeError(`Chunk (${cx}, ${cy}) coordinates must be integers`);
  }
  if (!ctx.cfg.infinite && (cx < 0 || cy < 0 || cx >= maxCx || cy >= maxCy)) {
    throw new RangeError(`Chunk (${cx}, ${cy}) is outside the ${maxCx}x${maxCy} chunk world`);
  }
  const grid = buildTerrainGrid(ctx, cx, cy);
  const rect = { minTx: cx * S, minTy: cy * S, maxTx: cx * S + S - 1, maxTy: cy * S + S - 1 };
  return {
    cx,
    cy,
    originTx: rect.minTx,
    originTy: rect.minTy,
    ...grid,
    resources: generateResources(ctx, grid, cx, cy),
    waterSources: ctx.streams().sourcesIn(rect),
    caves: generateCaves(ctx, grid, cx, cy),
    wildlife: generateWildlife(ctx, grid, cx, cy),
    vegetation: generateVegetation(ctx, grid, cx, cy),
  };
}
