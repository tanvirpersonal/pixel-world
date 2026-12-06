import { MountainZone, type CaveEntrance, type ResourceType } from '../mountain/MountainTypes';
import { hash01, deriveSeed } from '../mountain/MountainNoise';

export const CAVE_W = 240;
export const CAVE_H = 152;
export const CAVE_SPAWN = { x: CAVE_W / 2, y: CAVE_H - 22 };
const WALK_SPEED = 62;

export interface CaveVein {
  readonly id: string;
  readonly type: ResourceType;
  readonly x: number;
  readonly y: number;
  remaining: number;
  readonly maxRemaining: number;
}

export interface CaveTarget {
  readonly kind: 'exit' | 'vein';
  readonly x: number;
  readonly y: number;
  readonly label: string;
  readonly action: string;
  readonly vein?: CaveVein;
}

const VEIN_COLOR: Record<ResourceType, { base: string; shine: string; name: string }> = {
  stone: { base: '#8c94a6', shine: '#cfd6e6', name: 'Stone' },
  coal: { base: '#272a36', shine: '#555d75', name: 'Coal' },
  iron: { base: '#c47238', shine: '#f2a45c', name: 'Iron' },
  gold: { base: '#eab308', shine: '#fef08a', name: 'Gold' },
  snow_water: { base: '#5bc0eb', shine: '#d4f3ff', name: 'Crystal Ice' },
};

/**
 * Procedural subterranean cavern entered from a mountain cave entrance.
 * Holds mineable ore veins, glowing pools, torches, and an exit archway back to the mountain.
 */
export class CaveScene {
  readonly cave: CaveEntrance;
  readonly veins: CaveVein[] = [];
  readonly pillars: Array<{ x: number; y: number; r: number }> = [];
  readonly torches: Array<{ x: number; y: number }> = [];
  readonly pool: { x: number; y: number; rx: number; ry: number } | null;
  x: number = CAVE_SPAWN.x;
  y: number = CAVE_SPAWN.y;

  constructor(cave: CaveEntrance, worldSeed: number, minedCounts: ReadonlyMap<string, number> = new Map()) {
    this.cave = cave;
    const sd = deriveSeed(worldSeed, cave.tx * 73856093 ^ cave.ty * 19349663);

    // Optional underground pool in larger or snowy caves
    if (cave.size >= 2 || hash01(1, 2, sd) > 0.45) {
      this.pool = {
        x: 72 + Math.round(hash01(3, 4, sd) * 96),
        y: 62 + Math.round(hash01(5, 6, sd) * 28),
        rx: 20 + cave.size * 4,
        ry: 11 + cave.size * 2,
      };
    } else {
      this.pool = null;
    }

    // Wall torches near entrance & chamber flanks
    this.torches.push({ x: 34, y: 26 }, { x: CAVE_W - 34, y: 26 }, { x: CAVE_SPAWN.x - 24, y: CAVE_H - 28 }, { x: CAVE_SPAWN.x + 24, y: CAVE_H - 28 });

    // 2-3 rocky stalagmite pillars avoiding spawn & pool
    const pillarCount = 1 + cave.size;
    for (let i = 0; i < pillarCount; i++) {
      const px = 50 + Math.round(hash01(i, 11, sd) * (CAVE_W - 100));
      const py = 44 + Math.round(hash01(i, 13, sd) * (CAVE_H - 92));
      if (Math.hypot(px - CAVE_SPAWN.x, py - CAVE_SPAWN.y) < 34) continue;
      if (this.pool && Math.hypot((px - this.pool.x) / this.pool.rx, (py - this.pool.y) / this.pool.ry) < 1.35) continue;
      this.pillars.push({ x: px, y: py, r: 9 });
    }

    // 4-6 rich ore veins along walls & cavern floor
    const veinSpots: Array<{ x: number; y: number }> = [
      { x: 40, y: 46 },
      { x: CAVE_W - 40, y: 46 },
      { x: 36, y: 92 },
      { x: CAVE_W - 36, y: 92 },
      { x: CAVE_W / 2 - 42, y: 34 },
      { x: CAVE_W / 2 + 42, y: 34 },
    ];
    const veinCount = Math.min(veinSpots.length, 3 + cave.size * 2);
    for (let i = 0; i < veinCount; i++) {
      const spot = veinSpots[i];
      const r = hash01(i, 29, sd);
      let type: ResourceType;
      if (cave.zone === MountainZone.SnowMountain && r < 0.28) type = 'snow_water';
      else if (r < 0.25) type = 'gold';
      else if (r < 0.58) type = 'iron';
      else if (r < 0.82) type = 'coal';
      else type = 'stone';

      const id = `${cave.id}#vein-${i}`;
      const maxRemaining = type === 'gold' ? 2 : 3;
      const mined = minedCounts.get(id) ?? 0;
      this.veins.push({
        id,
        type,
        x: spot.x,
        y: spot.y,
        maxRemaining,
        remaining: Math.max(0, maxRemaining - mined),
      });
    }
  }

