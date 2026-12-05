import { CABIN_AX, CABIN_AY, CABIN_VARIANTS, cabinSprite, chimneyOffset } from './CabinPainter';
import { doorOf, type Facing } from './Facing';
import { drawApron, SOIL, tuft, type GroundAt, type Season } from './Ground';
import { hash, noise } from './Noise';

export interface BuildingSite { readonly kind: 'cabin' | 'campfire'; readonly x: number; readonly y: number; readonly rotation?: Facing; readonly variant?: number; }
export interface BuildingView { x: number; y: number; width: number; height: number; }
export interface RoadLookup { has(tileX: number, tileY: number): boolean; }

const PAD = 80;
export const cabinVariant = (x: number, y: number): number => Math.floor(hash(x, y, 5) * CABIN_VARIANTS);

/** Draws buildings in two passes: ground (blends into terrain) and depth-sorted bodies. */
export class BuildingEngine {
  constructor(private readonly tileSize: number, private readonly groundAt: GroundAt) {}

  private visible<S extends BuildingSite>(sites: readonly S[], v: BuildingView): S[] {
    return sites.filter((s) => s.x > v.x - PAD && s.x < v.x + v.width + PAD && s.y > v.y - PAD && s.y < v.y + v.height + PAD);
  }

  drawGround(ctx: CanvasRenderingContext2D, sites: readonly BuildingSite[], view: BuildingView, season: Season, roads: RoadLookup): void {
    for (const s of this.visible(sites, view)) {
      if (s.kind === 'campfire') {
        drawApron(ctx, s.x, s.y, 13, 8, this.tileSize, this.groundAt, season);
        continue;
      }
      drawApron(ctx, s.x, s.y - 2, 36, 15, this.tileSize, this.groundAt, season);
      this.drawFootpath(ctx, s, season, roads);
      // Soft cast shadow, offset away from the light
      ctx.fillStyle = 'rgba(14, 12, 24, 0.20)';
      ctx.beginPath(); ctx.ellipse(s.x + 5, s.y - 1, 29, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(14, 12, 24, 0.22)';
      ctx.fillRect(s.x - 22, s.y - 2, 45, 4);
    }
  }

  /** Trodden path from the doorstep, straight out to a road within five tiles. */
  private drawFootpath(ctx: CanvasRenderingContext2D, s: BuildingSite, season: Season, roads: RoadLookup): void {
    const t = this.tileSize;
    const door = doorOf(s);
    let length = 0;
    for (let i = 0; i <= 5 && !length; i++) {
      const tx = Math.floor((door.x + door.dx * i * t) / t), ty = Math.floor((door.y + door.dy * i * t) / t);
      if (roads.has(tx, ty)) length = Math.max(4, door.dx ? Math.abs((tx + 0.5) * t - door.x) : Math.abs((ty + 0.5) * t - door.y));
    }
    for (let along = 0; along < length; along++) {
      const wobble = (noise(along / 9, (s.x + s.y) / 9, 51) - 0.5) * 6;
      for (let side = -7; side <= 7; side++) {
        const x = Math.round(door.x + door.dx * along + (door.dy ? side + wobble : 0));
        const y = Math.round(door.y + door.dy * along + (door.dx ? side + wobble : 0));
        const d = Math.abs(side) / 5 + (noise(x / 3, y / 3, 53) - 0.5) * 0.7;
        if (d > 1 || (d > 0.55 && hash(x, y, 57) < d - 0.4)) continue;
        ctx.fillStyle = SOIL[hash(x, y, 59) > 0.82 ? 0 : 1];
        ctx.fillRect(x, y, 1, 1);
        if (Math.abs(side) === 5 && hash(x, y, 61) > 0.85) tuft(ctx, x, y, this.groundAt(Math.floor(x / t), Math.floor(y / t)), season, hash(x, y, 63));
      }
    }
  }

  getDepthItems(ctx: CanvasRenderingContext2D, sites: readonly BuildingSite[], view: BuildingView, season: Season, time: number): { y: number; draw: () => void }[] {
    return this.visible(sites, view).map((s) => ({
      y: s.y,
      draw: () => (s.kind === 'cabin' ? this.drawCabin(ctx, s, season, time) : this.drawFire(ctx, s, time)),
    }));
  }

  private drawCabin(ctx: CanvasRenderingContext2D, s: BuildingSite, season: Season, time: number): void {
    const x = Math.round(s.x), y = Math.round(s.y);
    const left = x - CABIN_AX, top = y - CABIN_AY;
    const facing = s.rotation ?? 0;
    ctx.drawImage(cabinSprite(s.variant ?? cabinVariant(s.x, s.y), season, facing), left, top);
    for (let i = 0; i < 4; i++) {
      const p = (time * 0.35 + i / 4) % 1;
      const size = 2 + Math.floor(p * 4);
      ctx.fillStyle = `rgba(226, 230, 240, ${(0.55 * (1 - p)).toFixed(2)})`;
      ctx.fillRect(Math.round(left + chimneyOffset(facing) + Math.sin(p * 5 + s.x) * 3 + p * 6), Math.round(top + 2 - p * 20), size, size);
    }
    // Plants in front of the footing tie the walls to the ground
    for (let i = 0; i < 12; i++) {
      const dx = i < 6 ? -23 + i * 3 : 10 + (i - 6) * 3;
      if (facing !== 0 && Math.abs(dx - (facing === 3 ? 20 : facing === 1 ? -20 : 99)) < 8) continue; // keep the side step clear
      const r = hash(x + i, y, 71);
      if (r > 0.3) tuft(ctx, x + dx, y + 1 + Math.floor(r * 3), this.groundAt(Math.floor((x + dx) / this.tileSize), Math.floor(y / this.tileSize)), season, r);
    }
  }

  private drawFire(ctx: CanvasRenderingContext2D, s: BuildingSite, time: number): void {
    const x = Math.round(s.x), y = Math.round(s.y);
    const px = (color: string, dx: number, dy: number, w: number, h: number) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
    px('rgba(20,10,8,0.45)', -6, -3, 12, 6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const sx = Math.round(Math.cos(a) * 8) - 1, sy = Math.round(Math.sin(a) * 4) - 1;
      px('#4f535e', sx, sy, 3, 3);
      px('#a2a7b3', sx, sy, 2, 1);
    }
    px('#4a2d1c', -6, -2, 12, 2); px('#7d5233', -4, -4, 8, 2);
    for (let i = -3; i <= 3; i++) {
      const h = Math.round(9 - Math.abs(i) * 2 + Math.sin(time * 11 + i * 2.1) * 2);
      px('#e8541f', i, -3 - h, 1, h);
      if (h > 4) px('#ffab2e', i, -3 - (h - 3), 1, h - 3);
      if (h > 6) px('#fff0a8', i, -6, 1, 3);
    }
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.7 + i / 3) % 1;
      px(`rgba(255,196,90,${(1 - p).toFixed(2)})`, Math.round(Math.sin(p * 7 + i) * 5), Math.round(-10 - p * 16), 1, 1);
    }
  }
}
