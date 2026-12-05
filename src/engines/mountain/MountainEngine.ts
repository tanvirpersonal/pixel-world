import { resolveMountainConfig, type MountainConfigInput, type ResolvedMountainConfig } from './MountainConfig';
import { generateChunk } from './MountainChunk';
import type { MountainContext, StreamSourceLike } from './MountainContext';
import { buildMountainWorld } from './MountainGenerator';
import { InfiniteMountainWorld } from './MountainInfinite';
import { buildStreamNetwork, type StreamNetwork } from './MountainWater';
import { createZoneModel } from './MountainZones';
import {
  MountainZone,
  type CaveEntrance,
  type Mountain,
  type MountainChunkData,
  type MountainLayout,
  type MountainRange,
  type MountainSummary,
  type MountainTile,
  type ResourceDeposit,
  type ResourceType,
  type TileRect,
  type VegetationInstance,
  type WaterSource,
  type WildlifeSpawn,
} from './MountainTypes';

/**
 * Simulation-side facade of the Mountain Engine. Owns the deterministic world definition and a
 * bounded chunk cache. It never touches DOM or canvas; rendering lives in MountainRenderer.
 */
export class MountainEngine {
  readonly config: ResolvedMountainConfig;
  readonly layout: MountainLayout;
  private readonly ctx: MountainContext;
  private readonly cache = new Map<string, MountainChunkData>();
  private readonly summaries = new Map<string, MountainSummary>();
  private readonly infiniteWorld: InfiniteMountainWorld | null;
  private streamNetwork: StreamNetwork | null = null;

  constructor(input: MountainConfigInput) {
    this.config = resolveMountainConfig(input);
    const zones = createZoneModel(this.config);
    if (this.config.infinite) {
      this.layout = { ranges: [], mountains: [] };
      this.infiniteWorld = new InfiniteMountainWorld(this.config, zones);
      this.ctx = {
        cfg: this.config,
        layout: this.layout,
        field: this.infiniteWorld,
        zones,
        streams: () => this.getStreamNetwork(),
        mountainAt: this.infiniteWorld.mountainAt,
      };
    } else {
      const { layout, field } = buildMountainWorld(this.config);
      this.layout = layout;
      this.infiniteWorld = null;
      this.ctx = {
        cfg: this.config,
        layout,
        field,
        zones,
        streams: () => this.getStreamNetwork(),
      };
    }
  }

  static create(input: MountainConfigInput): MountainEngine {
    return new MountainEngine(input);
  }

  get mountains(): readonly Mountain[] {
    return this.layout.mountains;
  }

  get ranges(): readonly MountainRange[] {
    return this.layout.ranges;
  }

  get chunksWide(): number {
    return this.config.widthTiles / this.config.chunkTiles;
  }

  get chunksHigh(): number {
    return this.config.heightTiles / this.config.chunkTiles;
  }

  getMountain(id: string): Mountain | undefined {
    if (this.infiniteWorld) return this.infiniteWorld.getMountainById(id);
    return this.layout.mountains.find((m) => m.id === id);
  }

  mountainsNear(tx: number, ty: number): readonly Mountain[] {
    if (this.infiniteWorld) return this.infiniteWorld.mountainsNear(tx, ty);
    return this.layout.mountains;
  }

  inBounds(tx: number, ty: number): boolean {
    if (!Number.isInteger(tx) || !Number.isInteger(ty)) return false;
    if (this.config.infinite) return true;
    return tx >= 0 && ty >= 0 && tx < this.config.widthTiles && ty < this.config.heightTiles;
  }

  /** Normalized elevation (0..1) at a tile center. */
  elevationAt(tx: number, ty: number): number {
    return this.ctx.field.sample(tx + 0.5, ty + 0.5);
  }

  /** Normalized elevation at a fractional tile position (tile centers at +0.5). */
  sampleElevation(x: number, y: number): number {
    return this.ctx.field.sample(x, y);
  }

  getStreamNetwork(): StreamSourceLike {
    if (this.infiniteWorld) return this.infiniteWorld;
    if (!this.streamNetwork) this.streamNetwork = buildStreamNetwork(this.config, this.ctx.field, this.ctx.zones);
    return this.streamNetwork;
  }

  chunkCoordOf(tx: number, ty: number): { cx: number; cy: number } {
    const S = this.config.chunkTiles;
    return { cx: Math.floor(tx / S), cy: Math.floor(ty / S) };
  }

  chunkBounds(cx: number, cy: number): TileRect {
    const S = this.config.chunkTiles;
    return { minTx: cx * S, minTy: cy * S, maxTx: cx * S + S - 1, maxTy: cy * S + S - 1 };
  }

