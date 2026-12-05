import type { Season } from '../../../pixel-trees/src/index.js';
import type { MobPlayerSnapshot } from '../../mobs/MobTypes';
import { breed, canBreed, ensureLife, isYoung, type Carcass, type Egg } from './ecology';
import { canEat, getAnimalSpec, getAnimalVariant, getBio, GROUP_TRAITS, isCoreSpecies } from './registry';
import type { Activity, AnimalEntity, AnimalSpecies, PlantFood } from './types';

/** Daily decisions: danger, sleep, hunting, scavenging, mating, parenting, grazing and wandering. */

export interface WildlifeWorld {
  isPassable(species: AnimalSpecies, tx: number, ty: number): boolean;
  isWater(tx: number, ty: number): boolean;
  hasPlant(plant: PlantFood, tx: number, ty: number): boolean;
}

export interface BrainContext {
  readonly dt: number;
  readonly time: number;
  readonly player: MobPlayerSnapshot;
  readonly world: WildlifeWorld;
  readonly tileSize: number;
  /** Day progress, 0 = dawn, 0.65 = dusk. */
  readonly progress: number;
  readonly season: Season;
  readonly carcasses: readonly Carcass[];
}

export interface BrainResult {
  /** Animals reacting to the player; their sprites' original AI drives them this tick. */
  readonly reflex: AnimalEntity[];
  readonly attacks: { mob: AnimalEntity; damage: number }[];
  readonly kills: { prey: AnimalEntity; hunter: AnimalEntity }[];
  readonly eggs: Egg[];
}

