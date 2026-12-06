import type { Season } from '../../pixel-trees/src/index.js';
import {
  animalGroupsInRect,
  createAnimal,
  createAnimalsForGroup,
  createCarcass,
  drawAnimal,
  drawCarcass,
  drawEgg,
  ensureLife,
  getAnimalSpec,
  getAnimalVariant,
  getBio,
  GROUP_TRAITS,
  offspring,
  readWildlife,
  restoreAnimals,
  serializeWildlife,
  writeWildlife,
  stepLife,
  stepWildlife,
  type AnimalEntity,
  type AnimalSpecies,
  type Carcass,
  type DeathCause,
  type Egg,
  type PlantFood,
  type WildlifeWorld,
} from '../engines/wildlife';
import { Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';
import { worldClock } from '../world/TimeCycle';
import { stepMobPool, type MobAttackEvent } from './MobAI';
import { createMobEntitiesForGroup, spawnGroupsInRect } from './MobSpawner';
import type {
  MobDepthItem,
  MobEntity,
  MobInteractOutcome,
  MobInteractionHint,
  MobPlayerSnapshot,
  MobSpecies,
  MobWorldQuery,
} from './MobTypes';

interface MobParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'heart' | 'spark';
}

const TERRITORIAL_STRIKE_SPECIES = new Set<AnimalSpecies>([
  'wild_boar',
  'mountain_goat',
  'rhinoceros',
  'elephant',
  'snake',
  'crocodile',
  'bee',
  'spider',
  'crab',
]);

export const TAMEABLE_SPECIES = new Set<AnimalSpecies>([
  'sheep',
  'meadow_rabbit',
  'duck',
  'otter',
  'turtle',
  'red_fox',
  'deer',
]);

/** Most animals of one species allowed close together before breeding pauses. */
const CROWD_LIMIT = 6;
const CROWD_RADIUS = 170;
const TOTAL_LIMIT = 180;

/** Code outside this folder only reads the shared entity fields. */
const asMob = (a: AnimalEntity): MobEntity => a as unknown as MobEntity;

export class MobManager {
  /** Groups stay in memory after leaving view, so deaths and births are remembered for the session. */
  private readonly groups = new Map<string, AnimalEntity[]>();
  private activeIds = new Set<string>();
  private readonly giftedIds = new Set<string>();
  private readonly particles: MobParticle[] = [];
  private eggs: Egg[] = [];
  private carcasses: Carcass[] = [];
  private season: Season = 'summer';
  private hunting = false;
  private readonly touched = new Set<string>();
  private saveTimer = 0;
  private lastPlayer = { x: 0, y: 0 };
  private readonly worldQuery: WildlifeWorld;
  private readonly reflexWorld: MobWorldQuery;

  constructor(
    private readonly map: TileMap,
    private readonly seed: number,
    private readonly tileSize: number,
    isMountainWall: (tx: number, ty: number) => boolean = () => false,
  ) {
    const isWater = (tx: number, ty: number): boolean => {
      const t = this.map.get(tx, ty);
      return t === Terrain.Water || t === Terrain.DeepWater;
    };
    this.worldQuery = {
      isWater,
      hasPlant: (plant: PlantFood, tx: number, ty: number): boolean => {
        const t = this.map.get(tx, ty);
        if (plant === 'algae') return isWater(tx, ty) || t === Terrain.Sand;
        if (t === Terrain.Grass) return true;
        if (t === Terrain.Forest) return plant !== 'grass' && plant !== 'nectar';
        return t === Terrain.Foothills && (plant === 'grass' || plant === 'seeds');
      },
      isPassable: (species: AnimalSpecies, tx: number, ty: number): boolean => {
        if (!this.map.inBounds(tx, ty)) return false;
        const t = this.map.get(tx, ty);
        const spec = getAnimalSpec(species);
        if (spec.habitat === 'air') return t !== Terrain.DeepWater;
        if (spec.habitat === 'water') return isWater(tx, ty);
        if (t === Terrain.Water) return spec.canSwim;
        if (t === Terrain.DeepWater) return false;
        if (species === 'mountain_goat' || species === 'marmot') {
          return this.map.isWalkable(tx, ty) || t === Terrain.Mountain;
        }
        return this.map.isWalkable(tx, ty) && !isMountainWall(tx, ty);
      },
    };
    this.reflexWorld = {
      isWater,
      isDeepWater: (tx, ty) => this.map.get(tx, ty) === Terrain.DeepWater,
      isPassable: (species: MobSpecies, tx, ty) => this.worldQuery.isPassable(species, tx, ty),
    };
    this.restore();
    if (typeof window !== 'undefined') window.addEventListener('pagehide', () => this.save());
  }

