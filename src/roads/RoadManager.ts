/** Road tile storage. Sparse, so it works on infinite maps and negative coordinates. */
export const ROAD_N = 1;
export const ROAD_E = 2;
export const ROAD_S = 4;
export const ROAD_W = 8;

export interface RoadTile { readonly x: number; readonly y: number; }

const key = (x: number, y: number) => `${x},${y}`;

export class RoadManager {
  private readonly tiles = new Map<string, RoadTile>();

  /** `canBuild` lets the game reject water, mountains or structures. */
  constructor(private readonly canBuild: (x: number, y: number) => boolean = () => true) {}

  get size(): number { return this.tiles.size; }

  has(x: number, y: number): boolean { return this.tiles.has(key(x, y)); }

  add(x: number, y: number): boolean {
    if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
    if (this.has(x, y) || !this.canBuild(x, y)) return false;
    this.tiles.set(key(x, y), { x, y });
    return true;
  }

  remove(x: number, y: number): boolean { return this.tiles.delete(key(x, y)); }

  /** 4-bit neighbour mask (N, E, S, W) used to pick the road's visual variant. */
  connections(x: number, y: number): number {
    return (this.has(x, y - 1) ? ROAD_N : 0)
      | (this.has(x + 1, y) ? ROAD_E : 0)
      | (this.has(x, y + 1) ? ROAD_S : 0)
      | (this.has(x - 1, y) ? ROAD_W : 0);
  }

  serialize(): RoadTile[] { return [...this.tiles.values()].map(({ x, y }) => ({ x, y })); }

  /** Replaces all roads. Saved roads are trusted, so `canBuild` is not re-applied. */
  load(saved: readonly RoadTile[] = []): void {
    this.tiles.clear();
    for (const { x, y } of saved) {
      if (Number.isInteger(x) && Number.isInteger(y)) this.tiles.set(key(x, y), { x, y });
    }
  }
}
