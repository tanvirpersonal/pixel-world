import type { ResolvedMountainConfig } from './MountainConfig';
import type { MountainContext } from './MountainContext';
import type { ElevationSample } from './MountainElevation';
import { hash01, deriveSeed } from './MountainNoise';
import { GroundKind, MountainZone, TileFlag, type CaveEntrance, type MountainChunkData } from './MountainTypes';

/** Elevation apron (tiles) around a chunk so slope/curvature are seamless across chunk borders. */
export const APRON = 2;

export type TerrainGrid = Pick<
  MountainChunkData,
  'size' | 'apron' | 'stride' | 'elevationGrid' | 'slope' | 'zone' | 'ground' | 'flags' | 'snow' | 'walkable' | 'streamFlow' | 'owner' | 'hasWater'
>;

// Curvature thresholds in normalized elevation units (tuned against the default config).
const RIDGE_CURVE = 0.006;
const VALLEY_CURVE = 0.004;
const PASS_DET = 0.00002;
const PATH_BAND = 0.04;

export function classifyGround(
  zone: MountainZone,
  slope: number,
  snow: number,
  rockN: number,
  dirtN: number,
  flags: number,
  cfg: ResolvedMountainConfig,
): GroundKind {
  if (flags & TileFlag.Stream) return GroundKind.Water;
  if (flags & TileFlag.Cliff) return GroundKind.Cliff;
  const steep = slope >= cfg.slope.steep;
  const path = (flags & TileFlag.Path) !== 0;
  if (snow >= 0.55) return path ? GroundKind.Ice : GroundKind.Snow;
  if ((flags & TileFlag.SnowPatch) !== 0 && !steep) return GroundKind.Snow;
  switch (zone) {
    case MountainZone.Lowland:
      return steep || dirtN > 0.8 ? GroundKind.Dirt : GroundKind.Grass;
    case MountainZone.Foothills:
      if (path) return GroundKind.Dirt;
      if (steep || rockN > 0.86) return GroundKind.Rock;
      return dirtN > 0.82 ? GroundKind.Dirt : GroundKind.Meadow;
    case MountainZone.ForestMountain:
      if (path) return GroundKind.Dirt;
      if (steep || rockN > 0.74) return GroundKind.Rock;
      return dirtN > 0.85 ? GroundKind.Dirt : GroundKind.ForestFloor;
    case MountainZone.RockyHighlands:
      if (path) return GroundKind.Scree;
      if (steep) return GroundKind.Rock;
      return rockN > 0.62 || slope > cfg.slope.steep * 0.5 ? GroundKind.Scree : GroundKind.Rock;
    default:
      return path ? GroundKind.Ice : GroundKind.FrozenRock;
  }
}

