import { describe, expect, it } from 'vitest';
import { Player } from '../../src/player/Player';
import { TileMap } from '../../src/world/TileMap';

function createPixelGridCtx() {
  const pixels = new Set<string>();
  let currentColor = '';
  const ctx = {
    set fillStyle(v: string) {
      currentColor = v;
    },
    get fillStyle() {
      return currentColor;
    },
    fillRect(rx: number, ry: number, rw: number, rh: number) {
      // Ignore translucent shadow/swing-arc/dust rectangles for body connectivity check
      if (currentColor.startsWith('rgba(')) return;
      for (let py = ry; py < ry + rh; py++) {
        for (let px = rx; px < rx + rw; px++) {
          pixels.add(`${px},${py}`);
        }
      }
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, pixels };
}

function countComponents(pixels: Set<string>): number {
  const visited = new Set<string>();
  let components = 0;
  for (const key of pixels) {
    if (visited.has(key)) continue;
    components++;
    const stack = [key];
    visited.add(key);
    while (stack.length > 0) {
      const curr = stack.pop()!;
      const [cx, cy] = curr.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const next = `${cx + dx},${cy + dy}`;
          if (pixels.has(next) && !visited.has(next)) {
            visited.add(next);
            stack.push(next);
          }
        }
      }
    }
  }
  return components;
}

describe('Player', () => {
  it('tracks idle breathing, 4-way facing, running, and harvest swing state', () => {
    const map = new TileMap(16, 16);
    const p = new Player(80, 80);

    p.update(map, [0, 0], false, 0.05);
    expect(p.idleTime).toBeCloseTo(0.05);
    expect(p.walkTime).toBe(0);

    p.update(map, [1, 0], true, 0.05);
    expect(p.facing).toBe('right');
    expect(p.running).toBe(true);
    expect(p.walkTime).toBeGreaterThan(0);

    p.update(map, [0, -1], false, 0.05);
    expect(p.facing).toBe('up');
    expect(p.running).toBe(false);

    p.triggerHarvest();
    expect(p.actionTime).toBeGreaterThan(0);
  });

  it('keeps head, hair, torso, arms, and legs as one connected sprite in every animation frame', () => {
    const p = new Player(80, 80);
    const states: Array<{ name: string; setup: () => void }> = [
      { name: 'idle-rest', setup: () => { p.walkTime = 0; p.idleTime = 0.1; p.running = false; } },
      { name: 'idle-breath', setup: () => { p.walkTime = 0; p.idleTime = 0.65; p.running = false; } },
      { name: 'idle-blink', setup: () => { p.walkTime = 0; p.idleTime = 3.82; p.running = false; } },
      ...([0, 1, 2, 3] as const).map((s) => ({
        name: `walk-${s}`,
        setup: () => { p.walkTime = (s + 0.2) / 9; p.running = false; },
      })),
      ...([0, 1, 2, 3] as const).map((s) => ({
        name: `run-${s}`,
        setup: () => { p.walkTime = (s + 0.2) / 9; p.running = true; },
      })),
    ];

    for (const facing of ['down', 'up', 'left', 'right'] as const) {
      p.facing = facing;
      for (const state of states) {
        state.setup();
        const { ctx, pixels } = createPixelGridCtx();
        p.draw(ctx);
        expect(pixels.size).toBeGreaterThan(60);
        expect(countComponents(pixels), `${facing}/${state.name} had detached pixels`).toBe(1);
      }
    }
  });

  it('jumps cleanly with airborne arc, landing squash, and connected pixels in all directions', () => {
    const map = new TileMap(16, 16);
    const p = new Player(80, 80);

    // Initiate jump
    p.update(map, [1, 0], false, 0.05, undefined, Math.random, true);
    expect(p.jumping).toBe(true);
    expect(p.jumpZ).toBeGreaterThan(0);

    // Verify rising and falling jump sprites stay connected in every facing direction
    for (const vz of [60, -40]) {
      p.jumpVz = vz;
      for (const facing of ['down', 'up', 'left', 'right'] as const) {
        p.facing = facing;
        const { ctx, pixels } = createPixelGridCtx();
        p.draw(ctx);
        expect(pixels.size).toBeGreaterThan(55);
        expect(countComponents(pixels), `jump ${facing} vz=${vz} had detached pixels`).toBe(1);
      }
    }

    // Complete jump arc back to ground
    for (let i = 0; i < 20 && p.jumping; i++) {
      p.update(map, [1, 0], false, 0.05);
    }
    expect(p.jumping).toBe(false);
    expect(p.jumpZ).toBe(0);
    expect(p.landingSquash).toBeGreaterThan(0);
  });

  it('renders connected climbing poses on N, S, E, W, and diagonal mountain corners', () => {
    const map = new TileMap(16, 16);
    const slopes: Array<{ name: string; wall: { x: number; y: number } }> = [
      { name: 'south-face', wall: { x: 0, y: -1 } },
      { name: 'north-face', wall: { x: 0, y: 1 } },
      { name: 'east-face', wall: { x: -1, y: 0 } },
      { name: 'west-face', wall: { x: 1, y: 0 } },
      { name: 'ne-corner', wall: { x: -0.7, y: 0.7 } },
      { name: 'nw-corner', wall: { x: 0.7, y: 0.7 } },
      { name: 'se-corner', wall: { x: -0.7, y: -0.7 } },
      { name: 'sw-corner', wall: { x: 0.7, y: -0.7 } },
    ];

    for (const s of slopes) {
      const p = new Player(80, 80);
      const world = {
        isWall: () => true,
        fallTarget: () => ({ x: 80, y: 120 }),
        slopeVector: () => s.wall,
      };
      for (const tick of [0.05, 0.18]) {
        p.update(map, [s.wall.x, s.wall.y], false, tick, world, () => 0.99);
        expect(p.climb?.phase).toBe('climb');

        const { ctx, pixels } = createPixelGridCtx();
        p.draw(ctx);
        // Exclude the floating overhead grip bar (at y - 27..y - 24) to check body connectivity
        const bodyPixels = new Set(
          [...pixels].filter((k) => Number(k.split(',')[1]) > Math.round(p.box.y) - 23),
        );
        expect(bodyPixels.size).toBeGreaterThan(55);
        expect(countComponents(bodyPixels), `${s.name} tick=${tick} climb pose had detached body pixels`).toBe(1);
      }
    }
  });
});
