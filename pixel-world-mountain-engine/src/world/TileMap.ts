import { Terrain, TERRAIN } from './Terrain';

export class TileMap {
  private readonly tiles: Uint8Array;

  constructor(readonly width: number, readonly height: number, fill: Terrain = Terrain.Grass) {
    this.tiles = new Uint8Array(width * height).fill(fill);
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  /** Out-of-bounds reads return deep water, so map edges block movement. */
  get(x: number, y: number): Terrain {
    return this.inBounds(x, y) ? this.tiles[y * this.width + x] : Terrain.DeepWater;
  }

  set(x: number, y: number, terrain: Terrain): void {
    if (this.inBounds(x, y)) this.tiles[y * this.width + x] = terrain;
  }

  isWalkable(x: number, y: number): boolean {
    return TERRAIN[this.get(x, y)].walkable;
  }
}
