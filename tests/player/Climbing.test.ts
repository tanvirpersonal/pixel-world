import { describe, expect, it } from 'vitest';
import { Player } from '../../src/player/Player';
import { Terrain } from '../../src/world/Terrain';
import { TileMap } from '../../src/world/TileMap';

describe('climbing', () => {
  const map = new TileMap(5, 10, Terrain.Grass);
  const mountain = { isWall: (_x: number, y: number) => y < 5, fallTarget: () => ({ x: 40, y: 120 }) };
  const climbUp = (random: () => number) => {
    const player = new Player(40, 75);
    for (let i = 0; i < 10; i++) player.update(map, [0, -1], true, 0.05, mountain, random);
    return player;
  };

  it('climbs steep ground slowly, even when running', () => {
    const player = climbUp(() => 0.99);
    expect(player.climb?.phase).toBe('climb');
    expect(75 - player.box.y).toBeLessThan(15);
  });

  it('falls to the ground and recovers when the grip slips', () => {
    const player = climbUp(() => 0);
    expect(player.climb?.phase).not.toBe('climb');
    for (let i = 0; i < 80 && player.climb; i++) player.update(map, [0, 0], false, 0.05, mountain);
    expect(player.climb).toBeNull();
    expect(player.box.y).toBe(120);
  });
});
