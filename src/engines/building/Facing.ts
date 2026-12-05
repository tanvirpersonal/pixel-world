/** Side the door is on: 0 south (front view), 1 west, 2 north (back view), 3 east. */
export type Facing = 0 | 1 | 2 | 3;

export const FACING_NAMES = ['south', 'west', 'north', 'east'] as const;
export type DoorSide = (typeof FACING_NAMES)[number];

export const facingOf = (side: DoorSide | undefined): Facing => Math.max(0, FACING_NAMES.indexOf(side ?? 'south')) as Facing;

const DOORS = [
  { x: 0, y: 0, dx: 0, dy: 1 },
  { x: -24, y: -4, dx: -1, dy: 0 },
  { x: 0, y: -42, dx: 0, dy: -1 },
  { x: 24, y: -4, dx: 1, dy: 0 },
] as const;

/** Doorstep position and outward direction for a cabin anchored at the middle of its ground line. */
export function doorOf(site: { x: number; y: number; rotation?: Facing }): { x: number; y: number; dx: number; dy: number } {
  const d = DOORS[site.rotation ?? 0];
  return { x: site.x + d.x, y: site.y + d.y, dx: d.dx, dy: d.dy };
}
