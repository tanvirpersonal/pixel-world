import { CONFIG } from '../game/GameConfig';
import type { TileMap } from '../world/TileMap';

/** Axis-aligned box centred on (x, y), in world pixels. */
export interface Box { x: number; y: number; halfW: number; halfH: number; }

/** `level` restricts movement to tiles of one height; ledges must be climbed. */
export function collides(map: TileMap, box: Box, level?: (tx: number, ty: number) => boolean): boolean {
  const t = CONFIG.tileSize;
  const x0 = Math.floor((box.x - box.halfW) / t), x1 = Math.floor((box.x + box.halfW - 0.001) / t);
  const y0 = Math.floor((box.y - box.halfH) / t), y1 = Math.floor((box.y + box.halfH - 0.001) / t);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!map.isWalkable(x, y) || (level && !level(x, y))) return true;
  return false;
}
