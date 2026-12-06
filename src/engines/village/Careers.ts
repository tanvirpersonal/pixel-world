import { hash2 } from '../../world/WorldGenerator';
import type { NpcCitizen, NpcJob, NpcTrait } from './NpcTypes';

export const CAREER_AGE = 16;
export const JOBS: readonly NpcJob[] = ['farmer', 'woodcutter', 'hunter', 'builder', 'guard', 'trader'];

const LIKES: Record<NpcTrait, readonly NpcJob[]> = {
  strong: ['woodcutter', 'builder', 'guard'], brave: ['guard', 'hunter'], clever: ['trader', 'builder'],
  hardworking: ['farmer', 'builder', 'woodcutter'], curious: ['hunter', 'trader'], kind: ['farmer', 'trader'],
  social: ['trader'], cautious: ['farmer', 'builder'],
};

/** How many workers the village wants in each job for its current population. */
export function wantedWorkers(job: NpcJob, population: number): number {
  const share: Record<NpcJob, number> = { farmer: 0.28, woodcutter: 0.16, hunter: 0.14, builder: 0.14, guard: 0.18, trader: 0.1 };
  return Math.max(1, Math.round(population * share[job]));
}

/** A young villager picks the job that suits their traits, their parents and what the village is short of. */
export function chooseCareer(child: NpcCitizen, all: readonly NpcCitizen[], seed: number): NpcJob {
  const adults = all.filter((n) => n.alive && n.age >= CAREER_AGE && n.id !== child.id);
  const parents = all.filter((n) => child.parentIds.includes(n.id));
  let best: NpcJob = 'farmer', bestScore = -Infinity;
  for (const job of JOBS) {
    let score = 0;
    for (const t of child.traits) if (LIKES[t].includes(job)) score += 2;
    if (parents.some((p) => p.job === job)) score += 1;
    const have = adults.filter((n) => n.job === job).length;
    score += Math.max(-2, Math.min(4, wantedWorkers(job, adults.length + 1) - have)) * 1.5;
    score += hash2(seed, Number(child.id.replace(/\D/g, '')) || 0, JOBS.indexOf(job) + 91) * 0.9;
    if (score > bestScore) { bestScore = score; best = job; }
  }
  return best;
}
