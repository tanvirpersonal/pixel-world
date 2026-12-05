import { describe, expect, it } from 'vitest';
import { startClimb, stepClimb } from '../../src/player/Climbing';
import { Player } from '../../src/player/Player';
import { Terrain } from '../../src/world/Terrain';
import { TileMap } from '../../src/world/TileMap';

const run = (c: ReturnType<typeof startClimb>) => {
  for (let i = 0; i < 400; i++) {
    const s = stepClimb(c, 0.05);
    if (s.done) return s.position;
  }
  throw new Error('climb never finished');
};

describe('climbing', () => {
  const low = { x: 0, y: 16 }, high = { x: 0, y: 0 };

  it('reaches the ledge when the grip holds', () => {
    expect(run(startClimb(low, high, 0, 1, () => 0.99))).toEqual(high);
  });

  it('falls to the lower side when the grip slips, going up or down', () => {
    expect(run(startClimb(low, high, 0, 1, () => 0))).toEqual(low);
    expect(run(startClimb(high, low, 1, 0, () => 0))).toEqual(low);
  });

  it('cannot walk across a ledge, only climb it', () => {
    const map = new TileMap(5, 5, Terrain.Grass);
    const levelAt = (_x: number, y: number) => (y < 2 ? 1 : 0);
    const player = new Player(40, 40);
    for (let i = 0; i < 60 && !player.climb; i++) player.update(map, [0, -1], false, 0.05, levelAt);
    expect(player.climb).not.toBeNull();
    expect(player.box.y).toBeGreaterThanOrEqual(32);
  });
});
