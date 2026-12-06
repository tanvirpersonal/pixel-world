import { CONFIG } from '../game/GameConfig';
import type { Box } from '../systems/CollisionSystem';
import type { TileMap } from '../world/TileMap';
import {
  CLIMB_SPEED,
  LOW_GRIP_THRESHOLD,
  MAX_GRIP,
  newClimb,
  slips,
  startFall,
  stepClimbGrip,
  stepFall,
  updateClimbDirection,
  type Climb,
  type ClimbHazard,
  type ClimbWorld,
} from './Climbing';
import { moveBox, normalize } from './PlayerMovement';
import {
  DIVE_SPEED,
  FAST_DIVE_SPEED,
  FAST_SWIM_SPEED,
  LOW_OXYGEN_THRESHOLD,
  MAX_OXYGEN,
  SWIM_SPEED,
  type SwimWorld,
  type WaterMode,
} from './Swimming';

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  frost?: boolean;
}

const JUMP_VELOCITY = 112;
const CLIMB_JUMP_VELOCITY = 92;
const JUMP_GRAVITY = 640;
const CLIMB_JUMP_GRIP_COST = 16;

const PAL = {
  outline: '#1d1421',
  skinShadow: '#c9886b',
  skinBase: '#eec09a',
  skinLight: '#fbe0c2',
  cheek: '#e39a84',
  hairOutline: '#2e1918',
  hairDark: '#4c2a21',
  hairBase: '#6f412c',
  hairLight: '#99613a',
  tunicDark: '#7a232e',
  tunicBase: '#b83938',
  tunicLight: '#de5f48',
  scarfDark: '#9d7b47',
  scarfBase: '#d6b877',
  scarfLight: '#f0dca4',
  leatherDark: '#3c2720',
  leatherBase: '#5c3d2c',
  leatherLight: '#7d563c',
  brass: '#e6c260',
  packDark: '#29472b',
  packBase: '#416a39',
  packLight: '#669348',
  pantsDark: '#21253a',
  pantsBase: '#333b58',
  pantsLight: '#485376',
  bootDark: '#2b1c19',
  bootBase: '#4b3124',
  bootLight: '#6c4935',
  steelDark: '#7d8fa4',
  steelLight: '#d8e4f0',
  swingArc: 'rgba(255, 244, 206, 0.72)',
};

export class Player {
  readonly box: Box;
  private readonly palette = { ...PAL };
  facing: 'up' | 'down' | 'left' | 'right' = 'down';
  walkTime = 0;
  idleTime = 0;
  running = false;
  actionTime = 0;

  jumpZ = 0;
  jumpVz = 0;
  landingSquash = 0;
  private climbLeapBoost = false;

  climb: Climb | null = null;
  grip = MAX_GRIP;
  hazard: ClimbHazard = 'none';
  waterMode: WaterMode = 'none';
  oxygen = MAX_OXYGEN;
  swimTime = 0;
  autoSurfacedOutOfBreath = false;
  readonly maxHp = 100;
  hp = 100;
  invulnTimer = 0;
  combatTimer = 0;
  damageFlash = 0;
  rescuedThisFrame = false;
  private rippleTimer = 0;
  private bubbleTimer = 0;
  private dustTimer = 0;
  private frostTimer = 0;
  private readonly dust: DustPuff[] = [];

  constructor(x: number, y: number) {
    this.box = { x, y, halfW: 5, halfH: 4 };
  }

  /** Apply an NPC's identity colors while retaining the shared player animation and sprite geometry. */
  setAppearance(appearance: { skin: string; hair: string; shirt: string; trousers: string }): void {
    const shade = (hex: string, amount: number): string => {
      const value = hex.replace('#', '');
      if (!/^[0-9a-f]{6}$/i.test(value)) return hex;
      const channels = [0, 2, 4].map(i => parseInt(value.slice(i, i + 2), 16));
      return '#' + channels.map(channel => Math.max(0, Math.min(255,
        Math.round(channel + (amount >= 0 ? (255 - channel) * amount : channel * amount))
      )).toString(16).padStart(2, '0')).join('');
    };
    this.palette.skinBase = appearance.skin;
    this.palette.skinLight = shade(appearance.skin, 0.24);
    this.palette.skinShadow = shade(appearance.skin, -0.22);
    this.palette.hairBase = appearance.hair;
    this.palette.hairDark = shade(appearance.hair, -0.32);
    this.palette.hairLight = shade(appearance.hair, 0.3);
    this.palette.hairOutline = shade(appearance.hair, -0.48);
    this.palette.tunicBase = appearance.shirt;
    this.palette.tunicDark = shade(appearance.shirt, -0.3);
    this.palette.tunicLight = shade(appearance.shirt, 0.28);
    this.palette.pantsBase = appearance.trousers;
    this.palette.pantsDark = shade(appearance.trousers, -0.3);
    this.palette.pantsLight = shade(appearance.trousers, 0.28);
  }

  get jumping(): boolean {
    return this.jumpZ > 0;
  }

  get inWater(): boolean {
    return this.waterMode !== 'none';
  }

  get underwater(): boolean {
    return this.waterMode === 'underwater';
  }

  triggerHarvest(): void {
    this.actionTime = 0.28;
  }

  takeDamage(amount: number, fromX: number, fromY: number, map: TileMap, water?: SwimWorld): number {
    if (amount <= 0 || this.invulnTimer > 0) return 0;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.75;
    this.combatTimer = 5.0;
    this.damageFlash = 0.28;

    const dx = this.box.x - fromX;
    const dy = this.box.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    const kx = (dx / len) * 10;
    const ky = (dy / len) * 10;
    const canEnterTile = water
      ? (tx: number, ty: number) =>
          this.waterMode === 'underwater'
            ? water.isWater(tx, ty)
            : map.isWalkable(tx, ty) || water.isWater(tx, ty)
      : undefined;
    moveBox(map, this.box, kx, ky, undefined, canEnterTile);

    if (this.hp <= 0) {
      this.hp = 70;
      this.rescuedThisFrame = true;
      this.invulnTimer = 1.6;
    }
    return amount;
  }

