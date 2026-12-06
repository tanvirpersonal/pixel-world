import { hash2 } from '../../world/WorldGenerator';
import type { NpcCitizen } from './NpcTypes';

export interface Raider { id: string; x: number; y: number; hp: number; cooldown: number; facing: 1 | -1 }
export interface RaidState { raiders: Raider[]; day: number; elapsed: number }
export type RaidOutcome = 'won' | 'lost' | null;

export const RAID_FIRST_DAY = 4;
export const RAID_TIMEOUT = 80;
const RAIDER_SPEED = 22;
const RAIDER_HP = 14;

const isDefender = (n: NpcCitizen) => n.age >= 16 && (n.job === 'guard' || n.traits.includes('brave'));

/** Deterministic: strong villages are raided less often, never before RAID_FIRST_DAY, and not two days in a row. */
export function shouldRaid(seed: number, day: number, lastRaidDay: number, citizens: readonly NpcCitizen[]): boolean {
  if (day < RAID_FIRST_DAY || day - lastRaidDay < 3) return false;
  const living = citizens.filter((n) => n.alive);
  if (living.length === 0) return false;
  const defenders = living.filter(isDefender).length;
  const chance = Math.max(0.12, 0.45 - defenders * 0.07);
  return hash2(seed, day, 77) < chance;
}

/** More defenders attract a slightly bigger band, so raids stay a challenge. */
export function spawnRaid(seed: number, day: number, cx: number, cy: number, citizens: readonly NpcCitizen[]): RaidState {
  const defenders = citizens.filter((n) => n.alive && isDefender(n)).length;
  const count = 2 + Math.min(4, Math.floor(day / 4)) + (defenders >= 3 ? 1 : 0);
  const base = hash2(seed, day, 78) * Math.PI * 2;
  const raiders: Raider[] = [];
  for (let i = 0; i < count; i++) {
    const a = base + i * 0.35;
    raiders.push({ id: `raider-${day}-${i}`, x: cx + Math.cos(a) * 280, y: cy + Math.sin(a) * 280, hp: RAIDER_HP, cooldown: 0, facing: 1 });
  }
  return { raiders, day, elapsed: 0 };
}

/** Moves raiders, resolves fights and returns 'won' (all raiders down) or 'lost' (they ran out the clock). */
export function stepRaid(raid: RaidState, dt: number, citizens: readonly NpcCitizen[], isSafe: (n: NpcCitizen) => boolean): RaidOutcome {
  raid.elapsed += dt;
  const targets = citizens.filter((n) => n.alive && !isSafe(n));
  for (const r of raid.raiders) {
    r.cooldown = Math.max(0, r.cooldown - dt);
    let target: NpcCitizen | null = null, best = Infinity;
    for (const n of targets) { const d = Math.hypot(n.x - r.x, n.y - r.y); if (d < best) { best = d; target = n; } }
    if (target && best > 9) {
      const k = RAIDER_SPEED * dt / best;
      r.x += (target.x - r.x) * k; r.y += (target.y - r.y) * k;
      r.facing = target.x >= r.x ? 1 : -1;
    } else if (target && r.cooldown <= 0) {
      target.health = Math.max(0, target.health - 7);
      target.action = 'fleeing';
      if (target.health <= 0) target.alive = false;
      r.cooldown = 1;
    }
    // Defenders within reach strike back.
    for (const n of citizens) {
      if (!n.alive || !isDefender(n) || isSafe(n)) continue;
      if (Math.hypot(n.x - r.x, n.y - r.y) < 22) {
        n.action = 'fighting';
        r.hp -= 5 * dt / 0.65 * (n.job === 'guard' ? 1.3 : 1);
      }
    }
  }
  raid.raiders = raid.raiders.filter((r) => r.hp > 0);
  if (raid.raiders.length === 0) return 'won';
  if (raid.elapsed >= RAID_TIMEOUT) return 'lost';
  return null;
}
