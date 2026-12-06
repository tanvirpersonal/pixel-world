import { CHUNK_TILES, type TileMap } from './TileMap';
import { Terrain } from './Terrain';

export type PaintableTerrain = 'grass' | 'sand' | 'water' | 'forest';

export interface TerrainEdit {
  readonly x: number;
  readonly y: number;
  readonly terrain: Terrain;
}

const TERRAIN_BY_BRUSH: Record<PaintableTerrain, Terrain> = {
  grass: Terrain.Grass,
  sand: Terrain.Sand,
  water: Terrain.Water,
  forest: Terrain.Forest,
};

export function brushToTerrain(brush: PaintableTerrain): Terrain {
  return TERRAIN_BY_BRUSH[brush];
}

/**
 * Stores player-painted terrain overrides so Build Mode terraforming persists across saves
 * and cleanly notifies chunk caches on edit.
 */
export class TerrainEdits {
  private readonly edits = new Map<string, TerrainEdit>();

  private key(x: number, y: number): string {
    return `${x},${y}`;
  }

  has(x: number, y: number): boolean {
    return this.edits.has(this.key(x, y));
  }

  get(x: number, y: number): Terrain | undefined {
    return this.edits.get(this.key(x, y))?.terrain;
  }

  getAll(): readonly TerrainEdit[] {
    return [...this.edits.values()];
  }

  get size(): number {
    return this.edits.size;
  }

  /** Paints one tile onto the map and records the override. Returns true if the tile changed. */
  paint(map: TileMap, x: number, y: number, terrain: Terrain): boolean {
    if (!map.inBounds(x, y)) return false;
    if (map.get(x, y) === terrain) return false;
    map.set(x, y, terrain);
    this.edits.set(this.key(x, y), { x, y, terrain });
    return true;
  }

  /** Re-applies all saved edits onto a freshly created TileMap. */
  applyAll(map: TileMap, saved: readonly TerrainEdit[]): void {
    this.edits.clear();
    for (const edit of saved) {
      if (!edit || typeof edit.x !== 'number' || typeof edit.y !== 'number') continue;
      if (typeof edit.terrain !== 'number') continue;
      if (!map.inBounds(edit.x, edit.y)) continue;
      map.set(edit.x, edit.y, edit.terrain);
      this.edits.set(this.key(edit.x, edit.y), { x: edit.x, y: edit.y, terrain: edit.terrain });
    }
  }

  serialize(): TerrainEdit[] {
    return [...this.edits.values()];
  }

  /** Returns affected chunk coordinates (including 1-tile edge-blend neighbors) for cache invalidation. */
  static affectedChunks(x: number, y: number): Array<{ cx: number; cy: number }> {
    const seen = new Set<string>();
    const out: Array<{ cx: number; cy: number }> = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = Math.floor((x + dx) / CHUNK_TILES);
        const cy = Math.floor((y + dy) / CHUNK_TILES);
        const k = `${cx},${cy}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ cx, cy });
      }
    }
    return out;
  }
}
