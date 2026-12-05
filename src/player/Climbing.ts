export type ClimbHazard = 'none' | 'cold' | 'extreme';

/** What the player needs to know about the mountain under their feet. */
export interface ClimbWorld {
  /** True where the ground is too steep to walk and must be climbed. */
  isWall(tx: number, ty: number): boolean;
  /** Feet position where a fall from this tile ends. */
  fallTarget(tx: number, ty: number): Point | null;
  /** Optional environmental cold/altitude hazard at this tile. */
  hazardAt?(tx: number, ty: number): ClimbHazard;
  /** Optional unit-length uphill vector pointing toward higher elevation. */
  slopeVector?(tx: number, ty: number): Point | null;
}

export interface Point { x: number; y: number; }

export const CLIMB_SPEED = 26;
export const STUN_TIME = 1;
export const MAX_GRIP = 100;
export const LOW_GRIP_THRESHOLD = 25;
const FALL_SPEED = 110;
const SLIPS_PER_SECOND = { up: 0.1, other: 0.05 };

export interface Climb {
  phase: 'climb' | 'fall' | 'stun';
  /** Current movement direction; each axis is -1, 0 or 1. */
  dirX: number;
  dirY: number;
  /** Uphill direction pointing into the slope/cliff face. */
  wallX: number;
  wallY: number;
  /** True when the climber is pushing uphill against the slope gradient. */
  movingUpSlope: boolean;
  moving: boolean;
  time: number;
  grip: number;
  hazard: ClimbHazard;
  heightOffset: number;
  from: Point;
  to: Point;
}

export function newClimb(
  at: Point,
  grip = MAX_GRIP,
  hazard: ClimbHazard = 'none',
  wall: Point = { x: 0, y: -1 },
): Climb {
  return {
    phase: 'climb',
    dirX: 0,
    dirY: -1,
    wallX: wall.x,
    wallY: wall.y,
    movingUpSlope: false,
    moving: false,
    time: 0,
    grip: Math.max(0, Math.min(MAX_GRIP, grip)),
    hazard,
    heightOffset: 0,
    from: at,
    to: at,
  };
}

export function updateClimbDirection(c: Climb, moveX: number, moveY: number, wall: Point | null): void {
  if (wall && (wall.x !== 0 || wall.y !== 0)) {
    c.wallX = wall.x;
    c.wallY = wall.y;
  }
  const len = Math.hypot(moveX, moveY);
  if (len <= 0.001) {
    c.movingUpSlope = false;
    return;
  }
  const nx = moveX / len;
  const ny = moveY / len;
  c.dirX = Math.abs(moveX) > Math.abs(moveY) ? Math.sign(moveX) : 0;
  c.dirY = c.dirX ? Math.sign(moveY) : Math.sign(moveY) || -1;
  c.movingUpSlope = nx * c.wallX + ny * c.wallY > 0.25;
}

export function hazardDrainMultiplier(hazard: ClimbHazard): number {
  if (hazard === 'extreme') return 1.8;
  if (hazard === 'cold') return 1.35;
  return 1;
}

/** Drain climbing grip based on uphill movement vs contour/descent and cold hazard. */
export function stepClimbGrip(c: Climb, dt: number): void {
  if (c.phase !== 'climb') return;
  const baseDrain = !c.moving ? 2.4 : c.movingUpSlope ? 14 : 7;
  c.grip = Math.max(0, c.grip - baseDrain * hazardDrainMultiplier(c.hazard) * dt);
}

/**
 * Exhausted grip forces an immediate slip; otherwise moving on steep walls risks slipping,
 * amplified by climbing uphill, cold hazards, and low remaining grip.
 */
export function slips(c: Climb, dt: number, random: () => number): boolean {
  if (c.grip <= 0) return true;
  if (!c.moving) return false;
  const baseRate = c.movingUpSlope ? SLIPS_PER_SECOND.up : SLIPS_PER_SECOND.other;
  const hazardMult = c.hazard === 'extreme' ? 1.5 : c.hazard === 'cold' ? 1.2 : 1;
  const fatigueMult = c.grip < LOW_GRIP_THRESHOLD
    ? 1 + ((LOW_GRIP_THRESHOLD - c.grip) / LOW_GRIP_THRESHOLD) * 3.5
    : 1;
  return random() < baseRate * hazardMult * fatigueMult * dt;
}

export function startFall(c: Climb, from: Point, to: Point): void {
  c.phase = 'fall';
  c.time = 0;
  c.heightOffset = 0;
  c.from = { ...from };
  c.to = to;
}

/** Advance a fall or stun. Returns feet ground position, air height offset, and whether control is back. */
export function stepFall(c: Climb, dt: number): { position: Point; heightOffset: number; done: boolean } {
  c.time += dt;
  if (c.phase === 'fall') {
    const dist = Math.hypot(c.to.x - c.from.x, c.to.y - c.from.y);
    const duration = Math.max(0.35, dist / FALL_SPEED);
    const p = Math.min(1, c.time / duration);
    const position = { x: c.from.x + (c.to.x - c.from.x) * p * p, y: c.from.y + (c.to.y - c.from.y) * p * p };
    const heightOffset = Math.sin(p * Math.PI) * Math.min(16, Math.max(5, dist * 0.28));
    c.heightOffset = heightOffset;
    if (p >= 1) {
      c.phase = 'stun';
      c.time = 0;
      c.heightOffset = 0;
    }
    return { position, heightOffset, done: false };
  }
  c.heightOffset = 0;
  return { position: c.to, heightOffset: 0, done: c.time >= STUN_TIME };
}
