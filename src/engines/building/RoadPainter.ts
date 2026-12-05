import { SOIL, tuft, type GroundAt, type Season } from './Ground';
import { hash, noise } from './Noise';

/** Pixels a road may spill past its own tile. */
export const ROAD_BLEED = 4;

export type RoadPixel = 'none' | 'fringe' | 'edge' | 'rut' | 'bed';

/**
 * Classifies one world pixel of a road tile. `mask` bits are N=1, E=2, S=4, W=8.
 * Noise uses world coordinates, so ragged edges continue across tile borders.
 */
export function roadPixel(wx: number, wy: number, tx: number, ty: number, mask: number, size: number): RoadPixel {
  const half = size / 2;
  const lx = wx + 0.5 - tx * size - half, ly = wy + 0.5 - ty * size - half;
  const arms: [number, number, number][] = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]];
  let dist = Math.hypot(lx, ly), across = dist;
  for (const [bit, ax, ay] of arms) {
    if (!(mask & bit)) continue;
    const along = Math.max(0, Math.min(half, lx * ax + ly * ay));
    const d = Math.hypot(lx - ax * along, ly - ay * along);
    if (d <= dist) { dist = d; across = d; }
  }
  const width = half - 1 + (noise(wx / 6, wy / 6, 81) - 0.5) * 5;
  const r = hash(wx, wy, 83);
  if (dist > width + 3) return 'none';
  if (dist > width) return r > (dist - width) / 3 + 0.25 ? 'fringe' : 'none';
  if (dist > width - 2.2) return 'edge';
  return mask !== 0 && Math.abs(across - 3) < 0.8 && r > 0.3 ? 'rut' : 'bed';
}

export function paintRoadTile(
  ctx: CanvasRenderingContext2D, tx: number, ty: number, mask: number, size: number,
  groundAt: GroundAt, season: Season,
): void {
  const ox = tx * size - ROAD_BLEED, oy = ty * size - ROAD_BLEED;
  const span = size + ROAD_BLEED * 2;
  const winter = season === 'winter';
  for (let y = 0; y < span; y++) {
    for (let x = 0; x < span; x++) {
      const wx = ox + x, wy = oy + y;
      // Bleed pixels belong to a connected neighbour's tile; leave those to it.
      const nx = Math.floor(wx / size) - tx, ny = Math.floor(wy / size) - ty;
      if ((nx === 1 && mask & 2) || (nx === -1 && mask & 8) || (ny === 1 && mask & 4) || (ny === -1 && mask & 1)) continue;
      const kind = roadPixel(wx, wy, tx, ty, mask, size);
      if (kind === 'none') continue;
      const r = hash(wx, wy, 87), n = noise(wx / 4, wy / 4, 89);
      ctx.fillStyle = kind === 'fringe' ? 'rgba(112, 84, 56, 0.72)'
        : kind === 'edge' ? (r > 0.5 ? SOIL[2] : SOIL[1])
          : kind === 'rut' ? SOIL[1]
            : r > 0.965 ? '#d2bb8e' : r < 0.025 ? SOIL[2] : n > 0.52 ? SOIL[3] : SOIL[0];
      ctx.fillRect(x, y, 1, 1);
      if (winter && r > 0.72 && kind !== 'rut') { ctx.fillStyle = 'rgba(232, 240, 246, 0.7)'; ctx.fillRect(x, y, 1, 1); }
    }
  }
  // Vegetation creeping onto the verges
  for (let i = 0; i < 14; i++) {
    const wx = ox + Math.floor(hash(tx * 31 + i, ty, 91) * span), wy = oy + Math.floor(hash(tx, ty * 31 + i, 93) * span);
    const kind = roadPixel(wx, wy, tx, ty, mask, size);
    if (kind !== 'edge' && kind !== 'fringe') continue;
    tuft(ctx, wx - ox, wy - oy, groundAt(Math.floor(wx / size), Math.floor(wy / size)), season, hash(wx, wy, 95));
  }
}
