import { Terrain, TERRAIN } from './Terrain';

export const CHUNK_TILES = 16;

export type ChunkLoader = (cx: number, cy: number, out: Uint8Array) => void;

class NestedChunkCache<T> {
  private readonly cols = new Map<number, Map<number, T>>();
  private readonly order: Array<{ cx: number; cy: number }> = [];

  constructor(private readonly maxEntries: number) {}

  get(cx: number, cy: number): T | undefined {
    return this.cols.get(cx)?.get(cy);
  }

  set(cx: number, cy: number, value: T): void {
    let col = this.cols.get(cx);
    if (!col) {
      col = new Map();
      this.cols.set(cx, col);
    }
    const existed = col.has(cy);
    col.set(cy, value);
    if (!existed) {
      this.order.push({ cx, cy });
      if (this.order.length > this.maxEntries) {
        const oldest = this.order.shift();
        if (oldest) {
          const oldCol = this.cols.get(oldest.cx);
          if (oldCol) {
            oldCol.delete(oldest.cy);
            if (oldCol.size === 0) this.cols.delete(oldest.cx);
          }
        }
      }
    }
  }
}

export class TileMap {
  readonly infinite: boolean;
  private readonly tiles: Uint8Array | null;
  private readonly chunkCache: NestedChunkCache<Uint8Array> | null;
  private readonly chunkLoader: ChunkLoader | null;
  private readonly overrides: Map<number, Map<number, Terrain>> | null;
  private hotCx = Number.NaN;
  private hotCy = Number.NaN;
  private hotChunk: Uint8Array | null = null;

  constructor(
    readonly width: number,
    readonly height: number,
    fill: Terrain = Terrain.Grass,
    infiniteConfig?: { loader: ChunkLoader; maxCachedChunks?: number },
  ) {
    if (infiniteConfig) {
      this.infinite = true;
      this.tiles = null;
      this.chunkLoader = infiniteConfig.loader;
      this.chunkCache = new NestedChunkCache<Uint8Array>(infiniteConfig.maxCachedChunks ?? 256);
      this.overrides = new Map();
    } else {
      this.infinite = false;
      this.tiles = new Uint8Array(width * height).fill(fill);
      this.chunkCache = null;
      this.chunkLoader = null;
      this.overrides = null;
    }
  }

  static createInfinite(loader: ChunkLoader, maxCachedChunks = 256): TileMap {
    return new TileMap(0, 0, Terrain.Grass, { loader, maxCachedChunks });
  }

  inBounds(x: number, y: number): boolean {
    if (this.infinite) return true;
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  private getChunkData(cx: number, cy: number): Uint8Array {
    if (this.hotCx === cx && this.hotCy === cy && this.hotChunk) {
      return this.hotChunk;
    }
    let chunk = this.chunkCache!.get(cx, cy);
    if (!chunk) {
      chunk = new Uint8Array(CHUNK_TILES * CHUNK_TILES);
      this.chunkLoader!(cx, cy, chunk);
      this.chunkCache!.set(cx, cy, chunk);
    }
    this.hotCx = cx;
    this.hotCy = cy;
    this.hotChunk = chunk;
    return chunk;
  }

  /** Out-of-bounds reads on finite maps return deep water; infinite maps stream chunks on demand. */
  get(x: number, y: number): Terrain {
    if (!this.infinite) {
      return this.inBounds(x, y) ? this.tiles![y * this.width + x] : Terrain.DeepWater;
    }
    const ov = this.overrides?.get(x)?.get(y);
    if (ov !== undefined) return ov;
    const cx = Math.floor(x / CHUNK_TILES);
    const cy = Math.floor(y / CHUNK_TILES);
    const lx = x - cx * CHUNK_TILES;
    const ly = y - cy * CHUNK_TILES;
    return this.getChunkData(cx, cy)[ly * CHUNK_TILES + lx];
  }

  set(x: number, y: number, terrain: Terrain): void {
    if (!this.infinite) {
      if (this.inBounds(x, y)) this.tiles![y * this.width + x] = terrain;
      return;
    }
    let col = this.overrides!.get(x);
    if (!col) {
      col = new Map();
      this.overrides!.set(x, col);
    }
    col.set(y, terrain);
    const cx = Math.floor(x / CHUNK_TILES);
    const cy = Math.floor(y / CHUNK_TILES);
    const cached = this.chunkCache?.get(cx, cy);
    if (cached) {
      cached[(y - cy * CHUNK_TILES) * CHUNK_TILES + (x - cx * CHUNK_TILES)] = terrain;
    }
  }

  isWalkable(x: number, y: number): boolean {
    return TERRAIN[this.get(x, y)].walkable;
  }
}
