import { hash2 } from './WorldGenerator';

/**
 * Ground transitions: a block with a higher rank creeps raggedly over a lower neighbour.
 * A negative rank (water) neither gives nor receives.
 */
export type RankAt = (x: number, y: number) => number;

export interface Spill {
  /** Neighbour tile whose texture spills into this one. */
  nx: number;
  ny: number;
  rank: number;
  /** Pixel rectangles [x, y, w, h] relative to the receiving tile. */
  rects: Array<[number, number, number, number]>;
}

const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

/** Wavy depth that continues smoothly from one tile to the next along an edge. */
function depthAt(along: number, line: number): number {
  const step = 5;
  const i = Math.floor(along / step), f = along / step - i;
  const wave = hash2(i, line, 613) * (1 - f) + hash2(i + 1, line, 613) * f;
  return 1 + Math.floor(wave * 6 + hash2(along, line, 619) * 2);
}

export function spillsFor(x: number, y: number, tile: number, rankAt: RankAt): Spill[] {
  const own = rankAt(x, y);
  if (own < 0) return [];
  const out: Spill[] = [];
  for (const [dx, dy] of SIDES) {
    const rank = rankAt(x + dx, y + dy);
    if (rank <= own) continue;
    const rects: Spill['rects'] = [];
    const horizontal = dy !== 0;
    const line = (horizontal ? y * 2 + dy : x * 2 + dx) * tile;
    for (let i = 0; i < tile; i++) {
      const along = (horizontal ? x : y) * tile + i;
      const d = depthAt(along, line);
      const put = (from: number, size: number) => {
        const start = (horizontal ? dy : dx) < 0 ? from : tile - from - size;
        rects.push(horizontal ? [i, start, 1, size] : [start, i, size, 1]);
      };
      put(0, d);
      // Loose crumbs just beyond the edge.
      if (hash2(along, line, 631) > 0.8) put(d + 1 + Math.floor(hash2(along, line, 641) * 3), 1);
    }
    out.push({ nx: x + dx, ny: y + dy, rank, rects });
  }
  // Round off outer corners that touch only diagonally.
  for (const [dx, dy] of CORNERS) {
    const rank = rankAt(x + dx, y + dy);
    if (rank <= own || rankAt(x + dx, y) > own || rankAt(x, y + dy) > own) continue;
    const rects: Spill['rects'] = [];
    for (let row = 0; row < 4; row++) {
      const width = 4 - row;
      rects.push([dx < 0 ? 0 : tile - width, dy < 0 ? row : tile - 1 - row, width, 1]);
    }
    out.push({ nx: x + dx, ny: y + dy, rank, rects });
  }
  return out.sort((a, b) => a.rank - b.rank);
}
