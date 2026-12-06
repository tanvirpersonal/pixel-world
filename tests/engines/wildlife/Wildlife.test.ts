import { describe, expect, it } from 'vitest';
import {
  ALL_SPECIES,
  breed,
  canEat,
  createAnimal,
  createCarcass,
  drawAnimal,
  getBio,
  getVariants,
  isYoung,
  offspring,
  speciesInGroup,
  stepLife,
  stepWildlife,
  type AnimalEntity,
  type BrainContext,
} from '../../../src/engines/wildlife';
import { MobManager } from '../../../src/mobs';
import { Terrain } from '../../../src/world/Terrain';
import { TileMap } from '../../../src/world/TileMap';

const farAway = { x: 9000, y: 9000, running: false, inWater: false, underwater: false };

function context(extra: Partial<BrainContext> = {}): BrainContext {
  return {
    dt: 0.05,
    time: 1,
    player: farAway,
    world: { isPassable: () => true, isWater: () => false, hasPlant: () => true },
    tileSize: 16,
    progress: 0.2,
    season: 'summer',
    carcasses: [],
    ...extra,
  };
}

function adult(species: Parameters<typeof createAnimal>[0], x: number, id: string): AnimalEntity {
  const a = createAnimal(species, id, x, 100, 5);
  a.life!.hunger = 0;
  a.life!.breedCooldown = 999;
  return a;
}

describe('science groups', () => {
  it('classifies every species with drops and a closed food chain', () => {
    expect(ALL_SPECIES.length).toBe(39);
    expect(speciesInGroup('mammal').length).toBe(20);
    expect(speciesInGroup('amphibian')).toEqual(['frog', 'salamander']);
    for (const s of ALL_SPECIES) {
      expect(getBio(s).drops.length).toBeGreaterThan(0);
      for (const prey of getBio(s).prey) expect(ALL_SPECIES).toContain(prey);
    }
    expect(canEat('snake', 'frog')).toBe(true);
    expect(canEat('frog', 'grasshopper')).toBe(true);
    expect(canEat('eagle', 'snake')).toBe(true);
    expect(canEat('meadow_rabbit', 'wolf')).toBe(false);
  });
});

describe('life cycle', () => {
  it('breeds, gives birth, and grows the young into adults', () => {
    const mum = adult('deer', 100, 'g#0');
    const dad = adult('deer', 104, 'g#1');
    mum.life!.sex = 'f';
    dad.life!.sex = 'm';
    mum.life!.breedCooldown = dad.life!.breedCooldown = 0;
    expect(breed(mum, dad)).toBeNull();
    expect(mum.life!.pregnant).toBeGreaterThan(0);
    mum.life!.pregnant = 0.01;
    expect(stepLife(mum, 0.05)).toBe('birth');
    const [baby] = offspring({ species: 'deer', variantId: mum.variantId, x: 100, y: 100, motherId: mum.id, seed: 3 }, 'g', 4);
    expect(isYoung(baby)).toBe(true);
    expect(baby.maxHp).toBeLessThan(mum.maxHp);
    baby.life!.age = getBio('deer').maturity - 0.01;
    stepLife(baby, 0.05);
    expect(isYoung(baby)).toBe(false);
    expect(baby.maxHp).toBe(mum.maxHp);
  });

  it('lays eggs for egg-laying groups', () => {
    const a = adult('turtle', 100, 'g#0');
    const b = adult('turtle', 102, 'g#1');
    a.life!.sex = 'f';
    b.life!.sex = 'm';
    a.life!.breedCooldown = b.life!.breedCooldown = 0;
    expect(breed(a, b)?.species).toBe('turtle');
    expect(a.life!.pregnant).toBe(0);
  });

  it('dies of old age and of starvation, leaving related drops', () => {
    const old = adult('wolf', 100, 'old');
    old.life!.age = old.life!.lifespan;
    expect(stepLife(old, 0.05)).toBe('age');
    const hungry = adult('sheep', 100, 'hungry');
    hungry.life!.hunger = 100;
    hungry.hp = 0.001;
    expect(stepLife(hungry, 0.05)).toBe('starved');
    expect(createCarcass(old, 'player', () => 0).loot[0].item).toBe('Wolf Pelt');
    expect(createCarcass(hungry, 'player', () => 0).loot[0].item).toBe('Wool');
  });
});

