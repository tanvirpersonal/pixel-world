import { doorOf } from '../engines/building/Facing';
import type { Box } from '../systems/CollisionSystem';

export type StructureKind = 'campfire' | 'cabin';

export interface WorldStructure {
  readonly id: string;
  readonly kind: StructureKind;
  readonly x: number;
  readonly y: number;
  /** Quarter-turns clockwise from the default south-facing cabin entrance. */
  readonly rotation?: 0 | 1 | 2 | 3;
}

export class StructureManager {
  private readonly items: WorldStructure[] = [];
  private nextSeq = 1;

  place(kind: StructureKind, x: number, y: number, rotation: 0 | 1 | 2 | 3 = 0): WorldStructure {
    const item: WorldStructure = {
      id: `str-${this.nextSeq++}`,
      kind,
      x: Math.round(x),
      y: Math.round(y),
      ...(kind === 'cabin' ? { rotation } : {}),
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
      this.items.push({ id: s.id, kind: s.kind, x: s.x, y: s.y, ...(s.kind === 'cabin' ? { rotation: s.rotation ?? 0 } : {}) });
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
      const door = doorOf(s);
      const d = Math.hypot(door.x - px, door.y - py);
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
      if (Math.abs(box.x - s.x) < 22 && Math.abs(box.y - (s.y - 2)) < 7) return true;
    }
    return false;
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
