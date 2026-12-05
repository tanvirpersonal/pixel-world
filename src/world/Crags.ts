import { hash2 } from './WorldGenerator';

/** A free-standing rock on a ledge edge. (x, y) is the centre of its base, in world pixels. */
export interface Crag {
  x: number;
  y: number;
  w: number;
  h: number;
  level: number;
  variant: number;
}

const VARIANTS = 6;
const FADED = 0.35;

/** Rocks along every side of tile (tx, ty) that drops to lower ground. Deterministic. */
export function cragsForTile(tx: number, ty: number, tile: number, levelAt: (x: number, y: number) => number): Crag[] {
  const level = levelAt(tx, ty);
  if (level === 0) return [];
  const out: Crag[] = [];
  const add = (ox: number, oy: number, salt: number, tall: number) => {
    const r = (n: number) => hash2(tx * 7 + salt, ty * 7 + n, 911);
    out.push({
      x: Math.round(tx * tile + ox + (r(1) - 0.5) * 5),
      y: Math.round(ty * tile + oy + (r(2) - 0.5) * 4),
      w: 13 + Math.floor(r(3) * 4) * 3,
      h: tall + Math.floor(r(4) * 4) * 3,
      level,
      variant: Math.floor(r(5) * VARIANTS),
    });
  };
  const lower = (dx: number, dy: number) => levelAt(tx + dx, ty + dy) < level;
  if (lower(0, 1)) { add(4, tile + 3, 1, 13); add(12, tile + 2, 2, 11); } // front wall
  if (lower(0, -1)) add(tile / 2, 7, 3, 15); // back rim: hides a player standing behind it
  if (lower(-1, 0)) add(2, tile - 2, 4, 11);
  if (lower(1, 0)) add(tile - 2, tile - 2, 5, 11);
  return out;
}

/** True when the rock is drawn in front of the player and covers part of the body. */
export function hides(c: Crag, px: number, py: number): boolean {
  return c.y > py && c.y - c.h < py - 2 && Math.abs(c.x - px) < c.w / 2 + 4;
}

const PALETTE = [
  ['#3f3a46', '#5d5762', '#7d7680', '#a39a98'],
  ['#4a5268', '#6b7489', '#939db0', '#eef4fb'],
  ['#5b6784', '#8793ad', '#c3d0e4', '#ffffff'],
];

/** Pixel-art boulder with a jagged crown, lit from the upper left. */
function paint(c: Crag): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = c.w;
  canvas.height = c.h;
  const ctx = canvas.getContext('2d')!;
  const [dark, mid, light, crown] = PALETTE[Math.min(PALETTE.length, c.level) - 1];
  const peak = 0.3 + hash2(c.variant, c.w, 5) * 0.4;
  for (let x = 0; x < c.w; x++) {
    const u = (x + 0.5) / c.w;
    const side = u < peak ? u / peak : (1 - u) / (1 - peak);
    const jag = (hash2(Math.floor(x / 3), c.variant, 17) - 0.5) * 0.22;
    const top = Math.round(c.h * (1 - Math.min(1, Math.max(0.18, Math.pow(side, 0.55) + jag))));
    const bottom = c.h - Math.floor(hash2(Math.floor(x / 2), c.variant, 23) * 3);
    for (let y = top; y < bottom; y++) {
      const grain = hash2(x + c.variant * 31, Math.floor(y / 2), 29);
      const shade = u - peak + (y - top) / c.h * 0.55 + (grain - 0.5) * 0.35;
      let color = shade < 0.05 ? light : shade < 0.45 ? mid : dark;
      if (y - top < (c.level > 1 ? 4 : 2) && grain > 0.15) color = crown;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

export class CragRenderer {
  private readonly sprites = new Map<string, HTMLCanvasElement>();
  private readonly alpha = new Map<string, number>();

  draw(ctx: CanvasRenderingContext2D, c: Crag, px: number, py: number): void {
    const key = `${c.level}|${c.w}|${c.h}|${c.variant}`;
    let sprite = this.sprites.get(key);
    if (!sprite) this.sprites.set(key, (sprite = paint(c)));
    // Ease toward see-through while the player is behind, like the trees do.
    const id = `${c.x},${c.y}`;
    const goal = hides(c, px, py) ? FADED : 1;
    const now = (this.alpha.get(id) ?? 1) + (goal - (this.alpha.get(id) ?? 1)) * 0.2;
    if (Math.abs(now - 1) < 0.02) this.alpha.delete(id);
    else this.alpha.set(id, now);
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 24, 0.22)';
    ctx.fillRect(c.x - c.w / 2 + 2, c.y - 2, c.w - 1, 4);
    ctx.globalAlpha *= now;
    ctx.drawImage(sprite, c.x - Math.floor(c.w / 2), c.y - c.h);
    ctx.restore();
  }
}
