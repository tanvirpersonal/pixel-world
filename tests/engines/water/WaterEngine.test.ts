import { describe, expect, it } from 'vitest';
import { UnderwaterBiome, WaterEngine, WaterRenderer } from '../../../src/engines/water';
import { Terrain } from '../../../src/world/Terrain';
import { TileMap } from '../../../src/world/TileMap';
import { WaterLayer } from '../../../src/world/WaterLayer';
import { generateWorld } from '../../../src/world/WorldGenerator';

function createMockCtx() {
  let fillCount = 0;
  const ctx = {
    fillStyle: '',
    globalAlpha: 1,
    fillRect() {
      fillCount++;
    },
    strokeStyle: '',
    lineWidth: 1,
    beginPath() {},
    ellipse() {},
    stroke() {},
  } as unknown as CanvasRenderingContext2D;
  return { ctx, getFillCount: () => fillCount };
}

describe('WaterEngine & WaterLayer', () => {
  it('deterministically computes water depth, shore distances, currents, and underwater biomes', () => {
    const map = generateWorld(128, 128, 1337);
    const engineA = WaterEngine.create(map, { seed: 1337, tileSize: 16 });
    const engineB = WaterEngine.create(map, { seed: 1337, tileSize: 16 });

    const seenBiomes = new Set<UnderwaterBiome>();
    let waterTiles = 0;
    let shallowMaxDepth = 0;
    let deepMaxDepth = 0;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const a = engineA.tileAt(x, y);
        const b = engineB.tileAt(x, y);
        expect(a).toEqual(b);

        if (a.isWater) {
          waterTiles++;
          seenBiomes.add(a.underwaterBiome);
          expect(a.depthMeters).toBeGreaterThanOrEqual(1);
          expect(a.shoreDist).toBeGreaterThanOrEqual(1);
          if (a.isDeep) deepMaxDepth = Math.max(deepMaxDepth, a.depthMeters);
          else shallowMaxDepth = Math.max(shallowMaxDepth, a.depthMeters);
        } else {
          expect(a.depthMeters).toBe(0);
          expect(a.shoreDist).toBe(0);
        }
      }
    }

    expect(waterTiles).toBeGreaterThan(500);
    expect(deepMaxDepth).toBeGreaterThan(shallowMaxDepth);
    expect(seenBiomes.size).toBeGreaterThanOrEqual(3);
  });

  it('generates underwater flora, sea resources, and marine wildlife inside water regions', () => {
    const map = new TileMap(48, 48, Terrain.DeepWater);
    for (let x = 0; x < 48; x++) {
      map.set(x, 0, Terrain.Sand);
      map.set(x, 1, Terrain.Water);
    }

    const engine = WaterEngine.create(map, { seed: 42, tileSize: 16 });
    const rect = { minTx: 0, minTy: 0, maxTx: 47, maxTy: 47 };
    const features = engine.featuresIn(rect);
    const resources = engine.resourcesIn(rect);
    const wildlife = engine.wildlifeIn(rect);

    expect(features.length).toBeGreaterThan(20);
    expect(resources.length).toBeGreaterThan(10);
    expect(wildlife.length).toBeGreaterThan(5);

    for (const r of resources) {
      expect(engine.isWaterAt(r.tx, r.ty)).toBe(true);
    }
  });

  it('renders both surface sea tiles and the underwater biome without errors', () => {
    const map = new TileMap(32, 32, Terrain.Water);
    for (let y = 10; y < 22; y++) {
      for (let x = 10; x < 22; x++) {
        map.set(x, y, Terrain.DeepWater);
      }
    }
    map.set(2, 2, Terrain.Sand);

    const engine = WaterEngine.create(map, { seed: 99, tileSize: 16 });
    const renderer = new WaterRenderer(engine);
    const { ctx, getFillCount } = createMockCtx();

    renderer.drawSurfaceTile(ctx, map, 12, 12, 1.5, 'summer');
    expect(getFillCount()).toBeGreaterThan(0);

    const beforeUnderwater = getFillCount();
    const view = { x: 0, y: 0, width: 320, height: 320 };
    renderer.drawUnderwaterView(ctx, map, view, 2.0);
    const depthItems = renderer.getUnderwaterDepthItems(ctx, view, 2.0);
    for (const item of depthItems) item.draw();

    expect(getFillCount()).toBeGreaterThan(beforeUnderwater + 100);
  });

  it('supports harvesting sea resources and tracking active marine wildlife in WaterLayer', () => {
    const map = new TileMap(32, 32, Terrain.DeepWater);
    const layer = new WaterLayer(map, 1337, 16);
    const nodes = layer.engine.resourcesIn({ minTx: 0, minTy: 0, maxTx: 31, maxTy: 31 });
    expect(nodes.length).toBeGreaterThan(0);

    const target = nodes[0];
    const outcome = layer.harvestNearest(target.x, target.y, true, 26);
    expect(outcome).not.toBeNull();
    expect(outcome?.node.id).toBe(target.id);
    expect(outcome?.gained).toBeGreaterThan(0);

    // Depleted node cannot be harvested twice
    const secondTry = layer.harvestNearest(target.x, target.y, true, 4);
    expect(secondTry?.node.id).not.toBe(target.id);

    layer.update({ x: 0, y: 0, width: 512, height: 512 }, 0.05, 256, 256, true, true, 1.0);
    expect(layer.getActiveWildlifeCount()).toBeGreaterThan(0);
  });
});
