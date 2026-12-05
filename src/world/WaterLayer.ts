import type { Season } from '../../pixel-trees/src/index.js';
import {
  UnderwaterBiome,
  WaterEngine,
  WaterRenderer,
  type SeaResourceNode,
  type SeaResourceType,
  type WaterDepthItem,
  type WaterRect,
  type WaterTile,
  type WaterView,
} from '../engines/water';
import type { SwimWorld } from '../player/Swimming';
import type { TileMap } from './TileMap';
import { SEA_RESOURCE_COLORS, WaterResources, type SeaHarvestOutcome } from './WaterResources';
import { WaterWildlifeActors } from './WaterWildlifeActors';

interface WaterParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: 'bubble' | 'splash' | 'ripple' | 'shard';
  color: string;
}

const UNDERWATER_BIOME_NAMES: Record<UnderwaterBiome, string> = {
  [UnderwaterBiome.SandySeabed]: 'Sandy Seabed',
  [UnderwaterBiome.CoralReef]: 'Coral Reef',
  [UnderwaterBiome.KelpForest]: 'Kelp Forest',
  [UnderwaterBiome.SunkenRuins]: 'Sunken Ruins',
  [UnderwaterBiome.DeepTrench]: 'Abyssal Trench',
};

export interface WaterTileInfo {
  isWater: boolean;
  isDeep: boolean;
  depthMeters: number;
  underwaterBiome: UnderwaterBiome;
  biomeName: string;
  currentX: number;
  currentY: number;
}

export class WaterLayer implements SwimWorld {
  readonly engine: WaterEngine;
  private readonly renderer: WaterRenderer;
  private readonly wildlife = new WaterWildlifeActors();
  private readonly resources = new WaterResources();
  private readonly particles: WaterParticle[] = [];

  constructor(private readonly map: TileMap, seed: number, private readonly tileSize: number) {
    this.engine = WaterEngine.create(map, { seed, tileSize });
    this.renderer = new WaterRenderer(this.engine);
  }

  isWater = (tx: number, ty: number): boolean => this.engine.isWaterAt(tx, ty);

  isDeepWater = (tx: number, ty: number): boolean => {
    return this.engine.tileAt(tx, ty).isDeep;
  };

  waterDepthAt = (tx: number, ty: number): number => {
    return this.engine.tileAt(tx, ty).depthMeters;
  };

  currentAt = (tx: number, ty: number): { x: number; y: number } => {
    const t = this.engine.tileAt(tx, ty);
    return { x: t.currentX, y: t.currentY };
  };

  tileAt(tx: number, ty: number): WaterTile {
    return this.engine.tileAt(tx, ty);
  }

  tileInfoAt(tx: number, ty: number): WaterTileInfo {
    const tile = this.engine.tileAt(tx, ty);
    return {
      isWater: tile.isWater,
      isDeep: tile.isDeep,
      depthMeters: tile.depthMeters,
      underwaterBiome: tile.underwaterBiome,
      biomeName: UNDERWATER_BIOME_NAMES[tile.underwaterBiome],
      currentX: tile.currentX,
      currentY: tile.currentY,
    };
  }

  private tileSearchRect(tx: number, ty: number, r = 2): WaterRect {
    if (this.map.infinite) {
      return { minTx: tx - r, minTy: ty - r, maxTx: tx + r, maxTy: ty + r };
    }
    return {
      minTx: Math.max(0, tx - r),
      minTy: Math.max(0, ty - r),
      maxTx: Math.min(this.map.width - 1, tx + r),
      maxTy: Math.min(this.map.height - 1, ty + r),
    };
  }

  /** Returns true if player is near an underwater thermal vent or kelp oxygen pocket. */
  isNearOxygenSource(px: number, py: number): boolean {
    const T = this.tileSize;
    const rect = this.tileSearchRect(Math.floor(px / T), Math.floor(py / T), 2);
    const features = this.engine.featuresIn(rect);
    for (const f of features) {
      if (f.kind === 'thermal_vent' || f.kind === 'kelp_stalk') {
        if (Math.hypot(f.x - px, f.y - py) <= 20) return true;
      }
    }
    return false;
  }