  private blocked(nx: number, ny: number): boolean {
    if (nx < 24 || nx > CAVE_W - 24 || ny < 28 || ny > CAVE_H - 16) return true;
    for (const p of this.pillars) {
      if (Math.hypot(nx - p.x, ny - p.y) < p.r + 5) return true;
    }
    if (this.pool) {
      const dx = (nx - this.pool.x) / (this.pool.rx + 2);
      const dy = (ny - this.pool.y) / (this.pool.ry + 2);
      if (dx * dx + dy * dy < 0.92) return true;
    }
    return false;
  }

  move(ax: number, ay: number, dt: number): void {
    const len = Math.max(1, Math.hypot(ax, ay));
    const nx = this.x + (ax / len) * WALK_SPEED * dt;
    if (!this.blocked(nx, this.y)) this.x = nx;
    const ny = this.y + (ay / len) * WALK_SPEED * dt;
    if (!this.blocked(this.x, ny)) this.y = ny;
  }

  target(): CaveTarget | null {
    if (Math.hypot(this.x - CAVE_SPAWN.x, this.y - (CAVE_SPAWN.y + 4)) < 22) {
      return {
        kind: 'exit',
        x: CAVE_SPAWN.x,
        y: CAVE_H - 14,
        label: 'EXIT',
        action: 'Exit Cave [E]',
      };
    }
    let best: CaveVein | null = null;
    let bestDist = 24;
    for (const v of this.veins) {
      if (v.remaining <= 0) continue;
      const d = Math.hypot(v.x - this.x, v.y - this.y);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    if (!best) return null;
    const meta = VEIN_COLOR[best.type];
    return {
      kind: 'vein',
      x: best.x,
      y: best.y,
      label: `MINE ${meta.name.toUpperCase()}`,
      action: `Mine ${meta.name} [E]`,
      vein: best,
    };
  }

  mineVein(vein: CaveVein): { gained: number; depleted: boolean } {
    if (vein.remaining <= 0) return { gained: 0, depleted: true };
    vein.remaining -= 1;
    return { gained: 1, depleted: vein.remaining <= 0 };
  }

  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number,
    drawPlayer: (x: number, y: number) => void,
  ): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07080f';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    const scale = Math.max(1, Math.min(width / (CAVE_W + 16), height / (CAVE_H + 16)));
    ctx.setTransform(scale, 0, 0, scale, Math.round((width - CAVE_W * scale) / 2), Math.round((height - CAVE_H * scale) / 2));

    // Outer rock shell
    ctx.fillStyle = '#181a24';
    ctx.fillRect(0, 0, CAVE_W, CAVE_H);
    ctx.fillStyle = '#272b3a';
    ctx.fillRect(14, 14, CAVE_W - 28, CAVE_H - 28);
    // Cavern stone floor
    ctx.fillStyle = '#33384a';
    ctx.fillRect(18, 22, CAVE_W - 36, CAVE_H - 36);
    // Subtle floor flagstone & pebble texture
    ctx.fillStyle = '#2c3040';
    for (let y = 26; y < CAVE_H - 18; y += 10) {
      for (let x = 22; x < CAVE_W - 22; x += 14) {
        if (((x * 7 + y * 13) & 7) < 3) ctx.fillRect(x, y, 5, 2);
      }
    }

