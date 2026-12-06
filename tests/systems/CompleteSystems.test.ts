import { describe, expect, it } from 'vitest';
import {
  BUILD_COSTS,
  canAffordBuild,
  isBuildTool,
  isTerrainBrush,
} from '../../src/building/BuildEditor';
import { CaveScene, CAVE_SPAWN } from '../../src/engines/interior';
import { MountainZone } from '../../src/engines/mountain';
import { VillageNetwork } from '../../src/engines/village';
import {
  getEncyclopediaByGroup,
  getEncyclopediaSummary,
  restoreAnimals,
  serializeWildlife,
} from '../../src/engines/wildlife';
import { MobManager } from '../../src/mobs';
import { CRAFT_RECIPES, canCraft, spendRecipeCosts, type InventoryState } from '../../src/systems/Crafting';
import { CONFIG } from '../../src/game/GameConfig';
import { LandChunkCache } from '../../src/world/LandChunkCache';
import { Terrain } from '../../src/world/Terrain';
import { brushToTerrain, TerrainEdits } from '../../src/world/TerrainEdits';
import { TileMap } from '../../src/world/TileMap';
import { collidesWithTrees, TREE_REGROW_DAYS, TreeLifecycle } from '../../src/world/TreeLifecycle';
import type { TreeInstance } from '../../pixel-trees/src/index.js';

function makeFlatMap(w = 64, h = 64, terrain: Terrain = Terrain.Grass): TileMap {
  const map = new TileMap(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) map.set(x, y, terrain);
  }
  return map;
}

describe('Build Mode Terrain Painting & Costs', () => {
  it('validates terrain brushes and survival build costs', () => {
    expect(isBuildTool('grass')).toBe(true);
    expect(isBuildTool('sand')).toBe(true);
    expect(isBuildTool('water')).toBe(true);
    expect(isTerrainBrush('sand')).toBe(true);
    expect(isTerrainBrush('road')).toBe(false);

    expect(BUILD_COSTS.cabin).toEqual({ wood: 10, stone: 4 });
    expect(canAffordBuild('cabin', 'free', { wood: 0, stone: 0 })).toBe(true);
    expect(canAffordBuild('cabin', 'survival', { wood: 9, stone: 4 })).toBe(false);
    expect(canAffordBuild('cabin', 'survival', { wood: 10, stone: 4 })).toBe(true);
  });

  it('paints terrain overrides, computes affected neighbor chunks, and restores from save', () => {
    const map = makeFlatMap(32, 32, Terrain.Grass);
    const edits = new TerrainEdits();
    expect(edits.paint(map, 16, 16, brushToTerrain('water'))).toBe(true);
    expect(edits.paint(map, 16, 16, brushToTerrain('water'))).toBe(false);
    expect(map.get(16, 16)).toBe(Terrain.Water);

    const affected = TerrainEdits.affectedChunks(16, 16);
    expect(affected.some((c) => c.cx === 1 && c.cy === 1)).toBe(true);
    expect(affected.some((c) => c.cx === 0 && c.cy === 1)).toBe(true);

    const restoredMap = makeFlatMap(32, 32, Terrain.Grass);
    const restored = new TerrainEdits();
    restored.applyAll(restoredMap, edits.serialize());
    expect(restoredMap.get(16, 16)).toBe(Terrain.Water);
    expect(restored.size).toBe(1);

    const cache = new LandChunkCache(16);
    cache.invalidateAt(16, 16);
    expect(cache.size).toBe(0);
  });
});

