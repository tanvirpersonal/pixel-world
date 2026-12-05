/** Height level of a tile: 0 is soil, higher numbers are mountain ledges. */
export type LevelAt = (tx: number, ty: number) => number;

export const PUSH_TIME = 0.25;
export const FALL_TIME = 0.45;
export const STUN_TIME = 1;
const SECONDS_PER_LEVEL = { up: 1, down: 0.75 };
const FALL_CHANCE = { up: 0.18, down: 0.12, perHighLevel: 0.06 };

export interface Point { x: number; y: number; }

export interface Climb {
  phase: 'climb' | 'fall' | 'stun';
  readonly from: Point;
  readonly to: Point;
  readonly up: boolean;
  readonly duration: number;
  /** Progress (0..1) at which the grip slips, or null for a safe climb. */
  readonly slipAt: number | null;
  /** Where the fall begins; set when the grip slips. */
  slipFrom: Point;
  time: number;
}

export function startClimb(from: Point, to: Point, fromLevel: number, toLevel: number, random: () => number = Math.random): Climb {
  const up = toLevel > fromLevel;
  const direction = up ? 'up' : 'down';
  const high = Math.max(fromLevel, toLevel);
  const chance = FALL_CHANCE[direction] + FALL_CHANCE.perHighLevel * (high - 1);
  const slips = random() < chance;
  return {
    phase: 'climb',
    from, to, up,
    duration: SECONDS_PER_LEVEL[direction] * Math.abs(toLevel - fromLevel),
    slipAt: slips ? 0.35 + random() * 0.4 : null,
    slipFrom: from,
    time: 0,
  };
}

const mix = (a: Point, b: Point, p: number): Point => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p });

/** A fall always ends on the lower side of the ledge. */
export const landing = (c: Climb): Point => (c.up ? c.from : c.to);

/** Advance by dt and return the new feet position. `done` means control returns to the player. */
export function stepClimb(c: Climb, dt: number): { position: Point; done: boolean } {
  c.time += dt;
  if (c.phase === 'climb') {
    const p = Math.min(1, c.time / c.duration);
    if (c.slipAt !== null && p >= c.slipAt) {
      c.phase = 'fall';
      c.time = 0;
      c.slipFrom = mix(c.from, c.to, c.slipAt);
      return { position: c.slipFrom, done: false };
    }
    return { position: mix(c.from, c.to, p), done: p >= 1 };
  }
  if (c.phase === 'fall') {
    const p = Math.min(1, c.time / FALL_TIME);
    const position = mix(c.slipFrom, landing(c), p * p);
    if (p >= 1) { c.phase = 'stun'; c.time = 0; }
    return { position, done: false };
  }
  return { position: landing(c), done: c.time >= STUN_TIME };
}
