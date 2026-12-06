import { createAnimal, type Carcass, type Egg } from './ecology';
import type { AnimalEntity, AnimalSpecies, LifeState } from './types';

/** Saves animals that births, deaths or hunts have changed, plus remains and eggs. */

export const WILDLIFE_STORAGE_KEY = 'pixel-world-wildlife-v1';
const MAX_ANIMALS = 320;

interface SavedAnimal {
  id: string;
  s: AnimalSpecies;
  v: string;
  x: number;
  y: number;
  hx: number;
  hy: number;
  hp: number;
  seed: number;
  life: LifeState;
  tm?: boolean;
  pt?: number;
}

export interface WildlifeSave {
  version: 1;
  seed: number;
  groups: Record<string, SavedAnimal[]>;
  carcasses: Carcass[];
  eggs: Egg[];
}

const r = (n: number): number => Math.round(n * 10) / 10;

export function serializeWildlife(
  seed: number,
  groups: ReadonlyMap<string, AnimalEntity[]>,
  touched: ReadonlySet<string>,
  carcasses: readonly Carcass[],
  eggs: readonly Egg[],
  near: { x: number; y: number },
): WildlifeSave {
  const ranked = [...touched]
    .filter((id) => groups.has(id))
    .map((id) => {
      const live = groups.get(id)!.filter((a) => !a.dead);
      const d = live.length ? Math.min(...live.map((a) => Math.hypot(a.x - near.x, a.y - near.y))) : 0;
      return { id, live, d };
    })
    .sort((a, b) => a.d - b.d);
  const out: Record<string, SavedAnimal[]> = {};
  let count = 0;
  for (const g of ranked) {
    if (count + g.live.length > MAX_ANIMALS) continue;
    count += g.live.length;
    out[g.id] = g.live.map((a) => ({
      id: a.id, s: a.species, v: a.variantId, x: r(a.x), y: r(a.y), hx: r(a.homeX), hy: r(a.homeY),
      hp: r(a.hp), seed: a.seed, life: { ...a.life! },
      ...(a.tamed ? { tm: true, pt: r(a.produceTimer ?? 45) } : {}),
    }));
  }
  return { version: 1, seed, groups: out, carcasses: carcasses.map((c) => ({ ...c, loot: c.loot.map((l) => ({ ...l })) })), eggs: eggs.map((e) => ({ ...e })) };
}

export function restoreAnimals(list: readonly SavedAnimal[]): AnimalEntity[] {
  return list.map((s) => {
    const a = createAnimal(s.s, s.id, s.x, s.y, s.seed, { variantId: s.v, home: { x: s.hx, y: s.hy } });
    a.life = s.life;
    a.hp = Math.min(s.hp, a.maxHp);
    if (s.tm) {
      a.tamed = true;
      a.disposition = 'friendly';
      a.befriendedTimer = 180;
      a.produceTimer = typeof s.pt === 'number' ? s.pt : 45;
    }
    const young = s.life.age < s.life.lifespan && a.life.motherId !== null;
    if (young) a.maxHp = Math.max(4, Math.round(a.maxHp * 0.5));
    return a;
  });
}

function storage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

export function writeWildlife(save: WildlifeSave): void {
  try {
    storage()?.setItem(WILDLIFE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // storage full or blocked: wildlife simply is not remembered
  }
}

export function readWildlife(seed: number): WildlifeSave | null {
  try {
    const raw = storage()?.getItem(WILDLIFE_STORAGE_KEY);
    if (!raw) return null;
    const save = JSON.parse(raw) as WildlifeSave;
    return save.version === 1 && save.seed === seed && save.groups ? save : null;
  } catch {
    return null;
  }
}
