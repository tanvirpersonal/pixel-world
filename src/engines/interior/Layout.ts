/** Room geometry in interior pixels. The floor sits below a 48px back wall. */
export const ROOM_W = 208;
export const ROOM_H = 160;
export const WALL_H = 48;

export type FurnitureKind = 'bed' | 'chest' | 'workbench' | 'table' | 'fireplace' | 'bookshelf' | 'door';

export interface Furniture {
  readonly kind: FurnitureKind;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly label: string;
  readonly action: string;
}

export const FURNITURE: readonly Furniture[] = [
  { kind: 'bed', x: 10, y: 52, w: 32, h: 46, label: 'SLEEP', action: 'Sleep until Dawn [E]' },
  { kind: 'bookshelf', x: 52, y: 36, w: 30, h: 20, label: 'MAP', action: 'Read the atlas [E]' },
  { kind: 'fireplace', x: 90, y: 32, w: 34, h: 24, label: 'WARM', action: 'Warm by the fire [E]' },
  { kind: 'workbench', x: 134, y: 44, w: 36, h: 20, label: 'CRAFT', action: 'Use workbench [E]' },
  { kind: 'chest', x: 176, y: 90, w: 22, h: 18, label: 'CHEST', action: 'Store / take items [E]' },
  { kind: 'table', x: 40, y: 112, w: 36, h: 22, label: 'EAT', action: 'Have a meal [E]' },
  { kind: 'door', x: 92, y: 150, w: 24, h: 10, label: 'EXIT', action: 'Go outside [E]' },
];

export const SPAWN = { x: 104, y: 142 } as const;
const HALF_W = 5, HALF_H = 3, REACH = 12;

/** True if the player's feet box at (x, y) leaves the floor or overlaps furniture. */
export function blocked(x: number, y: number): boolean {
  if (x - HALF_W < 6 || x + HALF_W > ROOM_W - 6 || y - HALF_H < WALL_H + 4 || y + HALF_H > ROOM_H - 6) return true;
  return FURNITURE.some((f) => f.kind !== 'door'
    && x + HALF_W > f.x && x - HALF_W < f.x + f.w && y + HALF_H > f.y && y - HALF_H < f.y + f.h);
}

/** Closest piece of furniture within reach of (x, y). */
export function nearestFurniture(x: number, y: number): Furniture | null {
  let best: Furniture | null = null;
  let bestD = REACH;
  for (const f of FURNITURE) {
    const d = Math.hypot(x - Math.max(f.x, Math.min(f.x + f.w, x)), y - Math.max(f.y, Math.min(f.y + f.h, y)));
    if (d <= bestD) { best = f; bestD = d; }
  }
  return best;
}
