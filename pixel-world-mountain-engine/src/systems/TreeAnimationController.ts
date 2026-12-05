import {
  SEASONS,
  TREE_ANIMATION_TYPES,
  type Season,
  type TreeAnimationType,
  type TreeInstance,
  type TreeInteraction,
} from '../../pixel-trees/src/index.js';

export const ANIMATION_TYPE_LABELS: Record<TreeAnimationType, string> = {
  species: 'Species',
  breeze: 'Breeze',
  gust: 'Gusts',
  storm: 'Storm',
  ripple: 'Ripple',
  classic: 'Classic',
  still: 'Still',
};

export const SEASON_LABELS: Record<Season, string> = {
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};

const TARGET_WIND_BY_TYPE: Record<TreeAnimationType, number> = {
  species: 0.88,
  breeze: 0.65,
  gust: 0.96,
  storm: 1.0,
  ripple: 0.9,
  classic: 0.85,
  still: 0,
};

const TRANSITION_DURATION_SEC = 0.6;

interface WobbleState {
  vx: number;
  vy: number;
  x: number;
  y: number;
  cooldown: number;
}

export interface FellingTree {
  tree: TreeInstance;
  elapsed: number;
  duration: number;
  dir: number;
}

export class TreeAnimationController {
  private animationType: TreeAnimationType = 'species';
  private previousAnimationType: TreeAnimationType = 'species';
  private animationBlend = 1;
  private season: Season = 'summer';
  private windTime = 0;
  private windStrength = TARGET_WIND_BY_TYPE.species;
  private windAngle = 0.28;

  private readonly wobbles = new Map<string, WobbleState>();
  private readonly felling: FellingTree[] = [];
  private readonly interactions = new Map<string, TreeInteraction>();

  get type(): TreeAnimationType {
    return this.animationType;
  }

  get previousType(): TreeAnimationType {
    return this.previousAnimationType;
  }

  get blend(): number {
    return this.animationBlend;
  }

  get currentSeason(): Season {
    return this.season;
  }

  get time(): number {
    return this.windTime;
  }

  get strength(): number {
    return this.windStrength;
  }

  get angle(): number {
    return this.windAngle;
  }

  get typeLabel(): string {
    return ANIMATION_TYPE_LABELS[this.animationType];
  }

  get seasonLabel(): string {
    return SEASON_LABELS[this.season];
  }

  /** Switch to a specific animation type with a smooth morph transition. */
  setAnimationType(next: TreeAnimationType): void {
    if (next === this.animationType) return;
    this.previousAnimationType = this.animationType;
    this.animationType = next;
    this.animationBlend = 0;
  }

  /** Cycle to the next animation type in TREE_ANIMATION_TYPES. */
  cycleAnimationType(): TreeAnimationType {
    const idx = TREE_ANIMATION_TYPES.indexOf(this.animationType);
    const next = TREE_ANIMATION_TYPES[(idx + 1) % TREE_ANIMATION_TYPES.length];
    this.setAnimationType(next);
    return next;
  }

  setSeason(next: Season): void {
    this.season = next;
  }

  cycleSeason(): Season {
    const idx = SEASONS.indexOf(this.season);
    const next = SEASONS[(idx + 1) % SEASONS.length];
    this.season = next;
    return next;
  }

  /** Apply a spring-damped rustle impulse when the player brushes past a tree. */
  brushTree(treeId: string, dirX: number, intensity = 1): boolean {
    const existing = this.wobbles.get(treeId);
    if (existing && existing.cooldown > 0) return false;
    const impulse = (dirX === 0 ? 1 : Math.sign(dirX)) * 18 * Math.max(0.4, Math.min(1.6, intensity));
    if (existing) {
      existing.vx += impulse;
      existing.vy -= 5;
      existing.cooldown = 0.28;
    } else {
      this.wobbles.set(treeId, { vx: impulse, vy: -5, x: 0, y: 0, cooldown: 0.28 });
    }
    return true;
  }

  /** Start a brief shake + topple animation for a newly harvested tree. */
  startFelling(tree: TreeInstance, awayDirX: number): void {
    const dir = awayDirX === 0 ? 1 : Math.sign(awayDirX);
    this.felling.push({ tree, elapsed: 0, duration: 0.55, dir });
    this.wobbles.delete(tree.id);
  }

  update(dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.windTime += clampedDt;
    this.windAngle = 0.28 + Math.sin(this.windTime * 0.11) * 0.22;

    if (this.animationBlend < 1) {
      this.animationBlend = Math.min(1, this.animationBlend + clampedDt / TRANSITION_DURATION_SEC);
      if (this.animationBlend >= 1) this.previousAnimationType = this.animationType;
    }

    const baseTarget = TARGET_WIND_BY_TYPE[this.animationType];
    const breathe = this.animationType === 'still' ? 0 : Math.sin(this.windTime * 0.37) * 0.08;
    const targetWind = Math.max(0, Math.min(1, baseTarget + breathe));
    this.windStrength += (targetWind - this.windStrength) * Math.min(1, clampedDt * 4);

    this.interactions.clear();

    // Update spring-damped brush wobbles.
    const stiffness = 135;
    const damping = 9.5;
    for (const [id, state] of this.wobbles) {
      state.cooldown = Math.max(0, state.cooldown - clampedDt);
      const ax = -stiffness * state.x - damping * state.vx;
      const ay = -stiffness * state.y - damping * state.vy;
      state.vx += ax * clampedDt;
      state.vy += ay * clampedDt;
      state.x += state.vx * clampedDt;
      state.y += state.vy * clampedDt;

      if (Math.abs(state.x) < 0.03 && Math.abs(state.vx) < 0.15 && Math.abs(state.y) < 0.03 && state.cooldown <= 0) {
        this.wobbles.delete(id);
      } else {
        this.interactions.set(id, { shakeX: state.x, shakeY: state.y });
      }
    }

    // Advance felling animations.
    for (let i = this.felling.length - 1; i >= 0; i--) {
      const item = this.felling[i];
      item.elapsed += clampedDt;
      const p = item.elapsed / item.duration;
      if (p >= 1) {
        this.felling.splice(i, 1);
        continue;
      }
      // First 20% = snappy chop shudder, remaining 80% = accelerating timber topple & fade.
      let shakeX = 0;
      let fallAngle = 0;
      let alpha = 1;
      if (p < 0.22) {
        const hitP = p / 0.22;
        shakeX = Math.sin(hitP * Math.PI * 5) * (1 - hitP) * 3.2;
      } else {
        const fallP = (p - 0.22) / 0.78;
        fallAngle = item.dir * fallP * fallP * 1.15;
        alpha = fallP > 0.55 ? Math.max(0, 1 - (fallP - 0.55) / 0.45) : 1;
      }
      this.interactions.set(item.tree.id, { shakeX, fallAngle, alpha });
    }
  }

  getFellingTrees(): TreeInstance[] {
    return this.felling.map((f) => f.tree);
  }

  getInteractions(): Map<string, TreeInteraction> {
    return this.interactions;
  }
}
