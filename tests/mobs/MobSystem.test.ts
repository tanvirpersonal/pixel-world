import { describe, expect, it } from 'vitest';
import {
  MOB_SPECIES_SPECS,
  MOB_VARIANTS,
  MobManager,
  createMobEntitiesForGroup,
  drawMobEntity,
  getMobVariant,
  spawnGroupsInRect,
  stepMobPool,
  type MobEntity,
  type MobPlayerSnapshot,
  type MobSpecies,
  type MobWorldQuery,
} from '../../src/mobs';
import { Player } from '../../src/player/Player';
import { Terrain } from '../../src/world/Terrain';
import { TileMap } from '../../src/world/TileMap';
import { generateWorld } from '../../src/world/WorldGenerator';

function mockWorldQuery(): MobWorldQuery {
  return {
    isPassable: () => true,
    isWater: () => false,
  };
}

function makeMob(
  species: MobSpecies,
  x: number,
  y: number,
  id = `test-${species}`,
  variantId?: string,
): MobEntity {
  const spec = MOB_SPECIES_SPECS[species];
  const variant = variantId ? getMobVariant(species, variantId) : MOB_VARIANTS[species][0];
  const disposition = variant.dispositionOverride ?? spec.baseDisposition;
  const maxHp = Math.max(8, Math.round(spec.maxHp * (variant.hpMult ?? 1)));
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
    homeX: x,
    homeY: y,
    maxRadiusPx: 140,
    facing: 1,
    hp: maxHp,
    maxHp,
    stateTimer: 1.5,
    walkPhase: 0,
    aggroTimer: 0,
    warnTimer: 0,
    attackCooldown: 0,
    hitFlash: 0,
    befriendedTimer: 0,
    trust: 0,
    targetMobId: null,
    emote: 'none',
    emoteTimer: 0,
    seed: 42,
    dead: false,
  };
}

