import type { ResourceType } from '../engines/mountain';
import {
  sampleWindField,
  type Season,
  type Species,
  type TreeAnimationType,
  type TreeInstance,
} from '../../pixel-trees/src/index.js';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: 1 | 2;
  flutterPhase: number;
}

const MAX_PARTICLES = 140;

const MINERAL_COLORS: Record<ResourceType, readonly string[]> = {
  stone: ['#8d949e', '#b5bac2', '#5f6570'],
  coal: ['#262930', '#444954', '#717885'],
  iron: ['#c97b4c', '#e6a56e', '#7e8999'],
  gold: ['#ffd447', '#fff29c', '#d69728'],
  snow_water: ['#b9efff', '#ffffff', '#6bc3eb'],
};

const SEASON_COLORS: Record<Season, Partial<Record<Species, string[]>> & { default: string[] }> = {
  spring: {
    cherry: ['#f4a6c0', '#fbd4e3', '#e77ea4'],
    apple: ['#fff7f0', '#f7dce0', '#8dc463'],
    birch: ['#b7df73', '#96ca55'],
    willow: ['#a8d670', '#87ba52'],
    palm: ['#9ed45c', '#d5e078'],
    default: ['#9fd164', '#c5e282'],
  },
  summer: {
    cherry: ['#65a84b', '#87c463'],
    apple: ['#69a949', '#df4e45'],
    maple: ['#5fa248', '#83bd5e'],
    palm: ['#d9c96c', '#98c756'],
    pine: ['#4d7c45', '#6b9453'],
    default: ['#72b14f', '#9bc967', '#c6d978'],
  },
  autumn: {
    maple: ['#d94532', '#e87a30', '#f2aa3c'],
    oak: ['#d19e3c', '#a96b34', '#e3c05b'],
    birch: ['#e7c84b', '#f2dd72'],
    cherry: ['#d86e48', '#e5a349'],
    apple: ['#d9483b', '#ce933e'],
    willow: ['#ceb54c', '#a48e39'],
    palm: ['#c9a959', '#99a853'],
    default: ['#d98c3b', '#e6bd53'],
  },
  winter: {
    default: ['#eef6ff', '#d6e7f7', '#ffffff'],
  },
};

function pickColor(species: Species, season: Season, seed: number): string {
  const palette = SEASON_COLORS[season];
  const choices = palette[species] ?? palette.default;
  return choices[Math.abs(Math.floor(seed)) % choices.length];
}

export class TreeParticles {
  private readonly particles: Particle[] = [];
  private spawnAccum = 0;

  clear(): void {
    this.particles.length = 0;
  }

  /** Emit a burst of leaves/petals/snow from a tree (on brush or chop). */
  burst(tree: TreeInstance, season: Season, count: number, spread = 12): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.8;
      const speed = 10 + Math.random() * 24;
      this.particles.push({
        x: tree.x + (Math.random() - 0.5) * spread,
        y: tree.y - 22 - Math.random() * 22,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.45 - 8,
        life: 0,
        maxLife: 0.9 + Math.random() * 1.1,
        color: pickColor(tree.species, season, i + Number(tree.seed || 0)),
        size: Math.random() > 0.45 ? 2 : 1,
        flutterPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  /** Emit mineral chips, ice shards, or celebration sparks at a world position. */
  burstMineral(x: number, y: number, kind: ResourceType, count: number): void {
    const colors = MINERAL_COLORS[kind];
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const speed = 14 + Math.random() * 28;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y - 4 + (Math.random() - 0.5) * 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.5 - 16,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.45,
        color: colors[i % colors.length],
        size: i % 3 === 0 ? 2 : 1,
        flutterPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  update(
    trees: TreeInstance[],
    season: Season,
    animationType: TreeAnimationType,
    windTime: number,
    windStrength: number,
    windAngle: number,
    dt: number,
  ): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    // Spawn ambient leaves/petals/snow proportionally to wind energy & season.
    if (trees.length > 0 && animationType !== 'still') {
      const seasonRate = season === 'autumn' ? 2.2 : season === 'spring' ? 1.65 : season === 'winter' ? 2.4 : 1.0;
      const typeRate = animationType === 'storm' ? 3.2 : animationType === 'gust' ? 1.8 : 1.0;
      this.spawnAccum += clampedDt * Math.min(18, trees.length * 0.35) * seasonRate * typeRate * (0.25 + windStrength);

      while (this.spawnAccum >= 1) {
        this.spawnAccum -= 1;
        if (this.particles.length >= MAX_PARTICLES) break;
        const tree = trees[Math.floor(Math.random() * trees.length)];
        const isSnow = season === 'winter';
        const wind = sampleWindField(tree.x, tree.y, windTime, windStrength, windAngle);
        this.particles.push({
          x: tree.x + (Math.random() - 0.5) * 26,
          y: tree.y - (isSnow ? 48 : 26) - Math.random() * 26,
          vx: wind.dirX * (8 + wind.force * 16),
          vy: isSnow ? 14 + Math.random() * 10 : 5 + Math.random() * 8,
          life: 0,
          maxLife: 1.8 + Math.random() * 2.0,
          color: pickColor(tree.species, season, this.particles.length + windTime * 7),
          size: isSnow || Math.random() > 0.6 ? 1 : 2,
          flutterPhase: Math.random() * Math.PI * 2,
        });
      }
    }

    // Integrate particle trajectories with wind field & flutter.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const wind = sampleWindField(p.x, p.y, windTime, windStrength, windAngle);
      const flutter = Math.sin(windTime * 4.5 + p.flutterPhase) * 10;
      const targetVx = wind.dirX * (10 + wind.force * 28) + flutter;
      p.vx += (targetVx - p.vx) * Math.min(1, clampedDt * 2.5);
      p.vy += (9 - p.vy) * Math.min(1, clampedDt * 1.4);
      p.x += p.vx * clampedDt;
      p.y += (p.vy + Math.cos(windTime * 3.8 + p.flutterPhase) * 3.5) * clampedDt;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const fade = t < 0.15 ? t / 0.15 : t > 0.75 ? Math.max(0, (1 - t) / 0.25) : 1;
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * fade;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, 1);
      ctx.globalAlpha = prevAlpha;
    }
  }
}
