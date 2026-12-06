import { describe, expect, it } from 'vitest';
import { getPalette } from '../../src/world/GroundPalette';
import { Terrain } from '../../src/world/Terrain';
import { TerrainTileRenderer } from '../../src/world/TerrainTileRenderer';
import { TileMap } from '../../src/world/TileMap';

type Px = Uint8ClampedArray<ArrayBuffer>;

/** A renderer whose tile sprites can be read back as raw RGBA, keyed by the tile they were drawn at. */
function harness(seed = 1337) {
  const surfaces: Array<{ data: Px }> = [];
  const factory = () => {
    const surface = {
      data: new Uint8ClampedArray(16 * 16 * 4),
      getContext() {
        return {
          createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: (img: { data: Px }) => {
            surface.data = img.data;
          },
        };
      },
    };
    surfaces.push(surface);
    return surface as unknown as HTMLCanvasElement;
  };
  const renderer = new TerrainTileRenderer(factory);
  const drawn = new Map<string, Px>();
  let current = '';
  const ctx = {
    fillStyle: '',
    fillRect() {},
    drawImage(img: { data: Px }) {
      drawn.set(current, img.data);
    },
  } as unknown as CanvasRenderingContext2D;
  return {
    tile(map: TileMap, x: number, y: number, biome: 'temperate' | 'riverside' = 'temperate', biomeAt?: (x: number, y: number) => 'temperate' | 'riverside') {
      current = `${x},${y}`;
      renderer.drawTile(ctx, map, x, y, seed, 0, 'summer', biome, biomeAt);
      return drawn.get(current)!;
    },
  };
}

const colorAt = (d: Px, x: number, y: number): [number, number, number] => {
  const o = (y * 16 + x) * 4;
  return [d[o], d[o + 1], d[o + 2]];
};

describe('ground textures are driven by world position', () => {
  it('draws the same pixels for a tile regardless of draw order or renderer instance', () => {
    const map = new TileMap(24, 24, Terrain.Grass);
    const a = harness();
    const first = [a.tile(map, 5, 5), a.tile(map, 6, 5), a.tile(map, 7, 5)].map((d) => Array.from(d));
    const b = harness();
    const second = [b.tile(map, 7, 5), b.tile(map, 5, 5), b.tile(map, 6, 5)];
    expect(Array.from(second[1])).toEqual(first[0]);
    expect(Array.from(second[2])).toEqual(first[1]);
    expect(Array.from(second[0])).toEqual(first[2]);
  });

  it('does not stamp identical copies of the same tile across a meadow', () => {
    const map = new TileMap(32, 32, Terrain.Grass);
    const h = harness();
    const seen = new Set<string>();
    for (let x = 4; x < 20; x++) seen.add(Array.from(h.tile(map, x, 8)).join(','));
    expect(seen.size).toBe(16);
  });

  it('dithers neighbouring forest biomes into each other instead of a straight seam', () => {
    const map = new TileMap(24, 24, Terrain.Forest);
    const biomeAt = (x: number) => (x < 12 ? 'temperate' : 'riverside') as 'temperate' | 'riverside';
    const h = harness();
    const riverTurf = new Set(
      ['turfLit', 'turfBase', 'turfMid', 'turfShadow'].map((k) => getPalette(Terrain.Forest, 'summer', 'riverside')[k as 'turfLit'].join(',')),
    );
    const temperateTurf = new Set(
      ['turfLit', 'turfBase', 'turfMid', 'turfShadow'].map((k) => getPalette(Terrain.Forest, 'summer', 'temperate')[k as 'turfLit'].join(',')),
    );
    const countForeign = (d: Px) => {
      let n = 0;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const c = colorAt(d, x, y).join(',');
        if (riverTurf.has(c) && !temperateTurf.has(c)) n++;
      }
      return n;
    };
    const withBlend = h.tile(map, 11, 10, 'temperate', biomeAt);
    const withoutBlend = harness().tile(map, 11, 10, 'temperate');
    const interior = harness().tile(map, 5, 10, 'temperate', biomeAt);
    expect(countForeign(withBlend)).toBeGreaterThan(5);
    expect(countForeign(withoutBlend)).toBe(0);
    expect(countForeign(interior)).toBe(0);
  });

  it('rounds the shoreline of sand that touches water only at a diagonal', () => {
    const map = new TileMap(16, 16, Terrain.Sand);
    map.set(4, 4, Terrain.Water);
    const h = harness();
    const wetDark: [number, number, number] = [126, 104, 64];
    expect(colorAt(h.tile(map, 5, 5), 0, 0)).toEqual(wetDark);
    expect(colorAt(h.tile(map, 9, 9), 0, 0)).not.toEqual(wetDark);
  });

  it('stays independent of draw order for large random seeds (no cache collisions)', () => {
    const seed = 2_100_000_000;
    const map = new TileMap(64, 64, Terrain.Forest);
    const busy = harness(seed);
    for (let y = 0; y < 64; y++) for (let x = 20; x < 40; x++) busy.tile(map, x, y);
    let differing = 0;
    for (let y = 8; y < 56; y += 3) {
      const alone = harness(seed).tile(map, 30, y);
      if (Array.from(busy.tile(map, 30, y)).join() !== Array.from(alone).join()) differing++;
    }
    expect(differing).toBe(0);
  });
});