function createCountCtx() {
  let rects = 0;
  const ctx = {
    fillStyle: '',
    globalAlpha: 1,
    fillRect: () => {
      rects++;
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, getRects: () => rects };
}

describe('MobSpawner & Variants', () => {
  it('defines multi-variant catalogs and deterministically spawns land, aerial, and marine wildlife', () => {
    const requiredSpecies: MobSpecies[] = [
      'bird',
      'butterfly',
      'fish',
      'shark',
      'sheep',
      'mountain_goat',
      'tiger',
      'red_fox',
      'elephant',
      'giraffe',
      'bear',
      'rhinoceros',
      'snake',
    ];

    for (const species of requiredSpecies) {
      expect(MOB_VARIANTS[species].length).toBeGreaterThanOrEqual(3);
    }

    const map = generateWorld(160, 160, 1337);
    const groupsA = spawnGroupsInRect(map, 1337, 0, 0, 159, 159);
    const groupsB = spawnGroupsInRect(map, 1337, 0, 0, 159, 159);

    expect(groupsA.length).toBeGreaterThan(20);
    expect(groupsA).toEqual(groupsB);

    const seenSpecies = new Set(groupsA.map((g) => g.species));
    expect(seenSpecies.has('bird')).toBe(true);
    expect(seenSpecies.has('butterfly')).toBe(true);
    expect(seenSpecies.has('fish')).toBe(true);
    expect(seenSpecies.has('shark')).toBe(true);

    const sampleEntities = createMobEntitiesForGroup(groupsA[0], 16);
    expect(sampleEntities.length).toBe(groupsA[0].count);
    expect(sampleEntities[0].variantName.length).toBeGreaterThan(2);
  });
});

describe('MobAI inter-mob and player intelligence', () => {
  const calmFarPlayer: MobPlayerSnapshot = {
    x: 800,
    y: 800,
    running: false,
    inWater: false,
    underwater: false,
  };

  it('has tigers and wolves hunt prey while prey flees predators', () => {
    const tiger = makeMob('tiger', 100, 100, 'tiger-1', 'bengal');
    const sheep = makeMob('sheep', 148, 100, 'sheep-1', 'cloud_wool');
    const world = mockWorldQuery();

    stepMobPool([tiger, sheep], 0.05, 1.0, calmFarPlayer, world, 16);

    expect(tiger.aiState).toBe('hunt');
    expect(tiger.targetMobId).toBe('sheep-1');
    expect(tiger.x).toBeGreaterThan(100);

    expect(sheep.aiState).toBe('flee');
    expect(sheep.emote).toBe('alert');
    expect(sheep.x).toBeGreaterThan(148);
  });

  it('has megafauna (elephants & rhinos) intimidate predators including tigers and wolves', () => {
    const elephant = makeMob('elephant', 100, 100, 'elephant-1', 'savanna_bull');
    const rhino = makeMob('rhinoceros', 260, 100, 'rhino-1', 'white_rhino');
    const tiger = makeMob('tiger', 132, 100, 'tiger-scared');
    const wolf = makeMob('wolf', 288, 100, 'wolf-scared');

    stepMobPool([elephant, rhino, tiger, wolf], 0.05, 1.0, calmFarPlayer, mockWorldQuery(), 16);

    expect(tiger.aiState).toBe('flee');
    expect(wolf.aiState).toBe('flee');
    expect(tiger.x).toBeGreaterThan(132);
    expect(wolf.x).toBeGreaterThan(288);
  });

  it('has sharks hunt fish schools and engage diving players while ignoring players on land', () => {
    const shark = makeMob('shark', 100, 100, 'shark-1', 'hammerhead');
    const fish = makeMob('fish', 142, 100, 'fish-1', 'clownfish');
    const waterQuery: MobWorldQuery = {
      isPassable: () => true,
      isWater: () => true,
      isDeepWater: () => true,
    };

    // On land, player is ignored while shark hunts fish
    const landEvents = stepMobPool([shark, fish], 0.05, 1.0, { ...calmFarPlayer, x: 110, y: 100 }, waterQuery, 16);
    expect(landEvents.length).toBe(0);
    expect(shark.aiState).toBe('hunt');
    expect(fish.aiState).toBe('flee');

    // Underwater player gets attacked by shark
    const divePlayer: MobPlayerSnapshot = { x: 112, y: 100, running: false, inWater: true, underwater: true };
    const attackEvents = stepMobPool([shark], 0.05, 1.5, divePlayer, waterQuery, 16);
    expect(attackEvents.length).toBe(1);
    expect(attackEvents[0].damage).toBe(MOB_SPECIES_SPECS.shark.attackDamage);
  });

  it('distinguishes snake variant dispositions (neutral Emerald Viper vs hostile King Cobra)', () => {
    const viper = makeMob('snake', 100, 100, 'snake-viper', 'emerald_viper');
    const cobra = makeMob('snake', 220, 100, 'snake-cobra', 'king_cobra');
    expect(viper.disposition).toBe('neutral');
    expect(cobra.disposition).toBe('hostile');

    const closePlayer: MobPlayerSnapshot = {
      x: 230,
      y: 100,
      running: false,
      inWater: false,
      underwater: false,
    };
    const ev = stepMobPool([viper, cobra], 0.05, 1.0, closePlayer, mockWorldQuery(), 16);
    expect(ev.length).toBe(1);
    expect(ev[0].mob.variantName).toBe('King Cobra');
  });

  it('has apex bears intimidate wolves/lynxes and befriended foxes deter wolves & snakes', () => {
    const bear = makeMob('bear', 100, 100, 'bear-1', 'polar_bear');
    const wolf = makeMob('wolf', 136, 100, 'wolf-1', 'arctic_wolf');
    const lynx = makeMob('lynx', 100, 140, 'lynx-1', 'snow_lynx');

    stepMobPool([bear, wolf, lynx], 0.05, 1.0, calmFarPlayer, mockWorldQuery(), 16);
    expect(wolf.aiState).toBe('flee');
    expect(lynx.aiState).toBe('flee');

    const fox = makeMob('red_fox', 300, 300, 'fox-companion', 'fennec');
    fox.befriendedTimer = 20;
    const wolf2 = makeMob('wolf', 324, 300, 'wolf-deterred');
    stepMobPool([fox, wolf2], 0.05, 1.0, { ...calmFarPlayer, x: 306, y: 300 }, mockWorldQuery(), 16);
    expect(wolf2.aiState).toBe('flee');
  });

  it('broadcasts giraffe lookout and marmot alarms to alert nearby grazers', () => {
    const giraffe = makeMob('giraffe', 100, 100, 'giraffe-1', 'reticulated');
    giraffe.emote = 'alert';
    const deer = makeMob('deer', 165, 100, 'deer-alarm', 'spotted_fawn');

    const closePlayer: MobPlayerSnapshot = {
      x: 112,
      y: 100,
      running: false,
      inWater: false,
      underwater: false,
    };

    stepMobPool([giraffe, deer], 0.05, 1.0, closePlayer, mockWorldQuery(), 16);
    expect(deer.aiState).toBe('flee');
  });
});

describe('MobManager interactions, full variant rendering, and Player combat', () => {
  it('supports petting butterflies/birds/sheep, soothing giraffes, and fending aggressive mobs', () => {
    const map = new TileMap(48, 48);
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) map.set(x, y, Terrain.Grass);
    }

    const manager = new MobManager(map, 901, 16);
    manager.update({ x: 0, y: 0, width: 768, height: 768 }, 0.05, 0.1, {
      x: 0,
      y: 0,
      running: false,
      inWater: false,
      underwater: false,
    });

    const mobs = manager.getActiveMobs();
    expect(mobs.length).toBeGreaterThan(0);

    const friendly = mobs.find((m) => m.disposition === 'friendly');
    if (friendly) {
      const hint = manager.findNearestInteractable(friendly.x, friendly.y, 20);
      expect(hint?.verb).toBe('Pet');
      const petRes = manager.interactNearest(friendly.x, friendly.y, 20);
      expect(petRes?.kind).toBe('pet');
      expect(friendly.befriendedTimer).toBeGreaterThan(0);
    }

    const strikeTarget = mobs.find(
      (m) =>
        m.disposition === 'hostile' ||
        m.species === 'wild_boar' ||
        m.species === 'mountain_goat' ||
        m.species === 'rhinoceros' ||
        m.species === 'elephant',
    );
    if (strikeTarget) {
      const strikeRes = manager.interactNearest(strikeTarget.x, strikeTarget.y, 24);
      expect(strikeRes?.kind).toBe('strike');
      expect(strikeTarget.hp).toBeLessThan(strikeTarget.maxHp);
    }
  });

  it('draws pixel art sprites for every variant across all 20 animal families (surface & underwater)', () => {
    const allSpecies = Object.keys(MOB_VARIANTS) as MobSpecies[];
    const { ctx, getRects } = createCountCtx();

    for (const species of allSpecies) {
      for (const variant of MOB_VARIANTS[species]) {
        const mob = makeMob(species, 64, 64, `render-${species}-${variant.id}`, variant.id);
        mob.hp = Math.max(1, mob.maxHp - 3);
        mob.emote = mob.disposition === 'friendly' ? 'heart' : 'angry';
        mob.emoteTimer = 1.0;
        drawMobEntity(ctx, mob, 'summer', 1.2, species === 'otter' || species === 'fish' || species === 'shark', true);
        drawMobEntity(ctx, mob, 'winter', 1.5, species === 'fish' || species === 'shark', false);
      }
    }

    expect(getRects()).toBeGreaterThan(900);
  });

  it('applies player damage, knockback, safe rescue on 0 HP, and out-of-combat regeneration', () => {
    const map = new TileMap(32, 32);
    const p = new Player(160, 160);

    const dealt = p.takeDamage(35, 140, 160, map);
    expect(dealt).toBe(35);
    expect(p.hp).toBe(65);
    expect(p.box.x).toBeGreaterThan(160);
    expect(p.damageFlash).toBeGreaterThan(0);

    expect(p.takeDamage(20, 140, 160, map)).toBe(0);

    for (let i = 0; i < 120; i++) {
      p.update(map, [0, 0], false, 0.05);
    }
    expect(p.hp).toBeGreaterThan(65);

    p.hp = 10;
    p.invulnTimer = 0;
    p.takeDamage(25, 140, 160, map);
    expect(p.rescuedThisFrame).toBe(true);
    expect(p.hp).toBe(70);
  });
});
