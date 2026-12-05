import { hash2 } from '../../world/WorldGenerator';
import { getAnimalSpec, getAnimalVariant, getBio, getVariants } from './registry';
import type { AnimalEntity, AnimalSpecies, Drop, LifeState } from './types';

/** Life cycle: birth, growth, hunger, breeding, death and what remains. */

export type DeathCause = 'age' | 'starved' | 'hunted' | 'player' | 'sting';
export type LifeEvent = 'birth' | 'age' | 'starved' | null;

export interface Egg {
  readonly id: string;
  readonly species: AnimalSpecies;
  readonly motherId: string;
  readonly variantId: string;
  readonly x: number;
  readonly y: number;
  timer: number;
}

export interface Loot {
  item: string;
  amount: number;
}

export interface Carcass {
  readonly id: string;
  readonly species: AnimalSpecies;
  readonly label: string;
  readonly variantId: string;
  readonly x: number;
  readonly y: number;
  loot: Loot[];
  /** Food left for scavengers. */
  meat: number;
  ttl: number;
}

const HUNGER_SECONDS = { herbivore: 200, omnivore: 260, carnivore: 420 } as const;

export function createLife(species: AnimalSpecies, seed: number, young = false, motherId: string | null = null): LifeState {
  const bio = getBio(species);
  const r = (salt: number) => hash2(seed & 0xffff, (seed >>> 16) & 0xffff, salt);
  return {
    sex: r(811) < 0.5 ? 'f' : 'm',
    age: young ? 0 : bio.maturity + r(823) * (bio.lifespan - bio.maturity) * 0.5,
    lifespan: bio.lifespan * (0.85 + r(827) * 0.3),
    hunger: young ? 10 : 10 + r(829) * 45,
    breedCooldown: young ? 0 : 40 + r(839) * 200,
    pregnant: 0,
    motherId,
    asleep: false,
    guard: 0,
    cache: 0,
  };
}

export function ensureLife(a: AnimalEntity): LifeState {
  // Animals created without life data behave as hungry adults.
  a.life ??= { ...createLife(a.species, a.seed), hunger: 60 };
  return a.life;
}

export function isYoung(a: AnimalEntity): boolean {
  return a.life !== undefined && a.life.age < getBio(a.species).maturity;
}

export function adultMaxHp(species: AnimalSpecies, variantId: string): number {
  const hp = getAnimalSpec(species).maxHp * (getAnimalVariant(species, variantId).hpMult ?? 1);
  return Math.max(8, Math.round(hp));
}

export function createAnimal(
  species: AnimalSpecies,
  id: string,
  x: number,
  y: number,
  seed: number,
  options: { variantId?: string; young?: boolean; motherId?: string | null; home?: { x: number; y: number } } = {},
): AnimalEntity {
  const spec = getAnimalSpec(species);
  const variants = getVariants(species);
  const variant = options.variantId
    ? getAnimalVariant(species, options.variantId)
    : variants[seed % variants.length];
  const disposition = variant.dispositionOverride ?? spec.baseDisposition;
  const full = adultMaxHp(species, variant.id);
  const maxHp = options.young ? Math.max(4, Math.round(full * 0.5)) : full;
  return {
    id,
    species,
    variantId: variant.id,
    variantName: variant.label,
    baseDisposition: disposition,
    disposition,
    aiState: 'idle',
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: options.home?.x ?? x,
    homeY: options.home?.y ?? y,
    maxRadiusPx: spec.habitat === 'air' ? 148 : 118,
    facing: seed % 2 === 0 ? 1 : -1,
    hp: maxHp,
    maxHp,
    stateTimer: 0.4 + (seed % 17) / 10,
    walkPhase: seed % 7,
    aggroTimer: 0,
    warnTimer: 0,
    attackCooldown: 0,
    hitFlash: 0,
    befriendedTimer: 0,
    trust: 0,
    targetMobId: null,
    emote: 'none',
    emoteTimer: 0,
    seed,
    dead: false,
    life: createLife(species, seed, options.young, options.motherId ?? null),
  };
}

