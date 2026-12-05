import { hash, noise } from './Noise';

export type GroundKind = 'grass' | 'forest' | 'sand';
export type GroundAt = (tileX: number, tileY: number) => GroundKind;
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export const SOIL = ['#a1805a', '#8f6f4c', '#7c5e40', '#b39468'] as const;

export function vegetation(kind: GroundKind, season: Season): readonly [string, string] {
  if (season === 'winter') return ['#dfe9ee', '#a9bcc6'];
  if (kind === 'sand') return ['#e6d49a', '#c4ac68'];
  if (season === 'autumn') return ['#b08a3c', '#7d6a2e'];
  return kind === 'forest' ? ['#5c8a3a', '#38602c'] : ['#74bc54', '#3f7d33'];
}

/** A few blades of grass (or grains on sand) rooted at (x, y). */
export function tuft(ctx: CanvasRenderingContext2D, x: number, y: number, kind: GroundKind, season: Season, r: number): void {
  const [lit, dark] = vegetation(kind, season);
  if (kind === 'sand') {
    ctx.fillStyle = r > 0.5 ? lit : dark;
    ctx.fillRect(x, y, 2, 1);
    return;
  }
  ctx.fillStyle = dark;
  ctx.fillRect(x - 1, y - 1, 1, 2);
  ctx.fillRect(x + 1, y - 1, 1, 2);
  ctx.fillStyle = lit;
  ctx.fillRect(x, y - (r > 0.5 ? 3 : 2), 1, r > 0.5 ? 4 : 3);
}

/**
 * Worn earth around a building: a ragged ellipse that thins into the surrounding
 * texture through dithering, with pebbles inside and vegetation creeping over the rim.
 */
export function drawApron(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number,
  tileSize: number, groundAt: GroundAt, season: Season,
): void {
  for (let y = Math.floor(cy - ry - 4); y <= cy + ry + 4; y++) {
    for (let x = Math.floor(cx - rx - 4); x <= cx + rx + 4; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x / 5, y / 5, 11) - 0.5) * 0.55;
      const r = hash(x, y, 23);
      if (d > 1.15 || (d > 0.72 && r < (d - 0.72) * 2.3)) continue;
      const shade = noise(x / 3, y / 3, 31);
      ctx.fillStyle = r > 0.975 ? SOIL[3] : shade > 0.62 ? SOIL[0] : shade > 0.36 ? SOIL[1] : SOIL[2];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const count = Math.round((rx + ry) * 0.9);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const reach = 0.82 + hash(i, Math.round(cx), 41) * 0.34;
    const x = Math.round(cx + Math.cos(a) * rx * reach), y = Math.round(cy + Math.sin(a) * ry * reach);
    const r = hash(x, y, 43);
    if (r > 0.3) tuft(ctx, x, y, groundAt(Math.floor(x / tileSize), Math.floor(y / tileSize)), season, r);
  }
}
