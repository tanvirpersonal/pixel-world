import type { MountainEngine } from './MountainEngine';
import { paintChunkPixels } from './MountainPainter';
import { buildSprite, downsampleSprite } from './MountainSprites';
import { createZoneModel, type ZoneModel } from './MountainZones';
import type { MountainChunkData, MountainSeason, ResourceType, VegetationInstance } from './MountainTypes';

export type MountainSurface = HTMLCanvasElement | OffscreenCanvas;
export type SurfaceFactory = (width: number, height: number) => MountainSurface;
type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Visible rectangle in world pixels (the same units the game uses: tileSize px per tile). */
export interface MountainView {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Same shape as the game's depth-sorted entities so a host can merge them with its own. */
export interface MountainDepthItem {
  y: number;
  draw: () => void;
}

export interface MarkerOptions {
  resources?: boolean;
  water?: boolean;
  caves?: boolean;
  wildlife?: boolean;
}

export interface PrepareResult {
  built: number;
  /** Visible chunks still waiting to be painted (call prepare again next frame). */
  pending: number;
}

export interface MountainRendererOptions {
  surfaceFactory?: SurfaceFactory;
  /** Chunks around the view to prepare ahead of time. Default 1. */
  prefetchMargin?: number;
  now?: () => number;
  season?: MountainSeason;
}

interface Entry {
  surface: MountainSurface;
  chunk: MountainChunkData;
  used: number;
}

interface SpriteSurface {
  surface: MountainSurface;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

export function defaultSurfaceFactory(width: number, height: number): MountainSurface {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const RESOURCE_COLOR: Record<ResourceType, string> = {
  stone: '#b9b6c4',
  iron: '#d9803a',
  gold: '#ffd23f',
  coal: '#2b2b33',
  snow_water: '#8fe3ff',
};

/**
 * Canvas renderer for the Mountain Engine.
 *
 * - Terrain is painted per chunk into cached surfaces; painting happens in `prepare()` under a
 *   time budget, never inside `draw()`.
 * - `draw()` only blits ready chunks that intersect the view (off-screen chunks are culled) and
 *   draws vegetation sprites depth-sorted by base y.
 * - Pixel scale is consistent: terrain and sprites share one art-pixel size (tileSize / pixelsPerTile).
 */
export class MountainRenderer {
  private readonly entries = new Map<string, Entry>();
  private readonly sprites = new Map<string, SpriteSurface>();
  private readonly zones: ZoneModel;
  private readonly factory: SurfaceFactory;
  private readonly margin: number;
  private readonly now: () => number;
  private season: MountainSeason;
  private tick = 0;

  constructor(private readonly engine: MountainEngine, options: MountainRendererOptions = {}) {
    this.zones = createZoneModel(engine.config);
    this.factory = options.surfaceFactory ?? defaultSurfaceFactory;
    this.margin = options.prefetchMargin ?? 1;
    this.now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.season = options.season ?? 'summer';
  }

  getSeason(): MountainSeason {
    return this.season;
  }

  /** Switch seasonal snowline and rock/foliage palettes; clears cached terrain chunks for progressive repaint. */
  setSeason(season: MountainSeason): void {
    if (this.season === season) return;
    this.season = season;
    this.entries.clear();
  }

  get readyChunkCount(): number {
    return this.entries.size;
  }

  hasChunk(cx: number, cy: number): boolean {
    return this.entries.has(this.key(cx, cy));
  }

  /** Drop all painted chunks and sprites (e.g. after changing quality or seed). */
  invalidate(): void {
    this.entries.clear();
    this.sprites.clear();
  }

  private key(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  private chunkRange(view: MountainView, margin: number) {
    const cfg = this.engine.config;
    const span = cfg.chunkTiles * cfg.tileSize;
    const x0 = Math.floor(view.x / span) - margin;
    const y0 = Math.floor(view.y / span) - margin;
    const x1 = Math.floor((view.x + view.width) / span) + margin;
    const y1 = Math.floor((view.y + view.height) / span) + margin;
    if (cfg.infinite) {
      return { x0, y0, x1, y1 };
    }
    return {
      x0: Math.max(0, x0),
      y0: Math.max(0, y0),
      x1: Math.min(this.engine.chunksWide - 1, x1),
      y1: Math.min(this.engine.chunksHigh - 1, y1),
    };
  }

  /**
   * Generate + paint missing chunks, nearest to the view centre first, stopping once `budgetMs`
   * is spent (at least one chunk is always built so progress is guaranteed).
   */
  prepare(view: MountainView, budgetMs = 6): PrepareResult {
    const cfg = this.engine.config;
    const span = cfg.chunkTiles * cfg.tileSize;
    const visible = this.chunkRange(view, 0);
    const wide = this.chunkRange(view, this.margin);
    const centerCx = (view.x + view.width / 2) / span - 0.5;
    const centerCy = (view.y + view.height / 2) / span - 0.5;
    const want: Array<{ cx: number; cy: number; d: number; vis: boolean }> = [];
    this.tick++;
    for (let cy = wide.y0; cy <= wide.y1; cy++) {
      for (let cx = wide.x0; cx <= wide.x1; cx++) {
        const e = this.entries.get(this.key(cx, cy));
        if (e) {
          e.used = this.tick;
          continue;
        }
        const vis = cx >= visible.x0 && cx <= visible.x1 && cy >= visible.y0 && cy <= visible.y1;
        want.push({ cx, cy, d: Math.hypot(cx - centerCx, cy - centerCy), vis });
      }
    }
    want.sort((a, b) => Number(b.vis) - Number(a.vis) || a.d - b.d);

    const start = this.now();
    let built = 0;
    let pendingVisible = 0;
    for (const w of want) {
      const overBudget = built > 0 && this.now() - start >= budgetMs;
      if (overBudget || !this.makeRoom()) {
        if (w.vis) pendingVisible++;
        continue;
      }
      this.build(w.cx, w.cy);
      built++;
    }
    return { built, pending: pendingVisible };
  }

  private build(cx: number, cy: number): void {
    const cfg = this.engine.config;
    const chunk = this.engine.getChunk(cx, cy);
    const net = this.engine.getStreamNetwork();
    const pixels = paintChunkPixels(
      chunk,
      cfg,
      this.zones,
      (tx, ty) => (!cfg.infinite && (tx < 0 || ty < 0 || tx >= cfg.widthTiles || ty >= cfg.heightTiles) ? 0 : net.flowAt(tx, ty)),
      this.season,
    );
    const n = cfg.chunkTiles * cfg.render.pixelsPerTile;
    const surface = this.factory(n, n);
    const ctx = surface.getContext('2d') as Ctx2D | null;
    if (!ctx) throw new Error('MountainRenderer: 2D context unavailable');
    const img = ctx.createImageData(n, n);
    img.data.set(pixels);
    ctx.putImageData(img, 0, 0);
    this.entries.set(this.key(cx, cy), { surface, chunk, used: this.tick });
  }

  /**
   * Ensure there is room for one more chunk by evicting the least-recently-used entry that was not
   * needed this tick. Returns false when every cached chunk is in use (cache smaller than the view).
   */
  private makeRoom(): boolean {
    const cap = this.engine.config.maxCachedChunks;
    if (this.entries.size < cap) return true;
    let oldestKey: string | null = null;
    let oldestUsed = this.tick;
    for (const [k, e] of this.entries) {
      if (e.used < oldestUsed) {
        oldestUsed = e.used;
        oldestKey = k;
      }
    }
    if (oldestKey === null) return false;
    this.entries.delete(oldestKey);
    return true;
  }

  private visibleEntries(view: MountainView): Entry[] {
    const r = this.chunkRange(view, 0);
    const out: Entry[] = [];
    for (let cy = r.y0; cy <= r.y1; cy++) {
      for (let cx = r.x0; cx <= r.x1; cx++) {
        const e = this.entries.get(this.key(cx, cy));
        if (e) {
          e.used = this.tick;
          out.push(e);
        }
      }
    }
    return out;
  }

  /** Blit ready terrain chunks intersecting the view. Chunks outside the view are never touched. */
  drawTerrain(ctx: Ctx2D, view: MountainView): number {
    const cfg = this.engine.config;
    const span = cfg.chunkTiles * cfg.tileSize;
    ctx.imageSmoothingEnabled = false;
    let drawn = 0;
    for (const e of this.visibleEntries(view)) {
      // +0.5 world px overlap hides hairline seams at fractional zoom.
      ctx.drawImage(e.surface as CanvasImageSource, e.chunk.cx * span, e.chunk.cy * span, span + 0.5, span + 0.5);
      drawn++;
    }
    return drawn;
  }

  private sprite(v: VegetationInstance): SpriteSurface {
    const cfg = this.engine.config;
    const ppt = cfg.render.pixelsPerTile;
    const variant = v.variant % 6;
    const snowy = v.snowCovered || this.season === 'winter';
    const key = `${v.kind}|${v.size}|${variant}|${snowy ? 1 : 0}|${ppt}|${this.season}`;
    let s = this.sprites.get(key);
    if (s) return s;
    let px = buildSprite(v.kind, v.size, variant, snowy, cfg.render.treeShadows, this.season);
    px = downsampleSprite(px, Math.max(1, Math.round(8 / ppt)));
    const surface = this.factory(px.width, px.height);
    const ctx = surface.getContext('2d') as Ctx2D | null;
    if (!ctx) throw new Error('MountainRenderer: 2D context unavailable');
    const img = ctx.createImageData(px.width, px.height);
    img.data.set(px.data);
    ctx.putImageData(img, 0, 0);
    s = { surface, w: px.width, h: px.height, ax: px.anchorX, ay: px.anchorY };
    this.sprites.set(key, s);
    return s;
  }

  /** Depth items for vegetation in ready chunks, culled to the view. Merge with other entities and sort by y. */
  getDepthItems(ctx: Ctx2D, view: MountainView, accept?: (v: VegetationInstance) => boolean): MountainDepthItem[] {
    const cfg = this.engine.config;
    const scale = cfg.tileSize / cfg.render.pixelsPerTile;
    const pad = cfg.tileSize * 3;
    const items: MountainDepthItem[] = [];
    for (const e of this.visibleEntries(view)) {
      for (const v of e.chunk.vegetation) {
        if (accept && !accept(v)) continue;
        if (v.x < view.x - pad || v.x > view.x + view.width + pad || v.y < view.y - pad || v.y > view.y + view.height + pad * 2) continue;
        items.push({
          y: v.y,
          draw: () => {
            const s = this.sprite(v);
            ctx.drawImage(s.surface as CanvasImageSource, Math.round(v.x - s.ax * scale), Math.round(v.y - s.ay * scale), s.w * scale, s.h * scale);
          },
        });
      }
    }
    return items;
  }

  /** Resource, water-source, cave and wildlife markers for ready chunks (debug/demo and map overlays). */
  drawMarkers(ctx: Ctx2D, view: MountainView, opts: MarkerOptions = {}): void {
    const T = this.engine.config.tileSize;
    const o = { resources: true, water: true, caves: true, wildlife: false, ...opts };
    for (const e of this.visibleEntries(view)) {
      if (o.resources) {
        for (const r of e.chunk.resources) {
          ctx.fillStyle = '#101018';
          ctx.fillRect(r.x - T * 0.36, r.y - T * 0.36, T * 0.72, T * 0.72);
          ctx.fillStyle = RESOURCE_COLOR[r.type];
          ctx.fillRect(r.x - T * 0.28, r.y - T * 0.28, T * 0.56, T * 0.56);
          if (!r.extractable) {
            ctx.fillStyle = '#d33';
            ctx.fillRect(r.x - T * 0.08, r.y - T * 0.08, T * 0.16, T * 0.16);
          }
        }
      }
      if (o.water) {
        for (const w of e.chunk.waterSources) {
          ctx.fillStyle = '#0b2a4a';
          ctx.beginPath();
          ctx.arc(w.x, w.y, T * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = w.kind === 'snowmelt' ? '#d8f4ff' : w.kind === 'waterfall' ? '#ffffff' : '#5cc8ff';
          ctx.beginPath();
          ctx.arc(w.x, w.y, T * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (o.caves) {
        for (const c of e.chunk.caves) {
          ctx.fillStyle = '#0a0a0e';
          ctx.beginPath();
          ctx.arc(c.x, c.y, T * (0.3 + 0.12 * c.size), Math.PI, Math.PI * 2);
          ctx.lineTo(c.x + T * (0.3 + 0.12 * c.size), c.y + T * 0.3);
          ctx.lineTo(c.x - T * (0.3 + 0.12 * c.size), c.y + T * 0.3);
          ctx.fill();
          ctx.strokeStyle = '#c9b89a';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      if (o.wildlife) {
        ctx.fillStyle = '#ff5fa2';
        for (const w of e.chunk.wildlife) {
          ctx.beginPath();
          ctx.moveTo(w.x, w.y - T * 0.35);
          ctx.lineTo(w.x + T * 0.3, w.y);
          ctx.lineTo(w.x, w.y + T * 0.35);
          ctx.lineTo(w.x - T * 0.3, w.y);
          ctx.fill();
        }
      }
    }
  }

  /** Convenience: terrain + depth-sorted vegetation (+ optional markers). Does no chunk generation. */
  draw(ctx: Ctx2D, view: MountainView, markers?: MarkerOptions | false): void {
    this.drawTerrain(ctx, view);
    const items = this.getDepthItems(ctx, view);
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    if (markers) this.drawMarkers(ctx, view, markers);
  }
}
