import { describe, expect, it } from 'vitest';
import { blocked, countGoods, emptyGoods, FURNITURE, InteriorScene, moveGoods, ROOM_H, ROOM_W, SPAWN } from '../../../src/engines/interior';

function createMockCanvasCtx() {
  const grad = { addColorStop: () => {} };
  return {
    fillStyle: '',
    font: '',
    textAlign: 'left',
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    save: () => {},
    restore: () => {},
    setTransform: () => {},
    fillRect: () => {},
    fillText: () => {},
    measureText: (text: string) => ({ width: text.length * 4 }),
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    stroke: () => {},
    fill: () => {},
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  } as unknown as CanvasRenderingContext2D;
}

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

  it('moves goods into the chest and back', () => {
    const bag = { ...emptyGoods(), wood: 5, minerals: { iron: 2 } };
    const chest = emptyGoods();
    expect(moveGoods(bag, chest)).toBe(7);
    expect(countGoods(bag)).toBe(0);
    expect(moveGoods(chest, bag)).toBe(7);
    expect(bag.wood).toBe(5);
    expect(bag.minerals.iron).toBe(2);
  });

  it('clamps player movement within walkable room bounds', () => {
    const scene = new InteriorScene();
    for (let i = 0; i < 60; i++) scene.move(0, 1, 0.1);
    expect(scene.y).toBeLessThan(ROOM_H);
    expect(blocked(scene.x, scene.y)).toBe(false);

    for (let i = 0; i < 60; i++) scene.move(-1, 0, 0.1);
    expect(scene.x).toBeGreaterThan(0);
    expect(scene.x).toBeLessThan(ROOM_W);
    expect(blocked(scene.x, scene.y)).toBe(false);
  });

  it('renders daytime and nighttime cabin scenes without canvas errors', () => {
    const ctx = createMockCanvasCtx();
    const scene = new InteriorScene();
    let drawn = 0;
    expect(() => {
      scene.render(ctx, 640, 360, 1.25, 0, () => { drawn += 1; });
      scene.render(ctx, 640, 360, 4.5, 1, () => { drawn += 1; });
    }).not.toThrow();
    expect(drawn).toBe(2);
  });
});
