import { ROAD_E, ROAD_N, ROAD_S, ROAD_W, type RoadManager } from './RoadManager';

const EDGE = '#6e5636';
const BED = '#a98b5f';
const PEBBLE = '#c4a97c';

export interface View { x: number; y: number; width: number; height: number; }

/** Dirt road tile: a centre square plus one arm toward each connected neighbour. */
export function drawRoadTile(ctx: CanvasRenderingContext2D, x: number, y: number, mask: number, size: number): void {
  const px = x * size, py = y * size;
  const inset = Math.max(1, Math.round(size / 8));
  const core = size - inset * 2;
  const parts: [number, number, number, number][] = [[inset, inset, core, core]];
  if (mask & ROAD_N) parts.push([inset, 0, core, inset]);
  if (mask & ROAD_S) parts.push([inset, size - inset, core, inset]);
  if (mask & ROAD_W) parts.push([0, inset, inset, core]);
  if (mask & ROAD_E) parts.push([size - inset, inset, inset, core]);
  ctx.fillStyle = EDGE;
  for (const [rx, ry, w, h] of parts) ctx.fillRect(px + rx, py + ry, w, h);

  // The bed stops one pixel short of closed sides, leaving a dark kerb there.
  const left = mask & ROAD_W ? 0 : inset + 1, right = mask & ROAD_E ? size : size - inset - 1;
  const top = mask & ROAD_N ? 0 : inset + 1, bottom = mask & ROAD_S ? size : size - inset - 1;
  ctx.fillStyle = BED;
  ctx.fillRect(px + inset + 1, py + top, core - 2, bottom - top);
  ctx.fillRect(px + left, py + inset + 1, right - left, core - 2);

  ctx.fillStyle = PEBBLE;
  const h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(px + inset + 2 + ((h >>> (i * 6)) % (core - 4)), py + inset + 2 + ((h >>> (i * 6 + 3)) % (core - 4)), 1, 1);
  }
}

export function drawRoads(ctx: CanvasRenderingContext2D, roads: RoadManager, view: View, size: number): void {
  if (roads.size === 0) return;
  const x1 = Math.floor((view.x + view.width) / size), y1 = Math.floor((view.y + view.height) / size);
  for (let y = Math.floor(view.y / size); y <= y1; y++) {
    for (let x = Math.floor(view.x / size); x <= x1; x++) {
      if (roads.has(x, y)) drawRoadTile(ctx, x, y, roads.connections(x, y), size);
    }
  }
}
