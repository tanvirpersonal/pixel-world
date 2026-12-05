import { CONFIG } from '../game/GameConfig';
import type { Box } from '../systems/CollisionSystem';
import type { TileMap } from '../world/TileMap';
import { FALL_TIME, PUSH_TIME, startClimb, stepClimb, type Climb, type LevelAt } from './Climbing';
import { moveBox, normalize } from './PlayerMovement';

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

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
  facing: 'up' | 'down' | 'left' | 'right' = 'down';
  walkTime = 0;
  idleTime = 0;
  running = false;
  actionTime = 0;

  climb: Climb | null = null;
  private pushTime = 0;
  private dustTimer = 0;
  private readonly dust: DustPuff[] = [];

  constructor(x: number, y: number) {
    this.box = { x, y, halfW: 5, halfH: 4 };
  }

  triggerHarvest(): void {
    this.actionTime = 0.28;
  }

  update(map: TileMap, axis: [number, number], running: boolean, dt: number, levelAt?: LevelAt): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    if (this.actionTime > 0) this.actionTime = Math.max(0, this.actionTime - clampedDt);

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

    if (this.climb) {
      const step = stepClimb(this.climb, clampedDt);
      this.box.x = step.position.x;
      this.box.y = step.position.y;
      this.walkTime = 0;
      this.running = false;
      if (step.done) this.climb = null;
      return;
    }

    const [x, y] = normalize(...axis);
    if (x === 0 && y === 0) {
      this.walkTime = 0;
      this.running = false;
      this.idleTime += clampedDt;
      this.dustTimer = 0;
      this.pushTime = 0;
      return;
    }

    this.idleTime = 0;
    this.running = running;
    const speed = running ? CONFIG.runSpeed : CONFIG.walkSpeed;
    const prevX = this.box.x;
    const prevY = this.box.y;
    const size = CONFIG.tileSize;
    const level = levelAt?.(Math.floor(prevX / size), Math.floor(prevY / size));
    const sameLevel = levelAt ? (tx: number, ty: number) => levelAt(tx, ty) === level : undefined;
    moveBox(map, this.box, x * speed * clampedDt, y * speed * clampedDt, sameLevel);
    const moved = Math.hypot(this.box.x - prevX, this.box.y - prevY);

    this.walkTime += clampedDt * (running ? 1.65 : 1);
    if (Math.abs(x) >= Math.abs(y) && x !== 0) this.facing = x < 0 ? 'left' : 'right';
    else if (y !== 0) this.facing = y < 0 ? 'up' : 'down';

    if (levelAt) this.pushAgainstLedge(map, levelAt, clampedDt);

    if (running && moved > 0.2) {
      this.dustTimer += clampedDt;
      if (this.dustTimer >= 0.13) {
        this.dustTimer = 0;
        if (this.dust.length < 14) {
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

  /** Holding a direction into a ledge for a moment starts a climb up or down. */
  private pushAgainstLedge(map: TileMap, levelAt: LevelAt, dt: number): void {
    const T = CONFIG.tileSize;
    const dx = this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0;
    const dy = this.facing === 'up' ? -1 : this.facing === 'down' ? 1 : 0;
    const { x, y, halfW, halfH } = this.box;
    const tx = Math.floor((x + dx * (halfW + 1.5)) / T), ty = Math.floor((y + dy * (halfH + 1.5)) / T);
    const from = levelAt(Math.floor(x / T), Math.floor(y / T)), to = levelAt(tx, ty);
    if (from === to || !map.isWalkable(tx, ty)) { this.pushTime = 0; return; }
    this.pushTime += dt;
    if (this.pushTime < PUSH_TIME) return;
    this.pushTime = 0;
    // Land fully inside the target tile so the box never straddles two levels.
    const inside = (v: number, tile: number, half: number) => Math.min((tile + 1) * T - half - 0.5, Math.max(tile * T + half + 0.5, v));
    const target = {
      x: dx ? (tx + 0.5) * T : inside(x, tx, halfW),
      y: dy ? (ty + 0.5) * T : inside(y, ty, halfH),
    };
    this.actionTime = 0;
    this.climb = startClimb({ x, y }, target, from, to);
  }

  /** The climbing pose follows the direction of travel; falling tumbles; stun lies flat. */
  private drawClimb(ctx: CanvasRenderingContext2D, c: Climb): void {
    const x = Math.round(this.box.x), y = Math.round(this.box.y);
    const dx = c.to.x - c.from.x, dy = c.to.y - c.from.y;
    const side: -1 | 0 | 1 = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0;
    const climbing = c.phase === 'climb';
    const grip = climbing ? Math.floor(c.time * 6) % 2 : 0;
    ctx.save();
    ctx.translate(x, y - 9);
    if (c.phase === 'fall') ctx.rotate((c.time / FALL_TIME) * Math.PI * 2 * (side || 1));
    else if (c.phase === 'stun') ctx.rotate((side || 1) * (Math.PI / 2));
    // Sideways: lean into the slope going up, away from it going down.
    else if (side) ctx.rotate(side * (c.up ? 0.45 : -0.35));
    const px = (ox: number, oy: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(ox, oy + 9, w, h);
    };
    const stride = climbing ? grip * 2 : -1;
    if (side) {
      this.drawSide(ctx, px, side, stride, 0, 0, 0, climbing);
      // Both hands reach toward the rock, alternating high and low.
      for (const lift of [grip, 1 - grip]) {
        const armY = -15 + lift * 6;
        px(side > 0 ? 1 : -8, armY, 7, 2, PAL.tunicBase);
        px(side > 0 ? 8 : -10, armY, 2, 2, PAL.skinBase);
      }
    } else {
      // Going up we see the back; coming down the explorer faces outward.
      const back = c.up || c.phase !== 'climb';
      this.drawFrontBack(ctx, px, back, stride, 0, 0, false, climbing);
      const reach = c.phase === 'stun' ? 0 : 3;
      for (const [armX, lift] of [[-7, grip], [5, 1 - grip]] as const) {
        px(armX, -17 - reach + lift * 4, 2, 7, PAL.tunicBase);
        px(armX, -19 - reach + lift * 4, 2, 2, PAL.skinBase);
      }
    }
    ctx.restore();
    if (c.phase === 'stun') {
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 3; i++) {
        const a = c.time * 7 + (i * Math.PI * 2) / 3;
        ctx.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y - 18 + Math.sin(a) * 3), 2, 2);
      }
    }
  }

  /** (box.x, box.y) is the centre of the feet. */
  draw(ctx: CanvasRenderingContext2D): void {
    // Draw footstep dust puffs beneath the explorer.
    for (const p of this.dust) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife) * 0.65;
      ctx.fillStyle = `rgba(225, 214, 186, ${alpha.toFixed(2)})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1);
    }

    if (this.climb) { this.drawClimb(ctx, this.climb); return; }

    const x = Math.round(this.box.x);
    const y = Math.round(this.box.y);
    const moving = this.walkTime > 0;
    const stride = moving ? Math.floor(this.walkTime * 9) % 4 : -1;
    const bob = moving ? (stride === 0 || stride === 2 ? -1 : 0) : 0;
    const breath = !moving && Math.sin(this.idleTime * 2.4) > 0.55 ? 1 : 0;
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
    px(-3, -4 + leftLift, 3, 3, PAL.pantsDark);
    px(-3, -4 + leftLift, 2, 3, PAL.pantsBase);
    px(1, -4 + rightLift, 3, 3, PAL.pantsDark);
    px(1, -4 + rightLift, 2, 3, PAL.pantsBase);

    px(-3, -1 + leftLift, 3, 3, PAL.bootDark);
    px(-3, -1 + leftLift, 2, 2, PAL.bootBase);
    px(-3, -1 + leftLift, 1, 1, PAL.bootLight);
    px(1, -1 + rightLift, 3, 3, PAL.bootDark);
    px(1, -1 + rightLift, 2, 2, PAL.bootBase);
    px(1, -1 + rightLift, 1, 1, PAL.bootLight);

    // Scarf tail fluttering behind when facing up
    const scarfFlutter = moving ? (stride % 2 === 0 ? 1 : 0) : (breath ? 1 : 0);
    if (isUp) {
      px(-2 - scarfFlutter, -9 + torsoY, 2, 3, PAL.scarfDark);
      px(-2 - scarfFlutter, -9 + torsoY, 1, 2, PAL.scarfBase);
    }

    // Arms (swing opposite to legs)
    const leftArmY = -9 + torsoY + (stride === 2 ? -1 : stride === 0 ? 1 : 0);
    const rightArmY = -9 + torsoY + (stride === 0 ? -1 : stride === 2 ? 1 : 0);
    px(-6, leftArmY, 2, 4, PAL.tunicBase);
    px(-6, leftArmY, 1, 2, PAL.tunicLight);
    px(-6, leftArmY + 4, 2, 1, PAL.skinBase);

    px(4, rightArmY, 2, 4, PAL.tunicDark);
    px(4, rightArmY, 1, 2, PAL.tunicBase);
    px(4, rightArmY + 4, 2, 1, PAL.skinShadow);

    // Tunic body with rounded shoulders & outline
    px(-5, -10 + torsoY, 10, 7, PAL.outline);
    px(-4, -11 + torsoY, 8, 8, PAL.outline);
    px(-4, -10 + torsoY, 8, 6, PAL.tunicBase);
    px(-4, -10 + torsoY, 3, 4, PAL.tunicLight);
    px(2, -9 + torsoY, 2, 5, PAL.tunicDark);
    px(-4, -5 + torsoY, 8, 1, PAL.tunicDark);

    // Belt & buckle / Backpack
    px(-4, -6 + torsoY, 8, 1, PAL.leatherDark);
    px(-3, -6 + torsoY, 6, 1, PAL.leatherBase);
    if (!isUp) {
      px(-1, -6 + torsoY, 2, 1, PAL.brass);
      // Shoulder backpack straps
      px(-3, -10 + torsoY, 1, 4, PAL.leatherBase);
      px(2, -10 + torsoY, 1, 4, PAL.leatherDark);
    } else {
      // Adventurer backpack & rolled bedroll on back
      px(-4, -11 + torsoY, 8, 2, PAL.packDark);
      px(-3, -11 + torsoY, 6, 1, PAL.packLight);
      px(-3, -10 + torsoY, 6, 1, PAL.packBase);
      px(-4, -9 + torsoY, 8, 4, PAL.leatherDark);
      px(-3, -9 + torsoY, 6, 3, PAL.leatherBase);
      px(-3, -9 + torsoY, 2, 2, PAL.leatherLight);
      px(-2, -7 + torsoY, 1, 1, PAL.brass);
      px(1, -7 + torsoY, 1, 1, PAL.brass);
    }

    // Neck & cozy collar / scarf (anchored continuously to head & torso)
    px(-2, -13 + headY, 4, 3, PAL.skinShadow);
    px(-3, -11 + torsoY, 6, 2, PAL.scarfBase);
    px(-3, -11 + torsoY, 3, 1, PAL.scarfLight);
    px(1, -10 + torsoY, 2, 1, PAL.scarfDark);

    // Head (sculpted rounded silhouette)
    px(-4, -18 + headY, 8, 7, PAL.outline);
    px(-3, -19 + headY, 6, 8, PAL.outline);
    if (!isUp) {
      px(-3, -17 + headY, 6, 5, PAL.skinBase);
      px(-3, -17 + headY, 2, 3, PAL.skinLight);
      px(2, -15 + headY, 1, 3, PAL.skinShadow);
      px(-2, -12 + headY, 4, 1, PAL.skinShadow);
      // Rosy cheeks
      px(-3, -13 + headY, 1, 1, PAL.cheek);
      px(2, -13 + headY, 1, 1, PAL.cheek);
      // Expressive eyes
      if (blinking) {
        px(-2, -14 + headY, 1, 1, PAL.skinShadow);
        px(1, -14 + headY, 1, 1, PAL.skinShadow);
      } else {
        px(-2, -15 + headY, 1, 2, PAL.outline);
        px(1, -15 + headY, 1, 2, PAL.outline);
      }
    }

    // Layered chestnut hair (locked to head; stray highlight shifts when running)
    px(-3, -20 + headY, 6, 3, PAL.hairOutline);
    px(-4, -19 + headY, 8, 3, PAL.hairDark);
    px(-3, -19 + headY, 6, 2, PAL.hairBase);
    px(-3, -19 + headY, 3, 1, PAL.hairLight);
    if (this.running && stride % 2 === 0) {
      px(-1, -20 + headY, 2, 1, PAL.hairLight);
    }

    if (isUp) {
      px(-4, -17 + headY, 8, 5, PAL.hairDark);
      px(-3, -17 + headY, 6, 4, PAL.hairBase);
      px(-3, -17 + headY, 3, 2, PAL.hairLight);
      px(-2, -13 + headY, 4, 1, PAL.hairOutline);
    } else {
      // Front bangs & sideburns
      px(-4, -17 + headY, 1, 3, PAL.hairDark);
      px(3, -17 + headY, 1, 3, PAL.hairOutline);
      px(-2, -17 + headY, 2, 1, PAL.hairBase);
      px(1, -17 + headY, 2, 1, PAL.hairDark);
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
    px(-1 + backX, -4, 3, 4, PAL.pantsDark);
    px(-1 + backX, 0, 3, 2, PAL.bootDark);

    // Front leg & boot
    px(-2 + frontX, -4 + (stride === 0 ? -1 : 0), 3, 4, PAL.pantsBase);
    px(-2 + frontX, -4 + (stride === 0 ? -1 : 0), 2, 3, PAL.pantsLight);
    px(-2 + frontX, 0 + (stride === 0 ? -1 : 0), 3, 2, PAL.bootBase);
    px(-1 + frontX, 0 + (stride === 0 ? -1 : 0), 2, 1, PAL.bootLight);

    // Back arm (when swinging forward)
    if (legSwing < 0) {
      px(dir * 2 + lean, -9 + torsoY, 2, 4, PAL.tunicDark);
      px(dir * 2 + lean, -5 + torsoY, 2, 1, PAL.skinShadow);
    }

    // Side backpack & bedroll
    const packX = -dir * 4 + lean;
    px(packX - 1, -11 + torsoY, 3, 2, PAL.packBase);
    px(packX - 1, -11 + torsoY, 2, 1, PAL.packLight);
    px(packX - 1, -9 + torsoY, 3, 4, PAL.leatherDark);
    px(packX - 1, -9 + torsoY, 2, 3, PAL.leatherBase);

    // Flowing scarf tail when running/walking
    const tailWave = moving ? (stride % 2 === 0 ? -1 : 0) : 0;
    px(-dir * 4 + lean, -10 + torsoY + tailWave, 2, 2, PAL.scarfDark);

    // Torso
    px(-3 + lean, -11 + torsoY, 6, 8, PAL.outline);
    px(-2 + lean, -10 + torsoY, 5, 6, PAL.tunicBase);
    px(-2 + lean, -10 + torsoY, 2, 4, PAL.tunicLight);
    px(-2 + lean, -6 + torsoY, 5, 1, PAL.leatherBase);

    // Neck & collar
    const headX = lean;
    px(-2 + headX, -13 + headY, 4, 3, PAL.skinShadow);
    px(-2 + lean, -11 + torsoY, 4, 2, PAL.scarfBase);
    px(-1 + lean, -11 + torsoY, 2, 1, PAL.scarfLight);

    // Near arm (swings opposite to front leg)
    const armX = -Math.round(legSwing * 0.7) * dir + lean;
    px(armX - 1, -9 + torsoY, 2, 4, PAL.tunicLight);
    px(armX - 1, -5 + torsoY, 2, 1, PAL.skinBase);

    // Head in crisp profile
    px(-4 + headX, -18 + headY, 8, 7, PAL.outline);
    px(-3 + headX, -19 + headY, 6, 8, PAL.outline);
    px(-3 + headX, -17 + headY, 6, 5, PAL.skinBase);
    px(dir > 0 ? -1 + headX : -3 + headX, -17 + headY, 3, 3, PAL.skinLight);
    px(dir > 0 ? -3 + headX : 1 + headX, -15 + headY, 2, 3, PAL.skinShadow);
    px(-2 + headX, -12 + headY, 4, 1, PAL.skinShadow);
    // Cheek & eye
    px(dir > 0 ? 1 + headX : -2 + headX, -13 + headY, 1, 1, PAL.cheek);
    px(dir > 0 ? 1 + headX : -2 + headX, -15 + headY, 1, 2, PAL.outline);

    // Hair crown & back lock
    px(-3 + headX, -20 + headY, 6, 3, PAL.hairOutline);
    px(-4 + headX, -19 + headY, 8, 3, PAL.hairDark);
    px(-3 + headX, -19 + headY, 5, 2, PAL.hairBase);
    px(-3 + headX, -19 + headY, 3, 1, PAL.hairLight);
    if (this.running && stride % 2 === 0) {
      px(-1 + headX, -20 + headY, 2, 1, PAL.hairLight);
    }
    // Back-of-head hair & sideburn
    px(dir > 0 ? -4 + headX : 1 + headX, -17 + headY, 3, 5, PAL.hairDark);
    px(dir > 0 ? -3 + headX : 1 + headX, -17 + headY, 2, 3, PAL.hairBase);
    px(dir > 0 ? -1 + headX : 0 + headX, -16 + headY, 1, 2, PAL.hairBase);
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
    px(reachX - 1, reachY, 3, 1, PAL.leatherLight);
    px(reachX + (fx >= 0 ? 2 : -2), reachY - 2, 2, 3, PAL.steelDark);
    px(reachX + (fx >= 0 ? 3 : -2), reachY - 2, 1, 2, PAL.steelLight);

    // Brief crescent swing flash
    if (p > 0.2 && p < 0.85) {
      px(reachX + fx * 2, reachY - 3, 2, 5, PAL.swingArc);
    }
  }
}
