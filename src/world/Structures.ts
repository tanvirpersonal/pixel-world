import type { Box } from '../systems/CollisionSystem';

export type StructureKind = 'campfire' | 'cabin';

export interface WorldStructure {
  readonly id: string;
  readonly kind: StructureKind;
  readonly x: number;
  readonly y: number;
}

export interface StructureDepthItem {
  y: number;
  draw: () => void;
}

export class StructureManager {
  private readonly items: WorldStructure[] = [];
  private nextSeq = 1;

  place(kind: StructureKind, x: number, y: number): WorldStructure {
    const item: WorldStructure = {
      id: `str-${this.nextSeq++}`,
      kind,
      x: Math.round(x),
      y: Math.round(y),
    };
    this.items.push(item);
    return item;
  }

  /** Removes the closest structure within `radius` pixels of (x, y). */
  removeNear(x: number, y: number, radius: number): boolean {
    let best = -1, bestD = radius;
    this.items.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d <= bestD) { best = i; bestD = d; }
    });
    if (best < 0) return false;
    this.items.splice(best, 1);
    return true;
  }

  getAll(): readonly WorldStructure[] {
    return this.items;
  }

  load(saved: readonly WorldStructure[]): void {
    this.items.length = 0;
    let maxSeq = 0;
    for (const s of saved) {
      if (!s || (s.kind !== 'campfire' && s.kind !== 'cabin')) continue;
      this.items.push({ id: s.id, kind: s.kind, x: s.x, y: s.y });
      const m = /^str-(\d+)$/.exec(s.id);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    this.nextSeq = maxSeq + 1;
  }

  /** Returns true when player stands close to a campfire or cabin warmth radius. */
  isNearWarmth(px: number, py: number): boolean {
    for (const s of this.items) {
      const r = s.kind === 'cabin' ? 56 : 44;
      if (Math.hypot(s.x - px, s.y - py) <= r) return true;
    }
    return false;
  }

  /** Returns nearby restable cabin if player is right beside one. */
  findNearestRestable(px: number, py: number, maxDist = 30): WorldStructure | null {
    let best: WorldStructure | null = null;
    let bestD = maxDist;
    for (const s of this.items) {
      if (s.kind !== 'cabin') continue;
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  /** Optional soft bounding check so placing doesn't overlap exact player box center. */
  hasCollisionAt(box: Box): boolean {
    for (const s of this.items) {
      if (s.kind !== 'cabin') continue;
      if (Math.abs(box.x - s.x) < 11 && Math.abs(box.y - (s.y - 2)) < 7) return true;
    }
    return false;
  }

  getDepthItems(ctx: CanvasRenderingContext2D, view: { x: number; y: number; width: number; height: number }, time: number): StructureDepthItem[] {
    const out: StructureDepthItem[] = [];
    const pad = 48;
    for (const s of this.items) {
      if (s.x < view.x - pad || s.x > view.x + view.width + pad || s.y < view.y - pad || s.y > view.y + view.height + pad) {
        continue;
      }
      out.push({
        y: s.y,
        draw: () => drawStructure(ctx, s, time),
      });
    }
    return out;
  }

  /** Draws soft golden lantern/hearth light halos in screen/world space during dusk & night. */
  drawWarmthHalos(
    ctx: CanvasRenderingContext2D,
    view: { x: number; y: number; width: number; height: number },
    nightFactor: number,
    time: number,
  ): void {
    if (nightFactor <= 0.04) return;
    const pad = 64;
    for (const s of this.items) {
      if (s.x < view.x - pad || s.x > view.x + view.width + pad || s.y < view.y - pad || s.y > view.y + view.height + pad) {
        continue;
      }
      const flicker = Math.sin(time * 9 + s.x) * 2.5;
      const radius = (s.kind === 'cabin' ? 54 : 42) + flicker;
      const cy = s.kind === 'cabin' ? s.y - 6 : s.y - 3;
      const grad = ctx.createRadialGradient(s.x, cy, 3, s.x, cy, radius);
      grad.addColorStop(0, `rgba(255, 198, 92, ${(0.34 * nightFactor).toFixed(2)})`);
      grad.addColorStop(0.55, `rgba(255, 138, 52, ${(0.14 * nightFactor).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStructure(ctx: CanvasRenderingContext2D, s: WorldStructure, time: number): void {
  const x = Math.round(s.x);
  const y = Math.round(s.y);

  if (s.kind === 'campfire') {
    const f = Math.floor(time * 8 + s.x) % 2;
    // Charred ring & stone border
    ctx.fillStyle = 'rgba(10, 12, 20, 0.34)';
    ctx.fillRect(x - 6, y - 2, 12, 4);
    ctx.fillStyle = '#5c6473';
    ctx.fillRect(x - 5, y - 3, 2, 2);
    ctx.fillRect(x + 3, y - 3, 2, 2);
    ctx.fillRect(x - 3, y, 2, 2);
    ctx.fillRect(x + 1, y, 2, 2);
    // Crossed firewood logs
    ctx.fillStyle = '#5c3b24';
    ctx.fillRect(x - 4, y - 2, 8, 2);
    ctx.fillStyle = '#7d5233';
    ctx.fillRect(x - 3, y - 3, 6, 2);
    // Animated pixel flames
    ctx.fillStyle = '#eb5e28';
    ctx.fillRect(x - 3, y - 6 - f, 6, 4 + f);
    ctx.fillStyle = '#ffb732';
    ctx.fillRect(x - 2, y - 7 + f, 4, 4);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x - 1, y - 6, 2, 2);
    // Floating ember spark
    const sparkY = y - 10 - (Math.floor(time * 6) % 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x + (f === 0 ? -2 : 1), sparkY, 1, 1);
    return;
  }

  // Cozy Wooden Cabin
  ctx.fillStyle = 'rgba(10, 14, 24, 0.34)';
  ctx.fillRect(x - 13, y + 1, 26, 3);
  // Log cabin walls
  ctx.fillStyle = '#472c1b';
  ctx.fillRect(x - 12, y - 12, 24, 13);
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(x - 11, y - 11, 22, 11);
  ctx.fillStyle = '#94613d';
  ctx.fillRect(x - 11, y - 11, 22, 2);
  ctx.fillRect(x - 11, y - 7, 22, 1);
  // Timber door
  ctx.fillStyle = '#362115';
  ctx.fillRect(x - 3, y - 7, 5, 7);
  ctx.fillStyle = '#5c3924';
  ctx.fillRect(x - 2, y - 6, 3, 6);
  ctx.fillStyle = '#e6c260';
  ctx.fillRect(x, y - 3, 1, 1);
  // Warm lit cabin window
  ctx.fillStyle = '#2d1e17';
  ctx.fillRect(x + 4, y - 8, 5, 4);
  ctx.fillStyle = '#ffcf5c';
  ctx.fillRect(x + 5, y - 7, 3, 2);
  ctx.fillRect(x - 9, y - 8, 4, 4);
  ctx.fillStyle = '#ffcf5c';
  ctx.fillRect(x - 8, y - 7, 2, 2);
  // Stone chimney & pitched shingled roof
  ctx.fillStyle = '#636c7d';
  ctx.fillRect(x + 6, y - 22, 4, 7);
  const puff = Math.floor(time * 2.5) % 3;
  ctx.fillStyle = 'rgba(220, 228, 242, 0.55)';
  ctx.fillRect(x + 7, y - 24 - puff, 2, 2);
  ctx.fillStyle = '#2e2226';
  ctx.fillRect(x - 14, y - 14, 28, 3);
  ctx.fillStyle = '#8a392c';
  ctx.fillRect(x - 13, y - 15, 26, 3);
  ctx.fillStyle = '#a84738';
  ctx.fillRect(x - 10, y - 18, 20, 3);
  ctx.fillStyle = '#c45947';
  ctx.fillRect(x - 6, y - 20, 12, 2);
}
