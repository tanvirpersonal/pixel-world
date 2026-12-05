import { describe, expect, it } from 'vitest';
import { CRAFT_RECIPES, canCraft, countCostOwned, spendRecipeCosts, type InventoryState } from '../../src/systems/Crafting';
import {
  clearSavedWorld,
  hasSavedWorld,
  loadWorldState,
  saveWorldState,
  type SavedGameState,
} from '../../src/systems/SaveSystem';
import { StructureManager } from '../../src/world/Structures';
import { TimeCycle } from '../../src/world/TimeCycle';

function makeInventory(): InventoryState {
  return {
    wood: 15,
    minerals: { stone: 6, coal: 2, iron: 4, gold: 2, snow_water: 1 },
    seaResources: { pearl: 1, coral_shard: 3, sea_salt: 2, kelp: 5, sunken_relic: 1 },
    wildLoot: { Berry: 3, Wool: 2, Hide: 1 },
    gear: { sturdyBlade: false, snorkel: false, woolCloak: false, compass: false },
  };
}

function makeMockStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('TimeCycle', () => {
  it('progresses cleanly across dawn, day, dusk, and night and advances to next dawn', () => {
    const dawn = new TimeCycle(0.02);
    expect(dawn.snapshot().phase).toBe('dawn');
    expect(dawn.snapshot().day).toBe(1);

    const morning = new TimeCycle(0.2);
    expect(morning.snapshot().phase).toBe('day');
    expect(morning.snapshot().phaseLabel).toBe('Morning');

    const sunset = new TimeCycle(0.64);
    expect(sunset.snapshot().phase).toBe('dusk');
    expect(sunset.snapshot().darknessAlpha).toBeGreaterThan(0);

    const night = new TimeCycle(0.85);
    expect(night.snapshot().phase).toBe('night');
    expect(night.snapshot().nightFactor).toBeGreaterThan(0.8);

    night.advanceToDawn();
    const afterRest = night.snapshot();
    expect(afterRest.day).toBe(2);
    expect(afterRest.phase).toBe('dawn');
  });
});

describe('StructureManager', () => {
  it('tracks campfires & cabins, warmth radius, cabin rest detection, and persistence', () => {
    const structures = new StructureManager();
    const fire = structures.place('campfire', 100, 100);
    const cabin = structures.place('cabin', 220, 220);

    expect(structures.isNearWarmth(120, 100)).toBe(true);
    expect(structures.isNearWarmth(180, 180)).toBe(false);
    expect(structures.findNearestRestable(105, 100, 30)).toBeNull();
    expect(structures.findNearestRestable(226, 224, 30)?.id).toBe(cabin.id);

    const restored = new StructureManager();
    restored.load(structures.getAll());
    expect(restored.getAll()).toHaveLength(2);
    const nextPlaced = restored.place('campfire', 300, 300);
    expect(nextPlaced.id).not.toBe(fire.id);
    expect(nextPlaced.id).not.toBe(cabin.id);
  });
});

describe('Crafting', () => {
  it('validates recipe costs, deducts materials, and prevents crafting duplicate gear', () => {
    const inv = makeInventory();
    const ironKit = CRAFT_RECIPES.find((r) => r.id === 'sturdy_blade')!;
    const cabinRecipe = CRAFT_RECIPES.find((r) => r.id === 'cabin')!;

    expect(countCostOwned(inv, ironKit.costs[0])).toBe(15);
    expect(canCraft(inv, ironKit)).toBe(true);
    expect(spendRecipeCosts(inv, ironKit)).toBe(true);
    expect(inv.gear.sturdyBlade).toBe(true);
    expect(inv.wood).toBe(11);
    expect(inv.minerals.iron).toBe(1);
    expect(canCraft(inv, ironKit)).toBe(false);

    expect(canCraft(inv, cabinRecipe)).toBe(true);
    expect(spendRecipeCosts(inv, cabinRecipe)).toBe(true);
    expect(inv.wood).toBe(1);
    expect(canCraft(inv, cabinRecipe)).toBe(false);
  });
});

describe('SaveSystem', () => {
  it('roundtrips and clears world save snapshots cleanly', () => {
    const storage = makeMockStorage();
    expect(hasSavedWorld(storage)).toBe(false);

    const state: SavedGameState = {
      version: 1,
      savedAt: 1700000000,
      seed: 424242,
      playerX: 320,
      playerY: 480,
      hp: 88,
      oxygen: 95,
      elapsedTimeSeconds: 185,
      season: 'autumn',
      animationType: 'species',
      wood: 12,
      minerals: { stone: 4, coal: 1, iron: 2, gold: 0, snow_water: 0 },
      seaResources: { pearl: 1, coral_shard: 2, sea_salt: 1, kelp: 3, sunken_relic: 0 },
      wildLoot: { Wool: 2 },
      gear: { sturdyBlade: true, snorkel: false, woolCloak: false, compass: true },
      structures: [{ id: 'str-1', kind: 'cabin', x: 310, y: 470 }],
      discoveredSummits: ['m-1'],
      discoveredUnderwater: ['first_dive'],
      felledTreeIds: ['1,2'],
    };

    expect(saveWorldState(state, storage)).toBe(true);
    expect(hasSavedWorld(storage)).toBe(true);
    const loaded = loadWorldState(storage);
    expect(loaded?.seed).toBe(424242);
    expect(loaded?.gear.compass).toBe(true);
    expect(loaded?.structures).toHaveLength(1);
    expect(loaded?.felledTreeIds).toEqual(['1,2']);

    clearSavedWorld(storage);
    expect(hasSavedWorld(storage)).toBe(false);
    expect(loadWorldState(storage)).toBeNull();
  });
});
