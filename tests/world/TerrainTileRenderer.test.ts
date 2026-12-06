import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/world/Terrain';
import { TerrainTileRenderer } from '../../src/world/TerrainTileRenderer';
import { TileMap } from '../../src/world/TileMap';
import { generateWorld } from '../../src/world/WorldGenerator';

function createMockSurfaceFactory() {
  const created: Array<{ data: Uint8ClampedArray<ArrayBuffer> }> = [];
  const factory = (width: number, height: number) => {
    const surface = {
      width,
      height,
      data: new Uint8ClampedArray(new ArrayBuffer(width * height * 4)),
      getContext() {
        return {
          createImageData: (w: number, h: number) => ({
            width: w,
            height: h,
            data: new Uint8ClampedArray(new ArrayBuffer(w * h * 4)),
          }),
          putImageData: (img: { data: Uint8ClampedArray<ArrayBuffer> }) => {
            surface.data = img.data;
          },
        };
      },
    };
    created.push(surface);
    return surface as unknown as HTMLCanvasElement;
  };
  return { factory, created };
}

function createDrawCtx() {
  const drawnImages: Array<{ img: { data: Uint8ClampedArray<ArrayBuffer> }; x: number; y: number }> = [];
  const ctx = {
    fillStyle: '',
    fillRect() {},
    drawImage(img: { data: Uint8ClampedArray<ArrayBuffer> }, x: number, y: number) {
      drawnImages.push({ img, x, y });
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, drawnImages };
}

describe('TerrainTileRenderer soil & ground textures', () => {
  it('renders multi-tone pixel-art soil and turf variations across grass, forest biomes, and sand', () => {
    const { factory, created } = createMockSurfaceFactory();
    const renderer = new TerrainTileRenderer(factory);
    const { ctx, drawnImages } = createDrawCtx();

    const map = generateWorld(48, 48, 1337);
    const biomes = ['temperate', 'conifer', 'autumnwood', 'blossom', 'riverside'] as const;

    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
      for (let y = 0; y < 24; y++) {
        for (let x = 0; x < 24; x++) {
          const t = map.get(x, y);
          if (t === Terrain.Mountain || t === Terrain.Peak || t === Terrain.Foothills) continue;
          renderer.drawTile(ctx, map, x, y, 1337, 1.2, season, biomes[(x + y) % biomes.length]);
        }
      }
    }

    expect(drawnImages.length).toBeGreaterThan(200);
    expect(created.length).toBeGreaterThan(10);

    // Every generated tile surface must be fully opaque 16x16 with multi-tone pixel variation.
    let multiToneCount = 0;
    let nonOpaquePixels = 0;
    for (const surf of created) {
      if (surf.data.length !== 16 * 16 * 4) expect(surf.data.length).toBe(16 * 16 * 4);
      const uniqueColors = new Set<number>();
      for (let i = 0; i < surf.data.length; i += 4) {
        if (surf.data[i + 3] !== 255) nonOpaquePixels++;
        uniqueColors.add((surf.data[i] << 16) | (surf.data[i + 1] << 8) | surf.data[i + 2]);
      }
      if (uniqueColors.size >= 4) multiToneCount++;
    }
    expect(nonOpaquePixels).toBe(0);
    expect(multiToneCount).toBe(created.length);
  });

  it('produces exposed warm earth soil clods and wet shoreline sand transitions', () => {
    const { factory } = createMockSurfaceFactory();
    const renderer = new TerrainTileRenderer(factory);
    const { ctx, drawnImages } = createDrawCtx();

    const map = new TileMap(16, 16, Terrain.Grass);
    for (let y = 4; y < 12; y++) {
      for (let x = 4; x < 12; x++) {
        map.set(x, y, Terrain.Forest);
      }
    }
    map.set(2, 2, Terrain.Water);
    map.set(3, 2, Terrain.Sand);

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        renderer.drawTile(ctx, map, x, y, 1337, 0.5, 'summer', 'conifer');
      }
    }

    // Verify warm soil tones (R > G > B) appear inside drawn ground tiles
    let soilPixels = 0;
    for (const { img } of drawnImages) {
      for (let i = 0; i < img.data.length; i += 4) {
        const r = img.data[i];
        const g = img.data[i + 1];
        const b = img.data[i + 2];
        if (r > g + 15 && g > b + 8) soilPixels++;
      }
    }
    expect(soilPixels).toBeGreaterThan(500);
  });
});
