import type { MountainEngine } from './MountainEngine';
import type { MountainIntegrationApi, MountainTile, ResourceDeposit, TileRect, WaterSource, WildlifeSpawn } from './MountainTypes';

/**
 * FUTURE INTEGRATION ADAPTER (inactive).
 *
 * Nothing in src/game, src/world or src/main.ts imports this module. When the Mountain Engine is
 * approved for integration, a host can build this adapter and query the engine in *game* tile
 * coordinates. `offset` is the game tile that corresponds to mountain tile (0, 0); the engine
 * itself never changes the game's coordinate system or projection.
 */
export function createMountainIntegrationApi(
  engine: MountainEngine,
  offset: { tx: number; ty: number } = { tx: 0, ty: 0 },
): MountainIntegrationApi {
  const toLocal = (gx: number, gy: number) => ({ tx: gx - offset.tx, ty: gy - offset.ty });
  const toLocalRect = (r: TileRect): TileRect => ({
    minTx: r.minTx - offset.tx,
    minTy: r.minTy - offset.ty,
    maxTx: r.maxTx - offset.tx,
    maxTy: r.maxTy - offset.ty,
  });
  return {
    active: false,
    tileSize: engine.config.tileSize,
    offset: { ...offset },
    isWalkable(gx: number, gy: number): boolean {
      const l = toLocal(gx, gy);
      return engine.tileAt(l.tx, l.ty)?.walkable ?? false;
    },
    tileAt(gx: number, gy: number): MountainTile | null {
      const l = toLocal(gx, gy);
      return engine.tileAt(l.tx, l.ty);
    },
    resourcesIn(rect: TileRect): readonly ResourceDeposit[] {
      return engine.resourcesIn(toLocalRect(rect));
    },
    wildlifeIn(rect: TileRect): readonly WildlifeSpawn[] {
      return engine.wildlifeIn(toLocalRect(rect));
    },
    waterSourcesIn(rect: TileRect): readonly WaterSource[] {
      return engine.waterSourcesIn(toLocalRect(rect));
    },
  };
}
