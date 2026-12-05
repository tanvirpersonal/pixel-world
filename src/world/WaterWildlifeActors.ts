import type {
  MarineCreatureSpawn,
  MarineSpecies,
  WaterDepthItem,
  WaterView,
} from '../engines/water';

interface MarineActor {
  readonly id: string;
  readonly species: MarineSpecies;
  readonly depthLayer: MarineCreatureSpawn['depthLayer'];
  readonly anchorX: number;
  readonly anchorY: number;
  readonly maxRadiusPx: number;
  readonly seed: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  phase: number;
  turnTimer: number;
  fleeTimer: number;
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function randFrom(seed: number, step: number): number {
  let x = (seed ^ Math.imul(step + 1, 374761393)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function baseSwimSpeed(species: MarineSpecies): number {
  switch (species) {
    case 'clownfish': return 22;
    case 'blue_tang': return 26;
    case 'sea_turtle': return 15;
    case 'jellyfish': return 8;
    case 'manta_ray': return 24;
    case 'crab': return 12;
  }
}

export class WaterWildlifeActors {
  private readonly groups = new Map<string, MarineActor[]>();
  private readonly lastSeen = new Map<string, number>();

  update(
    spawns: readonly MarineCreatureSpawn[],
    dt: number,
    playerX: number,
    playerY: number,
    playerInWater: boolean,
    time: number,
    isWaterPixel: (wx: number, wy: number) => boolean,
  ): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    const activeIds = new Set<string>();

    for (const spawn of spawns) {
      activeIds.add(spawn.id);
      this.lastSeen.set(spawn.id, time);
      if (!this.groups.has(spawn.id)) {
        this.groups.set(spawn.id, this.createGroup(spawn, isWaterPixel));
      }
    }

    for (const [id, seenAt] of this.lastSeen) {
      if (!activeIds.has(id) && time - seenAt > 12) {
        this.groups.delete(id);
        this.lastSeen.delete(id);
      }
    }

    for (const actors of this.groups.values()) {
      for (const a of actors) {
        this.stepActor(a, clampedDt, playerX, playerY, playerInWater, time, isWaterPixel);
      }
    }
  }

  getActiveActorCount(): number {
    let total = 0;
    for (const actors of this.groups.values()) total += actors.length;
    return total;
  }

  getDepthItems(
    ctx: CanvasRenderingContext2D,
    view: WaterView,
    underwater: boolean,
    time: number,
  ): WaterDepthItem[] {
    const items: WaterDepthItem[] = [];
    const pad = 36;
    const x0 = view.x - pad;
    const y0 = view.y - pad;
    const x1 = view.x + view.width + pad;
    const y1 = view.y + view.height + pad;

    for (const actors of this.groups.values()) {
      for (const a of actors) {
        if (a.x < x0 || a.x > x1 || a.y < y0 || a.y > y1) continue;
        if (underwater) {
          items.push({
            y: a.y + 2,
            draw: () => drawUnderwaterCreature(ctx, a, time),
          });
        } else {
          // On surface: show turtles/crabs clearly and subtle underwater fish silhouettes
          items.push({
            y: a.y - 20,
            draw: () => drawSurfaceCreature(ctx, a, time),
          });
        }
      }
    }
    return items;
  }

  private createGroup(
    spawn: MarineCreatureSpawn,
    isWaterPixel: (wx: number, wy: number) => boolean,
  ): MarineActor[] {
    const baseSeed = hashStr(spawn.id);
    const count = Math.min(spawn.maxCount, Math.max(1, Math.round((spawn.minCount + spawn.maxCount) * 0.5)));
    const maxRadiusPx = Math.max(24, spawn.radiusTiles * 12);
    const out: MarineActor[] = [];

    for (let i = 0; i < count; i++) {
      const s = (baseSeed + i * 977) >>> 0;
      const angle = randFrom(s, 1) * Math.PI * 2;
      const dist = randFrom(s, 2) * maxRadiusPx * 0.45;
      const candX = spawn.x + Math.cos(angle) * dist;
      const candY = spawn.y + Math.sin(angle) * dist;
      const x = isWaterPixel(candX, candY) ? candX : spawn.x;
      const y = isWaterPixel(candX, candY) ? candY : spawn.y;
      const swimAngle = randFrom(s, 3) * Math.PI * 2;
      const spd = baseSwimSpeed(spawn.species);
      out.push({
        id: `${spawn.id}#${i}`,
        species: spawn.species,
        depthLayer: spawn.depthLayer,
        anchorX: spawn.x,
        anchorY: spawn.y,
        maxRadiusPx,
        seed: s,
        x,
        y,
        vx: Math.cos(swimAngle) * spd,
        vy: Math.sin(swimAngle) * spd,
        facing: Math.cos(swimAngle) >= 0 ? 1 : -1,
        phase: randFrom(s, 4) * Math.PI * 2,
        turnTimer: 0.5 + randFrom(s, 5) * 2.5,
        fleeTimer: 0,
      });
    }
    return out;
  }

  private stepActor(
    a: MarineActor,
    dt: number,
    playerX: number,
    playerY: number,
    playerInWater: boolean,
    time: number,
    isWaterPixel: (wx: number, wy: number) => boolean,
  ): void {
    const dxP = a.x - playerX;
    const dyP = a.y - playerY;
    const distP = Math.hypot(dxP, dyP);

    if (playerInWater && distP < 42 && distP > 0.1 && (a.species === 'clownfish' || a.species === 'blue_tang' || a.species === 'crab')) {
      const spd = baseSwimSpeed(a.species) * 1.9;
      a.vx = (dxP / distP) * spd;
      a.vy = (dyP / distP) * spd;
      a.fleeTimer = 0.9;
    } else if (a.fleeTimer > 0) {
      a.fleeTimer = Math.max(0, a.fleeTimer - dt);
    } else {
      a.turnTimer -= dt;
      if (a.turnTimer <= 0) {
        const tick = Math.floor(time * 8) + a.seed;
        a.turnTimer = 1.2 + randFrom(a.seed, tick) * 2.4;
        const ax = a.anchorX - a.x;
        const ay = a.anchorY - a.y;
        const aDist = Math.hypot(ax, ay);
        let angle = randFrom(a.seed, tick + 1) * Math.PI * 2;
        if (aDist > a.maxRadiusPx * 0.65) {
          angle = Math.atan2(ay, ax) + (randFrom(a.seed, tick + 2) - 0.5) * 0.7;
        }
        const spd = baseSwimSpeed(a.species);
        a.vx = Math.cos(angle) * spd;
        a.vy = Math.sin(angle) * spd;
      }
    }

    const nx = a.x + a.vx * dt;
    const ny = a.y + a.vy * dt;
    if (isWaterPixel(nx, ny)) {
      a.x = nx;
      a.y = ny;
    } else {
      a.vx = -a.vx;
      a.vy = -a.vy;
    }

    if (Math.abs(a.vx) > 0.4) a.facing = a.vx >= 0 ? 1 : -1;
    a.phase += dt * (a.fleeTimer > 0 ? 10 : 5);
  }
}

function drawSurfaceCreature(ctx: CanvasRenderingContext2D, a: MarineActor, time: number): void {
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  const d = a.facing;
  const px = (ox: number, oy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + (d > 0 ? ox : -ox - w), y + oy, w, h);
  };

  if (a.species === 'sea_turtle') {
    const bob = Math.sin(time * 2.5 + a.seed) > 0 ? 0 : 1;
    // Surface ripple ring
    ctx.fillStyle = 'rgba(176, 232, 255, 0.36)';
    ctx.fillRect(x - 5, y + 1, 10, 1);
    // Shell & head peeking at surface
    px(-3, -3 + bob, 6, 4, '#2d6346');
    px(-2, -3 + bob, 4, 3, '#448a5c');
    px(3, -2 + bob, 2, 2, '#62ad74');
    return;
  }

  // Subtle submerged silhouette gliding beneath the sea surface
  const alpha = a.species === 'jellyfish' ? 0.35 : 0.25;
  ctx.fillStyle = `rgba(12, 34, 62, ${alpha})`;
  if (a.species === 'manta_ray') {
    ctx.fillRect(x - 5, y - 2, 10, 4);
    ctx.fillRect(x - 2, y - 4, 4, 8);
  } else {
    ctx.fillRect(x - 3, y - 1, 6, 2);
  }
}

function drawUnderwaterCreature(ctx: CanvasRenderingContext2D, a: MarineActor, time: number): void {
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  const d = a.facing;
  const px = (ox: number, oy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + (d > 0 ? ox : -ox - w), y + oy, w, h);
  };

