import { PLAYER_OWNER, type TerritoryManager } from './TerritoryManager';

export interface BorderDot {
  readonly x: number;
  readonly y: number;
  readonly owner: string;
}

export interface BorderView {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Gap between border dots, in world pixels. */
export const BORDER_SPACING = 6;

/**
 * Points along each claim's edge that are visible and are a real frontier:
 * the inside is this claim's land and the outside belongs to someone else (or nobody).
 * Edges buried inside another claim of the same owner are skipped.
 */
export function borderDots(territory: TerritoryManager, view: BorderView, spacing = BORDER_SPACING): BorderDot[] {
  const dots: BorderDot[] = [];
  const margin = 4;
  for (const c of territory.getClaims()) {
    if (c.x + c.radius < view.x - margin || c.x - c.radius > view.x + view.width + margin) continue;
    if (c.y + c.radius < view.y - margin || c.y - c.radius > view.y + view.height + margin) continue;
    const step = spacing / c.radius;
    for (let a = 0; a < Math.PI * 2; a += step) {
      const cos = Math.cos(a), sin = Math.sin(a);
      const x = c.x + cos * c.radius;
      const y = c.y + sin * c.radius;
      if (x < view.x - margin || x > view.x + view.width + margin || y < view.y - margin || y > view.y + view.height + margin) continue;
      const inner = territory.claimAt(c.x + cos * (c.radius - 3), c.y + sin * (c.radius - 3));
      if (!inner || inner.id !== c.id) continue;
      if (territory.ownerAt(c.x + cos * (c.radius + 3), c.y + sin * (c.radius + 3)) === c.owner) continue;
      dots.push({ x, y, owner: c.owner });
    }
  }
  return dots;
}

/** Draws border dots as small pixel dashes. Player land is green, everyone else blue. */
export function drawBorders(ctx: CanvasRenderingContext2D, dots: readonly BorderDot[], time: number): void {
  const phase = Math.floor(time * 3);
  ctx.save();
  for (let i = 0; i < dots.length; i++) {
    if ((i + phase) % 3 === 2) continue;
    const d = dots[i];
    const mine = d.owner === PLAYER_OWNER;
    ctx.fillStyle = 'rgba(10, 15, 25, 0.55)';
    ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y), 3, 3);
    ctx.fillStyle = mine ? '#4ade80' : '#60a5fa';
    ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y) - 1, 3, 3);
  }
  ctx.restore();
}