describe('Tree Collision & Regrowth', () => {
  const matureTree: TreeInstance = {
    id: 'tree-1',
    species: 'oak',
    size: 'medium',
    x: 80,
    y: 80,
    seed: 123,
  };
  const saplingTree: TreeInstance = {
    id: 'tree-2',
    species: 'oak',
    size: 'sapling',
    x: 120,
    y: 120,
    seed: 456,
  };

  it('blocks walking through mature trunks while leaving saplings passable', () => {
    expect(collidesWithTrees([matureTree], { x: 80, y: 80, halfW: 5, halfH: 4 })).toBe(true);
    expect(collidesWithTrees([matureTree], { x: 110, y: 80, halfW: 5, halfH: 4 })).toBe(false);
    expect(collidesWithTrees([saplingTree], { x: 120, y: 120, halfW: 5, halfH: 4 })).toBe(false);
  });

  it('regrows harvested trees after TREE_REGROW_DAYS unless blocked or permanently erased', () => {
    const lifecycle = new TreeLifecycle();
    lifecycle.recordFelled(matureTree, CONFIG.tileSize, 0, 1, false);
    lifecycle.recordFelled(saplingTree, CONFIG.tileSize, 0, 1, true);

    const restoredIds: string[] = [];
    expect(lifecycle.stepRegrowth(2, () => true, (r) => restoredIds.push(r.id))).toHaveLength(0);
    // Blocked on day 4 stays pending
    expect(lifecycle.stepRegrowth(1 + TREE_REGROW_DAYS, () => false, (r) => restoredIds.push(r.id))).toHaveLength(0);
    // Unblocked regrows matureTree, never saplingTree (permanent)
    const regrown = lifecycle.stepRegrowth(1 + TREE_REGROW_DAYS, () => true, (r) => restoredIds.push(r.id));
    expect(regrown).toHaveLength(1);
    expect(restoredIds).toEqual(['tree-1']);
    expect(lifecycle.has('tree-2')).toBe(true);
  });
});

describe('Explorable Mountain Cave Interiors', () => {
  it('creates deterministic ore veins, mines and persists them, and detects cave exit', () => {
    const entrance = {
      id: 'cave-10-10',
      tx: 10,
      ty: 10,
      x: 168,
      y: 168,
      zone: MountainZone.RockyHighlands,
      facing: Math.PI / 2,
      size: 2 as const,
    };
    const cave = new CaveScene(entrance, 999);
    expect(cave.veins.length).toBeGreaterThanOrEqual(4);
    expect(cave.target()?.kind).toBe('exit');

    const firstVein = cave.veins[0];
    cave.x = firstVein.x;
    cave.y = firstVein.y + 4;
    const target = cave.target();
    expect(target?.kind).toBe('vein');
    const mined = cave.mineVein(firstVein);
    expect(mined.gained).toBe(1);

    const savedCounts = new Map<string, number>([[firstVein.id, 1]]);
    const reloaded = new CaveScene(entrance, 999, savedCounts);
    expect(reloaded.veins[0].remaining).toBe(firstVein.maxRemaining - 1);

    cave.x = CAVE_SPAWN.x;
    cave.y = CAVE_SPAWN.y;
    expect(cave.target()?.kind).toBe('exit');
  });
});

describe('Village Caravans, Territory & Raids', () => {
  it('runs inter-village caravans, detects territories, and trades cleanly', () => {
    const map = makeFlatMap(240, 240, Terrain.Grass);
    const network = new VillageNetwork(map, 777, CONFIG.tileSize, 110 * CONFIG.tileSize, 110 * CONFIG.tileSize, undefined, 2);
    const settlements = network.allSettlements();
    expect(settlements.length).toBeGreaterThanOrEqual(2);

    const caravans = network.getCaravans();
    expect(caravans.length).toBeGreaterThanOrEqual(1);
    const caravan = caravans[0];
    const startX = caravan.x;
    network.update({ x: 0, y: 0, width: 800, height: 600 }, 3.0, 1, []);
    // After initial pause elapses, caravan travels
    for (let i = 0; i < 60; i++) network.update({ x: 0, y: 0, width: 800, height: 600 }, 0.05, 1, []);
    expect(caravan.x).not.toBe(startX);

    const wallet = { wood: 10, coins: 10, hp: 90, maxHp: 100 };
    const trade = network.tradeWithCaravan(caravan.id, 'caravan-sell-wood', wallet);
    expect(trade.ok).toBe(true);
    expect(wallet.wood).toBe(6);
    expect(wallet.coins).toBe(14);

    const zones = network.territoryZones([{ kind: 'cabin', x: 1800, y: 1800 }]);
    expect(zones.some((z) => z.kind === 'village')).toBe(true);
    expect(zones.some((z) => z.kind === 'outpost')).toBe(true);
    expect(network.territoryAt(1800, 1800, [{ kind: 'cabin', x: 1800, y: 1800 }])?.kind).toBe('outpost');
  });
});

