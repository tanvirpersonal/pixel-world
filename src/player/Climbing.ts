/** What the player needs to know about the mountain under their feet. */
export interface ClimbWorld {
  /** True where the ground is too steep to walk and must be climbed. */
  isWall(tx: number, ty: number): boolean;
  /** Feet position where a fall from this tile ends. */
  fallTarget(tx: number, ty: number): Point | null;
}

export interface Point { x: number; y: number; }

export const CLIMB_SPEED = 26;
export const STUN_TIME = 1;
const FALL_SPEED = 110;
const SLIPS_PER_SECOND = { up: 0.1, other: 0.05 };

export interface Climb {
  phase: 'climb' | 'fall' | 'stun';
  /** Direction faced on the wall; each axis is -1, 0 or 1. */
  dirX: number;
  dirY: number;
  moving: boolean;
  time: number;
  from: Point;
  to: Point;
}

export function newClimb(at: Point): Climb {
  return { phase: 'climb', dirX: 0, dirY: -1, moving: false, time: 0, from: at, to: at };
}

/** The grip can only slip while moving; going up is the riskiest. */
export function slips(c: Climb, dt: number, random: () => number): boolean {
  if (!c.moving) return false;
  return random() < (c.dirY < 0 ? SLIPS_PER_SECOND.up : SLIPS_PER_SECOND.other) * dt;
}

export function startFall(c: Climb, from: Point, to: Point): void {
  c.phase = 'fall';
  c.time = 0;
  c.from = { ...from };
  c.to = to;
}

/** Advance a fall or stun. Returns the feet position and whether control is back. */
export function stepFall(c: Climb, dt: number): { position: Point; done: boolean } {
  c.time += dt;
  if (c.phase === 'fall') {
    const duration = Math.max(0.35, Math.hypot(c.to.x - c.from.x, c.to.y - c.from.y) / FALL_SPEED);
    const p = Math.min(1, c.time / duration);
    const position = { x: c.from.x + (c.to.x - c.from.x) * p * p, y: c.from.y + (c.to.y - c.from.y) * p * p };
    if (p >= 1) { c.phase = 'stun'; c.time = 0; }
    return { position, done: false };
  }
  return { position: c.to, done: c.time >= STUN_TIME };
}
