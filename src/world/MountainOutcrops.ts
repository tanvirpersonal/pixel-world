import type {
  ExtractionBlock,
  MountainDepthItem,
  MountainSeason,
  ResourceDeposit,
  ResourceRarity,
  ResourceType,
} from '../engines/mountain';

export interface MineOutcome {
  deposit: ResourceDeposit;
  gained: number;
  depleted: boolean;
  blockedReason: ExtractionBlock | null;
}

const MAX_HITS: Record<ResourceRarity, number> = {
  common: 2,
  uncommon: 3,
  rare: 4,
  epic: 5,
};

const HIT_YIELD: Record<ResourceType, number> = {
  stone: 1,
  coal: 1,
  iron: 1,
  gold: 1,
  snow_water: 2,
};

const BONUS_YIELD: Record<ResourceType, number> = {
  stone: 2,
  coal: 2,
  iron: 2,
  gold: 2,
  snow_water: 2,
};

/**
 * Tracks mineable mountain resource outcrops, hit progress, depletion, and pixel-art rendering.
 */
export class MountainOutcrops {
  private readonly hitsLeft = new Map<string, number>();
  private readonly depleted = new Set<string>();

  isDepleted(id: string): boolean {
    return this.depleted.has(id);
  }

  remainingHits(deposit: ResourceDeposit): number {
    if (this.depleted.has(deposit.id)) return 0;
    return this.hitsLeft.get(deposit.id) ?? MAX_HITS[deposit.rarity];
  }

  /** Find the nearest extractable, non-depleted outcrop in front of the player without mining it. */
  findNearestExtractable(
    deposits: readonly ResourceDeposit[],
    px: number,
    py: number,
    fx: number,
    fy: number,
    maxDist = 28,
  ): ResourceDeposit | null {
    let target: ResourceDeposit | undefined;
    let best = maxDist;
    for (const d of deposits) {
      if (this.depleted.has(d.id) || !d.extractable) continue;
      const dx = d.x - px;
      const dy = d.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist > best) continue;
      if (dist > 10 && dx * fx + dy * fy < -2) continue;
      best = dist;
      target = d;
    }
    return target ?? null;
  }

  /**
   * Attempt to mine the nearest resource outcrop in front of the player.
   * Returns null if no deposit is within range/cone.
   */
  mineNearest(
    deposits: readonly ResourceDeposit[],
    px: number,
    py: number,
    fx: number,
    fy: number,
    maxDist = 28,
  ): MineOutcome | null {
    let target: ResourceDeposit | undefined;
    let best = maxDist;
    for (const d of deposits) {
      if (this.depleted.has(d.id)) continue;
      const dx = d.x - px;
      const dy = d.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist > best) continue;
      // Allow immediate underfoot deposits (dist <= 10) or deposits in the facing hemisphere.
      if (dist > 10 && dx * fx + dy * fy < -2) continue;
      best = dist;
      target = d;
    }
    if (!target) return null;

    if (!target.extractable) {
      return {
        deposit: target,
        gained: 0,
        depleted: false,
        blockedReason: target.blockedReason,
      };
    }

    const left = this.remainingHits(target) - 1;
    if (left <= 0) {
      this.hitsLeft.delete(target.id);
      this.depleted.add(target.id);
      return {
        deposit: target,
        gained: HIT_YIELD[target.type] + BONUS_YIELD[target.type],
        depleted: true,
        blockedReason: null,
      };
    }

    this.hitsLeft.set(target.id, left);
    return {
      deposit: target,
      gained: HIT_YIELD[target.type],
      depleted: false,
      blockedReason: null,
    };
  }

  getDepthItems(
    ctx: CanvasRenderingContext2D,
    deposits: readonly ResourceDeposit[],
    season: MountainSeason,
    time = 0,
  ): MountainDepthItem[] {
    const items: MountainDepthItem[] = [];
    for (const d of deposits) {
      if (this.depleted.has(d.id)) continue;
      const maxHits = MAX_HITS[d.rarity];
      const left = this.hitsLeft.get(d.id) ?? maxHits;
      const damage = maxHits - left;
      items.push({
        y: d.y + 3,
        draw: () => drawOutcrop(ctx, d, season, damage, time),
      });
    }
    return items;
  }
}