describe('Wildlife Encyclopedia, Livestock Taming & Drop Recipes', () => {
  it('summarizes discoveries across all 39 species and supports livestock taming & persistence', () => {
    const discovered = new Set<string>(['sheep', 'red_fox']);
    const summary = getEncyclopediaSummary(discovered);
    expect(summary.total).toBeGreaterThanOrEqual(39);
    expect(summary.found).toBe(2);

    const mammals = getEncyclopediaByGroup('mammal', discovered);
    const sheepEntry = mammals.find((m) => m.species === 'sheep');
    expect(sheepEntry?.discovered).toBe(true);
    expect(sheepEntry?.drops).toContain('Wool');

    const map = makeFlatMap(64, 64, Terrain.Grass);
    const mobs = new MobManager(map, 1234, CONFIG.tileSize);
    mobs.update({ x: 0, y: 0, width: 1024, height: 1024 }, 0.05, 1, {
      x: 320, y: 320, running: false, inWater: false, underwater: false,
    });
    const list = mobs.getActiveMobs();
    const sheep = list.find((m) => m.species === 'sheep');
    if (sheep) {
      sheep.disposition = 'friendly';
      const pet1 = mobs.interactNearest(sheep.x, sheep.y, 28, false, false);
      expect(pet1?.kind).toBe('pet');
      const pet2 = mobs.interactNearest(sheep.x, sheep.y, 28, false, false);
      expect(pet2?.tamedNow).toBe(true);
      expect(sheep.tamed).toBe(true);
      sheep.produceTimer = 0;
      const harvest = mobs.interactNearest(sheep.x, sheep.y, 28, false, false);
      expect(harvest?.rewardLabel).toBe('Wool');
    }

    const groups = new Map();
    if (sheep) {
      groups.set('g1', [sheep]);
      const saved = serializeWildlife(1234, groups, new Set(['g1']), [], [], { x: 0, y: 0 });
      const restored = restoreAnimals(saved.groups['g1']);
      expect(restored[0].tamed).toBe(true);
    }
  });

  it('crafts new wildlife drop consumables and gear recipes', () => {
    const inv: InventoryState = {
      wood: 10,
      minerals: { stone: 5, coal: 2, iron: 2, gold: 1, snow_water: 0 },
      seaResources: { pearl: 0, coral_shard: 0, sea_salt: 0, kelp: 2, sunken_relic: 0 },
      wildLoot: {
        Honey: 2,
        Clover: 2,
        Scale: 1,
        'Crab Meat': 2,
        Feather: 3,
        'Spider Silk': 2,
        Hide: 2,
        'Turtle Shell': 1,
        'Crab Claw': 2,
      },
      gear: { sturdyBlade: false, snorkel: false, woolCloak: false, compass: false, swiftBoots: false, shellBuckler: false },
    };

    const salve = CRAFT_RECIPES.find((r) => r.id === 'herbal_salve')!;
    const crabCake = CRAFT_RECIPES.find((r) => r.id === 'crab_cake')!;
    const boots = CRAFT_RECIPES.find((r) => r.id === 'swift_boots')!;
    const buckler = CRAFT_RECIPES.find((r) => r.id === 'shell_buckler')!;

    expect(canCraft(inv, salve)).toBe(true);
    expect(spendRecipeCosts(inv, salve)).toBe(true);
    expect(canCraft(inv, crabCake)).toBe(true);
    expect(spendRecipeCosts(inv, crabCake)).toBe(true);
    expect(canCraft(inv, boots)).toBe(true);
    expect(spendRecipeCosts(inv, boots)).toBe(true);
    expect(inv.gear.swiftBoots).toBe(true);
    expect(canCraft(inv, buckler)).toBe(true);
    expect(spendRecipeCosts(inv, buckler)).toBe(true);
    expect(inv.gear.shellBuckler).toBe(true);
  });
});
