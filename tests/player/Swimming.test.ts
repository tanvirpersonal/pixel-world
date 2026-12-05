import { describe, expect, it } from 'vitest';
import { Player } from '../../src/player/Player';
import { MAX_OXYGEN } from '../../src/player/Swimming';
import { Terrain } from '../../src/world/Terrain';
import { TileMap } from '../../src/world/TileMap';
import { WaterLayer } from '../../src/world/WaterLayer';

function createPixelGridCtx() {
  const pixels = new Set<string>();
  let currentColor = '';
  const ctx = {
    set fillStyle(v: string) {
      currentColor = v;
    },
    get fillStyle() {
      return currentColor;
    },
    fillRect(rx: number, ry: number, rw: number, rh: number) {
      if (currentColor.startsWith('rgba(')) return;
      for (let py = ry; py < ry + rh; py++) {
        for (let px = rx; px < rx + rw; px++) {
          pixels.add(`${px},${py}`);
        }
      }
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, pixels };
}

function countComponents(pixels: Set<string>): number {
  const visited = new Set<string>();
  let components = 0;
  for (const key of pixels) {
    if (visited.has(key)) continue;
    components++;
    const stack = [key];
    visited.add(key);
    while (stack.length > 0) {
      const curr = stack.pop()!;
      const [cx, cy] = curr.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const next = `${cx + dx},${cy + dy}`;
          if (pixels.has(next) && !visited.has(next)) {
            visited.add(next);
            stack.push(next);
          }
        }
      }
    }
  }
  return components;
}

describe('Swimming, diving, and underwater biome traversal', () => {
  it('allows walking into the sea to swim on the surface, dive underwater, and surface again', () => {
    const map = new TileMap(24, 24, Terrain.Sand);
    for (let y = 0; y < 24; y++) {
      for (let x = 6; x < 24; x++) {
        map.set(x, y, x >= 10 ? Terrain.DeepWater : Terrain.Water);
      }
    }
    const water = new WaterLayer(map, 1337, 16);
    const p = new Player(5.5 * 16, 12 * 16);

    expect(p.waterMode).toBe('none');

    // Walk east into the sea
    for (let i = 0; i < 12; i++) {
      p.update(map, [1, 0], false, 0.05, undefined, Math.random, false, water, false);
    }
    expect(p.waterMode).toBe('surface');
    expect(p.inWater).toBe(true);
    expect(p.box.x).toBeGreaterThan(6 * 16);

    // Dive into the underwater biome
    p.update(map, [0, 0], false, 0.05, undefined, Math.random, false, water, true);
    expect(p.waterMode).toBe('underwater');
    expect(p.underwater).toBe(true);

    // Drain oxygen while submerged
    const beforeO2 = p.oxygen;
    for (let i = 0; i < 20; i++) {
      p.update(map, [1, 0], false, 0.05, undefined, Math.random, false, water, false);
    }
    expect(p.oxygen).toBeLessThan(beforeO2);

    // Surface via dive toggle
    p.update(map, [0, 0], false, 0.05, undefined, Math.random, false, water, true);
    expect(p.waterMode).toBe('surface');
  });

  it('auto-surfaces safely when oxygen runs out and keeps underwater player inside sea tiles', () => {
    const map = new TileMap(16, 16, Terrain.DeepWater);
    for (let y = 0; y < 16; y++) map.set(0, y, Terrain.Sand);
    const water = new WaterLayer(map, 55, 16);
    const p = new Player(1.3 * 16, 8 * 16);

    // Enter water then dive near shoreline
    p.update(map, [0, 0], false, 0.05, undefined, Math.random, false, water, false);
    p.update(map, [0, 0], false, 0.05, undefined, Math.random, false, water, true);
    expect(p.waterMode).toBe('underwater');

    // Trying to swim straight west onto land while underwater is blocked by submerged cliff wall
    for (let i = 0; i < 15; i++) {
      p.update(map, [-1, 0], false, 0.05, undefined, Math.random, false, water, false);
    }
    expect(p.box.x - p.box.halfW).toBeGreaterThanOrEqual(16);

    // Deplete remaining oxygen to trigger automatic surfacing
    p.oxygen = 0.1;
    p.update(map, [0, 0], false, 0.05, undefined, Math.random, false, water, false);
    expect(p.autoSurfacedOutOfBreath).toBe(true);
    expect(p.waterMode).toBe('surface');

    // Oxygen recovers on the surface
    const lowO2 = p.oxygen;
    p.update(map, [0, 0], false, 0.05, undefined, Math.random, false, water, false);
    expect(p.oxygen).toBeGreaterThan(lowO2);
    expect(p.oxygen).toBeLessThanOrEqual(MAX_OXYGEN);
  });

  it('renders connected surface swimming and underwater diving sprites in all 4 directions', () => {
    const p = new Player(80, 80);
    p.oxygen = 65;

    for (const mode of ['surface', 'underwater'] as const) {
      p.waterMode = mode;
      for (const facing of ['down', 'up', 'left', 'right'] as const) {
        p.facing = facing;
        for (const t of [0.05, 0.25]) {
          p.swimTime = t;
          const { ctx, pixels } = createPixelGridCtx();
          p.draw(ctx);
          const bodyPixels = new Set(
            [...pixels].filter((k) => Number(k.split(',')[1]) > Math.round(p.box.y) - 21),
          );
          expect(bodyPixels.size).toBeGreaterThan(45);
          expect(countComponents(bodyPixels), `${mode}/${facing}/t=${t} had detached pixels`).toBe(1);
        }
      }
    }
  });
});
