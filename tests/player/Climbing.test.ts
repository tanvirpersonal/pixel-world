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

  it('drains grip faster in extreme cold and forces a fall when grip hits zero', () => {
    const mildWorld = { ...mountain, hazardAt: () => 'none' as const };
    const coldWorld = { ...mountain, hazardAt: () => 'extreme' as const };

    const mildPlayer = new Player(40, 75);
    const coldPlayer = new Player(40, 75);
    for (let i = 0; i < 10; i++) {
      mildPlayer.update(map, [0, -1], false, 0.05, mildWorld, () => 0.99);
      coldPlayer.update(map, [0, -1], false, 0.05, coldWorld, () => 0.99);
    }
    expect(coldPlayer.grip).toBeLessThan(mildPlayer.grip);
    expect(coldPlayer.hazard).toBe('extreme');

    // Keep climbing until grip reaches zero; slip is forced even with random = 0.99
    for (let i = 0; i < 200 && coldPlayer.climb?.phase === 'climb'; i++) {
      coldPlayer.update(map, [0, -1], false, 0.05, coldWorld, () => 0.99);
    }
    expect(coldPlayer.climb?.phase).not.toBe('climb');

    // Finish fall and recover grip on flat ground
    for (let i = 0; i < 80 && coldPlayer.climb; i++) {
      coldPlayer.update(map, [0, 0], false, 0.05, mildWorld, () => 0.99);
    }
    expect(coldPlayer.climb).toBeNull();
    const gripAtLand = coldPlayer.grip;
    coldPlayer.update(map, [0, 0], false, 0.5, mildWorld);
    expect(coldPlayer.grip).toBeGreaterThan(gripAtLand);
  });

  it('recognizes uphill climbing on north/east/west faces and leaps off walls cleanly', () => {
    const northSlope = {
      isWall: (_x: number, y: number) => y >= 3 && y < 6,
      fallTarget: () => ({ x: 40, y: 24 }),
      slopeVector: () => ({ x: 0, y: 1 }), // uphill points south (+y)
    };
    const p = new Player(40, 56); // tile (2, 3)
    // Moving south (+1) on north slope is climbing uphill
    for (let i = 0; i < 6; i++) p.update(map, [0, 1], false, 0.05, northSlope, () => 0.99);
    expect(p.climb?.phase).toBe('climb');
    expect(p.climb?.movingUpSlope).toBe(true);
    const gripBeforeLeap = p.grip;

    // Trigger climb-jump (Space) toward flat plateau below y=6
    p.update(map, [0, 1], false, 0.05, northSlope, () => 0.99, true);
    expect(p.jumping).toBe(true);
    expect(p.climb).toBeNull();
    expect(p.grip).toBeLessThan(gripBeforeLeap);
  });
});