function drawOutcrop(
  ctx: CanvasRenderingContext2D,
  d: ResourceDeposit,
  season: MountainSeason,
  damage: number,
  time: number,
): void {
  const x = Math.round(d.x);
  const y = Math.round(d.y);
  const px = (ox: number, oy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + ox, y + oy, w, h);
  };

  // Ground ambient shadow
  px(-6, 1, 12, 3, 'rgba(10, 14, 24, 0.28)');
  px(-5, 2, 10, 2, 'rgba(10, 14, 24, 0.20)');

  if (d.blockedReason === 'submerged') {
    // Rippling pool ring around submerged deposits
    px(-7, 0, 14, 2, 'rgba(128, 206, 248, 0.42)');
  }

  const shrink = damage > 0 ? 1 : 0;

  if (d.type === 'snow_water') {
    // Crystalline glacier/snow-water ice mound
    px(-5 + shrink, -5 + shrink, 10 - shrink * 2, 7 - shrink, '#457b9d');
    px(-4 + shrink, -7 + shrink, 8 - shrink * 2, 8 - shrink, '#7fd0f2');
    px(-3 + shrink, -6 + shrink, 6 - shrink * 2, 5 - shrink, '#c7f1ff');
    px(-2, -6 + shrink, 3, 2, '#ffffff');
    // Ice crystal spire
    px(1, -8 + shrink, 2, 3, '#a8e6ff');
    px(1, -8 + shrink, 1, 2, '#ffffff');
  } else {
    // Base faceted stone silhouette
    const rockOutline = d.type === 'coal' ? '#1b1d24' : '#262b36';
    const rockDark = d.type === 'coal' ? '#343944' : '#4a5160';
    const rockMid = d.type === 'coal' ? '#49505e' : '#6c7587';
    const rockLight = d.type === 'coal' ? '#636c7d' : '#96a0b2';

    px(-6 + shrink, -4 + shrink, 12 - shrink * 2, 6 - shrink, rockOutline);
    px(-5 + shrink, -6 + shrink, 10 - shrink * 2, 7 - shrink, rockOutline);
    px(-5 + shrink, -5 + shrink, 10 - shrink * 2, 5 - shrink, rockDark);
    px(-4 + shrink, -6 + shrink, 8 - shrink * 2, 4 - shrink, rockMid);
    px(-3 + shrink, -6 + shrink, 4, 2, rockLight);

    if (d.type === 'coal') {
      // Matte black carbon seams
      px(-3, -4, 3, 2, '#14161c');
      px(1, -3, 3, 2, '#14161c');
      px(-2, -4, 1, 1, '#586275');
    } else if (d.type === 'iron') {
      // Rust-ochre & specular steel veins
      px(-3, -4, 2, 2, '#b96439');
      px(-3, -4, 1, 1, '#e89d65');
      px(1, -5, 3, 2, '#b96439');
      px(2, -5, 1, 1, '#c5d6e8');
      px(0, -2, 2, 1, '#98aac0');
    } else if (d.type === 'gold') {
      // Gleaming gold ore nuggets with rhythmic glint
      px(-3, -5, 2, 2, '#d18e1f');
      px(-3, -5, 1, 1, '#ffe46b');
      px(1, -4, 3, 2, '#d18e1f');
      px(1, -4, 2, 1, '#ffe46b');
      px(-1, -2, 2, 1, '#ffea80');
      if (Math.sin(time * 4 + d.tx * 1.7 + d.ty) > 0.55) {
        px(2, -6, 1, 1, '#ffffff');
      }
    } else if (season === 'winter') {
      // Winter snow dusting on stone outcrops
      px(-3 + shrink, -6 + shrink, 5, 1, '#e8f3ff');
    }
  }

  if (damage > 0) {
    // Visible fracture lines from pickaxe hits
    px(-1, -4, 1, 3, '#171920');
    px(0, -3, 2, 1, '#171920');
  }

  if (d.blockedReason === 'too_steep') {
    // Small cliff anchor marker showing outcrop clings to steep rock
    px(-1, 1, 2, 2, '#c86c52');
  }
}
