import type { Season } from '../../../pixel-trees/src/index.js';
import { Terrain } from '../../world/Terrain';
import type { TileMap } from '../../world/TileMap';
import { hash2 } from '../../world/WorldGenerator';
import { isWaterTerrain, type WaterEngine } from './WaterEngine';
import {
  UnderwaterBiome,
  type WaterDepthItem,
  type WaterFeature,
  type WaterRect,
  type WaterView,
} from './WaterTypes';

type RGB = readonly [number, number, number];

const CORAL_PALETTES: readonly (readonly [string, string, string])[] = [
  ['#a83254', '#e05375', '#ff9ab0'],
  ['#b85426', '#eb7a3d', '#ffb878'],
  ['#6a3ca8', '#9863de', '#cfa8ff'],
  ['#1f7a7a', '#35b5ab', '#8af0e4'],
];

function mixColor(a: RGB, b: RGB, t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

export class WaterRenderer {
  constructor(private readonly engine: WaterEngine) {}

  viewToTileRect(view: WaterView, padTiles = 2): WaterRect {
    const T = this.engine.tileSize;
    const minTx = Math.floor(view.x / T) - padTiles;
    const minTy = Math.floor(view.y / T) - padTiles;
    const maxTx = Math.ceil((view.x + view.width) / T) + padTiles;
    const maxTy = Math.ceil((view.y + view.height) / T) + padTiles;
    if (this.engine.infinite) {
      return { minTx, minTy, maxTx, maxTy };
    }
    return {
      minTx: Math.max(0, minTx),
      minTy: Math.max(0, minTy),
      maxTx: Math.min(this.engine.widthTiles - 1, maxTx),
      maxTy: Math.min(this.engine.heightTiles - 1, maxTy),
    };
  }

  /** Animated pixel-art surface water tile with shoreline foam, reef hints, and wave crests. */
  drawSurfaceTile(
    ctx: CanvasRenderingContext2D,
    map: TileMap,
    tx: number,
    ty: number,
    time: number,
    season: Season,
  ): void {
    const T = this.engine.tileSize;
    const px = tx * T;
    const py = ty * T;
    const tile = this.engine.tileAt(tx, ty);
    if (!tile.isWater) return;

    const palette = this.engine.surfaceTint(season);
    const isDeep = tile.isDeep;

    // Subtle reef turquoise tint in shallow coral lagoons
    if (!isDeep && tile.underwaterBiome === UnderwaterBiome.CoralReef) {
      ctx.fillStyle = season === 'winter' ? '#3a84ad' : '#2c93c4';
    } else {
      ctx.fillStyle = isDeep ? palette.deep : palette.shallow;
    }
    ctx.fillRect(px, py, T + 0.5, T + 0.5);

    // Faint submerged silhouette hints through clear shallow water
    if (!isDeep && tile.underwaterBiome === UnderwaterBiome.CoralReef && hash2(tx, ty, 31) > 0.65) {
      ctx.fillStyle = 'rgba(26, 98, 128, 0.45)';
      ctx.fillRect(px + 4, py + 6, 5, 4);
    } else if (!isDeep && tile.underwaterBiome === UnderwaterBiome.KelpForest && hash2(tx, ty, 47) > 0.6) {
      ctx.fillStyle = 'rgba(22, 92, 96, 0.45)';
      ctx.fillRect(px + 6, py + 4, 3, 7);
    }

    // Animated drifting wave highlight & secondary shimmer
    const phase = hash2(tx, ty, 7) * 10;
    const drift = Math.floor((time * 4.2 + phase + tile.currentX * 2) % 11);
    const row = 2 + Math.floor(hash2(tx, ty, 8) * 10);
    ctx.fillStyle = isDeep ? '#2a62a3' : '#6bb2e0';
    ctx.fillRect(px + drift, py + row, 5, 1);

    if (hash2(tx, ty, 19) > 0.58) {
      const shimmerX = Math.floor((time * 6 + phase * 3) % 13);
      ctx.fillStyle = isDeep ? '#3a78bd' : '#8ed0f2';
      ctx.fillRect(px + shimmerX, py + ((row + 6) % 13) + 1, 2, 1);
    }

    // Crisp lapping shoreline foam along land edges
    if (!isDeep) {
      const wavePulse = Math.sin(time * 3.1 + tx * 0.7 + ty * 0.5) > 0 ? 2 : 1;
      ctx.fillStyle = palette.foam;
      const isLand = (nx: number, ny: number) => !isWaterTerrain(map.get(nx, ny));
      if (isLand(tx, ty - 1)) ctx.fillRect(px, py, T, wavePulse);
      if (isLand(tx, ty + 1)) ctx.fillRect(px, py + T - wavePulse, T, wavePulse);
      if (isLand(tx - 1, ty)) ctx.fillRect(px, py, wavePulse, T);
      if (isLand(tx + 1, ty)) ctx.fillRect(px + T - wavePulse, py, wavePulse, T);
    }
  }

  /** Renders the ocean floor, caustic light grid, and submerged coastal cliffs for Underwater Biome mode. */
  drawUnderwaterView(ctx: CanvasRenderingContext2D, map: TileMap, view: WaterView, time: number): void {
    const T = this.engine.tileSize;
    const rect = this.viewToTileRect(view, 1);

    for (let ty = rect.minTy; ty <= rect.maxTy; ty++) {
      for (let tx = rect.minTx; tx <= rect.maxTx; tx++) {
        const px = tx * T;
        const py = ty * T;
        const t = map.get(tx, ty);

        if (!isWaterTerrain(t)) {
          // Above-surface land becomes dark submerged shoreline cliff wall
          ctx.fillStyle = t === Terrain.Sand ? '#28364a' : '#131d2e';
          ctx.fillRect(px, py, T + 0.5, T + 0.5);
          // Highlight rim where land wall drops into the sea
          ctx.fillStyle = '#3c5c7a';
          if (isWaterTerrain(map.get(tx, ty + 1))) ctx.fillRect(px, py + T - 3, T, 3);
          if (isWaterTerrain(map.get(tx, ty - 1))) ctx.fillRect(px, py, T, 2);
          if (isWaterTerrain(map.get(tx + 1, ty))) ctx.fillRect(px + T - 2, py, 2, T);
          if (isWaterTerrain(map.get(tx - 1, ty))) ctx.fillRect(px, py, 2, T);
          continue;
        }

        const tile = this.engine.tileAt(tx, ty);
        this.drawSeabedTile(ctx, tx, ty, px, py, tile.underwaterBiome, tile.depthMeters, time);
      }
    }
  }

  private drawSeabedTile(
    ctx: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    px: number,
    py: number,
    biome: UnderwaterBiome,
    depthMeters: number,
    time: number,
  ): void {
    const T = this.engine.tileSize;
    const depthFactor = Math.min(1, Math.max(0, (depthMeters - 2) / 40));
    const variant = hash2(tx, ty, this.engine.seed + 55);

    switch (biome) {
      case UnderwaterBiome.CoralReef:
        ctx.fillStyle = mixColor([48, 128, 146], [28, 86, 118], depthFactor);
        break;
      case UnderwaterBiome.KelpForest:
        ctx.fillStyle = mixColor([34, 108, 108], [18, 66, 78], depthFactor);
        break;
      case UnderwaterBiome.SunkenRuins:
        ctx.fillStyle = mixColor([54, 92, 114], [30, 56, 82], depthFactor);
        break;
      case UnderwaterBiome.DeepTrench:
        ctx.fillStyle = mixColor([18, 34, 68], [10, 18, 42], depthFactor);
        break;
      case UnderwaterBiome.SandySeabed:
      default:
        ctx.fillStyle = mixColor([64, 134, 142], [32, 82, 110], depthFactor);
        break;
    }
    ctx.fillRect(px, py, T + 0.5, T + 0.5);

    // Seabed surface texture: sand ripples, ruin flagstones, or trench fissures
    if (biome === UnderwaterBiome.SunkenRuins) {
      ctx.fillStyle = 'rgba(26, 46, 68, 0.55)';
      ctx.fillRect(px, py, T, 1);
      ctx.fillRect(px, py, 1, T);
      if (variant > 0.45) {
        ctx.fillStyle = 'rgba(116, 168, 184, 0.28)';
        ctx.fillRect(px + 2, py + 2, 6, 5);
        ctx.fillRect(px + 9, py + 8, 5, 6);
      }
    } else if (biome === UnderwaterBiome.DeepTrench) {
      if (variant > 0.72) {
        const glow = 0.25 + 0.2 * Math.sin(time * 2.6 + tx + ty);
        ctx.fillStyle = `rgba(64, 232, 224, ${glow.toFixed(2)})`;
        ctx.fillRect(px + 3, py + 7, 9, 1);
        ctx.fillRect(px + 6, py + 5, 2, 4);
      } else {
        ctx.fillStyle = 'rgba(8, 12, 28, 0.45)';
        ctx.fillRect(px + 2, py + 4, 5, 2);
      }
    } else {
      // Sandy ripple bars across seabed
      const rippleY = 3 + Math.floor(variant * 9);
      ctx.fillStyle =
        biome === UnderwaterBiome.KelpForest
          ? 'rgba(72, 166, 132, 0.24)'
          : 'rgba(134, 206, 202, 0.24)';
      ctx.fillRect(px + 2, py + rippleY, 9, 1);
      ctx.fillRect(px + 5, py + ((rippleY + 6) % 14), 7, 1);
    }

    // Animated sunlit water caustics shimmering across the seabed (fades in abyssal trench)
    const causticStrength = Math.max(0.05, 0.24 * (1 - depthFactor * 0.85));
    const wave = Math.sin(time * 2.2 + tx * 0.85 + Math.cos(time * 1.4 + ty * 0.75));
    if (wave > 0.35) {
      ctx.fillStyle = `rgba(176, 244, 255, ${causticStrength.toFixed(2)})`;
      const cx = px + Math.floor(((wave + 1) * 4) % 10);
      const cy = py + Math.floor((hash2(tx, ty, 303) * 10) % 11);
      ctx.fillRect(cx, cy, 5, 1);
      ctx.fillRect(cx + 1, cy + 1, 2, 1);
    }
  }

  /** Depth-sorted pixel-art underwater flora, coral formations, sunken ruins, and thermal vents. */
  getUnderwaterDepthItems(ctx: CanvasRenderingContext2D, view: WaterView, time: number): WaterDepthItem[] {
    const rect = this.viewToTileRect(view, 2);
    const features = this.engine.featuresIn(rect);
    const items: WaterDepthItem[] = [];

    for (const f of features) {
      items.push({
        y: f.y + 2,
        draw: () => drawUnderwaterFeature(ctx, f, time),
      });
    }
    return items;
  }
}

function drawUnderwaterFeature(ctx: CanvasRenderingContext2D, f: WaterFeature, time: number): void {
  const x = Math.round(f.x);
  const y = Math.round(f.y);
  const px = (ox: number, oy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + ox, y + oy, w, h);
  };

  // Soft seabed shadow
  px(-4, 1, 8, 2, 'rgba(6, 16, 32, 0.32)');

  switch (f.kind) {
    case 'kelp_stalk': {
      const height = 12 + (f.variant % 3) * 4;
      const swayBase = Math.sin(time * 2.4 + f.colorSeed);
      for (let i = 0; i < height; i += 2) {
        const ratio = i / height;
        const sway = Math.round(swayBase * ratio * 2.5);
        const shade = ratio > 0.65 ? '#5fd487' : ratio > 0.3 ? '#34a369' : '#1e6e4e';
        px(-1 + sway, -i - 2, 2, 2, shade);
        if (i % 4 === 0) {
          const leafSide = (i / 4) % 2 === 0 ? -2 : 1;
          px(leafSide + sway, -i - 2, 2, 1, '#7cf09e');
        }
      }
      break;
    }
    case 'coral_branch': {
      const [dark, base, light] = CORAL_PALETTES[f.colorSeed % CORAL_PALETTES.length];
      px(-1, -4, 2, 5, dark);
      px(-4, -8, 2, 5, base);
      px(2, -9, 2, 6, base);
      px(-2, -6, 4, 2, dark);
      px(-4, -10, 2, 2, light);
      px(2, -11, 2, 2, light);
      px(0, -10, 1, 5, light);
      break;
    }
    case 'coral_brain': {
      const [dark, base, light] = CORAL_PALETTES[(f.colorSeed + 1) % CORAL_PALETTES.length];
      px(-5, -4, 10, 5, dark);
      px(-4, -6, 8, 6, base);
      px(-3, -5, 2, 1, light);
      px(1, -4, 2, 1, light);
      px(-1, -2, 3, 1, light);
      break;
    }
    case 'anemone': {
      const pulse = Math.round(Math.sin(time * 3.5 + f.colorSeed));
      px(-3, -2, 6, 3, '#6e2d6e');
      px(-4, -5 + pulse, 1, 3, '#ff77c8');
      px(-2, -6 - pulse, 1, 4, '#ffa6df');
      px(0, -6 + pulse, 1, 4, '#ff77c8');
      px(2, -5 - pulse, 1, 3, '#ffa6df');
      px(3, -4 + pulse, 1, 2, '#ff77c8');
      break;
    }
    case 'seagrass': {
      const sway = Math.round(Math.sin(time * 2.8 + f.colorSeed) * 1.2);
      px(-3 + sway, -5, 1, 5, '#3b9c6e');
      px(0 + sway, -6, 1, 6, '#57c986');
      px(2 + sway, -4, 1, 4, '#3b9c6e');
      break;
    }
    case 'sea_rock': {
      px(-5, -3, 10, 4, '#243547');
      px(-4, -5, 8, 4, '#3a5169');
      px(-3, -5, 4, 2, '#5a7896');
      break;
    }
    case 'ruin_pillar': {
      px(-4, -12, 8, 13, '#334d63');
      px(-3, -12, 6, 12, '#4e6f8a');
      px(-5, -13, 10, 2, '#6c91ab');
      px(-5, -1, 10, 2, '#283d4f');
      // Moss & glowing rune glyph
      px(-3, -10, 2, 3, '#46a878');
      if (Math.sin(time * 2.2 + f.colorSeed) > 0) {
        px(0, -7, 2, 2, '#6df7ec');
      }
      break;
    }
    case 'thermal_vent': {
      px(-5, -4, 10, 5, '#192233');
      px(-4, -7, 8, 5, '#29354d');
      px(-2, -8, 4, 2, '#101624');
      // Glowing cyan-orange vent core + rising bubble
      const glow = Math.sin(time * 4 + f.colorSeed) > 0 ? '#68f7f0' : '#3ac4cc';
      px(-1, -8, 2, 1, glow);
      const bubbleY = -10 - Math.floor((time * 12 + f.colorSeed) % 14);
      px(((f.colorSeed % 3) - 1), bubbleY, 2, 2, 'rgba(196, 248, 255, 0.8)');
      break;
    }
  }
}
