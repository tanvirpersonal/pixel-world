import { hash2 } from '../world/WorldGenerator';
import { MOB_SPECIES_SPECS } from './MobSpawner';
import type { MobEntity, MobPlayerSnapshot, MobWorldQuery } from './MobTypes';
import { getMobVariant } from './MobVariants';

export interface MobAttackEvent {
  mob: MobEntity;
  damage: number;
}

function setEmote(mob: MobEntity, emote: MobEntity['emote'], duration: number): void {
  mob.emote = emote;
  mob.emoteTimer = Math.max(mob.emoteTimer, duration);
}

function tryMoveMob(
  mob: MobEntity,
  dx: number,
  dy: number,
  world: MobWorldQuery,
  tileSize: number,
): boolean {
  let moved = false;
  const nx = mob.x + dx;
  const txX = Math.floor(nx / tileSize);
  const tyCurr = Math.floor(mob.y / tileSize);
  if (world.isPassable(mob.species, txX, tyCurr)) {
    mob.x = nx;
    moved = true;
  }

  const ny = mob.y + dy;
  const txCurr = Math.floor(mob.x / tileSize);
  const tyY = Math.floor(ny / tileSize);
  if (world.isPassable(mob.species, txCurr, tyY)) {
    mob.y = ny;
    moved = true;
  }
  return moved;
}