/** Ages one animal. Returns what happened this tick. */
export function stepLife(a: AnimalEntity, dt: number): LifeEvent {
  if (a.dead) return null;
  const life = ensureLife(a);
  const bio = getBio(a.species);
  const wasYoung = life.age < bio.maturity;
  life.age += dt;
  life.breedCooldown = Math.max(0, life.breedCooldown - dt);
  life.hunger = Math.min(100, life.hunger + (dt * 100) / HUNGER_SECONDS[bio.diet] * (life.asleep ? 0.4 : 1));

  if (wasYoung && life.age >= bio.maturity) {
    a.maxHp = adultMaxHp(a.species, a.variantId);
    a.hp = a.maxHp;
    life.motherId = null;
  }
  if (life.cache > 0 && life.hunger > 55) {
    life.cache--;
    life.hunger -= 35;
  }
  if (life.age >= life.lifespan) {
    a.dead = true;
    return 'age';
  }
  if (life.hunger >= 100) {
    a.hp -= (a.maxHp * dt) / 90;
    if (a.hp <= 0) {
      a.hp = 0;
      a.dead = true;
      return 'starved';
    }
  } else if (life.hunger < 40 && a.hp < a.maxHp && a.hitFlash <= 0) {
    a.hp = Math.min(a.maxHp, a.hp + dt * 1.5);
  }
  if (life.pregnant > 0) {
    life.pregnant = Math.max(0, life.pregnant - dt);
    if (life.pregnant === 0) return 'birth';
  }
  return null;
}

export function canBreed(a: AnimalEntity): boolean {
  const life = a.life;
  return !!life && !a.dead && !isYoung(a) && life.breedCooldown <= 0 && life.pregnant <= 0 && life.hunger < 60;
}

/** Mates two animals. Egg layers return the egg; mammals and sharks become pregnant. */
export function breed(a: AnimalEntity, b: AnimalEntity): Egg | null {
  if (a.species !== b.species || !canBreed(a) || !canBreed(b) || a.life!.sex === b.life!.sex) return null;
  const mother = a.life!.sex === 'f' ? a : b;
  const bio = getBio(mother.species);
  for (const parent of [a, b]) {
    parent.life!.breedCooldown = bio.gestation + 260;
    parent.emote = 'heart';
    parent.emoteTimer = 1.8;
  }
  if (!bio.eggs) {
    mother.life!.pregnant = bio.gestation;
    return null;
  }
  return {
    id: `egg:${mother.id}:${Math.floor(mother.life!.age)}`,
    species: mother.species,
    motherId: mother.id,
    variantId: mother.variantId,
    x: mother.x,
    y: mother.y,
    timer: bio.gestation,
  };
}

/** Newborns from a pregnancy or a hatching egg. `room` limits crowding. */
export function offspring(
  origin: { species: AnimalSpecies; variantId: string; x: number; y: number; motherId: string; seed: number },
  idPrefix: string,
  room: number,
  rand: () => number = Math.random,
): AnimalEntity[] {
  const [min, max] = getBio(origin.species).litter;
  const count = Math.min(room, min + Math.floor(rand() * (max - min + 1)));
  const out: AnimalEntity[] = [];
  for (let i = 0; i < count; i++) {
    const seed = (origin.seed + 7919 * (i + 1) + Math.floor(rand() * 100000)) >>> 0;
    out.push(
      createAnimal(origin.species, `${idPrefix}+${seed.toString(36)}${i}`, origin.x + i * 3 - 3, origin.y + 2, seed, {
        variantId: origin.variantId,
        young: true,
        motherId: origin.motherId,
      }),
    );
  }
  return out;
}

/** Species-related drops. The first item is always present; young animals leave only that. */
export function rollLoot(species: AnimalSpecies, young: boolean, rand: () => number = Math.random): Loot[] {
  const drops: readonly Drop[] = getBio(species).drops;
  const list = young ? drops.slice(0, 1) : drops;
  const out: Loot[] = [];
  list.forEach((d, i) => {
    const floor = i === 0 ? Math.max(1, d.min) : d.min;
    const amount = young ? 1 : floor + Math.floor(rand() * (Math.max(floor, d.max) - floor + 1));
    if (amount > 0) out.push({ item: d.item, amount });
  });
  return out;
}

export function createCarcass(a: AnimalEntity, cause: DeathCause, rand: () => number = Math.random): Carcass {
  let loot = rollLoot(a.species, isYoung(a), rand);
  // A hunter eats most of its kill.
  if (cause === 'hunted') loot = loot.slice(0, 1);
  return {
    id: `remains:${a.id}`,
    species: a.species,
    label: a.variantName,
    variantId: a.variantId,
    x: a.x,
    y: a.y,
    loot,
    meat: getBio(a.species).size * (cause === 'hunted' ? 8 : 18),
    ttl: cause === 'player' ? 90 : 45,
  };
}