describe('behaviour', () => {
  it('lets a hungry hunter kill and eat prey, but leaves it alone when full', () => {
    const lion = adult('lion', 100, 'lion');
    const zebra = adult('zebra', 108, 'zebra');
    zebra.hp = 1;
    expect(stepWildlife([lion, zebra], context()).kills.length).toBe(0);
    lion.life!.hunger = 70;
    lion.attackCooldown = 0;
    zebra.x = lion.x + 8;
    zebra.y = lion.y;
    const result = stepWildlife([lion, zebra], context({ time: 0.6 }));
    expect(result.kills[0]?.prey.id).toBe('zebra');
    expect(lion.life!.hunger).toBeLessThan(70);
  });

  it('uses unique defences', () => {
    const hedgehog = adult('hedgehog', 108, 'h');
    const turtle = adult('turtle', 308, 't');
    const fox = adult('red_fox', 100, 'f');
    const shark = adult('shark', 300, 's');
    fox.life!.hunger = shark.life!.hunger = 80;
    stepWildlife([fox, hedgehog, shark, turtle], context());
    expect(hedgehog.life!.guard).toBeGreaterThan(0);
    expect(turtle.life!.guard).toBeGreaterThan(0);
  });

  it('sleeps in off hours and grazes when hungry', () => {
    const sheep = adult('sheep', 100, 'sheep');
    stepWildlife([sheep], context({ progress: 0.85 }));
    expect(sheep.life!.asleep).toBe(true);
    sheep.life!.hunger = 50;
    stepWildlife([sheep], context({ progress: 0.2 }));
    expect(sheep.aiState).toBe('graze');
    expect(sheep.life!.hunger).toBeLessThan(50);
  });
});

describe('manager drops', () => {
  it('gives the signature drop on a kill and the rest from the remains', () => {
    const map = new TileMap(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) map.set(x, y, Terrain.Grass);
    const manager = new MobManager(map, 901, 16);
    const view = { x: 0, y: 0, width: 1024, height: 1024 };
    manager.update(view, 0.05, 0.1, { ...farAway, running: true });
    const target = manager.getActiveMobs()[0];
    target.hp = 1;
    const kill = manager.interactNearest(target.x, target.y, 6, false, false, 50)!;
    expect(kill.defeated).toBe(true);
    expect(kill.rewardAmount).toBeGreaterThan(0);
    expect(manager.getActiveMobs()).not.toContain(target);
    const more = manager.findNearestInteractable(target.x, target.y, 3);
    if (manager.getCarcasses()[0].loot.length) expect(more?.verb).toBe('Loot');
  });

  it('draws every variant of every species', () => {
    let rects = 0;
    const ctx = { fillStyle: '', fillRect: () => rects++ } as unknown as CanvasRenderingContext2D;
    for (const species of ALL_SPECIES) {
      for (const v of getVariants(species)) {
        const a = createAnimal(species, 'r', 50, 50, 3, { variantId: v.id });
        const before = rects;
        drawAnimal(ctx, a, 'summer', 1, false, true);
        expect(rects, `${species}/${v.id}`).toBeGreaterThan(before + 3);
      }
    }
  });
});

describe('wildlife save', () => {
  it('remembers deaths, births and remains after a reload', () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
      addEventListener: () => undefined,
    };
    try {
      const map = new TileMap(64, 64);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) map.set(x, y, Terrain.Grass);
      const view = { x: 0, y: 0, width: 1024, height: 1024 };
      const first = new MobManager(map, 901, 16);
      first.update(view, 0.05, 0.1, { ...farAway, running: true });
      const target = first.getActiveMobs()[0];
      const before = first.getActiveMobs().length;
      expect(first.interactNearest(target.x, target.y, 0.5, false, false, 999)?.defeated).toBe(true);
      first.save();
      const second = new MobManager(map, 901, 16);
      second.update(view, 0.05, 0.1, farAway);
      expect(second.getActiveMobs().some((m) => m.id === target.id)).toBe(false);
      expect(second.getActiveMobs().length).toBe(before - 1);
      expect(second.getCarcasses().length).toBeGreaterThan(0);
      expect(new MobManager(map, 5, 16).getCarcasses().length).toBe(0);
    } finally {
      delete (globalThis as unknown as { window?: unknown }).window;
    }
  });
});
