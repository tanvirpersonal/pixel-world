import type { RoadManager, RoadTile } from './RoadManager';

export type RoadMode = 'off' | 'build' | 'erase';

export const nextRoadMode = (mode: RoadMode): RoadMode =>
  mode === 'off' ? 'build' : mode === 'build' ? 'erase' : 'off';

/** Tiles from a to b, stepping one side at a time so a dragged road never has diagonal gaps. */
export function tileLine(a: RoadTile, b: RoadTile): RoadTile[] {
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = Math.sign(b.x - a.x), sy = Math.sign(b.y - a.y);
  const out: RoadTile[] = [{ x: a.x, y: a.y }];
  let x = a.x, y = a.y, ix = 0, iy = 0;
  while (ix < dx || iy < dy) {
    if (iy >= dy || (ix < dx && (ix + 0.5) / dx < (iy + 0.5) / dy)) { x += sx; ix++; }
    else { y += sy; iy++; }
    out.push({ x, y });
  }
  return out;
}

/** Builds or erases along the segment; returns how many tiles changed. */
export function applyRoadStroke(roads: RoadManager, mode: RoadMode, from: RoadTile, to: RoadTile): number {
  if (mode === 'off') return 0;
  let changed = 0;
  for (const { x, y } of tileLine(from, to)) {
    if (mode === 'build' ? roads.add(x, y) : roads.remove(x, y)) changed++;
  }
  return changed;
}