  /** Chunk coordinates overlapping a tile rectangle (clipped to finite world bounds when non-infinite). */
  chunksInRect(rect: TileRect): Array<{ cx: number; cy: number }> {
    const S = this.config.chunkTiles;
    let x0 = Math.floor(rect.minTx / S);
    let y0 = Math.floor(rect.minTy / S);
    let x1 = Math.floor(rect.maxTx / S);
    let y1 = Math.floor(rect.maxTy / S);
    if (!this.config.infinite) {
      x0 = Math.max(0, x0);
      y0 = Math.max(0, y0);
      x1 = Math.min(this.chunksWide - 1, x1);
      y1 = Math.min(this.chunksHigh - 1, y1);
    }
    const out: Array<{ cx: number; cy: number }> = [];
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) out.push({ cx, cy });
    return out;
  }

  private chunkKey(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  hasChunk(cx: number, cy: number): boolean {
    return this.cache.has(this.chunkKey(cx, cy));
  }

  get cachedChunkCount(): number {
    return this.cache.size;
  }

  /** Lazily generates and caches a chunk (LRU-bounded by config.maxCachedChunks). */
  getChunk(cx: number, cy: number): MountainChunkData {
    const key = this.chunkKey(cx, cy);
    const hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit;
    }
    const chunk = generateChunk(this.ctx, cx, cy);
    this.cache.set(key, chunk);
    while (this.cache.size > this.config.maxCachedChunks) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
    return chunk;
  }

  clearCache(): void {
    this.cache.clear();
    this.summaries.clear();
  }

  /** Cache lookup that falls back to uncached generation, so bulk scans never evict the render working set. */
  private scanChunk(cx: number, cy: number): MountainChunkData {
    return this.cache.get(this.chunkKey(cx, cy)) ?? generateChunk(this.ctx, cx, cy);
  }

  tileAt(tx: number, ty: number): MountainTile | null {
    if (!this.inBounds(tx, ty)) return null;
    const { cx, cy } = this.chunkCoordOf(tx, ty);
    const c = this.getChunk(cx, cy);
    const i = tx - c.originTx;
    const j = ty - c.originTy;
    const k = j * c.size + i;
    const e = c.elevationGrid[(j + c.apron) * c.stride + (i + c.apron)];
    const owner = c.owner[k];
    const ownerMountain = owner >= 0
      ? (this.ctx.mountainAt ? this.ctx.mountainAt(tx, ty) : this.layout.mountains[owner])
      : null;
    return {
      tx,
      ty,
      elevation: e,
      meters: e * this.config.maxElevationMeters,
      slope: c.slope[k],
      zone: c.zone[k] as MountainZone,
      ground: c.ground[k],
      flags: c.flags[k],
      snow: c.snow[k] / 255,
      walkable: c.walkable[k] === 1,
      streamFlow: c.streamFlow[k],
      mountainId: ownerMountain ? ownerMountain.id : null,
    };
  }

  private collect<T>(rect: TileRect, pick: (c: MountainChunkData) => readonly T[], inRect: (v: T) => boolean): T[] {
    const out: T[] = [];
    for (const { cx, cy } of this.chunksInRect(rect)) for (const v of pick(this.getChunk(cx, cy))) if (inRect(v)) out.push(v);
    return out;
  }

  resourcesIn(rect: TileRect, type?: ResourceType): ResourceDeposit[] {
    return this.collect(rect, (c) => c.resources, (r) => within(rect, r.tx, r.ty) && (type === undefined || r.type === type));
  }

  wildlifeIn(rect: TileRect): WildlifeSpawn[] {
    return this.collect(rect, (c) => c.wildlife, (w) => within(rect, w.tx, w.ty));
  }

  waterSourcesIn(rect: TileRect): WaterSource[] {
    return this.getStreamNetwork().sourcesIn(rect);
  }

  cavesIn(rect: TileRect): CaveEntrance[] {
    return this.collect(rect, (c) => c.caves, (v) => within(rect, v.tx, v.ty));
  }

  vegetationIn(rect: TileRect): VegetationInstance[] {
    return this.collect(rect, (c) => c.vegetation, (v) => within(rect, v.tx, v.ty));
  }

  /** Zone areas and feature counts for one mountain (scans its bounds once, then caches). */
  summarizeMountain(id: string): MountainSummary {
    const cached = this.summaries.get(id);
    if (cached) return cached;
    const index = this.layout.mountains.findIndex((m) => m.id === id);
    if (index < 0) throw new RangeError(`Unknown mountain id: ${id}`);
    const mountain = this.layout.mountains[index];
    const zoneTiles: Record<MountainZone, number> = {
      [MountainZone.Lowland]: 0,
      [MountainZone.Foothills]: 0,
      [MountainZone.ForestMountain]: 0,
      [MountainZone.RockyHighlands]: 0,
      [MountainZone.SnowMountain]: 0,
      [MountainZone.Summit]: 0,
    };
    const resources: Record<ResourceType, number> = { stone: 0, iron: 0, gold: 0, coal: 0, snow_water: 0 };
    let tileCount = 0;
    let caves = 0;
    let waterSources = 0;
    const net = this.getStreamNetwork();
    const b = mountain.dimensions.bounds;
    for (const { cx, cy } of this.chunksInRect(b)) {
      const c = this.scanChunk(cx, cy);
      for (let k = 0; k < c.owner.length; k++) {
        if (c.owner[k] !== index) continue;
        tileCount++;
        zoneTiles[c.zone[k] as MountainZone]++;
      }
      for (const r of c.resources) if (r.mountainId === id) resources[r.type]++;
      for (const cv of c.caves) if (c.owner[(cv.ty - c.originTy) * c.size + (cv.tx - c.originTx)] === index) caves++;
      for (const s of net.sourcesIn(this.chunkBounds(cx, cy))) {
        if (c.owner[(s.ty - c.originTy) * c.size + (s.tx - c.originTx)] === index) waterSources++;
      }
    }
    const summary: MountainSummary = { mountainId: id, tileCount, zoneTiles, resources, waterSources, caves };
    this.summaries.set(id, summary);
    return summary;
  }
}

function within(rect: TileRect, tx: number, ty: number): boolean {
  return tx >= rect.minTx && tx <= rect.maxTx && ty >= rect.minTy && ty <= rect.maxTy;
}
