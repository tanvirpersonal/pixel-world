import { describe, expect, it } from 'vitest';
import { MountainEngine, paintChunkPixels } from '../../src/engines/mountain';
import { MOUNTAIN_REGION_TILES } from '../../src/engines/mountain/MountainInfinite';
import { createZoneModel } from '../../src/engines/mountain/MountainZones';
import { WaterEngine, isWaterTerrain } from '../../src/engines/water';
import { spawnGroupsInRect } from '../../src/mobs/MobSpawner';
import { MountainLayer } from '../../src/world/MountainLayer';
import { Terrain } from '../../src/world/Terrain';
import { CHUNK_TILES, TileMap } from '../../src/world/TileMap';
import { createInfiniteWorld, findSpawn } from '../../src/world/WorldGenerator';

describe('Infinite Minecraft-style Chunked World', () => {
  it('deterministically generates seamless chunks across positive and negative coordinates and bounds LRU memory', () => {
    const mapA = createInfiniteWorld(12345);
    const mapB = createInfiniteWorld(12345);

    expect(mapA.infinite).toBe(true);
    expect(mapA.inBounds(-5000, -5000)).toBe(true);
    expect(mapA.inBounds(10000, 10000)).toBe(true);

    const coords = [
      [-80, -128],
      [-1, -1],
      [0, 0],
      [15, 16],
      [192, -320],
      [4096, 2048],
    ];
    for (const [x, y] of coords) {
      expect(mapA.get(x, y)).toBe(mapB.get(x, y));
    }

    // Visit > 300 chunks to verify LRU eviction keeps running cleanly and preserves manual overrides
    mapA.set(-1000, -1000, Terrain.Sand);
    for (let cx = -18; cx <= 18; cx++) {
      for (let cy = -5; cy <= 5; cy++) {
        mapA.get(cx * CHUNK_TILES, cy * CHUNK_TILES);
      }
    }
    expect(mapA.get(-1000, -1000)).toBe(Terrain.Sand);

    const spawn = findSpawn(mapA);
    expect(mapA.isWalkable(spawn.x, spawn.y)).toBe(true);
    expect(Math.hypot(spawn.x, spawn.y)).toBeLessThanOrEqual(240);
  });

  it('supports infinite MountainEngine regions, bounded chunk cache, and cross-border continuity', () => {
    const engine = MountainEngine.create({
      seed: 4242,
      widthTiles: 64,
      heightTiles: 64,
      tileSize: 16,
      quality: 'medium',
      infinite: true,
      maxCachedChunks: 12,
    });

    expect(engine.inBounds(-400, -400)).toBe(true);
    expect(engine.inBounds(99999, -99999)).toBe(true);

    // Elevation continuity across region boundaries (x = -1..1 and MOUNTAIN_REGION_TILES - 1 .. +1)
    for (const bx of [0, MOUNTAIN_REGION_TILES, -MOUNTAIN_REGION_TILES]) {
      const eLeft = engine.elevationAt(bx - 1, 10);
      const eRight = engine.elevationAt(bx + 1, 10);
      expect(Math.abs(eLeft - eRight)).toBeLessThan(0.25);
    }

    // Query and paint far negative & positive chunks
    const farNeg = engine.tileAt(-320, -240);
    const farPos = engine.tileAt(640, 480);
    expect(farNeg).not.toBeNull();
    expect(farPos).not.toBeNull();

    const farChunk = engine.getChunk(-100, 100);
    const pixels = paintChunkPixels(
      farChunk,
      engine.config,
      createZoneModel(engine.config),
      (tx, ty) => engine.getStreamNetwork().flowAt(tx, ty),
      'summer',
    );
    expect(pixels.length).toBe(engine.config.chunkTiles * engine.config.render.pixelsPerTile * engine.config.chunkTiles * engine.config.render.pixelsPerTile * 4);

    // LRU cap enforced across heavy traversal
    for (let cx = -15; cx < 15; cx++) {
      engine.getChunk(cx, 0);
    }
    expect(engine.cachedChunkCount).toBeLessThanOrEqual(12);
    expect(engine.mountainsNear(0, 0).length).toBeGreaterThan(0);
  });

  it('integrates MountainLayer, WaterEngine, and MobSpawner seamlessly on an infinite map', () => {
    let postProcess: ((cx: number, cy: number, tiles: Uint8Array) => void) | undefined;
    const map: TileMap = createInfiniteWorld(7777, (cx, cy, out) => postProcess?.(cx, cy, out));
    const mountains = new MountainLayer(map, 7777, 16, 'low', (fn) => {
      postProcess = fn;
    });
    const water = WaterEngine.create(map, { seed: 7777, tileSize: 16, maxCachedChunks: 16 });

    expect(water.infinite).toBe(true);

    // Sample spawn & check mountain elevation helpers at negative and positive coords
    const spawn = findSpawn(map, (x, y) => !mountains.owns(x, y));
    expect(map.isWalkable(spawn.x, spawn.y)).toBe(true);
    expect(mountains.elevationAt(-250, 310)).toBeGreaterThanOrEqual(0);
    expect(mountains.tileInfoAt(-250, 310)).toBeDefined();

    // Locate an infinite water tile at negative coordinates and validate local BFS shoreDist & chunk generation
    let waterTx = 0;
    let waterTy = 0;
    let foundWater = false;
    for (let ty = -240; ty <= -40 && !foundWater; ty += 4) {
      for (let tx = -240; tx <= -40; tx += 4) {
        if (isWaterTerrain(map.get(tx, ty))) {
          waterTx = tx;
          waterTy = ty;
          foundWater = true;
          break;
        }
      }
    }
    expect(foundWater).toBe(true);
    const wTile = water.tileAt(waterTx, waterTy);
    expect(wTile.isWater).toBe(true);
    expect(wTile.shoreDist).toBeGreaterThanOrEqual(1);
    expect(wTile.depthMeters).toBeGreaterThanOrEqual(1);

    // Mob spawning works across negative tile coordinates
    const mobGroups = spawnGroupsInRect(map, 7777, -128, -128, -64, -64);
    expect(mobGroups.length).toBeGreaterThan(0);
    for (const g of mobGroups) {
      expect(g.anchorTx).toBeLessThan(-48);
      expect(g.anchorTy).toBeLessThan(-48);
    }
  });
});
