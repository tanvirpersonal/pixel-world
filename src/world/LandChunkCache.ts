import type { Biome, Season } from '../../pixel-trees/src/index.js';
import { spillsFor, type RankAt } from './EdgeBlend';
import { Terrain } from './Terrain';
import type { TerrainTileRenderer } from './TerrainTileRenderer';
import { CHUNK_TILES, type TileMap } from './TileMap';

type Surface = HTMLCanvasElement | OffscreenCanvas;
type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function createChunkSurface(width: number, height: number): Surface {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export interface BakedLandChunk {
  cx: number;
  cy: number;
  surface: Surface;
  /** Packed local offsets (ly * CHUNK_TILES + lx) of animated water tiles inside this chunk. */
  waterOffsets: Uint8Array;
  /** Packed local offsets of mountain-owned tiles inside this chunk (used only for fallback fill while mountain paints). */
  mountainOffsets: Uint8Array;
  hasLand: boolean;
}

export interface LandBakeParams {
  map: TileMap;
  tileRenderer: TerrainTileRenderer;
  tileSize: number;
  seed: number;
  season: Season;
  biomeAt: (tx: number, ty: number) => Biome;
  ownsMountain: (tx: number, ty: number) => boolean;
  groundRank: RankAt;
}

/**
 * Time-budgeted, LRU-bounded 16x16 land chunk surface cache.
 * Bakes static Grass/Forest/Sand ground tiles AND ragged soil edge spills once per chunk,
 * reducing thousands of per-tile draw/clip calls down to 1 blit per visible chunk.
 */
export class LandChunkCache {
  private readonly entries = new Map<string, BakedLandChunk>();
  private readonly maxChunks: number;

  constructor(maxChunks = 96) {
    this.maxChunks = maxChunks;
  }

  invalidate(): void {
    this.entries.clear();
  }

  invalidateChunk(cx: number, cy: number): void {
    this.entries.delete(`${cx},${cy}`);
  }

  invalidateAt(tx: number, ty: number): void {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = Math.floor((tx + dx) / CHUNK_TILES);
        const cy = Math.floor((ty + dy) / CHUNK_TILES);
        this.entries.delete(`${cx},${cy}`);
      }
    }
  }

  get size(): number {
    return this.entries.size;
  }

  get(cx: number, cy: number): BakedLandChunk | undefined {
    const key = `${cx},${cy}`;
    const hit = this.entries.get(key);
    if (hit) {
      this.entries.delete(key);
      this.entries.set(key, hit);
    }
    return hit;
  }

  prepare(
    view: { x: number; y: number; width: number; height: number },
    params: LandBakeParams,
    budgetMs = 2.5,
    maxPerFrame = 2,
  ): void {
    const span = CHUNK_TILES * params.tileSize;
    const minCx = Math.floor(view.x / span);
    const minCy = Math.floor(view.y / span);
    const maxCx = Math.floor((view.x + view.width) / span);
    const maxCy = Math.floor((view.y + view.height) / span);
    const centerCx = (view.x + view.width * 0.5) / span - 0.5;
    const centerCy = (view.y + view.height * 0.5) / span - 0.5;

    const missing: Array<{ cx: number; cy: number; d: number }> = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = `${cx},${cy}`;
        const hit = this.entries.get(key);
        if (hit) {
          this.entries.delete(key);
          this.entries.set(key, hit);
        } else {
          missing.push({ cx, cy, d: Math.hypot(cx - centerCx, cy - centerCy) });
        }
      }
    }
    if (missing.length === 0) return;
    missing.sort((a, b) => a.d - b.d);

    const now = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
    const start = now();
    let built = 0;

    for (const m of missing) {
      if (built >= maxPerFrame || (built > 0 && now() - start >= budgetMs)) break;
      this.bakeChunk(m.cx, m.cy, params);
      built++;
    }
  }

  private bakeChunk(cx: number, cy: number, params: LandBakeParams): BakedLandChunk {
    const { map, tileRenderer, tileSize: T, seed, season, biomeAt, ownsMountain, groundRank } = params;
    const S = CHUNK_TILES;
    const span = S * T;
    const surface = createChunkSurface(span, span);
    const ctx = surface.getContext('2d') as Ctx2D | null;
    if (!ctx) {
      throw new Error('LandChunkCache: 2D context unavailable');
    }

    const ox = cx * S;
    const oy = cy * S;
    const waterList: number[] = [];
    const mountainList: number[] = [];
    let hasLand = false;

    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(-ox * T, -oy * T);

    // 1. Paint non-water, non-mountain static land tiles
    for (let ly = 0; ly < S; ly++) {
      const ty = oy + ly;
      for (let lx = 0; lx < S; lx++) {
        const tx = ox + lx;
        const k = (ly << 4) | lx;
        const ter = map.get(tx, ty);
        if (ter === Terrain.Water || ter === Terrain.DeepWater) {
          waterList.push(k);
          continue;
        }
        if (ownsMountain(tx, ty)) {
          mountainList.push(k);
          continue;
        }
        hasLand = true;
        tileRenderer.drawTile(ctx as CanvasRenderingContext2D, map, tx, ty, seed, 0, season, biomeAt(tx, ty), biomeAt);
      }
    }

    // 2. Paint ragged organic edge spills onto lower-rank neighbors (including mountain rims)
    for (let ly = 0; ly < S; ly++) {
      const ty = oy + ly;
      for (let lx = 0; lx < S; lx++) {
        const tx = ox + lx;
        for (const spill of spillsFor(tx, ty, T, groundRank)) {
          hasLand = true;
          ctx.save();
          ctx.beginPath();
          for (const [rx, ry, w, h] of spill.rects) ctx.rect(tx * T + rx, ty * T + ry, w, h);
          ctx.clip();
          ctx.translate((tx - spill.nx) * T, (ty - spill.ny) * T);
          tileRenderer.drawTile(ctx as CanvasRenderingContext2D, map, spill.nx, spill.ny, seed, 0, season, biomeAt(spill.nx, spill.ny), biomeAt);
          ctx.restore();
        }
      }
    }

    ctx.restore();

    const entry: BakedLandChunk = {
      cx,
      cy,
      surface,
      waterOffsets: Uint8Array.from(waterList),
      mountainOffsets: Uint8Array.from(mountainList),
      hasLand,
    };

    const key = `${cx},${cy}`;
    this.entries.set(key, entry);
    while (this.entries.size > this.maxChunks) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
    return entry;
  }
}
