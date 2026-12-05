import type { MountainContext } from './MountainContext';
import { deriveSeed, fbm, hash01, smoothstep, valueNoise } from './MountainNoise';
import type { TerrainGrid } from './MountainTerrain';
import { GroundKind, MountainZone, TileFlag, type VegetationInstance, type VegetationKind } from './MountainTypes';

interface Probabilities {
  pine: number;
  birch: number;
  bush: number;
  alpine: number;
}

/**
 * Deterministic vegetation instances for one chunk (data only; sprites are drawn by the renderer).
 * At most one plant per tile. Density follows zone, a low-frequency forest noise field and slope.
 */
export function generateVegetation(ctx: MountainContext, grid: TerrainGrid, cx: number, cy: number): VegetationInstance[] {
  const { cfg } = ctx;
  const S = cfg.chunkTiles;
  const ox = cx * S;
  const oy = cy * S;
  const T = cfg.tileSize;
  const t = cfg.zoneThresholds;
  const sForest = deriveSeed(cfg.seed, 0xc1);
  const sBirch = deriveSeed(cfg.seed, 0xc2);
  const sPick = deriveSeed(cfg.seed, 0xc3);
  const steep = cfg.slope.steep;
  const dens = cfg.vegetationDensity;
  const out: VegetationInstance[] = [];

  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const k = j * S + i;
      const flags = grid.flags[k];
      const ground = grid.ground[k];
      if (flags & (TileFlag.Stream | TileFlag.Cliff | TileFlag.Path)) continue;
      if (ground === GroundKind.Water || ground === GroundKind.Cliff) continue;
      const slope = grid.slope[k];
      const zone = grid.zone[k] as MountainZone;
      const tx = ox + i;
      const ty = oy + j;
      const wx = tx + 0.5;
      const wy = ty + 0.5;
      const forest = smoothstep(0.38, 0.62, fbm(wx / 16, wy / 16, sForest, 3));
      const birchN = valueNoise(wx / 20, wy / 20, sBirch);
      const e = grid.elevationGrid[(j + grid.apron) * grid.stride + (i + grid.apron)];
      const snow = grid.snow[k] / 255;

      const p: Probabilities = { pine: 0, birch: 0, bush: 0, alpine: 0 };
      switch (zone) {
        case MountainZone.Lowland:
          p.pine = 0.006 * forest;
          p.birch = 0.006;
          p.bush = 0.02;
          break;
        case MountainZone.Foothills:
          p.pine = 0.012 + 0.03 * forest;
          p.birch = 0.02 + 0.025 * (1 - forest);
          p.bush = 0.05;
          break;
        case MountainZone.ForestMountain:
          if (slope < steep) {
            p.pine = 0.1 + 0.26 * forest;
            p.birch = e < t.forest + 0.12 ? 0.03 + 0.05 * birchN : 0;
          }
          p.bush = 0.04;
          break;
        case MountainZone.RockyHighlands:
          if (slope < steep * 0.8) p.pine = 0.015 * forest;
          p.bush = 0.03;
          p.alpine = 0.05;
          break;
        case MountainZone.SnowMountain:
          if (slope < steep * 0.8 && snow > 0.5 && e < t.snow + 0.06) p.pine = 0.05 * forest;
          p.alpine = 0.01;
          break;
        case MountainZone.Summit:
          if (slope < steep * 0.6) p.alpine = 0.004;
          break;
      }

      const u = hash01(tx, ty, sPick);
      let kind: VegetationKind | null = null;
      let acc = p.pine * dens;
      if (u < acc) kind = 'pine';
      else if (u < (acc += p.birch * dens)) kind = 'birch';
      else if (u < (acc += p.bush * dens)) kind = 'bush';
      else if (u < (acc += p.alpine * dens)) kind = 'alpine_plant';
      if (kind === null) continue;

      const sizeRoll = hash01(tx, ty, sPick + 1);
      const size: 0 | 1 | 2 = sizeRoll < 0.25 ? 0 : sizeRoll < 0.8 ? 1 : 2;
      out.push({
        kind,
        tx,
        ty,
        x: (tx + 0.15 + hash01(tx, ty, sPick + 2) * 0.7) * T,
        y: (ty + 0.15 + hash01(tx, ty, sPick + 3) * 0.7) * T,
        size,
        variant: Math.floor(hash01(tx, ty, sPick + 4) * 256),
        snowCovered: kind === 'pine' && (zone >= MountainZone.SnowMountain || snow >= 0.55),
        zone,
      });
    }
  }
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out;
}