export function isRestingHour(activity: Activity, p: number): boolean {
  if (activity === 'day') return p >= 0.72;
  if (activity === 'night') return p >= 0.12 && p < 0.58;
  if (activity === 'twilight') return (p >= 0.3 && p < 0.46) || p >= 0.82;
  return false;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

function move(a: AnimalEntity, dx: number, dy: number, speed: number, ctx: BrainContext): void {
  const len = Math.hypot(dx, dy);
  if (len < 0.01 || speed <= 0) return;
  const sx = (dx / len) * speed * ctx.dt;
  const sy = (dy / len) * speed * ctx.dt;
  const T = ctx.tileSize;
  const free = (x: number, y: number) => ctx.world.isPassable(a.species, Math.floor(x / T), Math.floor(y / T));
  let moved = false;
  if (free(a.x + sx, a.y)) { a.x += sx; moved = true; }
  if (free(a.x, a.y + sy)) { a.y += sy; moved = true; }
  if (!moved) { a.vx = -a.vx; a.vy = -a.vy; }
  if (Math.abs(sx) > 0.02) a.facing = sx > 0 ? 1 : -1;
  a.walkPhase += ctx.dt * (speed > 30 ? 13 : 8);
}

function still(a: AnimalEntity, state: AnimalEntity['aiState'], ctx: BrainContext): void {
  a.aiState = state;
  a.walkPhase += ctx.dt * 2.4;
}

function tickTimers(a: AnimalEntity, dt: number): void {
  a.attackCooldown = Math.max(0, a.attackCooldown - dt);
  a.hitFlash = Math.max(0, a.hitFlash - dt);
  a.befriendedTimer = Math.max(0, a.befriendedTimer - dt);
  if (a.emoteTimer > 0) {
    a.emoteTimer = Math.max(0, a.emoteTimer - dt);
    if (a.emoteTimer === 0) a.emote = 'none';
  }
  if (a.aggroTimer > 0) {
    a.aggroTimer = Math.max(0, a.aggroTimer - dt);
    if (a.aggroTimer === 0) a.disposition = a.baseDisposition;
  }
}

function emote(a: AnimalEntity, kind: AnimalEntity['emote'], time = 0.7): void {
  a.emote = kind;
  a.emoteTimer = Math.max(a.emoteTimer, time);
}

/** Who is `a` afraid of right now? */
function findThreat(a: AnimalEntity, all: readonly AnimalEntity[]): AnimalEntity | null {
  const bio = getBio(a.species);
  let best: AnimalEntity | null = null;
  let bestD = Infinity;
  for (const b of all) {
    if (b === a || b.dead) continue;
    const d = dist(a, b);
    if (d > 80 || d >= bestD) continue;
    const huntingMe = b.targetMobId === a.id && b.aiState === 'hunt';
    const nearHunter = d < 46 && canEat(b.species, a.species) && (b.life?.hunger ?? 60) > 40;
    const giant = (b.species === 'elephant' || b.species === 'rhinoceros') && d < 58
      && bio.diet === 'carnivore' && getAnimalSpec(a.species).habitat === 'land' && bio.size <= 5;
    const bear = b.species === 'bear' && d < 62 && (a.species === 'wolf' || a.species === 'lynx' || a.species === 'tiger');
    if (huntingMe || nearHunter || giant || bear) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

function faceThreat(a: AnimalEntity, threat: AnimalEntity, all: readonly AnimalEntity[], ctx: BrainContext): void {
  const life = ensureLife(a);
  const bio = getBio(a.species);
  const spec = getAnimalSpec(a.species);
  const d = dist(a, threat);
  life.asleep = false;
  emote(a, 'alert');

  if (bio.unique === 'spines' || bio.unique === 'shell' || bio.unique === 'puff'
    || (bio.unique === 'camouflage' && d > 22)) {
    life.guard = 2.5;
    still(a, 'warn', ctx);
    return;
  }
  const guardsYoung = bio.unique === 'defender' && !isYoung(a)
    && (a.species === 'mountain_goat' || all.some((m) => m.species === a.species && isYoung(m) && dist(a, m) < 70));
  if (guardsYoung) {
    a.aiState = 'chase';
    emote(a, 'angry');
    if (d > 14) move(a, threat.x - a.x, threat.y - a.y, spec.runSpeed, ctx);
    else if (a.attackCooldown <= 0) {
      a.attackCooldown = 1.4;
      threat.hp = Math.max(1, threat.hp - Math.max(8, spec.attackDamage));
      threat.hitFlash = 0.2;
      threat.targetMobId = null;
    }
    return;
  }
  a.aiState = 'flee';
  let dx = a.x - threat.x;
  let dy = a.y - threat.y;
  if (bio.unique === 'zigzag') {
    const swerve = Math.sin(ctx.time * 7 + a.seed) * 0.9;
    [dx, dy] = [dx - dy * swerve, dy + dx * swerve];
  }
  const burst = bio.unique === 'leap' && Math.sin(ctx.time * 6 + a.seed) > 0 ? 1.5 : 1;
  move(a, dx, dy, spec.runSpeed * burst * (isYoung(a) ? 0.8 : 1), ctx);
}

function playerInvolved(a: AnimalEntity, ctx: BrainContext): boolean {
  const spec = getAnimalSpec(a.species);
  const p = ctx.player;
  if (a.aggroTimer > 0 || a.befriendedTimer > 0) return true;
  if (spec.habitat === 'water' ? !p.inWater : p.underwater) return false;
  const d = dist(a, p);
  if (a.disposition === 'hostile') return d < spec.aggroRange;
  if (ensureLife(a).asleep && d > 18 && !p.running) return false;
  if (p.running) return d < Math.max(spec.fleeRange, 40);
  if (a.disposition === 'friendly') return d < 48;
  return d < Math.max(24, spec.fleeRange * 0.6);
}

/** Player reactions for the species added by this engine. */
function reactToPlayer(a: AnimalEntity, ctx: BrainContext, out: BrainResult): void {
  const spec = getAnimalSpec(a.species);
  const bio = getBio(a.species);
  const p = ctx.player;
  const d = dist(a, p);
  ensureLife(a).asleep = false;
  if (a.disposition === 'hostile' && spec.attackDamage > 0) {
    emote(a, 'angry', 0.5);
    const attackable = spec.habitat === 'water' ? p.inWater : !p.underwater;
    if (d > 15) {
      a.aiState = 'chase';
      move(a, p.x - a.x, p.y - a.y, spec.runSpeed, ctx);
    } else if (attackable) {
      still(a, 'attack', ctx);
      if (a.attackCooldown <= 0) {
        a.attackCooldown = 1.25;
        out.attacks.push({ mob: a, damage: spec.attackDamage });
        if (bio.unique === 'sting') {
          a.hp = 0;
          a.dead = true;
        }
      }
    }
  } else if (bio.unique === 'spines' || bio.unique === 'shell' || bio.unique === 'puff') {
    ensureLife(a).guard = 1.5;
    still(a, 'warn', ctx);
  } else if (a.befriendedTimer > 0 || (a.disposition === 'friendly' && !p.running)) {
    if (d > 26 && a.befriendedTimer > 0) {
      a.aiState = 'follow';
      move(a, p.x - a.x, p.y - a.y, spec.walkSpeed * 1.2, ctx);
    } else still(a, 'curious', ctx);
  } else {
    a.aiState = 'flee';
    emote(a, 'alert');
    move(a, a.x - p.x, a.y - p.y, spec.runSpeed, ctx);
  }
}

function findPrey(a: AnimalEntity, all: readonly AnimalEntity[]): AnimalEntity | null {
  const visible = (b: AnimalEntity) => !b.dead && canEat(a.species, b.species) && dist(a, b) < 120
    && !(getBio(b.species).unique === 'camouflage' && (b.life?.guard ?? 0) > 0);
  const kept = all.find((b) => b.id === a.targetMobId && visible(b));
  if (kept) return kept;
  if (getBio(a.species).unique === 'pack') {
    const mate = all.find((m) => m !== a && m.species === a.species && m.aiState === 'hunt' && dist(a, m) < 110);
    const shared = mate && all.find((b) => b.id === mate.targetMobId && !b.dead);
    if (shared) return shared;
  }
  let best: AnimalEntity | null = null;
  for (const b of all) if (visible(b) && (!best || dist(a, b) < dist(a, best))) best = b;
  return best;
}

function bite(a: AnimalEntity, prey: AnimalEntity, all: readonly AnimalEntity[], ctx: BrainContext, out: BrainResult): void {
  if (a.attackCooldown > 0) return;
  a.attackCooldown = 1.2;
  const bio = getBio(a.species);
  const preyBio = getBio(prey.species);
  const preyLife = ensureLife(prey);
  let damage = Math.max(getAnimalSpec(a.species).attackDamage, bio.size * 6 + 4);
  // Spines, shells and puffing snap into place before the bite lands.
  if (preyBio.unique === 'spines' || preyBio.unique === 'shell' || preyBio.unique === 'puff') preyLife.guard = Math.max(preyLife.guard, 2.5);

  if (preyBio.unique === 'dazzle' && Math.floor(ctx.time * 2 + a.seed) % 2 === 0
    && all.some((m) => m !== prey && m.species === prey.species && dist(m, prey) < 40)) return;
  if (preyLife.guard > 0 && preyBio.unique !== 'camouflage') {
    damage *= 0.15;
    if (preyBio.unique !== 'shell') a.hp = Math.max(1, a.hp - 4);
    a.targetMobId = null;
    a.attackCooldown = 3;
  }
  if (preyBio.unique === 'toxin') a.hp = Math.max(1, a.hp - 6);
  prey.hp = Math.max(0, prey.hp - damage);
  prey.hitFlash = 0.2;
  if (prey.hp > 0) return;
  prey.dead = true;
  const life = ensureLife(a);
  life.hunger = Math.max(0, life.hunger - 30 - preyBio.size * 14);
  a.targetMobId = null;
  emote(a, 'heart', 1);
  out.kills.push({ prey, hunter: a });
}

function hunt(a: AnimalEntity, all: readonly AnimalEntity[], ctx: BrainContext, out: BrainResult): boolean {
  const life = ensureLife(a);
  const bio = getBio(a.species);
  if (bio.prey.length === 0 || life.hunger < 40 || isYoung(a) && life.hunger < 70) return false;

  if (bio.unique === 'scavenger' || a.species === 'eagle') {
    const body = ctx.carcasses.find((c) => c.meat > 0 && dist(a, c) < 90);
    if (body) {
      if (dist(a, body) > 10) {
        a.aiState = 'patrol';
        move(a, body.x - a.x, body.y - a.y, getAnimalSpec(a.species).walkSpeed, ctx);
      } else {
        still(a, 'graze', ctx);
        const eaten = Math.min(body.meat, ctx.dt * 12);
        body.meat -= eaten;
        life.hunger = Math.max(0, life.hunger - eaten * 2);
      }
      return true;
    }
  }

  const prey = findPrey(a, all);
  if (!prey) {
    a.targetMobId = null;
    return false;
  }
  a.targetMobId = prey.id;
  const d = dist(a, prey);
  const spec = getAnimalSpec(a.species);
  if (bio.unique === 'ambush' && d > 52 && life.hunger < 75) {
    still(a, 'warn', ctx);
    a.facing = prey.x >= a.x ? 1 : -1;
    return true;
  }
  a.aiState = 'hunt';
  const boost = bio.unique === 'ambush' || (bio.unique === 'swoop' && d < 40) ? 1.2 : 1;
  if (d > 6 + bio.size * 2) move(a, prey.x - a.x, prey.y - a.y, spec.runSpeed * boost, ctx);
  else bite(a, prey, all, ctx, out);
  return true;
}

function seekMate(a: AnimalEntity, all: readonly AnimalEntity[], ctx: BrainContext, out: BrainResult): boolean {
  if (!canBreed(a)) return false;
  let partner: AnimalEntity | null = null;
  for (const b of all) {
    if (b === a || b.species !== a.species || !canBreed(b) || b.life!.sex === a.life!.sex) continue;
    if (dist(a, b) < 120 && (!partner || dist(a, b) < dist(a, partner))) partner = b;
  }
  if (!partner) return false;
  if (dist(a, partner) > 10) {
    a.aiState = 'follow';
    move(a, partner.x - a.x, partner.y - a.y, getAnimalSpec(a.species).walkSpeed * 1.2, ctx);
  } else {
    still(a, 'idle', ctx);
    const egg = breed(a, partner);
    if (egg) out.eggs.push(egg);
  }
  return true;
}

function graze(a: AnimalEntity, ctx: BrainContext): boolean {
  const life = ensureLife(a);
  const bio = getBio(a.species);
  const wasGrazing = a.aiState === 'graze';
  if (life.hunger < (wasGrazing ? 4 : 30)) return false;
  const tx = Math.floor(a.x / ctx.tileSize);
  const ty = Math.floor(a.y / ctx.tileSize);
  if (!bio.plants.some((plant) => ctx.world.hasPlant(plant, tx, ty))) return false;
  still(a, 'graze', ctx);
  life.hunger = Math.max(0, life.hunger - ctx.dt * 14);
  if (bio.unique === 'cache' && life.hunger < 5) life.cache = Math.min(3, life.cache + 1);
  return true;
}

function wander(a: AnimalEntity, all: readonly AnimalEntity[], speedScale: number, ctx: BrainContext): void {
  const spec = getAnimalSpec(a.species);
  const traits = GROUP_TRAITS[getBio(a.species).group];
  const keepsMoving = spec.habitat !== 'land';
  a.stateTimer -= ctx.dt;
  if (a.stateTimer <= 0) {
    const roll = Math.abs(Math.sin(a.seed * 12.9898 + ctx.time * 3.7)) % 1;
    if (keepsMoving || a.aiState !== 'patrol') {
      let angle = roll * Math.PI * 14;
      const mates = all.filter((m) => m !== a && m.species === a.species && dist(a, m) < 100);
      if (Math.hypot(a.homeX - a.x, a.homeY - a.y) > a.maxRadiusPx * 0.75) {
        angle = Math.atan2(a.homeY - a.y, a.homeX - a.x);
      } else if (mates.length && roll < traits.cohesion) {
        const cx = mates.reduce((s, m) => s + m.x, 0) / mates.length;
        const cy = mates.reduce((s, m) => s + m.y, 0) / mates.length;
        if (Math.hypot(cx - a.x, cy - a.y) > 18) angle = Math.atan2(cy - a.y, cx - a.x);
      }
      a.vx = Math.cos(angle) * spec.walkSpeed;
      a.vy = Math.sin(angle) * spec.walkSpeed;
      a.aiState = 'patrol';
    } else {
      a.aiState = 'idle';
    }
    a.stateTimer = 1.2 + roll * 2.4;
  }
  if (a.aiState === 'patrol') move(a, a.vx, a.vy, spec.walkSpeed * speedScale, ctx);
  else still(a, 'idle', ctx);
}

export function stepWildlife(all: readonly AnimalEntity[], ctx: BrainContext): BrainResult {
  const out: BrainResult = { reflex: [], attacks: [], kills: [], eggs: [] };
  const byId = new Map(all.map((a) => [a.id, a]));

  for (const a of all) {
    if (a.dead) continue;
    const life = ensureLife(a);
    const bio = getBio(a.species);
    const spec = getAnimalSpec(a.species);
    life.guard = Math.max(0, life.guard - ctx.dt);
    const speedMult = getAnimalVariant(a.species, a.variantId).speedMult ?? 1;
    const cold = GROUP_TRAITS[bio.group].coldBlooded && (ctx.progress >= 0.72 || ctx.season === 'winter');

    const threat = findThreat(a, all);
    if (threat && a.aggroTimer <= 0) {
      tickTimers(a, ctx.dt);
      faceThreat(a, threat, all, ctx);
      continue;
    }
    // Struck animals that cannot fight back run from the player.
    if (a.aggroTimer > 0 && spec.attackDamage === 0 && dist(a, ctx.player) < 120) {
      tickTimers(a, ctx.dt);
      life.asleep = false;
      a.aiState = 'flee';
      move(a, a.x - ctx.player.x, a.y - ctx.player.y, spec.runSpeed, ctx);
      continue;
    }
    const busyHunting = a.aiState === 'hunt' && a.disposition !== 'hostile';
    if (!busyHunting && playerInvolved(a, ctx)) {
      life.asleep = false;
      if (!isCoreSpecies(a.species)) {
        tickTimers(a, ctx.dt);
        reactToPlayer(a, ctx, out);
      } else out.reflex.push(a);
      continue;
    }

    tickTimers(a, ctx.dt);
    life.asleep = isRestingHour(bio.activity, ctx.progress) && life.hunger < 75;
    if (life.asleep) {
      a.targetMobId = null;
      still(a, 'idle', ctx);
      continue;
    }
    if (hunt(a, all, ctx, out)) continue;
    if (seekMate(a, all, ctx, out)) continue;
    const mother = life.motherId ? byId.get(life.motherId) : undefined;
    if (mother && !mother.dead && GROUP_TRAITS[bio.group].parentalCare && dist(a, mother) > 16) {
      a.aiState = 'follow';
      move(a, mother.x - a.x, mother.y - a.y, spec.walkSpeed * 1.3, ctx);
      continue;
    }
    if (graze(a, ctx)) continue;
    wander(a, all, speedMult * (cold ? 0.5 : 1), ctx);
  }
  return out;
}