export function stepMobPool(
  mobs: MobEntity[],
  dt: number,
  time: number,
  player: MobPlayerSnapshot,
  world: MobWorldQuery,
  tileSize: number,
): MobAttackEvent[] {
  const clampedDt = Math.min(0.05, Math.max(0, dt));
  const attacks: MobAttackEvent[] = [];

  // Pre-compute alarm broadcasts (marmots, startled giraffes) & befriended fox barks
  const alarmPoints: Array<{ x: number; y: number; sourceId: string; radius: number }> = [];
  const barkPoints: Array<{ x: number; y: number }> = [];
  for (const m of mobs) {
    if (m.dead) continue;
    if (
      (m.species === 'marmot' && (m.aiState === 'warn' || m.aiState === 'flee')) ||
      (m.species === 'giraffe' && m.emote === 'alert')
    ) {
      alarmPoints.push({ x: m.x, y: m.y, sourceId: m.id, radius: m.species === 'giraffe' ? 120 : 96 });
    }
    if (m.species === 'red_fox' && m.befriendedTimer > 0) {
      barkPoints.push({ x: m.x, y: m.y });
    }
  }

  for (const mob of mobs) {
    if (mob.dead) continue;
    const spec = MOB_SPECIES_SPECS[mob.species];
    const variant = getMobVariant(mob.species, mob.variantId);
    const spdMult = variant.speedMult ?? 1;
    const walkSpeed = spec.walkSpeed * spdMult;
    const runSpeed = spec.runSpeed * spdMult;

    if (mob.attackCooldown > 0) mob.attackCooldown = Math.max(0, mob.attackCooldown - clampedDt);
    if (mob.hitFlash > 0) mob.hitFlash = Math.max(0, mob.hitFlash - clampedDt);
    if (mob.emoteTimer > 0) {
      mob.emoteTimer = Math.max(0, mob.emoteTimer - clampedDt);
      if (mob.emoteTimer === 0) mob.emote = 'none';
    }
    if (mob.befriendedTimer > 0) {
      mob.befriendedTimer = Math.max(0, mob.befriendedTimer - clampedDt);
    }
    if (mob.aggroTimer > 0) {
      mob.aggroTimer = Math.max(0, mob.aggroTimer - clampedDt);
      if (mob.aggroTimer === 0) {
        mob.disposition = mob.baseDisposition;
      }
    }

    const dxP = player.x - mob.x;
    const dyP = player.y - mob.y;
    const distP = Math.hypot(dxP, dyP);

    // 1. Inter-mob ecosystem proximity
    let nearestPredator: MobEntity | null = null;
    let nearestPredDist = mob.species === 'giraffe' ? 110 : 88;
    let nearestPrey: MobEntity | null = null;
    let nearestPreyDist = 104;
    let nearestBear: MobEntity | null = null;
    let nearestBearDist = 62;
    let nearestMegafauna: MobEntity | null = null;
    let nearestMegaDist = 58;
    let nearestSnakeThreat: MobEntity | null = null;
    let nearestHerdMate: MobEntity | null = null;
    let nearestHerdDist = mob.species === 'sheep' || mob.species === 'fish' ? 84 : 96;
    let packTargetPos: { x: number; y: number } | null = null;

    for (const other of mobs) {
      if (other.id === mob.id || other.dead) continue;
      const otherSpec = MOB_SPECIES_SPECS[other.species];
      const d = Math.hypot(other.x - mob.x, other.y - mob.y);

      // Keep predator-prey matching within matching aquatic/non-aquatic medium
      const sameMedium =
        (spec.habitat === 'water' && otherSpec.habitat === 'water') ||
        (spec.habitat !== 'water' && otherSpec.habitat !== 'water');

      if (sameMedium && otherSpec.isPredator && d < nearestPredDist) {
        nearestPredDist = d;
        nearestPredator = other;
      }
      if (sameMedium && otherSpec.isPrey && d < nearestPreyDist) {
        nearestPreyDist = d;
        nearestPrey = other;
      }
      if (other.species === 'bear' && d < nearestBearDist) {
        nearestBearDist = d;
        nearestBear = other;
      }
      if ((other.species === 'elephant' || other.species === 'rhinoceros') && d < nearestMegaDist) {
        nearestMegaDist = d;
        nearestMegafauna = other;
      }
      if (mob.species === 'snake' && (other.species === 'red_fox' || other.species === 'bird') && d < 42) {
        nearestSnakeThreat = other;
      }
      if (other.species === mob.species && d < nearestHerdDist && d > (mob.species === 'fish' ? 12 : 18)) {
        nearestHerdDist = d;
        nearestHerdMate = other;
      }
      if (
        mob.species === 'wolf' &&
        other.species === 'wolf' &&
        d < 92 &&
        (other.aiState === 'chase' || other.aiState === 'attack')
      ) {
        packTargetPos = { x: player.x, y: player.y };
      }
    }

    // Alarm calls
    let heardAlarm = false;
    if (spec.habitat !== 'water' && (spec.isPrey || mob.species === 'mountain_goat' || mob.species === 'sheep')) {
      for (const a of alarmPoints) {
        if (a.sourceId !== mob.id && Math.hypot(a.x - mob.x, a.y - mob.y) < a.radius) {
          heardAlarm = true;
          break;
        }
      }
    }

    // Befriended fox scaring off wolves/lynxes/snakes
    let scaredByCompanionFox = false;
    if ((mob.species === 'wolf' || mob.species === 'lynx' || mob.species === 'snake') && mob.aggroTimer === 0) {
      for (const b of barkPoints) {
        if (Math.hypot(b.x - mob.x, b.y - mob.y) < 42) {
          scaredByCompanionFox = true;
          break;
        }
      }
    }

    // Player visibility by habitat: water mobs interact only when player is in water; land mobs ignore underwater players
    const playerTargetable =
      spec.habitat === 'water' ? player.inWater : !player.underwater;
    const playerAttackable =
      spec.habitat === 'water' ? player.inWater : !player.inWater && !player.underwater;

    // 2. AI State & movement vector
    let speed = 0;
    let dirX = 0;
    let dirY = 0;

    // Megafauna dominance: elephants & rhinos intimidate carnivores (except an enraged charging bear)
    if (
      (mob.species === 'wolf' || mob.species === 'lynx' || mob.species === 'tiger' || mob.species === 'snake' || (mob.species === 'bear' && mob.aggroTimer === 0)) &&
      nearestMegafauna
    ) {
      mob.aiState = 'flee';
      setEmote(mob, 'alert', 0.8);
      const awayX = mob.x - nearestMegafauna.x;
      const awayY = mob.y - nearestMegafauna.y;
      const len = Math.hypot(awayX, awayY) || 1;
      dirX = awayX / len;
      dirY = awayY / len;
      speed = runSpeed;
    } else if ((mob.species === 'wolf' || mob.species === 'lynx' || mob.species === 'tiger') && nearestBear) {
      // Apex bear dominance over smaller cats & wolves
      mob.aiState = 'flee';
      setEmote(mob, 'alert', 0.8);
      const awayX = mob.x - nearestBear.x;
      const awayY = mob.y - nearestBear.y;
      const len = Math.hypot(awayX, awayY) || 1;
      dirX = awayX / len;
      dirY = awayY / len;
      speed = runSpeed;
    } else if (scaredByCompanionFox || nearestSnakeThreat) {
      mob.aiState = 'flee';
      setEmote(mob, 'alert', 0.6);
      const threat = nearestSnakeThreat ?? player;
      const awayX = mob.x - threat.x;
      const awayY = mob.y - threat.y;
      const len = Math.hypot(awayX, awayY) || 1;
      dirX = awayX / len;
      dirY = awayY / len;
      speed = runSpeed * 0.9;
    } else if ((spec.isPrey || mob.species === 'giraffe') && nearestPredator) {
      mob.aiState = 'flee';
      setEmote(mob, 'alert', 0.9);
      const awayX = mob.x - nearestPredator.x;
      const awayY = mob.y - nearestPredator.y;
      const len = Math.hypot(awayX, awayY) || 1;
      dirX = awayX / len;
      dirY = awayY / len;
      speed = runSpeed;
    } else if (
      mob.disposition === 'hostile' &&
      playerTargetable &&
      (distP < spec.aggroRange || mob.aggroTimer > 0 || packTargetPos)
    ) {
      if (mob.species === 'bear' && mob.aggroTimer === 0 && distP > 54) {
        mob.aiState = 'warn';
        setEmote(mob, 'alert', 0.5);
        speed = 0;
      } else if (distP <= (mob.species === 'shark' || mob.species === 'elephant' || mob.species === 'rhinoceros' ? 18 : 15) && playerAttackable) {
        mob.aiState = 'attack';
        setEmote(mob, 'angry', 0.6);
        if (mob.attackCooldown <= 0 && spec.attackDamage > 0) {
          mob.attackCooldown = mob.species === 'tiger' ? 1.05 : 1.25;
          attacks.push({ mob, damage: spec.attackDamage });
        }
      } else {
        mob.aiState = 'chase';
        setEmote(mob, 'angry', 0.5);
        const len = distP || 1;
        dirX = dxP / len;
        dirY = dyP / len;
        speed = runSpeed;
      }
    } else if (
      mob.baseDisposition === 'neutral' &&
      (mob.species === 'wild_boar' ||
        mob.species === 'mountain_goat' ||
        mob.species === 'rhinoceros' ||
        mob.species === 'elephant' ||
        mob.species === 'snake') &&
      playerTargetable &&
      distP < (mob.species === 'snake' ? 16 : 24)
    ) {
      mob.warnTimer += clampedDt;
      mob.aiState = 'warn';
      setEmote(mob, 'alert', 0.5);
      if (mob.warnTimer > (mob.species === 'elephant' ? 1.8 : 1.35)) {
        mob.disposition = 'hostile';
        mob.aggroTimer = 9;
        mob.warnTimer = 0;
        setEmote(mob, 'angry', 1.0);
      }
    } else if (
      (spec.isPrey || mob.species === 'giraffe') &&
      playerTargetable &&
      ((distP < spec.fleeRange && (player.running || distP < 18)) || (heardAlarm && distP < 76))
    ) {
      mob.aiState = mob.species === 'marmot' && distP > 26 ? 'warn' : 'flee';
      setEmote(mob, 'alert', 0.8);
      if (mob.aiState === 'flee') {
        const len = distP || 1;
        dirX = -dxP / len;
        dirY = -dyP / len;
        speed = runSpeed;
      }
    } else if (spec.isPredator && nearestPrey && (mob.species !== 'bear' || nearestPreyDist < 42)) {
      mob.aiState = 'hunt';
      mob.targetMobId = nearestPrey.id;
      const hx = nearestPrey.x - mob.x;
      const hy = nearestPrey.y - mob.y;
      const len = Math.hypot(hx, hy) || 1;
      dirX = hx / len;
      dirY = hy / len;
      speed = mob.species === 'bear' ? walkSpeed * 1.35 : runSpeed * 0.88;
      if (nearestPreyDist < 12) {
        nearestPrey.aiState = 'flee';
        setEmote(nearestPrey, 'alert', 0.9);
      }
    } else if (mob.befriendedTimer > 0 && playerTargetable) {
      if (distP > 28) {
        mob.aiState = 'follow';
        const len = distP || 1;
        dirX = dxP / len;
        dirY = dyP / len;
        speed = distP > 64 ? runSpeed * 0.85 : walkSpeed * 1.15;
      } else {
        mob.aiState = 'idle';
        if (Math.sin(time * 2 + mob.seed) > 0.92) setEmote(mob, 'heart', 0.7);
      }
    } else if (
      mob.baseDisposition === 'friendly' &&
      playerTargetable &&
      distP < 64 &&
      !player.running &&
      mob.species !== 'fish'
    ) {
      if (distP < 14) {
        mob.aiState = 'idle';
      } else {
        mob.aiState = 'curious';
        const len = distP || 1;
        dirX = dxP / len;
        dirY = dyP / len;
        speed = walkSpeed * 0.85;
      }
    } else if (
      mob.baseDisposition === 'friendly' &&
      playerTargetable &&
      player.running &&
      distP < spec.fleeRange
    ) {
      mob.aiState = 'flee';
      const len = distP || 1;
      dirX = -dxP / len;
      dirY = -dyP / len;
      speed = runSpeed * 0.85;
    } else {
      // Calm wandering, grazing, flocking, flying, or schooling
      mob.warnTimer = Math.max(0, mob.warnTimer - clampedDt * 0.5);
      mob.stateTimer -= clampedDt;
      if (mob.stateTimer <= 0) {
        const tick = Math.floor(time * 10) + mob.seed;
        const stayMoving = spec.habitat === 'air' || spec.habitat === 'water';
        if (stayMoving || mob.aiState === 'idle' || mob.aiState === 'graze') {
          mob.aiState = 'patrol';
          mob.stateTimer = (stayMoving ? 1.8 : 1.4) + hash2(mob.seed, tick, 71) * 2.2;

          let angle = hash2(mob.seed, tick, 73) * Math.PI * 2;
          const homeDx = mob.homeX - mob.x;
          const homeDy = mob.homeY - mob.y;
          const homeDist = Math.hypot(homeDx, homeDy);

          if (homeDist > mob.maxRadiusPx * 0.75) {
            angle = Math.atan2(homeDy, homeDx) + (hash2(mob.seed, tick, 79) - 0.5) * 0.7;
          } else if (nearestHerdMate && nearestHerdDist > (mob.species === 'sheep' || mob.species === 'fish' ? 32 : 48)) {
            angle = Math.atan2(nearestHerdMate.y - mob.y, nearestHerdMate.x - mob.x);
          }

          mob.vx = Math.cos(angle) * walkSpeed;
          mob.vy = Math.sin(angle) * walkSpeed;
        } else {
          mob.aiState = spec.isPrey || mob.species === 'wild_boar' || mob.species === 'giraffe' || mob.species === 'elephant' ? 'graze' : 'idle';
          mob.stateTimer = 1.2 + hash2(mob.seed, tick, 83) * 2.4;
          mob.vx = 0;
          mob.vy = 0;
        }
      }

      if (mob.aiState === 'patrol') {
        const len = Math.hypot(mob.vx, mob.vy);
        if (len > 0.01) {
          dirX = mob.vx / len;
          dirY = mob.vy / len;
          speed = len;
        }
      }
    }

    // 3. Apply movement & animation phase
    if (speed > 0 && (Math.abs(dirX) > 0.01 || Math.abs(dirY) > 0.01)) {
      const stepX = dirX * speed * clampedDt;
      const stepY = dirY * speed * clampedDt;
      const moved = tryMoveMob(mob, stepX, stepY, world, tileSize);
      if (!moved && mob.aiState === 'patrol') {
        mob.vx = -mob.vx;
        mob.vy = -mob.vy;
      }
      if (Math.abs(dirX) > 0.1) mob.facing = dirX >= 0 ? 1 : -1;
      mob.walkPhase += clampedDt * (speed > walkSpeed * 1.2 ? 13 : 8);
    } else {
      if (Math.abs(dxP) > 2 && (mob.aiState === 'warn' || mob.aiState === 'curious' || mob.aiState === 'attack')) {
        mob.facing = dxP >= 0 ? 1 : -1;
      }
      mob.walkPhase += clampedDt * 2.4;
    }
  }

  return attacks;
}
