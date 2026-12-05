import { paintRoadTile, ROAD_BLEED, type GroundAt, type Season } from '../engines/building';
import type { RoadManager } from './RoadManager';

export interface View { x: number; y: number; width: number; height: number; }

const MAX_CACHED = 1500;

/** Blits cached road tiles painted by the building engine. */
export class RoadRenderer {
  private readonly cache = new Map<string, HTMLCanvasElement>();

  constructor(private readonly size: number, private readonly groundAt: GroundAt) {}

  draw(ctx: CanvasRenderingContext2D, roads: RoadManager, view: View, season: Season): void {
    if (roads.size === 0) return;
    const { size } = this;
    const x1 = Math.floor((view.x + view.width) / size) + 1, y1 = Math.floor((view.y + view.height) / size) + 1;
    for (let y = Math.floor(view.y / size) - 1; y <= y1; y++) {
      for (let x = Math.floor(view.x / size) - 1; x <= x1; x++) {
        if (!roads.has(x, y)) continue;
        const mask = roads.connections(x, y);
        const key = `${x},${y},${mask},${season}`;
        let tile = this.cache.get(key);
        if (!tile) {
          if (this.cache.size >= MAX_CACHED) this.cache.delete(this.cache.keys().next().value!);
          tile = document.createElement('canvas');
          tile.width = tile.height = size + ROAD_BLEED * 2;
          paintRoadTile(tile.getContext('2d')!, x, y, mask, size, this.groundAt, season);
          this.cache.set(key, tile);
        }
        ctx.drawImage(tile, x * size - ROAD_BLEED, y * size - ROAD_BLEED);
      }
    }
  }
}
