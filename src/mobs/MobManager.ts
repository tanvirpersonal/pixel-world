import type { Season } from '../../pixel-trees/src/index.js';
import { Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';
import { stepMobPool, type MobAttackEvent } from './MobAI';
import { drawMobEntity } from './MobRenderer';
import { createMobEntitiesForGroup, MOB_SPECIES_SPECS, spawnGroupsInRect } from './MobSpawner';
import type {
  MobDepthItem,
  MobEntity,
  MobInteractOutcome,
  MobInteractionHint,
  MobPlayerSnapshot,
  MobSpecies,
  MobWorldQuery,
} from './MobTypes';
import { getMobVariant } from './MobVariants';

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

const TERRITORIAL_STRIKE_SPECIES = new Set<MobSpecies>([
  'wild_boar',
  'mountain_goat',
  'rhinoceros',
  'elephant',
  'snake',
]);

export class MobManager {
  private readonly groups = new Map<string, MobEntity[]>();
  private readonly lastSeen = new Map<string, number>();
  private readonly giftedIds = new Set<string>();
  private readonly particles: MobParticle[] = [];
  private readonly worldQuery: MobWorldQuery;

  constructor(
    private readonly map: TileMap,
    private readonly seed: number,
    private readonly tileSize: number,
    isMountainWall: (tx: number, ty: number) => boolean = () => false,
  ) {
    this.worldQuery = {
      isWater: (tx: number, ty: number): boolean => {
        const t = this.map.get(tx, ty);
        return t === Terrain.Water || t === Terrain.DeepWater;
      },
      isDeepWater: (tx: number, ty: number): boolean => {
        return this.map.get(tx, ty) === Terrain.DeepWater;
      },
      isPassable: (species: MobSpecies, tx: number, ty: number): boolean => {
        if (!this.map.inBounds(tx, ty)) return false;
        const t = this.map.get(tx, ty);
        const spec = MOB_SPECIES_SPECS[species];
        if (spec.habitat === 'air') {
          return t !== Terrain.DeepWater;
        }
        if (spec.habitat === 'water') {
          return t === Terrain.Water || t === Terrain.DeepWater;
        }
        if (t === Terrain.Water) return spec.canSwim;
        if (t === Terrain.DeepWater) return false;
        if (species === 'mountain_goat' || species === 'marmot') {
          return this.map.isWalkable(tx, ty) || t === Terrain.Mountain;
        }
        return this.map.isWalkable(tx, ty) && !isMountainWall(tx, ty);
      },
    };
  }

  update(
    view: { x: number; y: number; width: number; height: number },
    dt: number,
    time: number,
    player: MobPlayerSnapshot,
  ): MobAttackEvent[] {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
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

    const visibleGroups = spawnGroupsInRect(this.map, this.seed, minTx, minTy, maxTx, maxTy);
    const activeIds = new Set<string>();

    for (const g of visibleGroups) {
      activeIds.add(g.groupId);
      this.lastSeen.set(g.groupId, time);
      if (!this.groups.has(g.groupId)) {
        const entities = createMobEntitiesForGroup(g, this.tileSize).filter((e) =>
          this.worldQuery.isPassable(e.species, Math.floor(e.x / this.tileSize), Math.floor(e.y / this.tileSize)),
        );
        this.groups.set(g.groupId, entities);
      }
    }

    for (const [id, seenAt] of this.lastSeen) {
      if (!activeIds.has(id) && time - seenAt > 18) {
        const ents = this.groups.get(id);
        const hasCompanion = ents?.some((m) => !m.dead && m.befriendedTimer > 0) ?? false;
        if (!hasCompanion) {
          this.groups.delete(id);
          this.lastSeen.delete(id);
        }
      }
    }

    const pool: MobEntity[] = [];
    for (const list of this.groups.values()) {
      for (const m of list) {
        if (!m.dead) pool.push(m);
      }
    }

    const attacks = stepMobPool(pool, clampedDt, time, player, this.worldQuery, this.tileSize);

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

  getActiveMobs(): MobEntity[] {
    const out: MobEntity[] = [];
    for (const list of this.groups.values()) {
      for (const m of list) if (!m.dead) out.push(m);
    }
    return out;
  }

  findNearestInteractable(
    px: number,
    py: number,
    maxDist = 28,
    underwater = false,
    playerInWater = false,
  ): MobInteractionHint | null {
    let bestMob: MobEntity | null = null;
    let bestDist = maxDist;

    for (const list of this.groups.values()) {
      for (const m of list) {
        if (m.dead) continue;
        const spec = MOB_SPECIES_SPECS[m.species];
        if (underwater && spec.habitat !== 'water') continue;
        if (!underwater && spec.habitat === 'water' && !playerInWater) continue;

        const d = Math.hypot(m.x - px, m.y - py);
        if (d < bestDist) {
          bestDist = d;
          bestMob = m;
        }
      }
    }

    if (!bestMob) return null;
    if (bestMob.disposition === 'friendly') {
      return { mob: bestMob, verb: 'Pet', actionLabel: `Pet ${bestMob.variantName}` };
    }
    if (bestMob.disposition === 'hostile' || TERRITORIAL_STRIKE_SPECIES.has(bestMob.species)) {
      return { mob: bestMob, verb: 'Strike', actionLabel: `Fend ${bestMob.variantName}` };
    }
    return { mob: bestMob, verb: 'Soothe', actionLabel: `Soothe ${bestMob.variantName}` };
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
    const mob = hint.mob;
    const spec = MOB_SPECIES_SPECS[mob.species];
    const variant = getMobVariant(mob.species, mob.variantId);
    const rewardLabel = variant.dropOverride ?? spec.dropLabel;

    if (hint.verb === 'Pet') {
      mob.befriendedTimer = 28;
      mob.trust += 1;
      mob.emote = 'heart';
      mob.emoteTimer = 1.4;
      this.spawnParticles(mob.x, mob.y - 10, 'heart', 4);
      const firstGift = !this.giftedIds.has(mob.id);
      if (firstGift) this.giftedIds.add(mob.id);
      return {
        mob,
        kind: 'pet',
        defeated: false,
        rewardLabel: firstGift ? rewardLabel : null,
        rewardAmount: firstGift ? 1 : 0,
      };
    }

    if (hint.verb === 'Soothe') {
      mob.trust += 1;
      mob.aiState = 'idle';
      mob.warnTimer = 0;
      mob.emote = 'heart';
      mob.emoteTimer = 1.2;
      this.spawnParticles(mob.x, mob.y - 10, 'heart', 3);
      return {
        mob,
        kind: 'soothe',
        defeated: false,
        rewardLabel: null,
        rewardAmount: 0,
      };
    }

    // Strike hostile or territorial mob
    mob.hp = Math.max(0, mob.hp - strikeDamage);
    mob.hitFlash = 0.25;
    mob.disposition = 'hostile';
    mob.aggroTimer = 12;
    mob.emote = 'angry';
    mob.emoteTimer = 1.0;

    // Knockback away from player
    const dx = mob.x - px;
    const dy = mob.y - py;
    const len = Math.hypot(dx, dy) || 1;
    const kx = (dx / len) * 9;
    const ky = (dy / len) * 9;
    const nx = mob.x + kx;
    const ny = mob.y + ky;
    if (this.worldQuery.isPassable(mob.species, Math.floor(nx / this.tileSize), Math.floor(ny / this.tileSize))) {
      mob.x = nx;
      mob.y = ny;
    }

    this.spawnParticles(mob.x, mob.y - 6, 'spark', 6);
    if (mob.hp <= 0) {
      mob.dead = true;
      return {
        mob,
        kind: 'strike',
        defeated: true,
        rewardLabel,
        rewardAmount: 1,
      };
    }

    return {
      mob,
      kind: 'strike',
      defeated: false,
      rewardLabel: null,
      rewardAmount: 0,
    };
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
    const items: MobDepthItem[] = [];
    const pad = 36;
    const x0 = view.x - pad;
    const y0 = view.y - pad;
    const x1 = view.x + view.width + pad;
    const y1 = view.y + view.height + pad;

    for (const list of this.groups.values()) {
      for (const m of list) {
        if (m.dead) continue;
        if (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) continue;
        const spec = MOB_SPECIES_SPECS[m.species];
        if (underwater && spec.habitat !== 'water') continue;

        const onWater = this.worldQuery.isWater(Math.floor(m.x / this.tileSize), Math.floor(m.y / this.tileSize));
        const sortY = spec.habitat === 'air' ? m.y + 8 : m.y;
        items.push({
          y: sortY,
          draw: () => drawMobEntity(ctx, m, season, time, onWater, underwater),
        });
      }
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