  update(
    view: { x: number; y: number; width: number; height: number },
    dt: number,
    time: number,
    player: MobPlayerSnapshot,
  ): MobAttackEvent[] {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.hunting = player.running;
    this.lastPlayer = { x: player.x, y: player.y };
    this.saveTimer += clampedDt;
    if (this.saveTimer > 20) this.save();
    this.syncGroups(view);

    const pool = this.activeAnimals();
    for (const a of pool) {
      if (a.tamed) {
        a.disposition = 'friendly';
        a.befriendedTimer = Math.max(a.befriendedTimer, 120);
        const prev = a.produceTimer ?? 45;
        a.produceTimer = Math.max(0, prev - clampedDt);
        if (prev > 0 && a.produceTimer <= 0) {
          a.emote = 'heart';
          a.emoteTimer = 1.4;
        }
      }
      const event = stepLife(a, clampedDt);
      if (event === 'birth') this.birth(a);
      else if (event) this.bury(a, event);
    }

    const living = pool.filter((a) => !a.dead);
    const result = stepWildlife(living, {
      dt: clampedDt,
      time,
      player,
      world: this.worldQuery,
      tileSize: this.tileSize,
      progress: worldClock.progress,
      season: this.season,
      carcasses: this.carcasses,
    });
    for (const kill of result.kills) this.bury(kill.prey, 'hunted');
    const hunted = new Set(result.kills.map((k) => k.prey));
    for (const a of living) if (a.dead && a.species === 'bee' && !hunted.has(a)) this.bury(a, 'sting');
    this.eggs.push(...result.eggs);
    this.stepEggs(clampedDt);

    for (const c of this.carcasses) c.ttl -= clampedDt;
    this.carcasses = this.carcasses.filter((c) => c.ttl > 0 && (c.loot.length > 0 || c.meat > 0));

    // Original AI handles how the first twenty species react to the player.
    const reflex = result.reflex.filter((a) => !a.dead) as MobEntity[];
    const attacks: MobAttackEvent[] = [
      ...stepMobPool(reflex, clampedDt, time, player, this.reflexWorld, this.tileSize),
      ...result.attacks.map((hit) => ({ mob: asMob(hit.mob), damage: hit.damage })),
    ];

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      } else {
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
      }
    }

    return attacks;
  }

  private syncGroups(view: { x: number; y: number; width: number; height: number }): void {
    const pad = 5;
    let minTx = Math.floor(view.x / this.tileSize) - pad;
    let minTy = Math.floor(view.y / this.tileSize) - pad;
    let maxTx = Math.ceil((view.x + view.width) / this.tileSize) + pad;
    let maxTy = Math.ceil((view.y + view.height) / this.tileSize) + pad;
    if (!this.map.infinite) {
      minTx = Math.max(0, minTx);
      minTy = Math.max(0, minTy);
      maxTx = Math.min(this.map.width - 1, maxTx);
      maxTy = Math.min(this.map.height - 1, maxTy);
    }

    const active = new Set<string>();
    const add = (id: string, create: () => AnimalEntity[]): void => {
      active.add(id);
      if (this.groups.has(id)) return;
      const members = create().filter((e) =>
        this.worldQuery.isPassable(e.species, Math.floor(e.x / this.tileSize), Math.floor(e.y / this.tileSize)),
      );
      for (const m of members) ensureLife(m);
      this.groups.set(id, members);
    };
    for (const g of spawnGroupsInRect(this.map, this.seed, minTx, minTy, maxTx, maxTy)) {
      add(g.groupId, () => {
        const members: AnimalEntity[] = createMobEntitiesForGroup(g, this.tileSize);
        members.forEach((m, i) => {
          m.life = createAnimal(m.species, m.id, m.x, m.y, m.seed).life;
          if (i < 2) m.life!.sex = i === 0 ? 'f' : 'm';
        });
        return members;
      });
    }
    for (const g of animalGroupsInRect(this.map, this.seed, minTx, minTy, maxTx, maxTy)) {
      add(g.groupId, () => createAnimalsForGroup(g, this.tileSize));
    }
    this.activeIds = active;
    // Forget the oldest far-away groups so long journeys stay light on memory.
    for (const id of this.groups.keys()) {
      if (this.groups.size <= 400) break;
      if (!active.has(id)) this.groups.delete(id);
    }
  }

  /** Writes changed groups, remains and eggs to browser storage. */
  save(): void {
    this.saveTimer = 0;
    if (this.touched.size === 0 && this.carcasses.length === 0 && this.eggs.length === 0) return;
    writeWildlife(serializeWildlife(this.seed, this.groups, this.touched, this.carcasses, this.eggs, this.lastPlayer));
  }

  private restore(): void {
    const saved = readWildlife(this.seed);
    if (!saved) return;
    for (const [id, list] of Object.entries(saved.groups)) {
      this.groups.set(id, restoreAnimals(list));
      this.touched.add(id);
    }
    this.carcasses = saved.carcasses;
    this.eggs = saved.eggs;
  }

  private activeAnimals(): AnimalEntity[] {
    const out: AnimalEntity[] = [];
    for (const [id, list] of this.groups) {
      const visible = this.activeIds.has(id);
      for (const m of list) if (!m.dead && (visible || m.befriendedTimer > 0)) out.push(m);
    }
    return out;
  }

  private groupIdOf(animalId: string): string {
    return animalId.split(/[#+]/)[0];
  }

  /** How many more animals of this species fit around a point. */
  private roomFor(species: AnimalSpecies, x: number, y: number): number {
    const pool = this.activeAnimals();
    const near = pool.filter((a) => a.species === species && Math.hypot(a.x - x, a.y - y) < CROWD_RADIUS).length;
    return Math.max(0, Math.min(CROWD_LIMIT - near, TOTAL_LIMIT - pool.length));
  }

  private join(motherId: string, babies: AnimalEntity[], home: { x: number; y: number }): void {
    const groupId = this.groupIdOf(motherId);
    this.touched.add(groupId);
    const list = this.groups.get(groupId) ?? [];
    for (const baby of babies) {
      baby.homeX = home.x;
      baby.homeY = home.y;
      list.push(baby);
    }
    this.groups.set(groupId, list);
  }

  private birth(mother: AnimalEntity): void {
    const babies = offspring(
      { species: mother.species, variantId: mother.variantId, x: mother.x, y: mother.y, motherId: mother.id, seed: mother.seed },
      this.groupIdOf(mother.id),
      this.roomFor(mother.species, mother.x, mother.y),
    );
    this.join(mother.id, babies, { x: mother.homeX, y: mother.homeY });
    if (babies.length) this.spawnParticles(mother.x, mother.y - 8, 'heart', 3);
  }

  private stepEggs(dt: number): void {
    for (const egg of this.eggs) {
      egg.timer -= dt;
      if (egg.timer > 0) continue;
      const babies = offspring(
        { species: egg.species, variantId: egg.variantId, x: egg.x, y: egg.y, motherId: egg.motherId, seed: egg.motherId.length * 7907 + Math.floor(egg.x) },
        this.groupIdOf(egg.motherId),
        this.roomFor(egg.species, egg.x, egg.y),
      );
      this.join(egg.motherId, babies, { x: egg.x, y: egg.y });
    }
    this.eggs = this.eggs.filter((e) => e.timer > 0);
  }

  private bury(animal: AnimalEntity, cause: DeathCause): Carcass {
    const carcass = createCarcass(animal, cause);
    animal.dead = true;
    this.touched.add(this.groupIdOf(animal.id));
    this.carcasses.push(carcass);
    if (this.carcasses.length > 60) this.carcasses.shift();
    return carcass;
  }

  getActiveMobs(): MobEntity[] {
    return this.activeAnimals().map(asMob);
  }

  /** Species of living animals currently within `radius` world pixels of `(px, py)`. */
  nearbySpecies(px: number, py: number, radius = 96): AnimalSpecies[] {
    const out = new Set<AnimalSpecies>();
    for (const a of this.activeAnimals()) {
      if (Math.hypot(a.x - px, a.y - py) <= radius) out.add(a.species);
    }
    return [...out];
  }

  /** Remains on the ground that can still be searched. */
  getCarcasses(): readonly Carcass[] {
    return this.carcasses;
  }

  getEggs(): readonly Egg[] {
    return this.eggs;
  }

  private nearestAnimal(px: number, py: number, maxDist: number, underwater: boolean, playerInWater: boolean): AnimalEntity | null {
    let best: AnimalEntity | null = null;
    let bestDist = maxDist;
    for (const m of this.activeAnimals()) {
      const habitat = getAnimalSpec(m.species).habitat;
      if (underwater && habitat !== 'water') continue;
      if (!underwater && habitat === 'water' && !playerInWater) continue;
      const d = Math.hypot(m.x - px, m.y - py);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  private nearestCarcass(px: number, py: number, maxDist: number): Carcass | null {
    return this.carcasses.find((c) => c.loot.length > 0 && Math.hypot(c.x - px, c.y - py) < maxDist) ?? null;
  }

  private remainsAsMob(c: Carcass): MobEntity {
    const body = createAnimal(c.species, c.id, c.x, c.y, 1, { variantId: c.variantId });
    return asMob({ ...body, variantName: c.label, disposition: 'neutral', hp: 0, dead: true });
  }

  /**
   * Pet or soothe calm animals. Holding Run while near one hunts it instead.
   * Remains are searched one item at a time.
   */
  findNearestInteractable(
    px: number,
    py: number,
    maxDist = 28,
    underwater = false,
    playerInWater = false,
  ): MobInteractionHint | null {
    const animal = this.nearestAnimal(px, py, maxDist, underwater, playerInWater);
    const remains = this.nearestCarcass(px, py, maxDist);
    if (remains && (!animal || animal.disposition !== 'hostile')) {
      return { mob: this.remainsAsMob(remains), verb: 'Loot', actionLabel: `Collect from ${remains.label}` };
    }
    if (!animal) return null;
    const mob = asMob(animal);
    const group = GROUP_TRAITS[getBio(animal.species).group].label;
    const name = `${animal.variantName} (${group})`;
    if (animal.tamed) {
      const spec = getAnimalSpec(animal.species);
      const gift = getAnimalVariant(animal.species, animal.variantId).dropOverride ?? spec.dropLabel;
      const ready = (animal.produceTimer ?? 99) <= 0;
      return {
        mob,
        verb: 'Pet',
        actionLabel: ready ? `Collect ${gift} (${animal.variantName})` : `Pet Tamed ${animal.variantName}`,
      };
    }
    if (animal.disposition === 'hostile' || TERRITORIAL_STRIKE_SPECIES.has(animal.species)) {
      return { mob, verb: 'Strike', actionLabel: `Fend ${name}` };
    }
    if (this.hunting) return { mob, verb: 'Strike', actionLabel: `Hunt ${name}` };
    if (animal.disposition === 'friendly') return { mob, verb: 'Pet', actionLabel: `Pet ${name}` };
    return { mob, verb: 'Soothe', actionLabel: `Soothe ${name}` };
  }

  interactNearest(
    px: number,
    py: number,
    maxDist = 28,
    underwater = false,
    playerInWater = false,
    strikeDamage = 18,
  ): MobInteractOutcome | null {
    const hint = this.findNearestInteractable(px, py, maxDist, underwater, playerInWater);
    if (!hint) return null;

    if (hint.verb === 'Loot') {
      const remains = this.nearestCarcass(px, py, maxDist)!;
      const loot = remains.loot.shift()!;
      this.spawnParticles(remains.x, remains.y - 4, 'spark', 4);
      return { mob: hint.mob, kind: 'strike', defeated: true, rewardLabel: loot.item, rewardAmount: loot.amount };
    }

    const mob = hint.mob;
    const animal = mob as unknown as AnimalEntity;
    const spec = getAnimalSpec(animal.species);
    const none = { mob, defeated: false, rewardLabel: null, rewardAmount: 0 };

    if (hint.verb === 'Pet') {
      mob.befriendedTimer = animal.tamed ? 180 : 28;
      mob.trust += 1;
      mob.emote = 'heart';
      mob.emoteTimer = 1.4;
      this.spawnParticles(mob.x, mob.y - 10, 'heart', 4);
      const gift = getAnimalVariant(animal.species, animal.variantId).dropOverride ?? spec.dropLabel;
      if (animal.tamed && (animal.produceTimer ?? 99) <= 0) {
        animal.produceTimer = 55;
        this.touched.add(this.groupIdOf(animal.id));
        return { ...none, kind: 'pet', rewardLabel: gift, rewardAmount: 1 };
      }
      let tamedNow = false;
      if (!animal.tamed && mob.trust >= 2 && TAMEABLE_SPECIES.has(animal.species)) {
        animal.tamed = true;
        animal.disposition = 'friendly';
        animal.befriendedTimer = 180;
        animal.produceTimer = 45;
        tamedNow = true;
        this.touched.add(this.groupIdOf(animal.id));
      }
      const firstGift = !this.giftedIds.has(mob.id);
      this.giftedIds.add(mob.id);
      return { ...none, kind: 'pet', rewardLabel: firstGift ? gift : null, rewardAmount: firstGift ? 1 : 0, tamedNow };
    }

    if (hint.verb === 'Soothe') {
      mob.trust += 1;
      mob.aiState = 'idle';
      mob.warnTimer = 0;
      mob.emote = 'heart';
      mob.emoteTimer = 1.2;
      if (animal.disposition === 'neutral') {
        animal.disposition = 'friendly';
        animal.befriendedTimer = 45;
      }
      this.spawnParticles(mob.x, mob.y - 10, 'heart', 3);
      return { ...none, kind: 'soothe' };
    }

    // Strike: shells and spines soften the blow.
    const life = ensureLife(animal);
    const armoured = life.guard > 0 && getBio(animal.species).unique === 'shell';
    mob.hp = Math.max(0, mob.hp - (armoured ? strikeDamage * 0.4 : strikeDamage));
    mob.hitFlash = 0.25;
    life.asleep = false;
    mob.aggroTimer = 12;
    mob.befriendedTimer = 0;
    if (spec.attackDamage > 0) {
      mob.disposition = 'hostile';
      mob.emote = 'angry';
    } else {
      mob.emote = 'alert';
    }
    mob.emoteTimer = 1.0;
    this.alertAllies(animal);

    // Knockback away from player
    const dx = mob.x - px;
    const dy = mob.y - py;
    const len = Math.hypot(dx, dy) || 1;
    const nx = mob.x + (dx / len) * 9;
    const ny = mob.y + (dy / len) * 9;
    if (this.worldQuery.isPassable(animal.species, Math.floor(nx / this.tileSize), Math.floor(ny / this.tileSize))) {
      mob.x = nx;
      mob.y = ny;
    }
    this.spawnParticles(mob.x, mob.y - 6, 'spark', 6);

    if (mob.hp > 0) return { ...none, kind: 'strike' };
    // The signature drop is taken at once; the rest stays with the remains.
    const carcass = this.bury(animal, 'player');
    const first = carcass.loot.shift()!;
    return { mob, kind: 'strike', defeated: true, rewardLabel: first.item, rewardAmount: first.amount };
  }

  /** Bees swarm and wolf or lion groups defend a struck member. */
  private alertAllies(struck: AnimalEntity): void {
    const unique = getBio(struck.species).unique;
    if (unique !== 'sting' && unique !== 'pack') return;
    for (const a of this.activeAnimals()) {
      if (a.species !== struck.species || Math.hypot(a.x - struck.x, a.y - struck.y) > 90) continue;
      a.disposition = 'hostile';
      a.aggroTimer = 10;
      ensureLife(a).asleep = false;
    }
  }

  private spawnParticles(x: number, y: number, kind: MobParticle['kind'], count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 80) this.particles.shift();
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * (kind === 'heart' ? 10 : 28),
        vy: kind === 'heart' ? -14 - Math.random() * 8 : -10 - Math.random() * 14,
        life: 0,
        maxLife: kind === 'heart' ? 0.75 : 0.35,
        color: kind === 'heart' ? '#ff6b9d' : i % 2 === 0 ? '#fff0c2' : '#d47448',
        kind,
      });
    }
  }

  getDepthItems(
    ctx: CanvasRenderingContext2D,
    view: { x: number; y: number; width: number; height: number },
    season: Season,
    time: number,
    underwater = false,
  ): MobDepthItem[] {
    this.season = season;
    const items: MobDepthItem[] = [];
    const pad = 36;
    const seen = (x: number, y: number): boolean =>
      x >= view.x - pad && y >= view.y - pad && x <= view.x + view.width + pad && y <= view.y + view.height + pad;

    if (!underwater) {
      for (const c of this.carcasses) if (seen(c.x, c.y)) items.push({ y: c.y - 1, draw: () => drawCarcass(ctx, c) });
      for (const e of this.eggs) if (seen(e.x, e.y)) items.push({ y: e.y - 1, draw: () => drawEgg(ctx, e, time) });
    }
    for (const m of this.activeAnimals()) {
      if (!seen(m.x, m.y)) continue;
      const habitat = getAnimalSpec(m.species).habitat;
      if (underwater && habitat !== 'water') continue;
      const onWater = this.worldQuery.isWater(Math.floor(m.x / this.tileSize), Math.floor(m.y / this.tileSize));
      items.push({
        y: habitat === 'air' ? m.y + 8 : m.y,
        draw: () => drawAnimal(ctx, m, season, time, onWater, underwater),
      });
    }
    return items;
  }

  drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * alpha;
      ctx.fillStyle = p.color;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (p.kind === 'heart') {
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + 1, y, 1, 1);
        ctx.fillRect(x - 1, y + 1, 3, 1);
        ctx.fillRect(x, y + 2, 1, 1);
      } else {
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = prevAlpha;
    }
  }
}
