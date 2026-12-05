import { Box, collides } from '../systems/CollisionSystem';
import type { TileMap } from '../world/TileMap';

/** Moves per axis in small steps, so the box slides along walls and never tunnels. */
export function moveBox(map: TileMap, box: Box, dx: number, dy: number): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  for (let i = 0; i < steps; i++) {
    box.x += dx / steps;
    if (collides(map, box)) box.x -= dx / steps;
    box.y += dy / steps;
    if (collides(map, box)) box.y -= dy / steps;
  }
}

/** Unit-length direction, so diagonals are not faster. */
export function normalize(x: number, y: number): [number, number] {
  const len = Math.hypot(x, y);
  return len === 0 ? [0, 0] : [x / len, y / len];
}
