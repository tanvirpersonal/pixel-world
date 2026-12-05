import { describe, expect, it } from 'vitest';
import { blocked, countGoods, emptyGoods, FURNITURE, InteriorScene, moveGoods, SPAWN } from '../../../src/engines/interior';

describe('cabin interior', () => {
  it('spawns on free floor next to the exit', () => {
    expect(blocked(SPAWN.x, SPAWN.y)).toBe(false);
    expect(new InteriorScene().target()?.kind).toBe('door');
  });

  it('lets the player walk up to every piece of furniture', () => {
    const seen = new Set<string>();
    const queue: [number, number][] = [[SPAWN.x, SPAWN.y]];
    const visited = new Set<string>();
    while (queue.length) {
      const [x, y] = queue.pop()!;
      const key = `${x},${y}`;
      if (visited.has(key) || blocked(x, y)) continue;
      visited.add(key);
      const scene = new InteriorScene();
      scene.x = x; scene.y = y;
      const near = scene.target();
      if (near) seen.add(near.kind);
      queue.push([x + 2, y], [x - 2, y], [x, y + 2], [x, y - 2]);
    }
    expect([...seen].sort()).toEqual(FURNITURE.map((f) => f.kind).sort());
  });

  it('moves all goods into the chest and back', () => {
    const bag = { ...emptyGoods(), wood: 5, minerals: { iron: 2 } };
    const chest = emptyGoods();
    expect(moveGoods(bag, chest)).toBe(7);
    expect(countGoods(bag)).toBe(0);
    expect(moveGoods(chest, bag)).toBe(7);
    expect(bag.wood).toBe(5);
    expect(bag.minerals.iron).toBe(2);
  });
});
