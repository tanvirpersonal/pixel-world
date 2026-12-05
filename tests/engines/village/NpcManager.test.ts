import { describe, expect, it } from 'vitest';
import { NpcManager } from '../../../src/engines/village';
import { Terrain } from '../../../src/world/Terrain';
import { TileMap } from '../../../src/world/TileMap';

function grassWorld(): TileMap {
  const map = new TileMap(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) map.set(x, y, Terrain.Grass);
  for (let y = 25; y < 45; y++) for (let x = 25; x < 45; x++) if ((x + y) % 3 === 0) map.set(x, y, Terrain.Forest);
  for (let y = 20; y < 25; y++) for (let x = 30; x < 40; x++) map.set(x, y, Terrain.Foothills);
  return map;
}

describe('NPC village life simulation', () => {
  it('creates visually distinct citizens with different jobs and family relationships', () => {
    const manager = new NpcManager(grassWorld(), 77, 16, 512, 512);
    const citizens = manager.getCitizens();
    expect(citizens).toHaveLength(6);
    expect(new Set(citizens.map(n => n.name)).size).toBe(6);
    expect(new Set(citizens.map(n => n.appearance.shirt)).size).toBeGreaterThan(1);
    expect(new Set(citizens.map(n => n.job)).size).toBeGreaterThan(3);
    expect(citizens.filter(n => n.spouseId).length).toBe(4);
    expect(manager.getState().houses.length).toBeGreaterThanOrEqual(4);
    expect(manager.getState().villageRoads?.length).toBeGreaterThan(0);
  });

  it('simulates work, births, family growth and persistent household state over game days', () => {
    const manager = new NpcManager(grassWorld(), 78, 16, 512, 512);
    manager.update({ x: 0, y: 0, width: 1200, height: 1200 }, 0.05, 1);
    const state = manager.getState();
    expect(manager.getPopulation()).toBe(8);
    expect(state.citizens.filter(n => n.age === 0 && n.parentIds.length === 2)).toHaveLength(2);
    expect(state.settlements[0].food).toBeGreaterThan(0);
    expect(state.resources?.length).toBeGreaterThan(0);
    expect(state.citizens.some(n => n.job === 'woodcutter' && (n.action === 'working' || n.action === 'gathering'))).toBe(true);
    expect(state.citizens.some(n => n.action === 'gathering' || n.action === 'working' || n.action === 'building')).toBe(true);

    const restored = new NpcManager(grassWorld(), 78, 16, 512, 512, state);
    expect(restored.getState()).toEqual(state);
    expect(restored.getPopulation()).toBe(8);
  });

  it('physically harvests a nearby resource node into village stock', () => {
    const map = grassWorld();
    const manager = new NpcManager(map, 80, 16, 512, 512);
    const state = manager.getState();
    const woodcutter = state.citizens.find(n => n.job === 'woodcutter')!;
    state.resources = [{ id: 'test-wood', kind: 'wood', x: woodcutter.x, y: woodcutter.y, stock: 2, maxStock: 2 }];
    const worker = new NpcManager(map, 80, 16, 512, 512, state);
    const before = worker.getState().settlements[0].wood;
    worker.update({ x: 0, y: 0, width: 1200, height: 1200 }, 0.05, 0);
    expect(worker.getState().settlements[0].wood).toBe(before + 1);
    expect(worker.getState().resources?.[0].stock).toBe(1);
  });

  it('opens a village market after the settlement grows to six houses', () => {
    const manager = new NpcManager(grassWorld(), 79, 16, 512, 512);
    const state = manager.getState();
    state.settlements[0].food = 72;
    state.settlements[0].wood = 8;
    for (let i = 0; i < 4; i++) {
      const id = `extra-house-${i}`;
      state.houses.push({ id, x: 600 + i * 20, y: 600, ownerIds: [], level: 1, specialty: 'trader' });
      state.settlements[0].houseIds.push(id);
    }
    const grown = new NpcManager(grassWorld(), 79, 16, 512, 512, state);
    grown.update({ x: 0, y: 0, width: 1200, height: 1200 }, 0.05, 1);
    expect(grown.getState().settlements[0].hasMarket).toBe(true);
    expect(grown.getState().settlements[0].tradeCount).toBe(1);
    expect(grown.getState().settlements[0].wood).toBeGreaterThan(8);
  });
});
