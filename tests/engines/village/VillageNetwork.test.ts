import { describe, expect, it } from 'vitest';
import { VillageNetwork } from '../../../src/engines/village';
import { Terrain } from '../../../src/world/Terrain';
import { TileMap } from '../../../src/world/TileMap';

function grass(): TileMap {
  const map = new TileMap(400, 400);
  for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) map.set(x, y, Terrain.Grass);
  return map;
}

describe('village network', () => {
  const T = 16;
  it('builds a second village with its own people and unique ids', () => {
    const net = new VillageNetwork(grass(), 7, T, 100 * T, 100 * T);
    expect(net.count).toBe(2);
    const ids = net.getCitizens().map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const [a, b] = net.getVillages().map((v) => v.getState().settlements[0]);
    expect(Math.hypot(a.centerX - b.centerX, a.centerY - b.centerY)).toBeGreaterThan(40 * T);
    expect(a.name).not.toBe(b.name);
  });
  it('talks to the right village and survives a save round trip', () => {
    const net = new VillageNetwork(grass(), 7, T, 100 * T, 100 * T);
    const far = net.getVillages()[1].getCitizens()[0];
    expect(net.conversation(far.id)?.title).toBe(far.name);
    const again = new VillageNetwork(grass(), 7, T, 100 * T, 100 * T, structuredClone(net.getState()));
    expect(again.count).toBe(2);
    expect(again.getCitizens().map((n) => n.id)).toEqual(net.getCitizens().map((n) => n.id));
  });
  it('old saves without extra villages still load', () => {
    const single = new VillageNetwork(grass(), 7, T, 100 * T, 100 * T, undefined, 1).getState();
    const net = new VillageNetwork(grass(), 7, T, 100 * T, 100 * T, single, 2);
    expect(net.count).toBe(2);
  });
});
