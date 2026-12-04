import { describe, expect, it } from 'vitest';
import {
  MountainCache,
  collect3DMountains,
  drawFoothillTile,
  drawMountainGroundTile,
  generateMountainSprite,
} from '../../src/world/MountainSystem';
import { Terrain } from '../../src/world/Terrain';
import { TileMap } from '../../src/world/TileMap';
import { generateWorld, isMountainTerrain } from '../../src/world/WorldGenerator';

function createMockSurface(width: number, height: number) {
  let imageData = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  const ctx = {
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(new ArrayBuffer(w * h * 4)),
    }),
    putImageData: (img: { data: Uint8ClampedArray<ArrayBuffer> }) => {
      imageData = img.data;
    },
  };
  return {
    width,
    height,
    getContext: () => ctx,
    getImageData: () => imageData,
  } as unknown as HTMLCanvasElement & { getImageData: () => Uint8ClampedArray<ArrayBuffer> };
}

function createMockDrawCtx(): CanvasRenderingContext2D {
  return {
    fillStyle: '',
    fillRect() {},
    drawImage() {},
  } as unknown as CanvasRenderingContext2D;
}

describe('3D mountain system', () => {
  it('generates mountain ranges with foothills, mountain slopes, and smoothed alpine peaks', () => {
    const map = generateWorld(256, 256, 1337);
    const counts = new Map<Terrain, number>();
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const t = map.get(x, y);
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }

    expect(counts.get(Terrain.Foothills) ?? 0).toBeGreaterThan(200);
    expect(counts.get(Terrain.Mountain) ?? 0).toBeGreaterThan(100);
    expect(counts.get(Terrain.Peak) ?? 0).toBeGreaterThan(10);

    // Smoothing removes isolated 1-tile mountain spikes and crowns peaks inside massifs.
    for (let y = 1; y < 255; y++) {
      for (let x = 1; x < 255; x++) {
        const t = map.get(x, y);
        if (!isMountainTerrain(t)) continue;
        const neighbors =
          Number(isMountainTerrain(map.get(x - 1, y))) +
          Number(isMountainTerrain(map.get(x + 1, y))) +
          Number(isMountainTerrain(map.get(x, y - 1))) +
          Number(isMountainTerrain(map.get(x, y + 1)));
        expect(neighbors).toBeGreaterThanOrEqual(t === Terrain.Peak ? 3 : 1);
      }
    }
  });

  it('rasterizes crisp opaque 3D faceted mountain sprites for snow peaks and alpine massifs', () => {
    for (const kind of ['peak', 'massif'] as const) {
      for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
        const sprite = generateMountainSprite(kind, 3, season, createMockSurface);
        expect(sprite.width).toBeGreaterThan(60);
        expect(sprite.height).toBeGreaterThan(35);
        expect(sprite.anchorX).toBeGreaterThan(0);
        expect(sprite.anchorY).toBeGreaterThan(0);

        const data = (sprite.image as unknown as { getImageData: () => Uint8ClampedArray }).getImageData();
        let opaquePixels = 0;
        for (let i = 3; i < data.length; i += 4) {
          const alpha = data[i];
          expect(alpha === 0 || alpha === 255).toBe(true);
          if (alpha === 255) opaquePixels++;
        }
        expect(opaquePixels).toBeGreaterThan(900);
      }
    }
  });

  it('renders 3D foothill meadow slopes, ground footprints, and depth-sorted 3D mountain entities', () => {
    const originalOffscreen = globalThis.OffscreenCanvas;
    (globalThis as unknown as { OffscreenCanvas: unknown }).OffscreenCanvas = class {
      width: number;
      height: number;
      constructor(w: number, h: number) {
        this.width = w;
        this.height = h;
      }
      getContext() {
        return {
          createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
          putImageData() {},
        };
      }
    };

    try {
      const map = new TileMap(12, 12, Terrain.Foothills);
      map.set(4, 4, Terrain.Mountain);
      map.set(5, 4, Terrain.Peak);
      map.set(6, 4, Terrain.Mountain);
      map.set(5, 5, Terrain.Mountain);

      const ctx = createMockDrawCtx();
      const cache = new MountainCache();
      drawFoothillTile(ctx, 2, 2, 1337, 'summer');
      drawFoothillTile(ctx, 2, 2, 1337, 'winter');
      drawMountainGroundTile(ctx, map, 5, 4, 'summer');
      drawMountainGroundTile(ctx, map, 5, 4, 'winter');

      const entities = collect3DMountains(ctx, map, cache, 0, 0, 11, 11, 1337, 'summer', 2.4);
      expect(entities.length).toBeGreaterThan(0);
      for (const entity of entities) {
        expect(() => entity.draw()).not.toThrow();
      }
    } finally {
      (globalThis as unknown as { OffscreenCanvas: unknown }).OffscreenCanvas = originalOffscreen;
    }
  });
});
