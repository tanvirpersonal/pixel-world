import type { MountainDepthItem, MountainSeason, MountainView, WildlifeSpawn, WildlifeSpecies } from '../engines/mountain';

interface WildlifeActor {
  readonly id: string;
  readonly species: WildlifeSpecies;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly maxRadiusPx: number;
  readonly seed: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  state: 'idle' | 'patrol' | 'flee' | 'soar';
  stateTimer: number;
  walkPhase: number;
  soarAngle: number;
  soarAlt: number;
}

const PREY_SPECIES: ReadonlySet<WildlifeSpecies> = new Set(['deer', 'marmot', 'snow_hare']);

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

function baseSpeed(species: WildlifeSpecies): number {
  switch (species) {
    case 'eagle': return 28;
    case 'deer': return 24;
    case 'wolf': return 22;
    case 'snow_hare': return 26;
    case 'mountain_goat': return 16;
    case 'bear': return 13;
    case 'marmot': return 15;
  }
}

/**
 * Ephemeral animated wildlife manager fed by MountainEngine.wildlifeIn spawns.
 */
export class MountainWildlifeActors {
  private readonly groups = new Map<string, WildlifeActor[]>();
  private readonly lastSeen = new Map<string, number>();

  /** Sync actors with visible spawns and step movement, grazing, soaring, and flee behaviors. */
  update(spawns: readonly WildlifeSpawn[], dt: number, playerX: number, playerY: number, time: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    const activeIds = new Set<string>();

    for (const spawn of spawns) {
      activeIds.add(spawn.id);
      this.lastSeen.set(spawn.id, time);
      if (!this.groups.has(spawn.id)) {
        this.groups.set(spawn.id, this.createGroup(spawn));
      }
    }

    // Prune spawn groups that haven't been near the camera for a while to stay memory-bounded.
    for (const [id, seenAt] of this.lastSeen) {
      if (!activeIds.has(id) && time - seenAt > 12) {
        this.groups.delete(id);
        this.lastSeen.delete(id);
      }
    }

    for (const actors of this.groups.values()) {
      for (const a of actors) {
        this.stepActor(a, clampedDt, playerX, playerY, time);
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
    view: MountainView,
    season: MountainSeason,
    time: number,
    airOnly = false,
  ): MountainDepthItem[] {
    const items: MountainDepthItem[] = [];
    const pad = 44;
    const x0 = view.x - pad;
    const y0 = view.y - pad;
    const x1 = view.x + view.width + pad;
    const y1 = view.y + view.height + pad;

    for (const actors of this.groups.values()) {
      for (const a of actors) {
        if (airOnly && a.species !== 'eagle') continue;
        if (a.x < x0 || a.x > x1 || a.y < y0 || a.y > y1) continue;
        // Eagles soar above ground trees and cast shadows below.
        const sortY = a.species === 'eagle' ? a.y + 42 : a.y;
        items.push({
          y: sortY,
          draw: () => drawWildlifeActor(ctx, a, season, time),
        });
      }
    }
    return items;
  }

  private createGroup(spawn: WildlifeSpawn): WildlifeActor[] {
    const baseSeed = hashStr(spawn.id);
    const count = Math.min(spawn.maxCount, Math.max(1, Math.round((spawn.minCount + spawn.maxCount) * 0.5)));
    const maxRadiusPx = Math.max(24, spawn.radiusTiles * 12);
    const out: WildlifeActor[] = [];

    for (let i = 0; i < count; i++) {
      const s = (baseSeed + i * 977) >>> 0;
      const angle = randFrom(s, 1) * Math.PI * 2;
      const dist = randFrom(s, 2) * maxRadiusPx * 0.55;
      const x = spawn.x + Math.cos(angle) * dist;
      const y = spawn.y + Math.sin(angle) * dist;
      out.push({
        id: `${spawn.id}#${i}`,
        species: spawn.species,
        anchorX: spawn.x,
        anchorY: spawn.y,
        maxRadiusPx,
        seed: s,
        x,
        y,
        vx: 0,
        vy: 0,
        facing: randFrom(s, 3) > 0.5 ? 1 : -1,
        state: spawn.species === 'eagle' ? 'soar' : 'idle',
        stateTimer: 0.4 + randFrom(s, 4) * 2.4,
        walkPhase: randFrom(s, 5) * Math.PI * 2,
        soarAngle: randFrom(s, 6) * Math.PI * 2,
        soarAlt: 26 + randFrom(s, 7) * 14,
      });
    }
    return out;
  }

  private stepActor(a: WildlifeActor, dt: number, playerX: number, playerY: number, time: number): void {
    if (a.species === 'eagle') {
      const orbitR = Math.min(96, Math.max(40, a.maxRadiusPx * 0.55));
      const angSpeed = (a.seed % 2 === 0 ? 1 : -1) * 0.48;
      a.soarAngle += angSpeed * dt;
      const nextX = a.anchorX + Math.cos(a.soarAngle) * orbitR;
      const nextY = a.anchorY + Math.sin(a.soarAngle) * orbitR * 0.72;
      a.facing = nextX >= a.x ? 1 : -1;
      a.x = nextX;
      a.y = nextY;
      a.walkPhase += dt * 4.5;
      return;
    }

    const dxP = a.x - playerX;
    const dyP = a.y - playerY;
    const distToPlayer = Math.hypot(dxP, dyP);

    // Prey flee smoothly when the explorer comes within ~54 px.
    if (PREY_SPECIES.has(a.species) && distToPlayer < 54 && distToPlayer > 0.1) {
      if (a.state !== 'flee') {
        a.state = 'flee';
        a.stateTimer = 1.4;
      }
      const speed = baseSpeed(a.species) * 1.85;
      a.vx = (dxP / distToPlayer) * speed;
      a.vy = (dyP / distToPlayer) * speed;
      a.facing = a.vx >= 0 ? 1 : -1;
    } else {
      a.stateTimer -= dt;
      if (a.stateTimer <= 0) {
        const tick = Math.floor(time * 10) + a.seed;
        if (a.state === 'idle' || a.state === 'flee') {
          a.state = 'patrol';
          a.stateTimer = 1.2 + randFrom(a.seed, tick) * 2.2;
          // Bias back toward habitat anchor if near outer boundary
          const ax = a.anchorX - a.x;
          const ay = a.anchorY - a.y;
          const aDist = Math.hypot(ax, ay);
          let angle = randFrom(a.seed, tick + 1) * Math.PI * 2;
          if (aDist > a.maxRadiusPx * 0.65) {
            angle = Math.atan2(ay, ax) + (randFrom(a.seed, tick + 2) - 0.5) * 0.8;
          }
          const spd = baseSpeed(a.species);
          a.vx = Math.cos(angle) * spd;
          a.vy = Math.sin(angle) * spd;
          if (Math.abs(a.vx) > 0.5) a.facing = a.vx >= 0 ? 1 : -1;
        } else {
          a.state = 'idle';
          a.stateTimer = 1.1 + randFrom(a.seed, tick + 3) * 2.6;
          a.vx = 0;
          a.vy = 0;
        }
      }
    }

    if (a.state !== 'idle') {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      // Soft tether to habitat radius
      const ox = a.x - a.anchorX;
      const oy = a.y - a.anchorY;
      const dist = Math.hypot(ox, oy);
      if (dist > a.maxRadiusPx) {
        const scale = a.maxRadiusPx / dist;
        a.x = a.anchorX + ox * scale;
        a.y = a.anchorY + oy * scale;
        a.vx *= -0.5;
        a.vy *= -0.5;
      }
      a.walkPhase += dt * (a.state === 'flee' ? 14 : 8);
    } else {
      a.walkPhase += dt * 2.2;
    }
  }
}

function drawWildlifeActor(
  ctx: CanvasRenderingContext2D,
  a: WildlifeActor,
  season: MountainSeason,
  time: number,
): void {
  const x = Math.round(a.x);
  const y = Math.round(a.y);
  const d = a.facing;
  const px = (ox: number, oy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + (d > 0 ? ox : -ox - w), y + oy, w, h);
  };

  if (a.species === 'eagle') {
    // Ground shadow beneath soaring eagle
    ctx.fillStyle = 'rgba(10, 14, 24, 0.24)';
    ctx.fillRect(x - 4, y - 1, 8, 2);
    const flap = Math.sin(a.walkPhase) > 0.2 ? -1 : 1;
    const ey = Math.round(-a.soarAlt + Math.sin(time * 2 + a.seed) * 2);
    // Wingspan
    px(-7, ey + flap, 14, 2, '#3d281c');
    px(-5, ey, 10, 2, '#5c3c27');
    px(-2, ey - 1, 4, 3, '#4b311f');
    // Pale tail & golden beak
    px(-4, ey + 1, 2, 1, '#ece3ce');
    px(2, ey, 2, 1, '#f4d35e');
    px(1, ey - 1, 2, 2, '#f5efe2');
    return;
  }

  const moving = a.state !== 'idle';
  const hop = moving && (a.species === 'snow_hare' || a.species === 'mountain_goat')
    ? Math.abs(Math.sin(a.walkPhase)) > 0.5 ? -2 : 0
    : moving && Math.sin(a.walkPhase) > 0.3 ? -1 : 0;
  const legAlt = moving && Math.sin(a.walkPhase) > 0 ? 1 : 0;

  // Compact ground shadow
  ctx.fillStyle = 'rgba(10, 14, 24, 0.28)';
  ctx.fillRect(x - 4, y, 8, 2);

  switch (a.species) {
    case 'mountain_goat': {
      // Legs & dark hooves
      px(-3 + legAlt, -3 + hop, 1, 3, '#c8c4b8');
      px(2 - legAlt, -3 + hop, 1, 3, '#c8c4b8');
      px(-3 + legAlt, -1 + hop, 1, 1, '#2a2e38');
      px(2 - legAlt, -1 + hop, 1, 1, '#2a2e38');
      // Woolly cream body
      px(-4, -7 + hop, 8, 4, '#dedbd0');
      px(-3, -7 + hop, 6, 3, '#f7f5ee');
      // Head, goatee & swept-back horns
      px(3, -9 + hop, 3, 3, '#f7f5ee');
      px(4, -6 + hop, 1, 2, '#cfc9ba'); // beard
      px(2, -11 + hop, 2, 2, '#494e59'); // horns
      px(1, -12 + hop, 1, 1, '#494e59');
      px(5, -8 + hop, 1, 1, '#1c2026'); // eye
      break;
    }
    case 'bear': {
      // Heavy legs
      px(-4 + legAlt, -3 + hop, 2, 3, '#3c2519');
      px(2 - legAlt, -3 + hop, 2, 3, '#3c2519');
      // Broad fur torso
      px(-5, -9 + hop, 10, 6, '#4d3020');
      px(-4, -9 + hop, 8, 4, '#69432d');
      px(-2, -9 + hop, 4, 2, '#7d5339');
      // Head, rounded ear & pale snout
      px(3, -8 + hop, 4, 4, '#5e3b27');
      px(3, -10 + hop, 2, 2, '#4d3020');
      px(6, -6 + hop, 2, 2, '#a37b58');
      px(5, -7 + hop, 1, 1, '#1d1411');
      break;
    }
    case 'deer': {
      // Slender legs
      px(-3 + legAlt, -4 + hop, 1, 4, '#8d5d38');
      px(2 - legAlt, -4 + hop, 1, 4, '#8d5d38');
      // Tan body & white tail
      px(-4, -7 + hop, 7, 3, '#b57b49');
      px(-3, -7 + hop, 5, 2, '#cf945e');
      px(-5, -7 + hop, 1, 2, '#f2e8d5');
      // Neck & head
      px(2, -10 + hop, 2, 4, '#b57b49');
      px(3, -11 + hop, 3, 2, '#cf945e');
      px(5, -10 + hop, 1, 1, '#1e1612');
      // Antlers on half of deer
      if (a.seed % 2 === 0) {
        px(2, -13 + hop, 1, 2, '#69492f');
        px(1, -14 + hop, 2, 1, '#8c6645');
      }
      break;
    }
    case 'wolf': {
      // Paws & tail
      px(-3 + legAlt, -3 + hop, 1, 3, '#525866');
      px(2 - legAlt, -3 + hop, 1, 3, '#525866');
      px(-6, -6 + hop, 2, 2, '#434957');
      // Grey pelt
      px(-4, -6 + hop, 7, 3, '#646c7d');
      px(-3, -6 + hop, 5, 2, '#8b94a6');
      // Snout & pointed ear
      px(3, -8 + hop, 3, 3, '#727b8c');
      px(5, -6 + hop, 2, 1, '#9ca5b8');
      px(3, -9 + hop, 1, 1, '#434957');
      px(5, -7 + hop, 1, 1, '#e6b84c'); // amber eye
      break;
    }
    case 'marmot': {
      const upright = !moving && Math.sin(a.walkPhase * 0.7) > 0.25;
      if (upright) {
        // Alert upright lookout posture
        px(-2, -6, 4, 6, '#875b36');
        px(-1, -5, 2, 4, '#c7975e');
        px(-1, -8, 3, 3, '#9e6d41');
        px(1, -7, 1, 1, '#1e1612');
      } else {
        px(-3, -3 + hop, 6, 3, '#875b36');
        px(-2, -4 + hop, 4, 3, '#b5804c');
        px(2, -4 + hop, 2, 2, '#9e6d41');
        px(3, -3 + hop, 1, 1, '#1e1612');
      }
      break;
    }
    case 'snow_hare': {
      // Seasonal coat: crisp snow-white in winter/autumn high snow, soft warm grey-white in summer
      const coat = season === 'winter' ? '#f7fbff' : '#e6ebf2';
      const shade = season === 'winter' ? '#c8daf0' : '#b2bcc9';
      px(-2, -3 + hop, 4, 3, shade);
      px(-2, -4 + hop, 4, 3, coat);
      px(-3, -3 + hop, 1, 2, '#ffffff'); // cotton tail
      // Head & tall rabbit ears
      px(1, -5 + hop, 2, 3, coat);
      px(1, -8 + hop, 1, 3, coat);
      px(2, -7 + hop, 1, 2, shade);
      px(2, -4 + hop, 1, 1, '#261e24');
      break;
    }
  }
}