  spawnSplash(x: number, y: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 120) this.particles.shift();
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 14 + Math.random() * 24;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.5 - 14,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.18,
        kind: 'splash',
        color: i % 2 === 0 ? '#d8f4ff' : '#7ecbf2',
      });
    }
    this.spawnRipple(x, y);
  }

  spawnRipple(x: number, y: number): void {
    if (this.particles.length >= 120) this.particles.shift();
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.65,
      kind: 'ripple',
      color: '#bfeaff',
    });
  }

  spawnBubble(x: number, y: number): void {
    if (this.particles.length >= 120) this.particles.shift();
    this.particles.push({
      x: x + (Math.random() - 0.5) * 6,
      y: y - 4,
      vx: (Math.random() - 0.5) * 8,
      vy: -16 - Math.random() * 10,
      life: 0,
      maxLife: 0.7 + Math.random() * 0.4,
      kind: 'bubble',
      color: '#d4f7ff',
    });
  }

  spawnHarvestBurst(x: number, y: number, type: SeaResourceType): void {
    const colors = SEA_RESOURCE_COLORS[type];
    for (let i = 0; i < 8; i++) {
      if (this.particles.length >= 120) this.particles.shift();
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 10 + Math.random() * 20;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.5 - 10,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        kind: 'shard',
        color: colors[i % colors.length],
      });
    }
  }

  update(view: WaterView, dt: number, playerX: number, playerY: number, playerInWater: boolean, underwater: boolean, time: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    const rect = this.renderer.viewToTileRect(view, 4);
    const spawns = this.engine.wildlifeIn(rect);
    this.wildlife.update(
      spawns,
      clampedDt,
      playerX,
      playerY,
      playerInWater,
      time,
      (wx, wy) => this.isWater(Math.floor(wx / this.tileSize), Math.floor(wy / this.tileSize)),
    );

    // Ambient underwater bubbles rising from seabed
    if (underwater && Math.random() < clampedDt * 8) {
      this.spawnBubble(
        view.x + Math.random() * view.width,
        view.y + Math.random() * view.height,
      );
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'splash' || p.kind === 'shard') {
        p.vy += 65 * clampedDt;
      }
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
    }
  }

  findNearestHarvestable(px: number, py: number, underwater: boolean, maxDist = 26): SeaResourceNode | null {
    const T = this.tileSize;
    const rect = this.tileSearchRect(Math.floor(px / T), Math.floor(py / T), 2);
    const nodes: SeaResourceNode[] = this.engine.resourcesIn(rect);
    return this.resources.findNearest(nodes, px, py, underwater, maxDist);
  }

  harvestNearest(px: number, py: number, underwater: boolean, maxDist = 26): SeaHarvestOutcome | null {
    const T = this.tileSize;
    const rect = this.tileSearchRect(Math.floor(px / T), Math.floor(py / T), 2);
    const nodes: SeaResourceNode[] = this.engine.resourcesIn(rect);
    const outcome = this.resources.harvestNearest(nodes, px, py, underwater, maxDist);
    if (outcome) {
      this.spawnHarvestBurst(outcome.node.x, outcome.node.y, outcome.node.type);
    }
    return outcome;
  }

  drawSurfaceTile(ctx: CanvasRenderingContext2D, tx: number, ty: number, time: number, season: Season): void {
    this.renderer.drawSurfaceTile(ctx, this.map, tx, ty, time, season);
  }

  drawUnderwaterGround(ctx: CanvasRenderingContext2D, view: WaterView, time: number): void {
    this.renderer.drawUnderwaterView(ctx, this.map, view, time);
  }

  getDepthItems(ctx: CanvasRenderingContext2D, view: WaterView, underwater: boolean, time: number): WaterDepthItem[] {
    const rect = this.renderer.viewToTileRect(view, 2);
    const nodes = this.engine.resourcesIn(rect);
    const resItems = this.resources.getDepthItems(ctx, nodes, underwater, time);
    const wildlifeItems = this.wildlife.getDepthItems(ctx, view, underwater, time);
    if (!underwater) {
      return [...resItems, ...wildlifeItems];
    }
    const featureItems = this.renderer.getUnderwaterDepthItems(ctx, view, time);
    return [...featureItems, ...resItems, ...wildlifeItems];
  }

  drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const progress = p.life / p.maxLife;
      const alpha = Math.max(0, 1 - progress);
      if (p.kind === 'ripple') {
        const radius = 3 + progress * 9;
        ctx.strokeStyle = `rgba(196, 238, 255, ${(alpha * 0.65).toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(Math.round(p.x), Math.round(p.y), radius, radius * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = p.color;
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * alpha;
      const size = p.kind === 'bubble' ? 2 : 1;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
      ctx.globalAlpha = prevAlpha;
    }
  }

  getActiveWildlifeCount(): number {
    return this.wildlife.getActiveActorCount();
  }
}