/** Builds all per-tile terrain arrays for a chunk from the continuous elevation field. */
export function buildTerrainGrid(ctx: MountainContext, cx: number, cy: number): TerrainGrid {
  const { cfg, field, zones } = ctx;
  const S = cfg.chunkTiles;
  const A = APRON;
  const G = S + 2 * A;
  const ox = cx * S;
  const oy = cy * S;
  const t = cfg.zoneThresholds;

  const grid = new Float32Array(G * G);
  const owner = new Int16Array(S * S).fill(-1);
  const sample: ElevationSample = { elevation: 0, ownerIndex: -1 };
  for (let gy = 0; gy < G; gy++) {
    for (let gx = 0; gx < G; gx++) {
      field.sampleWithOwner(ox + gx - A + 0.5, oy + gy - A + 0.5, sample);
      grid[gy * G + gx] = sample.elevation;
      if (gx >= A && gx < A + S && gy >= A && gy < A + S) owner[(gy - A) * S + (gx - A)] = sample.ownerIndex;
    }
  }

  const streams = ctx.streams();
  const slopeArr = new Float32Array(S * S);
  const zoneArr = new Uint8Array(S * S);
  const groundArr = new Uint8Array(S * S);
  const flagArr = new Uint8Array(S * S);
  const snowArr = new Uint8Array(S * S);
  const walkArr = new Uint8Array(S * S);
  const flowArr = new Uint8Array(S * S);
  let hasWater = false;

  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const gi = (j + A) * G + (i + A);
      const e = grid[gi];
      const dzdx = (grid[gi + 1] - grid[gi - 1]) * 0.5;
      const dzdy = (grid[gi + G] - grid[gi - G]) * 0.5;
      const slope = Math.hypot(dzdx, dzdy);
      const wx = ox + i + 0.5;
      const wy = oy + j + 0.5;
      const zone = zones.zoneAt(e, wx, wy);
      const snow = zones.snowCoverAt(e, slope, wx, wy);

      const c2 = (grid[gi + 2] + grid[gi - 2] + grid[gi + 2 * G] + grid[gi - 2 * G]) * 0.25 - e;
      const dxx = (grid[gi + 2] + grid[gi - 2] - 2 * e) * 0.25;
      const dyy = (grid[gi + 2 * G] + grid[gi - 2 * G] - 2 * e) * 0.25;
      const dxy = (grid[gi + G + 1] - grid[gi + G - 1] - grid[gi - G + 1] + grid[gi - G - 1]) * 0.25;
      const det = dxx * dyy - dxy * dxy;

      const flow = streams.flowAt(ox + i, oy + j);
      let flags = 0;
      if (flow > 0) flags |= TileFlag.Stream;
      const isCliff = slope >= cfg.slope.cliff && zone >= MountainZone.Foothills;
      if (isCliff) flags |= TileFlag.Cliff;
      if (zone >= MountainZone.Foothills && !isCliff && c2 < -RIDGE_CURVE) flags |= TileFlag.Ridge;
      if (zone >= MountainZone.Foothills && zone <= MountainZone.RockyHighlands && slope < cfg.slope.steep && c2 > VALLEY_CURVE) flags |= TileFlag.Valley;
      if ((zone === MountainZone.RockyHighlands || zone === MountainZone.SnowMountain) && slope < cfg.slope.steep && det < -PASS_DET) flags |= TileFlag.Pass;
      if (zone >= MountainZone.ForestMountain && zone <= MountainZone.SnowMountain && slope < cfg.slope.steep * 0.45 && field.terraceStrength(wx, wy, e) > 0.22) flags |= TileFlag.Terrace;
      if (zone >= MountainZone.ForestMountain && zone <= MountainZone.RockyHighlands && snow < 0.5 && e > t.rocky * 0.9 && zones.snowPatchAt(wx, wy)) flags |= TileFlag.SnowPatch;
      if (
        zone >= MountainZone.Foothills &&
        zone <= MountainZone.SnowMountain &&
        !isCliff &&
        flow === 0 &&
        slope < cfg.slope.steep &&
        Math.abs(zones.pathNoiseAt(wx, wy) - 0.5) < PATH_BAND &&
        zones.pathMaskAt(wx, wy)
      ) {
        flags |= TileFlag.Path;
      }

      const k = j * S + i;
      slopeArr[k] = slope;
      zoneArr[k] = zone;
      flagArr[k] = flags;
      snowArr[k] = Math.round(snow * 255);
      flowArr[k] = flow;
      groundArr[k] = classifyGround(zone, slope, snow, zones.rockNoiseAt(wx, wy), zones.dirtNoiseAt(wx, wy), flags, cfg);
      walkArr[k] = !isCliff && slope < cfg.slope.walkable && flow < 3 ? 1 : 0;
      if (flow > 0) hasWater = true;
    }
  }

  return {
    size: S,
    apron: A,
    stride: G,
    elevationGrid: grid,
    slope: slopeArr,
    zone: zoneArr,
    ground: groundArr,
    flags: flagArr,
    snow: snowArr,
    walkable: walkArr,
    streamFlow: flowArr,
    owner,
    hasWater,
  };
}

/** Cave entrances sit on cliff faces in the rocky/snow zones, facing downhill. One candidate cell per 16x16 tiles. */
export function generateCaves(ctx: MountainContext, grid: TerrainGrid, cx: number, cy: number): CaveEntrance[] {
  const { cfg } = ctx;
  const S = cfg.chunkTiles;
  const CELL = 16;
  const sd = deriveSeed(cfg.seed, 0x91);
  const ox = cx * S;
  const oy = cy * S;
  const out: CaveEntrance[] = [];
  for (let cj = 0; cj < S / CELL; cj++) {
    for (let ci = 0; ci < S / CELL; ci++) {
      const cellX = ox / CELL + ci;
      const cellY = oy / CELL + cj;
      for (let k = 0; k < 8; k++) {
        const li = ci * CELL + Math.floor(hash01(cellX * 8 + k, cellY, sd) * CELL);
        const lj = cj * CELL + Math.floor(hash01(cellX, cellY * 8 + k, sd + 1) * CELL);
        const idx = lj * S + li;
        const zone = grid.zone[idx] as MountainZone;
        if (zone !== MountainZone.RockyHighlands && zone !== MountainZone.SnowMountain) continue;
        if (!(grid.flags[idx] & TileFlag.Cliff)) continue;
        const prob = (zone === MountainZone.RockyHighlands ? 0.6 : 0.3) * cfg.resourceDensity;
        if (hash01(cellX, cellY, sd + 2) >= prob) break;
        const gi = (lj + grid.apron) * grid.stride + (li + grid.apron);
        const gx = grid.elevationGrid[gi + 1] - grid.elevationGrid[gi - 1];
        const gy = grid.elevationGrid[gi + grid.stride] - grid.elevationGrid[gi - grid.stride];
        const tx = ox + li;
        const ty = oy + lj;
        out.push({
          id: `cave-${tx}-${ty}`,
          tx,
          ty,
          x: (tx + 0.5) * cfg.tileSize,
          y: (ty + 0.5) * cfg.tileSize,
          zone,
          facing: Math.atan2(-gy, -gx),
          size: hash01(tx, ty, sd + 3) < 0.7 ? 1 : 2,
        });
        break;
      }
    }
  }
  return out;
}
