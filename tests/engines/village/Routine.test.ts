import { describe, expect, it } from 'vitest';
import { findPath, houseFootprint } from '../../../src/engines/village/Pathfinding';
import { chooseActivity, dayPart } from '../../../src/engines/village/Routine';
import { NpcManager } from '../../../src/engines/village';
import { Terrain } from '../../../src/world/Terrain';
import { TileMap } from '../../../src/world/TileMap';

function grass(): TileMap {
  const map = new TileMap(96, 96);
  for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) map.set(x, y, Terrain.Grass);
  return map;
}

describe('villager routine', () => {
  it('follows the clock and needs', () => {
    const npc = new NpcManager(grass(), 5, 16, 512, 512).getState().citizens.find((n) => n.job === 'farmer')!;
    Object.assign(npc, { hunger: 10, energy: 80, action: 'idle' });
    expect([dayPart(0.3), dayPart(0.65), dayPart(0.9)]).toEqual(['work', 'evening', 'night']);
    expect(chooseActivity(npc, 0.3)).toBe('gathering');
    expect(chooseActivity(npc, 0.65)).toBe('socializing');
    expect(chooseActivity(npc, 0.9)).toBe('sleeping');
    npc.hunger = 90;
    expect(chooseActivity(npc, 0.3)).toBe('eating');
  });

  it('routes around blocked tiles and gives up when sealed', () => {
    const wall = (x: number, y: number) => (x === 2 && Math.abs(y) < 3 ? Infinity : 1);
    const path = findPath({ x: 0, y: 0 }, { x: 4, y: 0 }, wall)!;
    expect(path.at(-1)).toEqual({ x: 4, y: 0 });
    expect(path.some((t) => t.x === 2 && Math.abs(t.y) < 3)).toBe(false);
    expect(findPath({ x: 0, y: 0 }, { x: 4, y: 0 }, (x) => (x === 2 ? Infinity : 1), 200)).toBeNull();
  });

  it('sends villagers indoors at night', () => {
    const manager = new NpcManager(grass(), 6, 16, 512, 512);
    const view = { x: 0, y: 0, width: 1600, height: 1600 };
    for (let i = 0; i < 1500; i++) manager.update(view, 0.05, 0, [], undefined, undefined, 0.9);
    const housed = manager.getCitizens().filter((n) => n.homeId && n.job !== 'guard');
    expect(housed.filter((n) => manager.isIndoors(n)).length).toBeGreaterThanOrEqual(Math.ceil(housed.length / 2));
  });

  it('gives every newly built house a road that stays out of footprints', () => {
    const manager = new NpcManager(grass(), 7, 16, 512, 512);
    const before = manager.getState().villageRoads!.length;
    manager.update({ x: 0, y: 0, width: 10, height: 10 }, 0.05, 6);
    const state = manager.getState();
    expect(state.houses.length).toBeGreaterThan(4);
    expect(state.villageRoads!.length).toBeGreaterThan(before);
    const covered = new Set(state.houses.flatMap((h) => houseFootprint(h.x, h.y, 16)).map((t) => `${t.x},${t.y}`));
    expect(state.villageRoads!.some((r) => covered.has(`${r.x},${r.y}`))).toBe(false);
    expect(manager.takeNewRoads().length).toBe(state.villageRoads!.length - before);
    expect(manager.takeNewRoads()).toHaveLength(0);
  });
});