  const bob = Math.round(Math.sin(a.phase) * 1.2);
  const tailFlip = Math.sin(a.phase * 1.6) > 0 ? 1 : 0;

  switch (a.species) {
    case 'clownfish': {
      px(-3, -3 + bob, 5, 3, '#f26a2e');
      px(-1, -3 + bob, 1, 3, '#fff6eb');
      px(-4, -2 + bob + tailFlip, 1, 2, '#ff9854');
      px(1, -2 + bob, 1, 1, '#1a1b24');
      break;
    }
    case 'blue_tang': {
      px(-3, -3 + bob, 5, 3, '#2b6ef2');
      px(-1, -3 + bob, 2, 1, '#182442');
      px(-4, -2 + bob + tailFlip, 1, 2, '#f5d442');
      px(1, -2 + bob, 1, 1, '#0f1629');
      break;
    }
    case 'sea_turtle': {
      const paddle = Math.sin(a.phase * 0.8) > 0 ? -1 : 1;
      px(-4, -4 + bob, 7, 5, '#2b5e42');
      px(-3, -4 + bob, 5, 3, '#4c9460');
      px(-1, -3 + bob, 2, 1, '#78ba7e');
      px(3, -3 + bob, 3, 2, '#5ca36d');
      px(5, -3 + bob, 1, 1, '#18241d');
      px(0, -5 + bob + paddle, 2, 2, '#4c9460');
      px(0, 1 + bob - paddle, 2, 2, '#4c9460');
      break;
    }
    case 'jellyfish': {
      const pulse = Math.sin(time * 3.4 + a.seed) > 0 ? -1 : 0;
      const bellY = -6 + bob + pulse;
      px(-3, bellY, 6, 3, 'rgba(130, 234, 255, 0.78)');
      px(-2, bellY, 4, 2, '#c7f8ff');
      px(-1, bellY + 1, 2, 1, '#ff8ee2');
      px(-2, bellY + 3, 1, 4 - pulse, 'rgba(164, 238, 255, 0.65)');
      px(0, bellY + 3, 1, 5 - pulse, 'rgba(255, 168, 234, 0.65)');
      px(2, bellY + 3, 1, 4 - pulse, 'rgba(164, 238, 255, 0.65)');
      break;
    }
    case 'manta_ray': {
      const wing = Math.sin(a.phase * 0.9) > 0 ? -1 : 1;
      // Seabed shadow underneath gliding manta
      ctx.fillStyle = 'rgba(6, 16, 32, 0.25)';
      ctx.fillRect(x - 5, y + 3, 10, 2);
      px(-4, -4 + bob, 7, 4, '#24344d');
      px(-2, -6 + bob + wing, 4, 2, '#354f73');
      px(-2, 0 + bob - wing, 4, 2, '#354f73');
      px(-7, -2 + bob, 3, 1, '#1b2638');
      px(3, -3 + bob, 2, 2, '#5278a6');
      break;
    }
    case 'crab': {
      const scurry = Math.sin(a.phase * 2) > 0 ? 1 : 0;
      px(-3, -2, 6, 3, '#c94332');
      px(-2, -3, 4, 2, '#eb634b');
      px(-4, -1 + scurry, 1, 2, '#9e2e20');
      px(3, -1 + (1 - scurry), 1, 2, '#9e2e20');
      px(-3, -4, 1, 2, '#eb634b');
      px(2, -4, 1, 2, '#eb634b');
      px(-1, -3, 1, 1, '#1c1414');
      px(1, -3, 1, 1, '#1c1414');
      break;
    }
  }
}