  heal(amount: number): number {
    if (amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return Math.round(this.hp - before);
  }

  private spawnDustBurst(count: number, speedSpread = 16): void {
    for (let i = 0; i < count; i++) {
      if (this.dust.length >= 22) this.dust.shift();
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 6 + Math.random() * speedSpread;
      this.dust.push({
        x: this.box.x + (Math.random() - 0.5) * 6,
        y: this.box.y + 1,
        vx: Math.cos(angle) * spd,
        vy: -3 - Math.random() * 6,
        life: 0,
        maxLife: 0.26 + Math.random() * 0.12,
      });
    }
  }

  update(
    map: TileMap,
    axis: [number, number],
    running: boolean,
    dt: number,
    mountain?: ClimbWorld,
    random: () => number = Math.random,
    jumpPressed = false,
    water?: SwimWorld,
    divePressed = false,
    modifiers?: {
      oxygenDrainMult?: number;
      gripDrainMult?: number;
      nearWarmth?: boolean;
      speedMult?: number;
      extraBlocked?: (box: Box) => boolean;
    },
  ): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.autoSurfacedOutOfBreath = false;
    this.rescuedThisFrame = false;
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - clampedDt);
    if (this.combatTimer > 0) this.combatTimer = Math.max(0, this.combatTimer - clampedDt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - clampedDt);
    if ((this.combatTimer === 0 || modifiers?.nearWarmth) && this.hp < this.maxHp) {
      const regenRate = modifiers?.nearWarmth ? 7 : 4;
      this.hp = Math.min(this.maxHp, this.hp + regenRate * clampedDt);
    }
    if (this.actionTime > 0) this.actionTime = Math.max(0, this.actionTime - clampedDt);
    if (this.landingSquash > 0) this.landingSquash = Math.max(0, this.landingSquash - clampedDt);

    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        this.dust.splice(i, 1);
      } else {
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
      }
    }

    const T = CONFIG.tileSize;
    const tileX = Math.floor(this.box.x / T);
    const tileY = Math.floor(this.box.y / T);
    const rawHazard = mountain?.hazardAt?.(tileX, tileY) ?? 'none';
    this.hazard = modifiers?.nearWarmth ? 'none' : rawHazard;

    const inWaterTile = water ? water.isWater(tileX, tileY) : false;
    if (!inWaterTile) {
      this.waterMode = 'none';
      this.oxygen = Math.min(MAX_OXYGEN, this.oxygen + 48 * clampedDt);
      this.swimTime = 0;
    } else {
      if (this.waterMode === 'none') {
        this.waterMode = 'surface';
        this.climb = null;
        if (this.jumpZ > 0) {
          this.jumpZ = 0;
          this.jumpVz = 0;
          this.climbLeapBoost = false;
          water?.spawnSplash?.(this.box.x, this.box.y, 12);
        } else {
          water?.spawnSplash?.(this.box.x, this.box.y, 7);
        }
      }

      if (this.waterMode === 'surface') {
        this.oxygen = Math.min(MAX_OXYGEN, this.oxygen + 42 * clampedDt);
        if (divePressed && this.jumpZ === 0 && water) {
          this.waterMode = 'underwater';
          this.climb = null;
          if (!water.isWater(Math.floor((this.box.x - this.box.halfW) / T), tileY)) {
            this.box.x = Math.max(this.box.x, tileX * T + this.box.halfW + 0.01);
          }
          if (!water.isWater(Math.floor((this.box.x + this.box.halfW - 0.001) / T), tileY)) {
            this.box.x = Math.min(this.box.x, (tileX + 1) * T - this.box.halfW);
          }
          if (!water.isWater(tileX, Math.floor((this.box.y - this.box.halfH) / T))) {
            this.box.y = Math.max(this.box.y, tileY * T + this.box.halfH + 0.01);
          }
          if (!water.isWater(tileX, Math.floor((this.box.y + this.box.halfH - 0.001) / T))) {
            this.box.y = Math.min(this.box.y, (tileY + 1) * T - this.box.halfH);
          }
          water.spawnSplash?.(this.box.x, this.box.y, 10);
        }
      } else if (this.waterMode === 'underwater') {
        const nearVent = water?.isNearOxygenSource?.(this.box.x, this.box.y) ?? false;
        if (nearVent) {
          this.oxygen = Math.min(MAX_OXYGEN, this.oxygen + 36 * clampedDt);
        } else {
          const drain = (running ? 6.2 : 4.2) * (modifiers?.oxygenDrainMult ?? 1);
          this.oxygen = Math.max(0, this.oxygen - drain * clampedDt);
        }

        if (divePressed || jumpPressed || this.oxygen <= 0) {
          this.autoSurfacedOutOfBreath = this.oxygen <= 0;
          this.waterMode = 'surface';
          water?.spawnSplash?.(this.box.x, this.box.y, 9);
        }
      }
    }

    const canEnterTile = water
      ? (tx: number, ty: number) =>
          this.waterMode === 'underwater'
            ? water.isWater(tx, ty)
            : map.isWalkable(tx, ty) || water.isWater(tx, ty)
      : undefined;

    if (this.hazard !== 'none' && this.waterMode !== 'underwater') {
      this.frostTimer += clampedDt;
      const interval = this.hazard === 'extreme' ? 0.55 : 0.95;
      if (this.frostTimer >= interval) {
        this.frostTimer = 0;
        const fx = this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0;
        if (this.dust.length < 22) {
          this.dust.push({
            x: this.box.x + fx * 3,
            y: this.box.y - 14 - Math.round(this.jumpZ),
            vx: fx * 5 + (Math.random() - 0.5) * 3,
            vy: -7 - Math.random() * 4,
            life: 0,
            maxLife: 0.55,
            frost: true,
          });
        }
      }
    } else {
      this.frostTimer = 0;
    }

    if (this.climb && this.climb.phase !== 'climb') {
      this.jumpZ = 0;
      this.jumpVz = 0;
      this.climbLeapBoost = false;
      const step = stepFall(this.climb, clampedDt);
      this.box.x = step.position.x;
      this.box.y = step.position.y;
      this.walkTime = 0;
      this.running = false;
      if (step.done) {
        this.climb = null;
        this.grip = Math.max(this.grip, 45);
        this.landingSquash = 0.08;
      }
      return;
    }

    const slopeVec = mountain?.slopeVector?.(tileX, tileY) ?? null;

    // Handle jump initiation (on land, climbing, or splash-hop from water surface)
    if (jumpPressed && this.jumpZ === 0 && this.waterMode !== 'underwater') {
      if (this.climb && this.climb.phase === 'climb') {
        if (this.grip >= 12) {
          this.grip = Math.max(0, this.grip - CLIMB_JUMP_GRIP_COST);
          this.climb.grip = this.grip;
          this.jumpZ = 0.01;
          this.jumpVz = CLIMB_JUMP_VELOCITY;
          this.climbLeapBoost = true;
          this.climb = null;
          this.spawnDustBurst(4, 18);
        }
      } else if (!this.climb) {
        this.jumpZ = 0.01;
        this.jumpVz = this.waterMode === 'surface' ? JUMP_VELOCITY * 0.78 : JUMP_VELOCITY;
        this.climbLeapBoost = false;
        this.landingSquash = 0;
        if (this.waterMode === 'surface') {
          water?.spawnSplash?.(this.box.x, this.box.y, 8);
        } else {
          this.spawnDustBurst(3, 14);
        }
      }
    }

    // Advance airborne jump arc if active
    let landedThisFrame = false;
    if (this.jumpZ > 0) {
      this.jumpZ += this.jumpVz * clampedDt;
      this.jumpVz -= JUMP_GRAVITY * clampedDt;
      if (this.jumpZ <= 0) {
        this.jumpZ = 0;
        this.jumpVz = 0;
        this.climbLeapBoost = false;
        this.landingSquash = 0.09;
        landedThisFrame = true;
        const postTx = Math.floor(this.box.x / T);
        const postTy = Math.floor(this.box.y / T);
        if (water?.isWater(postTx, postTy)) {
          water.spawnSplash?.(this.box.x, this.box.y, 11);
        } else {
          this.spawnDustBurst(4, 16);
        }
      }
    }

    const landTileX = Math.floor(this.box.x / T);
    const landTileY = Math.floor(this.box.y / T);
    const onWall = this.waterMode === 'none' && this.jumpZ === 0 && (mountain?.isWall(landTileX, landTileY) ?? false);

    if (!onWall) {
      this.climb = null;
      if (this.jumpZ === 0) {
        const recoverRate = this.hazard === 'extreme' ? 16 : this.hazard === 'cold' ? 24 : 35;
        this.grip = Math.min(MAX_GRIP, this.grip + recoverRate * clampedDt);
      }
    } else if (!this.climb) {
      const landSlope = mountain?.slopeVector?.(landTileX, landTileY) ?? slopeVec ?? { x: 0, y: -1 };
      this.climb = newClimb({ x: this.box.x, y: this.box.y }, this.grip, this.hazard, landSlope);
    }

    if (this.climb) {
      this.climb.moving = false;
      this.climb.movingUpSlope = false;
      this.climb.hazard = this.hazard;
      if (slopeVec) {
        this.climb.wallX = slopeVec.x;
        this.climb.wallY = slopeVec.y;
      }
      this.actionTime = 0;
    }

    // Gentle ocean current drift while swimming or diving
    if (this.waterMode !== 'none' && this.jumpZ === 0 && water?.currentAt) {
      const cur = water.currentAt(landTileX, landTileY);
      if (Math.abs(cur.x) > 0.01 || Math.abs(cur.y) > 0.01) {
        const driftScale = this.waterMode === 'underwater' ? 4.5 : 6.0;
        moveBox(map, this.box, cur.x * driftScale * clampedDt, cur.y * driftScale * clampedDt, undefined, canEnterTile);
      }
    }

    const [x, y] = normalize(...axis);
    if (x === 0 && y === 0) {
      this.walkTime = 0;
      this.running = false;
      if (this.waterMode !== 'none') {
        this.swimTime += clampedDt * 0.65;
        if (this.waterMode === 'underwater') {
          this.bubbleTimer += clampedDt;
          if (this.bubbleTimer >= 0.7) {
            this.bubbleTimer = 0;
            water?.spawnBubble?.(this.box.x, this.box.y - 10);
          }
        }
      }
      if (this.jumpZ === 0 && !landedThisFrame) this.idleTime += clampedDt;
      this.dustTimer = 0;
      if (this.climb) {
        const gripStep = clampedDt * (this.hazard !== 'none' ? (modifiers?.gripDrainMult ?? 1) : 1);
        stepClimbGrip(this.climb, gripStep);
        this.grip = this.climb.grip;
        if (mountain && slips(this.climb, clampedDt, random)) {
          const to = mountain.fallTarget(landTileX, landTileY);
          if (to) startFall(this.climb, this.box, to);
        }
      }
      return;
    }

    this.idleTime = 0;
    this.running = running && !this.climb;
    const baseWalk = (this.running ? CONFIG.runSpeed : CONFIG.walkSpeed) * (modifiers?.speedMult ?? 1);
    let speed: number;
    if (this.climb) {
      speed = CLIMB_SPEED;
    } else if (this.waterMode === 'underwater') {
      speed = this.running ? FAST_DIVE_SPEED : DIVE_SPEED;
    } else if (this.waterMode === 'surface') {
      speed = this.jumpZ > 0 ? baseWalk * 0.95 : (this.running ? FAST_SWIM_SPEED : SWIM_SPEED);
    } else if (this.jumpZ > 0) {
      speed = this.climbLeapBoost ? Math.max(CONFIG.walkSpeed, CLIMB_SPEED * 1.95) : baseWalk * 1.1;
    } else {
      speed = baseWalk;
    }

    const blockExtras = !this.climb && !this.inWater && this.jumpZ === 0 ? modifiers?.extraBlocked : undefined;
    const activeExtras = blockExtras && !blockExtras(this.box) ? blockExtras : undefined;
    const prevX = this.box.x;
    const prevY = this.box.y;
    moveBox(map, this.box, x * speed * clampedDt, y * speed * clampedDt, undefined, canEnterTile, activeExtras);
    const moved = Math.hypot(this.box.x - prevX, this.box.y - prevY);

    if (this.waterMode !== 'none') {
      this.swimTime += clampedDt * (this.running ? 1.7 : 1.1);
      this.walkTime = 0;
      if (this.waterMode === 'surface' && moved > 0.15) {
        this.rippleTimer += clampedDt;
        if (this.rippleTimer >= (this.running ? 0.22 : 0.36)) {
          this.rippleTimer = 0;
          water?.spawnRipple?.(this.box.x, this.box.y);
        }
      } else if (this.waterMode === 'underwater') {
        this.bubbleTimer += clampedDt;
        if (this.bubbleTimer >= (this.running ? 0.26 : 0.45)) {
          this.bubbleTimer = 0;
          water?.spawnBubble?.(this.box.x, this.box.y - 8);
        }
      }
    } else if (this.jumpZ === 0) {
      this.walkTime += clampedDt * (running ? 1.65 : 1);
    } else {
      this.walkTime = 0;
    }

    if (Math.abs(x) >= Math.abs(y) && x !== 0) this.facing = x < 0 ? 'left' : 'right';
    else if (y !== 0) this.facing = y < 0 ? 'up' : 'down';

    if (this.climb) {
      const c = this.climb;
      const curTx = Math.floor(this.box.x / T);
      const curTy = Math.floor(this.box.y / T);
      const curSlope = mountain?.slopeVector?.(curTx, curTy) ?? slopeVec;
      updateClimbDirection(c, x, y, curSlope);
      c.moving = moved > 0.05;
      c.time += clampedDt;
      const gripStep = clampedDt * (this.hazard !== 'none' ? (modifiers?.gripDrainMult ?? 1) : 1);
      stepClimbGrip(c, gripStep);
      this.grip = c.grip;
      if (mountain && slips(c, clampedDt, random)) {
        const to = mountain.fallTarget(curTx, curTy);
        if (to) startFall(c, this.box, to);
      }
      return;
    }

    if (this.waterMode === 'none' && this.jumpZ === 0 && running && moved > 0.2) {
      this.dustTimer += clampedDt;
      if (this.dustTimer >= 0.13) {
        this.dustTimer = 0;
        if (this.dust.length < 22) {
          this.dust.push({
            x: this.box.x - x * 3 + (Math.random() - 0.5) * 3,
            y: this.box.y + 1,
            vx: -x * 9 + (Math.random() - 0.5) * 4,
            vy: -5 - Math.random() * 4,
            life: 0,
            maxLife: 0.28,
          });
        }
      }
    }
  }

  /**
   * 360-degree climbing pose oriented to the mountain slope (N, S, E, W & corners),
   * clean tumbling fall arc, and flat stunned pose without overlapping extra arms.
   */
  private drawClimb(ctx: CanvasRenderingContext2D, c: Climb): void {
    const x = Math.round(this.box.x);
    const y = Math.round(this.box.y);
    const airY = Math.round(c.heightOffset);

    if (c.phase === 'fall') {
      // Ground shadow beneath tumbling explorer
      const shadowW = Math.max(4, Math.round(9 - c.heightOffset * 0.25));
      const sx = -Math.floor(shadowW / 2);
      ctx.fillStyle = 'rgba(10, 14, 26, 0.26)';
      ctx.fillRect(x + sx, y + 1, shadowW, 2);

      const spinDir = c.dirX || (Math.abs(c.wallX) > 0.2 ? -Math.sign(c.wallX) : 1);
      ctx.save();
      ctx.translate(x, y - 9 - airY);
      ctx.rotate(c.time * 13 * spinDir);
      const px = (ox: number, oy: number, w: number, h: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(ox, oy + 9, w, h);
      };
      this.drawJumpSprite(ctx, px, this.facing, 10);
      ctx.restore();
      return;
    }

    if (c.phase === 'stun') {
      ctx.fillStyle = 'rgba(10, 14, 26, 0.28)';
      ctx.fillRect(x - 8, y, 16, 2);
      const layDir = c.dirX || (Math.abs(c.wallX) > 0.2 ? -Math.sign(c.wallX) : 1);
      ctx.save();
      ctx.translate(x, y - 3);
      ctx.rotate(layDir * (Math.PI / 2));
      const px = (ox: number, oy: number, w: number, h: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(ox, oy + 9, w, h);
      };
      this.drawFrontBack(ctx, px, false, -1, 0, 0, true, false);
      ctx.restore();

      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 3; i++) {
        const a = c.time * 7 + (i * Math.PI * 2) / 3;
        ctx.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y - 12 + Math.sin(a) * 3), 2, 2);
      }
      return;
    }

    // Active climbing: determine cliff-facing orientation from uphill slopeVector (wallX, wallY)
    const reach = c.moving ? Math.floor(c.time * 7) % 2 : 0;
    const isSideWall = Math.abs(c.wallX) > Math.abs(c.wallY) * 1.1;
    const px = (ox: number, oy: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + ox, y + oy, w, h);
    };

    // Subtle slope shadow hugging the rock below feet
    px(-5, 1, 10, 2, 'rgba(10, 14, 26, 0.28)');

    if (isSideWall) {
      const dir = (c.wallX >= 0 ? 1 : -1) as 1 | -1;
      const diagY = Math.abs(c.wallY) > 0.35 ? Math.sign(c.wallY) : 0;
      this.drawClimbSide(px, dir, reach, c.moving, c.movingUpSlope, diagY);
    } else {
      const uphillNorth = c.wallY <= 0;
      const diagX = Math.abs(c.wallX) > 0.35 ? Math.sign(c.wallX) : 0;
      this.drawClimbFrontBack(px, uphillNorth, reach, c.moving, c.movingUpSlope, diagX);
    }

    this.drawGripBar(ctx, x, y - 27);
  }

  /** Clean single-component climbing pose for East/West walls and corners. */
  private drawClimbSide(
    px: (dx: number, dy: number, w: number, h: number, color: string) => void,
    dir: 1 | -1,
    reach: number,
    moving: boolean,
    uphill: boolean,
    diagY: number,
  ): void {
    const lean = uphill ? dir : moving ? 0 : dir;
    const crouch = moving && !uphill ? 1 : 0;
    const stepA = moving ? reach : 0;
    const stepB = moving ? 1 - reach : 0;
    const torsoY = -1 + crouch;

    // Back leg braced against wall
    px(-dir * 2 + stepB * dir, -4 + crouch - stepB, 3, 4, this.palette.pantsDark);
    px(-dir * 2 + stepB * dir, 0 + crouch - stepB, 3, 2, this.palette.bootDark);

    // Front leg climbing knee lift
    px(-1 + stepA * dir, -5 + crouch - stepA * 2, 3, 4, this.palette.pantsBase);
    px(-1 + stepA * dir, -5 + crouch - stepA * 2, 2, 3, this.palette.pantsLight);
    px(-1 + stepA * dir, -1 + crouch - stepA * 2, 3, 2, this.palette.bootBase);
    px(0 + stepA * dir, -1 + crouch - stepA * 2, 2, 1, this.palette.bootLight);

    // Side backpack
    const packX = -dir * 4 + lean;
    px(packX - 1, -11 + torsoY, 3, 2, this.palette.packBase);
    px(packX - 1, -11 + torsoY, 2, 1, this.palette.packLight);
    px(packX - 1, -9 + torsoY, 3, 4, this.palette.leatherDark);
    px(packX - 1, -9 + torsoY, 2, 3, this.palette.leatherBase);

    // Back arm reaching forward into the rock (connected to upper torso)
    const farArmY = -13 + torsoY + (1 - stepA) * 2 + diagY;
    px(dir * 2 + lean, farArmY, 4, 3, this.palette.tunicDark);
    px(dir * 5 + lean, farArmY, 2, 2, this.palette.skinShadow);

    // Torso
    px(-3 + lean, -11 + torsoY, 6, 8, this.palette.outline);
    px(-2 + lean, -10 + torsoY, 5, 6, this.palette.tunicBase);
    px(-2 + lean, -10 + torsoY, 2, 4, this.palette.tunicLight);
    px(-2 + lean, -6 + torsoY, 5, 1, this.palette.leatherBase);

    // Neck & collar
    const headX = lean;
    const headY = torsoY;
    px(-2 + headX, -13 + headY, 4, 3, this.palette.skinShadow);
    px(-2 + lean, -11 + torsoY, 4, 2, this.palette.scarfBase);
    px(-1 + lean, -11 + torsoY, 2, 1, this.palette.scarfLight);

    // Head in profile facing the wall
    px(-4 + headX, -18 + headY, 8, 7, this.palette.outline);
    px(-3 + headX, -19 + headY, 6, 8, this.palette.outline);
    px(-3 + headX, -17 + headY, 6, 5, this.palette.skinBase);
    px(dir > 0 ? -1 + headX : -3 + headX, -17 + headY, 3, 3, this.palette.skinLight);
    px(dir > 0 ? -3 + headX : 1 + headX, -15 + headY, 2, 3, this.palette.skinShadow);
    px(-2 + headX, -12 + headY, 4, 1, this.palette.skinShadow);
    px(dir > 0 ? 1 + headX : -2 + headX, -13 + headY, 1, 1, this.palette.cheek);
    px(dir > 0 ? 1 + headX : -2 + headX, -15 + headY, 1, 2, this.palette.outline);

    // Hair crown & back lock
    px(-3 + headX, -20 + headY, 6, 3, this.palette.hairOutline);
    px(-4 + headX, -19 + headY, 8, 3, this.palette.hairDark);
    px(-3 + headX, -19 + headY, 5, 2, this.palette.hairBase);
    px(-3 + headX, -19 + headY, 3, 1, this.palette.hairLight);
    px(dir > 0 ? -4 + headX : 1 + headX, -17 + headY, 3, 5, this.palette.hairDark);
    px(dir > 0 ? -3 + headX : 1 + headX, -17 + headY, 2, 3, this.palette.hairBase);

    // Near arm gripping rock holds alternating with far arm
    const nearArmY = -12 + torsoY + stepA * 2 + diagY;
    px(dir > 0 ? 0 + lean : -5 + lean, nearArmY, 5, 2, this.palette.tunicLight);
    px(dir > 0 ? 5 + lean : -7 + lean, nearArmY, 2, 2, this.palette.skinBase);
  }

  /** Clean single-component climbing pose for North/South cliff faces and diagonal corners. */
  private drawClimbFrontBack(
    px: (dx: number, dy: number, w: number, h: number, color: string) => void,
    uphillNorth: boolean,
    reach: number,
    moving: boolean,
    uphill: boolean,
    diagX: number,
  ): void {
    const leftKnee = moving ? reach * 2 : 1;
    const rightKnee = moving ? (1 - reach) * 2 : 0;
    const crouch = moving && !uphill ? 1 : 0;
    const torsoY = -1 + crouch;
    const headX = diagX;
    const headY = torsoY;

    // Braced climbing legs & boots
    px(-3, -4 + crouch - leftKnee, 3, 3, this.palette.pantsDark);
    px(-3, -4 + crouch - leftKnee, 2, 3, this.palette.pantsBase);
    px(1, -4 + crouch - rightKnee, 3, 3, this.palette.pantsDark);
    px(1, -4 + crouch - rightKnee, 2, 3, this.palette.pantsBase);

    px(-3, -1 + crouch - leftKnee, 3, 3, this.palette.bootDark);
    px(-3, -1 + crouch - leftKnee, 2, 2, this.palette.bootBase);
    px(1, -1 + crouch - rightKnee, 3, 3, this.palette.bootDark);
    px(1, -1 + crouch - rightKnee, 2, 2, this.palette.bootBase);

    // Single pair of climbing arms connected continuously to shoulders
    const armShift = moving ? 2 : 1;
    if (uphillNorth) {
      // Climbing South-facing cliff (back to camera, reaching high overhead)
      const lY = -15 + torsoY - (1 - reach) * armShift;
      const rY = -15 + torsoY - reach * armShift;
      px(-6, lY, 2, 8, this.palette.tunicBase);
      px(-6, lY, 1, 4, this.palette.tunicLight);
      px(-6, lY - 2, 2, 2, this.palette.skinBase);

      px(4, rY, 2, 8, this.palette.tunicDark);
      px(4, rY, 1, 4, this.palette.tunicBase);
      px(4, rY - 2, 2, 2, this.palette.skinShadow);
    } else {
      // Climbing North-facing cliff (facing camera/slope holds below/ahead)
      const lY = -11 + torsoY + reach * 3;
      const rY = -11 + torsoY + (1 - reach) * 3;
      px(-6, lY, 2, 5, this.palette.tunicBase);
      px(-6, lY + 5, 2, 2, this.palette.skinBase);

      px(4, rY, 2, 5, this.palette.tunicDark);
      px(4, rY + 5, 2, 2, this.palette.skinShadow);
    }

    // Tunic & outline
    px(-5, -10 + torsoY, 10, 7, this.palette.outline);
    px(-4, -11 + torsoY, 8, 8, this.palette.outline);
    px(-4, -10 + torsoY, 8, 6, this.palette.tunicBase);
    px(-4, -10 + torsoY, 3, 4, this.palette.tunicLight);
    px(2, -9 + torsoY, 2, 5, this.palette.tunicDark);

    // Belt / Backpack
    px(-4, -6 + torsoY, 8, 1, this.palette.leatherDark);
    px(-3, -6 + torsoY, 6, 1, this.palette.leatherBase);
    if (uphillNorth) {
      px(-4, -11 + torsoY, 8, 2, this.palette.packDark);
      px(-3, -11 + torsoY, 6, 1, this.palette.packLight);
      px(-3, -10 + torsoY, 6, 1, this.palette.packBase);
      px(-4, -9 + torsoY, 8, 4, this.palette.leatherDark);
      px(-3, -9 + torsoY, 6, 3, this.palette.leatherBase);
      px(-2, -7 + torsoY, 1, 1, this.palette.brass);
      px(1, -7 + torsoY, 1, 1, this.palette.brass);
    } else {
      px(-1, -6 + torsoY, 2, 1, this.palette.brass);
      px(-3, -10 + torsoY, 1, 4, this.palette.leatherBase);
      px(2, -10 + torsoY, 1, 4, this.palette.leatherDark);
    }

    // Neck & scarf
    px(-2 + headX, -13 + headY, 4, 3, this.palette.skinShadow);
    px(-3, -11 + torsoY, 6, 2, this.palette.scarfBase);
    px(-3, -11 + torsoY, 3, 1, this.palette.scarfLight);

    // Head
    px(-4 + headX, -18 + headY, 8, 7, this.palette.outline);
    px(-3 + headX, -19 + headY, 6, 8, this.palette.outline);
    if (!uphillNorth) {
      px(-3 + headX, -17 + headY, 6, 5, this.palette.skinBase);
      px(-3 + headX, -17 + headY, 2, 3, this.palette.skinLight);
      px(2 + headX, -15 + headY, 1, 3, this.palette.skinShadow);
      px(-2 + headX, -12 + headY, 4, 1, this.palette.skinShadow);
      px(-2 + headX, -15 + headY, 1, 2, this.palette.outline);
      px(1 + headX, -15 + headY, 1, 2, this.palette.outline);
    }

    // Hair
    px(-3 + headX, -20 + headY, 6, 3, this.palette.hairOutline);
    px(-4 + headX, -19 + headY, 8, 3, this.palette.hairDark);
    px(-3 + headX, -19 + headY, 6, 2, this.palette.hairBase);
    px(-3 + headX, -19 + headY, 3, 1, this.palette.hairLight);
    if (uphillNorth) {
      px(-4 + headX, -17 + headY, 8, 5, this.palette.hairDark);
      px(-3 + headX, -17 + headY, 6, 4, this.palette.hairBase);
      px(-3 + headX, -17 + headY, 3, 2, this.palette.hairLight);
      px(-2 + headX, -13 + headY, 4, 1, this.palette.hairOutline);
    } else {
      px(-4 + headX, -17 + headY, 1, 3, this.palette.hairDark);
      px(3 + headX, -17 + headY, 1, 3, this.palette.hairOutline);
      px(-2 + headX, -17 + headY, 2, 1, this.palette.hairBase);
    }
  }

  private drawGripBar(ctx: CanvasRenderingContext2D, x: number, barY: number): void {
    const ratio = Math.max(0, Math.min(1, this.grip / MAX_GRIP));
    const width = 14;
    const fillW = Math.round(ratio * (width - 2));
    const low = this.grip < LOW_GRIP_THRESHOLD;
    const pulse = low && Math.floor(performance.now() / 160) % 2 === 0;

    ctx.fillStyle = 'rgba(13, 18, 32, 0.9)';
    ctx.fillRect(x - 7, barY, width, 4);
    ctx.fillStyle = 'rgba(42, 52, 74, 0.9)';
    ctx.fillRect(x - 6, barY + 1, width - 2, 2);
    if (fillW > 0) {
      ctx.fillStyle = low
        ? (pulse ? '#ff7c7c' : '#e64d4d')
        : ratio < 0.5 ? '#f0b44c' : '#63d471';
      ctx.fillRect(x - 6, barY + 1, fillW, 2);
    }
    if (low) {
      // Explicit low-grip exclamation marker so warning never relies solely on color
      ctx.fillStyle = '#fff1b8';
      ctx.fillRect(x - 9, barY, 1, 2);
      ctx.fillRect(x - 9, barY + 3, 1, 1);
    }
  }

  /** (box.x, box.y) is the centre of the feet. */
  /** Draws a walking or idle pose at an arbitrary spot (cabin interiors) without moving the player. */
  drawAt(ctx: CanvasRenderingContext2D, x: number, y: number, ax: number, ay: number, dt: number): void {
    const moving = Math.hypot(ax, ay) > 0.15;
    if (moving) this.facing = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : (ay > 0 ? 'down' : 'up');
    this.walkTime = moving ? this.walkTime + dt : 0;
    this.idleTime = moving ? 0 : this.idleTime + dt;
    const { x: wx, y: wy } = this.box;
    const dust = this.dust.splice(0);
    this.box.x = x;
    this.box.y = y;
    this.draw(ctx);
    this.box.x = wx;
    this.box.y = wy;
    this.dust.push(...dust);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    // Draw footstep dust puffs and cold breath puffs beneath/near the explorer.
    for (const p of this.dust) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife) * (p.frost ? 0.55 : 0.65);
      ctx.fillStyle = p.frost
        ? `rgba(218, 240, 255, ${alpha.toFixed(2)})`
        : `rgba(225, 214, 186, ${alpha.toFixed(2)})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, p.frost ? 2 : 1);
    }

    if (this.climb) { this.drawClimb(ctx, this.climb); return; }

    const x = Math.round(this.box.x);
    const y = Math.round(this.box.y);

    if (this.jumpZ > 0) {
      // Ground shadow anchored underneath while character rises by jumpZ
      const shadowW = Math.max(4, Math.round(10 - this.jumpZ * 0.28));
      const shadowX = -Math.floor(shadowW / 2);
      ctx.fillStyle = 'rgba(10, 14, 26, 0.14)';
      ctx.fillRect(x + shadowX - 1, y + 1, shadowW + 2, 1);
      ctx.fillStyle = 'rgba(10, 14, 26, 0.28)';
      ctx.fillRect(x + shadowX, y + 1, shadowW, 2);

      const lift = Math.round(this.jumpZ);
      const px = (dx: number, dy: number, w: number, h: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(x + dx, y - lift + dy, w, h);
      };
      this.drawJumpSprite(ctx, px, this.facing, this.jumpVz);
      if (this.grip < MAX_GRIP - 0.5) this.drawGripBar(ctx, x, y - lift - 26);
      return;
    }

    if (this.waterMode === 'surface') {
      this.drawSwimSurface(ctx, x, y);
      return;
    }

    if (this.waterMode === 'underwater') {
      this.drawSwimUnderwater(ctx, x, y);
      return;
    }

    const moving = this.walkTime > 0;
    const stride = moving ? Math.floor(this.walkTime * 9) % 4 : -1;
    const squash = this.landingSquash > 0 ? 1 : 0;
    const bob = (moving ? (stride === 0 || stride === 2 ? -1 : 0) : 0) + squash;
    const breath = !moving && squash === 0 && Math.sin(this.idleTime * 2.4) > 0.55 ? 1 : 0;
    const lean = this.running && moving ? (this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0) : 0;
    const blinking = !moving && (this.idleTime % 3.9) > 3.76;

    const px = (dx: number, dy: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx, y + dy, w, h);
    };

    // Multi-layered elliptical ground shadow.
    const shadowW = bob < 0 ? 8 : 10;
    const shadowX = -Math.floor(shadowW / 2);
    px(shadowX - 1, 1, shadowW + 2, 1, 'rgba(10, 14, 26, 0.14)');
    px(shadowX, 1, shadowW, 2, 'rgba(10, 14, 26, 0.30)');
    px(shadowX + 1, 2, shadowW - 2, 1, 'rgba(10, 14, 26, 0.22)');

    if (this.facing === 'left' || this.facing === 'right') {
      this.drawSide(ctx, px, this.facing === 'right' ? 1 : -1, stride, bob, breath, lean, moving);
    } else {
      this.drawFrontBack(ctx, px, this.facing === 'up', stride, bob, breath, blinking, moving);
    }

    if (this.actionTime > 0) {
      this.drawHarvestSwing(ctx, px, bob + breath);
    }

    if (this.grip < MAX_GRIP - 0.5) {
      this.drawGripBar(ctx, x, y - 25);
    }

    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(255, 76, 76, ${Math.min(0.45, this.damageFlash * 1.6).toFixed(2)})`;
      ctx.fillRect(x - 6, y - 20, 12, 22);
    }
  }

  /** Connected single-component airborne jump pose in all 4 directions. */
  private drawJumpSprite(
    _ctx: CanvasRenderingContext2D,
    px: (dx: number, dy: number, w: number, h: number, color: string) => void,
    facing: 'up' | 'down' | 'left' | 'right',
    vz: number,
  ): void {
    const rising = vz > 12;
    const tuck = rising ? -2 : -1;

    if (facing === 'left' || facing === 'right') {
      const dir: 1 | -1 = facing === 'right' ? 1 : -1;
      const lean = rising ? dir : 0;
      const torsoY = -1 + (rising ? -1 : 0);
      const headY = torsoY;

      // Back trailing leg & tucked front knee
      px(-dir * 2, -5, 3, 4, this.palette.pantsDark);
      px(-dir * 2, -1, 3, 2, this.palette.bootDark);
      px(dir * 1, -5 + tuck, 3, 3, this.palette.pantsBase);
      px(dir * 1, -5 + tuck, 2, 2, this.palette.pantsLight);
      px(dir * 1, -2 + tuck, 3, 2, this.palette.bootBase);

      // Backpack & fluttering scarf tail
      const packX = -dir * 4 + lean;
      px(packX - 1, -11 + torsoY, 3, 2, this.palette.packBase);
      px(packX - 1, -9 + torsoY, 3, 4, this.palette.leatherDark);
      px(-dir * 4 + lean, -11 + torsoY + (rising ? 1 : -1), 2, 2, this.palette.scarfBase);

      // Torso
      px(-3 + lean, -11 + torsoY, 6, 8, this.palette.outline);
      px(-2 + lean, -10 + torsoY, 5, 6, this.palette.tunicBase);
      px(-2 + lean, -10 + torsoY, 2, 4, this.palette.tunicLight);
      px(-2 + lean, -6 + torsoY, 5, 1, this.palette.leatherBase);

      // Raised/balance arm
      const armY = rising ? -13 + torsoY : -10 + torsoY;
      px(dir * 2 + lean, armY, 2, 4, this.palette.tunicLight);
      px(dir * 2 + lean, rising ? armY - 1 : armY + 4, 2, 1, this.palette.skinBase);

      // Neck & collar
      px(-2 + lean, -13 + headY, 4, 3, this.palette.skinShadow);
      px(-2 + lean, -11 + torsoY, 4, 2, this.palette.scarfBase);

      // Head profile
      px(-4 + lean, -18 + headY, 8, 7, this.palette.outline);
      px(-3 + lean, -19 + headY, 6, 8, this.palette.outline);
      px(-3 + lean, -17 + headY, 6, 5, this.palette.skinBase);
      px(dir > 0 ? -1 + lean : -3 + lean, -17 + headY, 3, 3, this.palette.skinLight);
      px(dir > 0 ? 1 + lean : -2 + lean, -15 + headY, 1, 2, this.palette.outline);
      px(-3 + lean, -20 + headY, 6, 3, this.palette.hairOutline);
      px(-4 + lean, -19 + headY, 8, 3, this.palette.hairDark);
      px(-3 + lean, -19 + headY, 5, 2, this.palette.hairBase);
      px(dir > 0 ? -4 + lean : 1 + lean, -17 + headY, 3, 5, this.palette.hairDark);
      return;
    }

    const isUp = facing === 'up';
    const torsoY = rising ? -2 : -1;
    const headY = torsoY;

    // Tucked airborne legs & boots
    px(-3, -4 + tuck, 3, 3, this.palette.pantsDark);
    px(-3, -4 + tuck, 2, 2, this.palette.pantsBase);
    px(1, -5 + tuck, 3, 3, this.palette.pantsDark);
    px(1, -5 + tuck, 2, 2, this.palette.pantsBase);
    px(-3, -1 + tuck, 3, 2, this.palette.bootBase);
    px(1, -2 + tuck, 3, 2, this.palette.bootBase);

    // Arms lifted overhead when rising, out for balance when descending
    const armY = rising ? -14 + torsoY : -10 + torsoY;
    px(-6, armY, 2, 4, this.palette.tunicBase);
    px(-6, rising ? armY - 1 : armY + 4, 2, 1, this.palette.skinBase);
    px(4, armY, 2, 4, this.palette.tunicDark);
    px(4, rising ? armY - 1 : armY + 4, 2, 1, this.palette.skinShadow);

    // Torso
    px(-5, -10 + torsoY, 10, 7, this.palette.outline);
    px(-4, -11 + torsoY, 8, 8, this.palette.outline);
    px(-4, -10 + torsoY, 8, 6, this.palette.tunicBase);
    px(-4, -10 + torsoY, 3, 4, this.palette.tunicLight);
    px(-4, -6 + torsoY, 8, 1, this.palette.leatherDark);
    if (isUp) {
      px(-4, -11 + torsoY, 8, 2, this.palette.packDark);
      px(-3, -10 + torsoY, 6, 1, this.palette.packBase);
      px(-4, -9 + torsoY, 8, 4, this.palette.leatherDark);
      px(-3, -9 + torsoY, 6, 3, this.palette.leatherBase);
    } else {
      px(-1, -6 + torsoY, 2, 1, this.palette.brass);
    }

    // Neck & scarf
    px(-2, -13 + headY, 4, 3, this.palette.skinShadow);
    px(-3, -11 + torsoY, 6, 2, this.palette.scarfBase);

    // Head & hair
    px(-4, -18 + headY, 8, 7, this.palette.outline);
    px(-3, -19 + headY, 6, 8, this.palette.outline);
    if (!isUp) {
      px(-3, -17 + headY, 6, 5, this.palette.skinBase);
      px(-3, -17 + headY, 2, 3, this.palette.skinLight);
      px(-2, -15 + headY, 1, 2, this.palette.outline);
      px(1, -15 + headY, 1, 2, this.palette.outline);
    }
    px(-3, -20 + headY, 6, 3, this.palette.hairOutline);
    px(-4, -19 + headY, 8, 3, this.palette.hairDark);
    px(-3, -19 + headY, 6, 2, this.palette.hairBase);
    if (isUp) {
      px(-4, -17 + headY, 8, 5, this.palette.hairDark);
      px(-3, -17 + headY, 6, 4, this.palette.hairBase);
    }
  }

  private drawFrontBack(
    _ctx: CanvasRenderingContext2D,
    px: (dx: number, dy: number, w: number, h: number, color: string) => void,
    isUp: boolean,
    stride: number,
    bob: number,
    breath: number,
    blinking: boolean,
    moving: boolean,
  ): void {
    const leftLift = stride === 0 ? -1 : 0;
    const rightLift = stride === 2 ? -1 : 0;
    const torsoY = bob + breath;
    const headY = torsoY;

    // Legs & boots
    px(-3, -4 + leftLift, 3, 3, this.palette.pantsDark);
    px(-3, -4 + leftLift, 2, 3, this.palette.pantsBase);
    px(1, -4 + rightLift, 3, 3, this.palette.pantsDark);
    px(1, -4 + rightLift, 2, 3, this.palette.pantsBase);

    px(-3, -1 + leftLift, 3, 3, this.palette.bootDark);
    px(-3, -1 + leftLift, 2, 2, this.palette.bootBase);
    px(-3, -1 + leftLift, 1, 1, this.palette.bootLight);
    px(1, -1 + rightLift, 3, 3, this.palette.bootDark);
    px(1, -1 + rightLift, 2, 2, this.palette.bootBase);
    px(1, -1 + rightLift, 1, 1, this.palette.bootLight);

    // Scarf tail fluttering behind when facing up
    const scarfFlutter = moving ? (stride % 2 === 0 ? 1 : 0) : (breath ? 1 : 0);
    if (isUp) {
      px(-2 - scarfFlutter, -9 + torsoY, 2, 3, this.palette.scarfDark);
      px(-2 - scarfFlutter, -9 + torsoY, 1, 2, this.palette.scarfBase);
    }

    // Arms (swing opposite to legs)
    const leftArmY = -9 + torsoY + (stride === 2 ? -1 : stride === 0 ? 1 : 0);
    const rightArmY = -9 + torsoY + (stride === 0 ? -1 : stride === 2 ? 1 : 0);
    px(-6, leftArmY, 2, 4, this.palette.tunicBase);
    px(-6, leftArmY, 1, 2, this.palette.tunicLight);
    px(-6, leftArmY + 4, 2, 1, this.palette.skinBase);

    px(4, rightArmY, 2, 4, this.palette.tunicDark);
    px(4, rightArmY, 1, 2, this.palette.tunicBase);
    px(4, rightArmY + 4, 2, 1, this.palette.skinShadow);

    // Tunic body with rounded shoulders & outline
    px(-5, -10 + torsoY, 10, 7, this.palette.outline);
    px(-4, -11 + torsoY, 8, 8, this.palette.outline);
    px(-4, -10 + torsoY, 8, 6, this.palette.tunicBase);
    px(-4, -10 + torsoY, 3, 4, this.palette.tunicLight);
    px(2, -9 + torsoY, 2, 5, this.palette.tunicDark);
    px(-4, -5 + torsoY, 8, 1, this.palette.tunicDark);

    // Belt & buckle / Backpack
    px(-4, -6 + torsoY, 8, 1, this.palette.leatherDark);
    px(-3, -6 + torsoY, 6, 1, this.palette.leatherBase);
    if (!isUp) {
      px(-1, -6 + torsoY, 2, 1, this.palette.brass);
      // Shoulder backpack straps
      px(-3, -10 + torsoY, 1, 4, this.palette.leatherBase);
      px(2, -10 + torsoY, 1, 4, this.palette.leatherDark);
    } else {
      // Adventurer backpack & rolled bedroll on back
      px(-4, -11 + torsoY, 8, 2, this.palette.packDark);
      px(-3, -11 + torsoY, 6, 1, this.palette.packLight);
      px(-3, -10 + torsoY, 6, 1, this.palette.packBase);
      px(-4, -9 + torsoY, 8, 4, this.palette.leatherDark);
      px(-3, -9 + torsoY, 6, 3, this.palette.leatherBase);
      px(-3, -9 + torsoY, 2, 2, this.palette.leatherLight);
      px(-2, -7 + torsoY, 1, 1, this.palette.brass);
      px(1, -7 + torsoY, 1, 1, this.palette.brass);
    }

    // Neck & cozy collar / scarf (anchored continuously to head & torso)
    px(-2, -13 + headY, 4, 3, this.palette.skinShadow);
    px(-3, -11 + torsoY, 6, 2, this.palette.scarfBase);
    px(-3, -11 + torsoY, 3, 1, this.palette.scarfLight);
    px(1, -10 + torsoY, 2, 1, this.palette.scarfDark);

    // Head (sculpted rounded silhouette)
    px(-4, -18 + headY, 8, 7, this.palette.outline);
    px(-3, -19 + headY, 6, 8, this.palette.outline);
    if (!isUp) {
      px(-3, -17 + headY, 6, 5, this.palette.skinBase);
      px(-3, -17 + headY, 2, 3, this.palette.skinLight);
      px(2, -15 + headY, 1, 3, this.palette.skinShadow);
      px(-2, -12 + headY, 4, 1, this.palette.skinShadow);
      // Rosy cheeks
      px(-3, -13 + headY, 1, 1, this.palette.cheek);
      px(2, -13 + headY, 1, 1, this.palette.cheek);
      // Expressive eyes
      if (blinking) {
        px(-2, -14 + headY, 1, 1, this.palette.skinShadow);
        px(1, -14 + headY, 1, 1, this.palette.skinShadow);
      } else {
        px(-2, -15 + headY, 1, 2, this.palette.outline);
        px(1, -15 + headY, 1, 2, this.palette.outline);
      }
    }

    // Layered chestnut hair (locked to head; stray highlight shifts when running)
    px(-3, -20 + headY, 6, 3, this.palette.hairOutline);
    px(-4, -19 + headY, 8, 3, this.palette.hairDark);
    px(-3, -19 + headY, 6, 2, this.palette.hairBase);
    px(-3, -19 + headY, 3, 1, this.palette.hairLight);
    if (this.running && stride % 2 === 0) {
      px(-1, -20 + headY, 2, 1, this.palette.hairLight);
    }

    if (isUp) {
      px(-4, -17 + headY, 8, 5, this.palette.hairDark);
      px(-3, -17 + headY, 6, 4, this.palette.hairBase);
      px(-3, -17 + headY, 3, 2, this.palette.hairLight);
      px(-2, -13 + headY, 4, 1, this.palette.hairOutline);
    } else {
      // Front bangs & sideburns
      px(-4, -17 + headY, 1, 3, this.palette.hairDark);
      px(3, -17 + headY, 1, 3, this.palette.hairOutline);
      px(-2, -17 + headY, 2, 1, this.palette.hairBase);
      px(1, -17 + headY, 2, 1, this.palette.hairDark);
    }
  }

  private drawSide(
    _ctx: CanvasRenderingContext2D,
    px: (dx: number, dy: number, w: number, h: number, color: string) => void,
    dir: 1 | -1,
    stride: number,
    bob: number,
    breath: number,
    lean: number,
    moving: boolean,
  ): void {
    const torsoY = bob + breath;
    const headY = torsoY;
    // Stride separation: 0 = near leg forward, 2 = near leg back
    const legSwing = stride === 0 ? 2 : stride === 2 ? -2 : 0;
    const frontX = legSwing * dir;
    const backX = -legSwing * dir;

    // Back leg
    px(-1 + backX, -4, 3, 4, this.palette.pantsDark);
    px(-1 + backX, 0, 3, 2, this.palette.bootDark);

    // Front leg & boot
    px(-2 + frontX, -4 + (stride === 0 ? -1 : 0), 3, 4, this.palette.pantsBase);
    px(-2 + frontX, -4 + (stride === 0 ? -1 : 0), 2, 3, this.palette.pantsLight);
    px(-2 + frontX, 0 + (stride === 0 ? -1 : 0), 3, 2, this.palette.bootBase);
    px(-1 + frontX, 0 + (stride === 0 ? -1 : 0), 2, 1, this.palette.bootLight);

    // Back arm (when swinging forward)
    if (legSwing < 0) {
      px(dir * 2 + lean, -9 + torsoY, 2, 4, this.palette.tunicDark);
      px(dir * 2 + lean, -5 + torsoY, 2, 1, this.palette.skinShadow);
    }

    // Side backpack & bedroll
    const packX = -dir * 4 + lean;
    px(packX - 1, -11 + torsoY, 3, 2, this.palette.packBase);
    px(packX - 1, -11 + torsoY, 2, 1, this.palette.packLight);
    px(packX - 1, -9 + torsoY, 3, 4, this.palette.leatherDark);
    px(packX - 1, -9 + torsoY, 2, 3, this.palette.leatherBase);

    // Flowing scarf tail when running/walking
    const tailWave = moving ? (stride % 2 === 0 ? -1 : 0) : 0;
    px(-dir * 4 + lean, -10 + torsoY + tailWave, 2, 2, this.palette.scarfDark);

    // Torso
    px(-3 + lean, -11 + torsoY, 6, 8, this.palette.outline);
    px(-2 + lean, -10 + torsoY, 5, 6, this.palette.tunicBase);
    px(-2 + lean, -10 + torsoY, 2, 4, this.palette.tunicLight);
    px(-2 + lean, -6 + torsoY, 5, 1, this.palette.leatherBase);

    // Neck & collar
    const headX = lean;
    px(-2 + headX, -13 + headY, 4, 3, this.palette.skinShadow);
    px(-2 + lean, -11 + torsoY, 4, 2, this.palette.scarfBase);
    px(-1 + lean, -11 + torsoY, 2, 1, this.palette.scarfLight);

    // Near arm (swings opposite to front leg)
    const armX = -Math.round(legSwing * 0.7) * dir + lean;
    px(armX - 1, -9 + torsoY, 2, 4, this.palette.tunicLight);
    px(armX - 1, -5 + torsoY, 2, 1, this.palette.skinBase);

    // Head in crisp profile
    px(-4 + headX, -18 + headY, 8, 7, this.palette.outline);
    px(-3 + headX, -19 + headY, 6, 8, this.palette.outline);
    px(-3 + headX, -17 + headY, 6, 5, this.palette.skinBase);
    px(dir > 0 ? -1 + headX : -3 + headX, -17 + headY, 3, 3, this.palette.skinLight);
    px(dir > 0 ? -3 + headX : 1 + headX, -15 + headY, 2, 3, this.palette.skinShadow);
    px(-2 + headX, -12 + headY, 4, 1, this.palette.skinShadow);
    // Cheek & eye
    px(dir > 0 ? 1 + headX : -2 + headX, -13 + headY, 1, 1, this.palette.cheek);
    px(dir > 0 ? 1 + headX : -2 + headX, -15 + headY, 1, 2, this.palette.outline);

    // Hair crown & back lock
    px(-3 + headX, -20 + headY, 6, 3, this.palette.hairOutline);
    px(-4 + headX, -19 + headY, 8, 3, this.palette.hairDark);
    px(-3 + headX, -19 + headY, 5, 2, this.palette.hairBase);
    px(-3 + headX, -19 + headY, 3, 1, this.palette.hairLight);
    if (this.running && stride % 2 === 0) {
      px(-1 + headX, -20 + headY, 2, 1, this.palette.hairLight);
    }
    // Back-of-head hair & sideburn
    px(dir > 0 ? -4 + headX : 1 + headX, -17 + headY, 3, 5, this.palette.hairDark);
    px(dir > 0 ? -3 + headX : 1 + headX, -17 + headY, 2, 3, this.palette.hairBase);
    px(dir > 0 ? -1 + headX : 0 + headX, -16 + headY, 1, 2, this.palette.hairBase);
  }

  private drawHarvestSwing(
    _ctx: CanvasRenderingContext2D,
    px: (dx: number, dy: number, w: number, h: number, color: string) => void,
    bob: number,
  ): void {
    const p = 1 - this.actionTime / 0.28;
    const fx = this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0;
    const fy = this.facing === 'up' ? -1 : this.facing === 'down' ? 1 : 0;
    const reachX = fx * (p < 0.5 ? 5 : 7);
    const reachY = -7 + bob + fy * (p < 0.5 ? 2 : 4) + (p < 0.4 ? -2 : 1);

    // Hatchet handle & blade
    px(reachX - 1, reachY, 3, 1, this.palette.leatherLight);
    px(reachX + (fx >= 0 ? 2 : -2), reachY - 2, 2, 3, this.palette.steelDark);
    px(reachX + (fx >= 0 ? 3 : -2), reachY - 2, 1, 2, this.palette.steelLight);

    // Brief crescent swing flash
    if (p > 0.2 && p < 0.85) {
      px(reachX + fx * 2, reachY - 3, 2, 5, this.palette.swingArc);
    }
  }

  /** Surface swimming pose: chest-deep in animated sea ripples with paddling strokes. */
  private drawSwimSurface(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const bob = Math.sin(this.swimTime * 4.5) > 0.25 ? 1 : 0;
    const stroke = Math.floor(this.swimTime * 6) % 2;
    const px = (ox: number, oy: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + ox, y + oy + bob, w, h);
    };

    // Submerged legs & water surface ripple ring around torso
    ctx.fillStyle = 'rgba(14, 52, 92, 0.45)';
    ctx.fillRect(x - 5, y - 4, 10, 5);
    ctx.fillStyle = 'rgba(166, 229, 255, 0.72)';
    ctx.fillRect(x - 7 - stroke, y - 3 + bob, 14 + stroke * 2, 1);
    ctx.fillRect(x - 6, y - 1 + bob, 12, 1);

    const isSide = this.facing === 'left' || this.facing === 'right';
    const isUp = this.facing === 'up';
    const dir = this.facing === 'right' ? 1 : -1;

    if (isSide) {
      const pxs = (ox: number, oy: number, w: number, h: number, color: string) => {
        px(dir > 0 ? ox : -ox - w, oy, w, h, color);
      };
      // Paddling arm reaching forward
      pxs(2 + stroke, -7, 4, 2, this.palette.tunicLight);
      pxs(6 + stroke, -7, 2, 2, this.palette.skinBase);

      // Upper torso & backpack peeking above waterline
      pxs(-5, -8, 3, 4, this.palette.leatherDark);
      pxs(-3, -8, 6, 5, this.palette.outline);
      pxs(-2, -7, 5, 4, this.palette.tunicBase);
      pxs(-2, -7, 2, 3, this.palette.tunicLight);

      // Scarf & head
      pxs(-2, -10, 4, 3, this.palette.skinShadow);
      pxs(-2, -8, 4, 2, this.palette.scarfBase);
      pxs(-4, -15, 8, 7, this.palette.outline);
      pxs(-3, -16, 6, 8, this.palette.outline);
      pxs(-3, -14, 6, 5, this.palette.skinBase);
      pxs(-1, -14, 3, 3, this.palette.skinLight);
      pxs(1, -12, 1, 2, this.palette.outline);
      pxs(-3, -17, 6, 3, this.palette.hairOutline);
      pxs(-4, -16, 8, 3, this.palette.hairDark);
      pxs(-3, -16, 5, 2, this.palette.hairBase);
      pxs(-4, -14, 3, 4, this.palette.hairDark);
    } else {
      // Front/back paddling strokes
      const lArmY = -7 + (stroke === 0 ? -1 : 1);
      const rArmY = -7 + (stroke === 1 ? -1 : 1);
      px(-6, lArmY, 2, 3, this.palette.tunicBase);
      px(-6, lArmY + 3, 2, 1, this.palette.skinBase);
      px(4, rArmY, 2, 3, this.palette.tunicDark);
      px(4, rArmY + 3, 2, 1, this.palette.skinShadow);

      px(-5, -8, 10, 5, this.palette.outline);
      px(-4, -9, 8, 6, this.palette.outline);
      px(-4, -8, 8, 5, this.palette.tunicBase);
      px(-4, -8, 3, 3, this.palette.tunicLight);
      px(-2, -11, 4, 3, this.palette.skinShadow);
      px(-3, -9, 6, 2, this.palette.scarfBase);

      px(-4, -16, 8, 7, this.palette.outline);
      px(-3, -17, 6, 8, this.palette.outline);
      if (!isUp) {
        px(-3, -15, 6, 5, this.palette.skinBase);
        px(-3, -15, 2, 3, this.palette.skinLight);
        px(-2, -13, 1, 2, this.palette.outline);
        px(1, -13, 1, 2, this.palette.outline);
      }
      px(-3, -18, 6, 3, this.palette.hairOutline);
      px(-4, -17, 8, 3, this.palette.hairDark);
      px(-3, -17, 6, 2, this.palette.hairBase);
      if (isUp) {
        px(-4, -15, 8, 5, this.palette.hairDark);
        px(-3, -15, 6, 4, this.palette.hairBase);
      }
    }

    if (this.actionTime > 0) {
      this.drawHarvestSwing(ctx, px, 1);
    }
  }

  /** Full-body diving pose in the Underwater Biome with kick motion and oxygen bar. */
  private drawSwimUnderwater(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const floatY = Math.round(Math.sin(this.swimTime * 3.5) * 1.5);
    const kick = Math.floor(this.swimTime * 7) % 2;
    const px = (ox: number, oy: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + ox, y + oy + floatY, w, h);
    };

    // Seabed shadow below floating diver
    ctx.fillStyle = 'rgba(6, 16, 32, 0.30)';
    ctx.fillRect(x - 5, y + 3, 10, 2);

    const isSide = this.facing === 'left' || this.facing === 'right';
    const isUp = this.facing === 'up';

    if (isSide) {
      const dir = this.facing === 'right' ? 1 : -1;
      // Horizontal swimming posture
      const pxs = (ox: number, oy: number, w: number, h: number, color: string) => {
        px(dir > 0 ? ox : -ox - w, oy, w, h, color);
      };
      // Kicking legs & boots
      pxs(-9, -7 + kick, 4, 2, this.palette.pantsDark);
      pxs(-11, -7 + kick, 2, 2, this.palette.bootDark);
      pxs(-9, -5 - kick, 4, 2, this.palette.pantsBase);
      pxs(-11, -5 - kick, 2, 2, this.palette.bootBase);

      // Torso & pack
      pxs(-5, -8, 7, 5, this.palette.outline);
      pxs(-4, -7, 5, 3, this.palette.tunicBase);
      pxs(-4, -7, 3, 2, this.palette.tunicLight);
      pxs(-4, -10, 4, 2, this.palette.packBase);

      // Reaching swim arm
      pxs(1, -6 + kick, 5, 2, this.palette.tunicLight);
      pxs(6, -6 + kick, 2, 2, this.palette.skinBase);

      // Scarf & head with diving goggles glint
      pxs(1, -9, 2, 3, this.palette.scarfBase);
      pxs(2, -12, 6, 6, this.palette.outline);
      pxs(3, -11, 4, 4, this.palette.skinBase);
      pxs(6, -10, 2, 1, '#9af2ff'); // diving goggles visor
      pxs(2, -13, 5, 2, this.palette.hairDark);
      pxs(1, -11, 2, 3, this.palette.hairBase);
    } else {
      // Vertical / front-back diving pose
      const lKick = kick === 0 ? -1 : 1;
      const rKick = kick === 1 ? -1 : 1;
      px(-3, -4 + lKick, 3, 3, this.palette.pantsDark);
      px(1, -4 + rKick, 3, 3, this.palette.pantsBase);
      px(-3, -1 + lKick, 3, 2, this.palette.bootDark);
      px(1, -1 + rKick, 3, 2, this.palette.bootBase);

      px(-6, -10 + lKick, 2, 4, this.palette.tunicBase);
      px(-6, -6 + lKick, 2, 1, this.palette.skinBase);
      px(4, -10 + rKick, 2, 4, this.palette.tunicDark);
      px(4, -6 + rKick, 2, 1, this.palette.skinShadow);

      px(-5, -10, 10, 7, this.palette.outline);
      px(-4, -11, 8, 8, this.palette.outline);
      px(-4, -10, 8, 6, this.palette.tunicBase);
      px(-4, -10, 3, 4, this.palette.tunicLight);
      px(-3, -11, 6, 2, this.palette.scarfBase);
      px(-2, -13, 4, 3, this.palette.skinShadow);

      px(-4, -18, 8, 7, this.palette.outline);
      px(-3, -19, 6, 8, this.palette.outline);
      if (!isUp) {
        px(-3, -17, 6, 5, this.palette.skinBase);
        // Cyan diving goggles
        px(-3, -15, 6, 2, '#48a8c9');
        px(-2, -15, 2, 1, '#c4f7ff');
        px(1, -15, 2, 1, '#c4f7ff');
      }
      px(-3, -20, 6, 3, this.palette.hairOutline);
      px(-4, -19, 8, 3, this.palette.hairDark);
      px(-3, -19, 6, 2, this.palette.hairBase);
      if (isUp) {
        px(-4, -17, 8, 5, this.palette.hairDark);
        px(-3, -17, 6, 4, this.palette.hairBase);
      }
    }

    if (this.actionTime > 0) {
      this.drawHarvestSwing(ctx, px, 0);
    }

    if (this.oxygen < MAX_OXYGEN - 0.5) {
      this.drawOxygenBar(ctx, x, y - 24 + floatY);
    }
  }

  private drawOxygenBar(ctx: CanvasRenderingContext2D, x: number, barY: number): void {
    const ratio = Math.max(0, Math.min(1, this.oxygen / MAX_OXYGEN));
    const width = 14;
    const fillW = Math.round(ratio * (width - 2));
    const low = this.oxygen < LOW_OXYGEN_THRESHOLD;
    const pulse = low && Math.floor(performance.now() / 160) % 2 === 0;

    ctx.fillStyle = 'rgba(10, 18, 36, 0.9)';
    ctx.fillRect(x - 7, barY, width, 4);
    ctx.fillStyle = 'rgba(28, 48, 76, 0.9)';
    ctx.fillRect(x - 6, barY + 1, width - 2, 2);
    if (fillW > 0) {
      ctx.fillStyle = low
        ? (pulse ? '#ff7d7d' : '#ffae52')
        : ratio < 0.5 ? '#5ec8f2' : '#64f5e8';
      ctx.fillRect(x - 6, barY + 1, fillW, 2);
    }
    if (low) {
      ctx.fillStyle = '#d4f7ff';
      ctx.fillRect(x - 9, barY, 1, 2);
      ctx.fillRect(x - 9, barY + 3, 1, 1);
    }
  }
}
