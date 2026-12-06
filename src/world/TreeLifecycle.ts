import { getTreeCollider, type TreeInstance } from '../../pixel-trees/src/index.js';
import type { Box } from '../systems/CollisionSystem';

export const TREE_REGROW_DAYS = 3;

export interface FelledTreeRecord {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly tx: number;
  readonly ty: number;
  readonly biomeIndex: number;
  readonly felledDay: number;
  /** In-game day when this tree regrows; `-1` means permanently cleared (Build Mode erase). */
  readonly regrowDay: number;
}

const colliderCache = new Map<string, ReturnType<typeof getTreeCollider>>();

export function treeColliderFor(tree: TreeInstance): ReturnType<typeof getTreeCollider> {
  const key = `${tree.species}:${tree.size}:${tree.seed}`;
  let col = colliderCache.get(key);
  if (!col) {
    col = getTreeCollider(tree);
    if (colliderCache.size > 2048) colliderCache.clear();
    colliderCache.set(key, col);
  }
  return col;
}

/** Returns true if an AABB overlaps any mature tree trunk (saplings are walkable). */
export function collidesWithTrees(trees: readonly TreeInstance[], box: Box): boolean {
  const bx0 = box.x - box.halfW;
  const bx1 = box.x + box.halfW;
  const by0 = box.y - box.halfH;
  const by1 = box.y + box.halfH;

  for (let i = 0; i < trees.length; i++) {
    const tree = trees[i];
    if (tree.size === 'sapling') continue;
    // Broad-phase reject before collider lookup
    if (Math.abs(tree.x - box.x) > 20 || Math.abs(tree.y - box.y) > 16) continue;
    const col = treeColliderFor(tree);
    const tx0 = tree.x + col.x;
    const tx1 = tx0 + col.width;
    const ty0 = tree.y + col.y;
    const ty1 = ty0 + col.height;
    if (bx1 > tx0 && bx0 < tx1 && by1 > ty0 && by0 < ty1) {
      return true;
    }
  }
  return false;
}

/** Tracks felled trees, regrows harvested stands after `TREE_REGROW_DAYS`, and draws sprouting stumps. */
export class TreeLifecycle {
  private readonly records = new Map<string, FelledTreeRecord>();

  recordFelled(
    tree: TreeInstance,
    tileSize: number,
    biomeIndex: number,
    currentDay: number,
    permanent = false,
  ): void {
    this.records.set(tree.id, {
      id: tree.id,
      x: tree.x,
      y: tree.y,
      tx: Math.floor(tree.x / tileSize),
      ty: Math.floor(tree.y / tileSize),
      biomeIndex,
      felledDay: currentDay,
      regrowDay: permanent ? -1 : currentDay + TREE_REGROW_DAYS,
    });
  }

  /** Restores any felled trees whose regrowth day has arrived and whose spot is unobstructed. */
  stepRegrowth(
    currentDay: number,
    canRegrowAt: (rec: FelledTreeRecord) => boolean,
    onRestore: (rec: FelledTreeRecord) => void,
  ): FelledTreeRecord[] {
    const regrown: FelledTreeRecord[] = [];
    for (const [id, rec] of this.records) {
      if (rec.regrowDay < 0 || currentDay < rec.regrowDay) continue;
      if (!canRegrowAt(rec)) continue;
      this.records.delete(id);
      onRestore(rec);
      regrown.push(rec);
    }
    return regrown;
  }

  has(id: string): boolean {
    return this.records.has(id);
  }

  getAll(): readonly FelledTreeRecord[] {
    return [...this.records.values()];
  }

  load(saved: readonly FelledTreeRecord[] | undefined, legacyIds: readonly string[] | undefined): void {
    this.records.clear();
    if (saved && saved.length > 0) {
      for (const r of saved) {
        if (!r || typeof r.id !== 'string') continue;
        this.records.set(r.id, { ...r });
      }
      return;
    }
    if (legacyIds) {
      for (const id of legacyIds) {
        this.records.set(id, {
          id,
          x: 0,
          y: 0,
          tx: 0,
          ty: 0,
          biomeIndex: 0,
          felledDay: 1,
          regrowDay: -1,
        });
      }
    }
  }

  serialize(): FelledTreeRecord[] {
    return [...this.records.values()];
  }

  serializeIds(): string[] {
    return [...this.records.keys()];
  }

  /** Renders subtle stumps / sprouting saplings for felled trees that are regrowing in view. */
  drawStumps(
    ctx: CanvasRenderingContext2D,
    view: { x: number; y: number; width: number; height: number },
    currentDay: number,
  ): void {
    const pad = 20;
    for (const rec of this.records.values()) {
      if (rec.regrowDay < 0) continue;
      if (
        rec.x < view.x - pad ||
        rec.x > view.x + view.width + pad ||
        rec.y < view.y - pad ||
        rec.y > view.y + view.height + pad
      ) {
        continue;
      }
      const x = Math.round(rec.x);
      const y = Math.round(rec.y);
      const progress = Math.max(0, Math.min(1, (currentDay - rec.felledDay) / TREE_REGROW_DAYS));
      // Stump base
      ctx.fillStyle = '#3b281c';
      ctx.fillRect(x - 3, y - 2, 6, 3);
      ctx.fillStyle = '#c49a6c';
      ctx.fillRect(x - 2, y - 2, 4, 1);
      // Young green sprout after 1+ day
      if (progress >= 0.33) {
        ctx.fillStyle = '#2d6a34';
        ctx.fillRect(x + 1, y - 5, 2, 3);
        ctx.fillStyle = '#6ec95a';
        ctx.fillRect(x, y - 6, 3, 2);
        if (progress >= 0.66) {
          ctx.fillStyle = '#8ae66e';
          ctx.fillRect(x + 2, y - 7, 2, 2);
        }
      }
    }
  }
}