    // Glowing subterranean water pool
    if (this.pool) {
      ctx.fillStyle = '#153954';
      ctx.beginPath();
      ctx.ellipse(this.pool.x, this.pool.y, this.pool.rx + 2, this.pool.ry + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22658d';
      ctx.beginPath();
      ctx.ellipse(this.pool.x, this.pool.y, this.pool.rx, this.pool.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      const glint = Math.round(Math.sin(time * 2.5) * 3);
      ctx.fillStyle = '#7cd7ff';
      ctx.fillRect(this.pool.x - 6 + glint, this.pool.y - 2, 7, 1);
      ctx.fillRect(this.pool.x + 2 - glint, this.pool.y + 3, 5, 1);
    }

    // Exit archway at bottom center
    ctx.fillStyle = '#0e1320';
    ctx.fillRect(CAVE_SPAWN.x - 14, CAVE_H - 18, 28, 18);
    ctx.fillStyle = '#6b84a8';
    ctx.fillRect(CAVE_SPAWN.x - 10, CAVE_H - 14, 20, 14);
    ctx.fillStyle = '#9ec6f0';
    ctx.fillRect(CAVE_SPAWN.x - 8, CAVE_H - 4, 16, 4);

    // Depth-sorted pillars, mineral veins, and player
    const items: Array<{ y: number; draw: () => void }> = [];

    for (const p of this.pillars) {
      items.push({
        y: p.y + 4,
        draw: () => {
          ctx.fillStyle = '#1b1d28';
          ctx.fillRect(p.x - 8, p.y - 12, 16, 16);
          ctx.fillStyle = '#474e66';
          ctx.fillRect(p.x - 7, p.y - 11, 14, 13);
          ctx.fillStyle = '#626b87';
          ctx.fillRect(p.x - 5, p.y - 11, 8, 6);
        },
      });
    }

    for (const v of this.veins) {
      items.push({
        y: v.y + 2,
        draw: () => {
          const meta = VEIN_COLOR[v.type];
          ctx.fillStyle = '#191b24';
          ctx.fillRect(v.x - 8, v.y - 8, 16, 11);
          ctx.fillStyle = v.remaining > 0 ? '#4d5368' : '#2f3342';
          ctx.fillRect(v.x - 7, v.y - 7, 14, 9);
          if (v.remaining > 0) {
            ctx.fillStyle = meta.base;
            ctx.fillRect(v.x - 5, v.y - 6, 4, 4);
            ctx.fillRect(v.x + 1, v.y - 4, 4, 3);
            const pulse = Math.sin(time * 4 + v.x) > 0;
            ctx.fillStyle = meta.shine;
            ctx.fillRect(v.x - 4, v.y - 5, 2, 2);
            if (pulse) ctx.fillRect(v.x + 2, v.y - 3, 2, 1);
          }
        },
      });
    }

    items.push({ y: this.y, draw: () => drawPlayer(this.x, this.y) });
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();

    // Flickering wall torches + ambient warm pools
    for (const t of this.torches) {
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(t.x - 1, t.y - 5, 2, 6);
      const flick = Math.sin(time * 11 + t.x) > 0 ? 1 : 0;
      ctx.fillStyle = '#ff8c2e';
      ctx.fillRect(t.x - 2, t.y - 8 - flick, 4, 4);
      ctx.fillStyle = '#ffe588';
      ctx.fillRect(t.x - 1, t.y - 8 - flick, 2, 2);

      const grad = ctx.createRadialGradient(t.x, t.y - 6, 2, t.x, t.y - 6, 44);
      grad.addColorStop(0, 'rgba(255, 180, 82, 0.25)');
      grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 6, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    const near = this.target();
    if (near) {
      ctx.font = '7px ui-monospace, monospace';
      ctx.textAlign = 'center';
      const bob = Math.round(Math.sin(time * 4));
      const lx = near.x;
      const ly = near.y - 14 + bob;
      const labelW = typeof ctx.measureText === 'function' ? ctx.measureText(near.label).width : near.label.length * 4.5;
      const w = labelW + 8;
      ctx.fillStyle = 'rgba(14,18,32,0.92)';
      ctx.fillRect(lx - w / 2 - 1, ly - 8, w + 2, 12);
      ctx.fillStyle = '#d4a359';
      ctx.fillRect(lx - w / 2 - 1, ly - 8, w + 2, 1);
      ctx.fillRect(lx - w / 2 - 1, ly + 3, w + 2, 1);
      ctx.fillStyle = '#ffe7a8';
      ctx.fillText(near.label, lx, ly + 1);
    }
  }
}
