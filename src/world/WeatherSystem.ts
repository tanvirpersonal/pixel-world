import type { Biome, Season } from '../../pixel-trees/src/index.js';
import { MountainZone } from '../engines/mountain';
import { Terrain } from './Terrain';
import { hash2 } from './WorldGenerator';

export type WeatherKind = 'clear' | 'rain' | 'storm' | 'snow' | 'blizzard';
export type WeatherRegime = 'clear' | 'light' | 'heavy';

export interface WeatherContext {
  terrain: Terrain;
  forestBiome: Biome;
  season: Season;
  mountainZone: MountainZone;
  sheltered?: boolean;
  nearWarmth?: boolean;
}

export interface WeatherSnapshot {
  kind: WeatherKind;
  regime: WeatherRegime;
  intensity: number;
  windX: number;
  windY: number;
  speedMult: number;
  visibility: number;
  label: string;
  icon: string;
}

export interface SavedWeatherState {
  regime: WeatherRegime;
  timeRemaining: number;
  intensity: number;
  cycleCount?: number;
}

export interface WeatherRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WeatherDrop {
  x: number;
  y: number;
  speedJitter: number;
  phase: number;
  size: 1 | 2;
  layer: number; // 0 = far, 1 = near
}

interface RainSplash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface WeatherSpec {
  kind: WeatherKind;
  targetIntensity: number;
  speedMult: number;
  visibility: number;
}

const MAX_DROPS = 220;
const MAX_SPLASHES = 48;

const WEATHER_META: Record<WeatherKind, { label: string; icon: string }> = {
  clear: { label: 'Clear', icon: '☀' },
  rain: { label: 'Rain', icon: '🌧' },
  storm: { label: 'Storm', icon: '⛈' },
  snow: { label: 'Snow', icon: '🌨' },
  blizzard: { label: 'Blizzard', icon: '❄' },
};

/** Determines whether the current biome + season precipitates as snow instead of rain. */
export function biomePrefersSnow(ctx: WeatherContext): boolean {
  if (ctx.mountainZone === MountainZone.SnowMountain || ctx.mountainZone === MountainZone.Summit) {
    return true;
  }
  if (ctx.terrain === Terrain.Forest && ctx.forestBiome === 'tropical') {
    return false;
  }
  if (ctx.season === 'winter') {
    return true;
  }
  if (ctx.mountainZone === MountainZone.RockyHighlands && (ctx.season === 'autumn' || ctx.season === 'spring')) {
    return true;
  }
  if (ctx.terrain === Terrain.Forest && ctx.forestBiome === 'conifer' && ctx.season === 'autumn') {
    return true;
  }
  return false;
}

/** Resolves the active local weather specification from the world weather regime + player's current biome. */
export function resolveWeatherSpec(regime: WeatherRegime, ctx: WeatherContext): WeatherSpec {
  if (ctx.sheltered) {
    return { kind: 'clear', targetIntensity: 0, speedMult: 1, visibility: 1 };
  }

  const snowy = biomePrefersSnow(ctx);
  const isTropical = ctx.terrain === Terrain.Forest && ctx.forestBiome === 'tropical';
  const isRiverside = ctx.terrain === Terrain.Forest && ctx.forestBiome === 'riverside';
  const isSand = ctx.terrain === Terrain.Sand;
  const isSummit = ctx.mountainZone === MountainZone.Summit;

  if (regime === 'clear') {
    // High alpine summits still experience occasional crisp light flurries.
    if (isSummit) {
      return { kind: 'snow', targetIntensity: 0.34, speedMult: 0.92, visibility: 0.88 };
    }
    return { kind: 'clear', targetIntensity: 0, speedMult: 1, visibility: 1 };
  }

  if (regime === 'light') {
    if (snowy) {
      return {
        kind: 'snow',
        targetIntensity: isSummit ? 0.72 : 0.58,
        speedMult: isSummit ? 0.82 : 0.86,
        visibility: isSummit ? 0.74 : 0.80,
      };
    }
    const rainIntensity = isTropical || isRiverside ? 0.7 : isSand ? 0.42 : 0.56;
    return {
      kind: 'rain',
      targetIntensity: rainIntensity,
      speedMult: isSand ? 0.93 : 0.90,
      visibility: isSand ? 0.89 : 0.84,
    };
  }

  // regime === 'heavy'
  if (snowy) {
    return {
      kind: 'blizzard',
      targetIntensity: 1.0,
      speedMult: 0.68,
      visibility: 0.52,
    };
  }

  if (isSand) {
    // Coastal dunes get brisk squalls rather than full muddy slowdowns.
    return {
      kind: 'storm',
      targetIntensity: 0.82,
      speedMult: 0.84,
      visibility: 0.68,
    };
  }

  return {
    kind: 'storm',
    targetIntensity: 1.0,
    speedMult: 0.78,
    visibility: 0.62,
  };
}

export class WeatherSystem {
  private regime: WeatherRegime = 'clear';
  private cycleCount = 0;
  private timeRemaining = 22;
  private intensity = 0;
  private currentKind: WeatherKind = 'clear';
  private activeKind: WeatherKind = 'clear'; // Last non-clear kind for particle fade-out
  private currentSpeedMult = 1;
  private currentVisibility = 1;
  private windX = 0.35;
  private windY = 1;
  private clock = 0;
  private flashAlpha = 0;
  private nextLightning = 10;

  private readonly drops: WeatherDrop[] = [];
  private readonly splashes: RainSplash[] = [];
  private dropsInitialized = false;

  constructor(private readonly seed: number, saved?: SavedWeatherState) {
    if (saved) {
      this.regime = saved.regime;
      this.timeRemaining = Math.max(1, saved.timeRemaining);
      this.intensity = Math.max(0, Math.min(1, saved.intensity));
      this.cycleCount = saved.cycleCount ?? 0;
    } else {
      // Deterministic initial clear window (18-26s) so players start with clear visibility then experience weather naturally.
      this.timeRemaining = 18 + hash2(0, 11, this.seed) * 8;
    }
    this.syncWindFromCycle();
  }

  private syncWindFromCycle(): void {
    const dirRoll = hash2(this.cycleCount, 29, this.seed);
    this.windX = (dirRoll < 0.5 ? -1 : 1) * (0.28 + hash2(this.cycleCount, 31, this.seed) * 0.55);
    this.windY = 1;
  }

  private rollNextRegime(): void {
    this.cycleCount++;
    const r = hash2(this.cycleCount, 17, this.seed);
    if (this.regime === 'clear') {
      this.regime = r < 0.68 ? 'light' : 'heavy';
    } else if (this.regime === 'light') {
      this.regime = r < 0.45 ? 'clear' : 'heavy';
    } else {
      this.regime = r < 0.55 ? 'light' : 'clear';
    }
    const durRoll = hash2(this.cycleCount, 23, this.seed);
    if (this.regime === 'clear') {
      this.timeRemaining = 32 + durRoll * 24;
    } else if (this.regime === 'light') {
      this.timeRemaining = 26 + durRoll * 18;
    } else {
      this.timeRemaining = 20 + durRoll * 14;
    }
    this.syncWindFromCycle();
  }

  /** Force a specific weather regime (useful for tests or scripted events). */
  setRegime(regime: WeatherRegime, durationSeconds = 36): void {
    this.regime = regime;
    this.timeRemaining = Math.max(1, durationSeconds);
  }

  /** Advance weather clock instantaneously (e.g. when sleeping until dawn). */
  skipSeconds(seconds: number): void {
    let rem = Math.max(0, seconds);
    while (rem > 0) {
      if (rem >= this.timeRemaining) {
        rem -= this.timeRemaining;
        this.rollNextRegime();
      } else {
        this.timeRemaining -= rem;
        rem = 0;
      }
    }
    // Reset smoothly on wake-up
    this.intensity = this.regime === 'clear' ? 0 : this.regime === 'light' ? 0.55 : 0.95;
    this.splashes.length = 0;
  }

  serialize(): SavedWeatherState {
    return {
      regime: this.regime,
      timeRemaining: this.timeRemaining,
      intensity: this.intensity,
      cycleCount: this.cycleCount,
    };
  }

  snapshot(): WeatherSnapshot {
    const meta = WEATHER_META[this.currentKind];
    return {
      kind: this.currentKind,
      regime: this.regime,
      intensity: this.intensity,
      windX: this.windX,
      windY: this.windY,
      speedMult: this.currentSpeedMult,
      visibility: this.currentVisibility,
      label: meta.label,
      icon: meta.icon,
    };
  }

  private ensureDrops(view: WeatherRect): void {
    if (this.dropsInitialized) return;
    this.dropsInitialized = true;
    for (let i = 0; i < MAX_DROPS; i++) {
      this.drops.push({
        x: view.x + hash2(i, 1, this.seed) * Math.max(1, view.width),
        y: view.y + hash2(i, 2, this.seed) * Math.max(1, view.height),
        speedJitter: 0.8 + hash2(i, 3, this.seed) * 0.45,
        phase: hash2(i, 4, this.seed) * Math.PI * 2,
        size: hash2(i, 5, this.seed) > 0.68 ? 2 : 1,
        layer: i % 2,
      });
    }
  }

  update(dt: number, ctx: WeatherContext, view?: WeatherRect): WeatherSnapshot {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.clock += clampedDt;

    this.timeRemaining -= clampedDt;
    if (this.timeRemaining <= 0) {
      this.rollNextRegime();
    }

    const spec = resolveWeatherSpec(this.regime, ctx);
    this.currentKind = spec.kind;
    if (spec.kind !== 'clear') {
      this.activeKind = spec.kind;
    }

    const rampRate = spec.targetIntensity > this.intensity ? 0.32 : 0.42;
    this.intensity += (spec.targetIntensity - this.intensity) * Math.min(1, clampedDt * (rampRate * 4));
    if (Math.abs(spec.targetIntensity - this.intensity) < 0.004) {
      this.intensity = spec.targetIntensity;
    }

    const lerpRate = Math.min(1, clampedDt * 1.4);
    this.currentSpeedMult += (spec.speedMult - this.currentSpeedMult) * lerpRate;
    this.currentVisibility += (spec.visibility - this.currentVisibility) * lerpRate;

    // Subtle lightning flicker during storms
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - clampedDt * 2.4);
    }
    if (this.currentKind === 'storm' && this.intensity > 0.65 && !ctx.sheltered) {
      this.nextLightning -= clampedDt;
      if (this.nextLightning <= 0) {
        this.flashAlpha = 0.24;
        this.nextLightning = 8 + hash2(Math.floor(this.clock * 10), 43, this.seed) * 9;
      }
    }

    if (!view || view.width <= 0 || view.height <= 0) {
      return this.snapshot();
    }

    if (ctx.sheltered || this.intensity <= 0.015) {
      this.splashes.length = 0;
      return this.snapshot();
    }

    this.ensureDrops(view);

    const activeCount = Math.min(MAX_DROPS, Math.max(12, Math.round(MAX_DROPS * this.intensity)));
    const precipitation = this.currentKind === 'clear' ? this.activeKind : this.currentKind;
    const isSnow = precipitation === 'snow' || precipitation === 'blizzard';
    const isSevere = precipitation === 'storm' || precipitation === 'blizzard';

    const pad = 16;
    const minX = view.x - pad;
    const maxX = view.x + view.width + pad;
    const minY = view.y - pad;
    const maxY = view.y + view.height + pad;
    const spanX = maxX - minX;
    const spanY = maxY - minY;

    const gustX = this.windX * (1 + 0.28 * Math.sin(this.clock * 0.9));

    for (let i = 0; i < activeCount; i++) {
      const d = this.drops[i];
      if (isSnow) {
        const baseVy = isSevere ? 62 : 28;
        const baseVx = gustX * (isSevere ? 78 : 22) + Math.sin(this.clock * 2.4 + d.phase) * (isSevere ? 18 : 11);
        d.x += baseVx * d.speedJitter * clampedDt;
        d.y += baseVy * d.speedJitter * (0.85 + d.layer * 0.25) * clampedDt;
      } else {
        const baseVy = isSevere ? 245 : 175;
        const baseVx = gustX * (isSevere ? 76 : 36);
        d.x += baseVx * d.speedJitter * clampedDt;
        d.y += baseVy * d.speedJitter * (0.9 + d.layer * 0.2) * clampedDt;

        // Spawn occasional ground splashes when raindrops wrap past bottom of view or randomly in bounds
        if (d.y >= maxY && this.splashes.length < MAX_SPLASHES && (i % 3 === 0)) {
          this.splashes.push({
            x: view.x + hash2(i, Math.floor(this.clock * 60), this.seed + 5) * view.width,
            y: view.y + hash2(i, Math.floor(this.clock * 60) + 1, this.seed + 7) * view.height,
            life: 0,
            maxLife: isSevere ? 0.24 : 0.20,
          });
        }
      }

      if (d.x < minX) d.x += spanX;
      else if (d.x >= maxX) d.x -= spanX;
      if (d.y < minY) d.y += spanY;
      else if (d.y >= maxY) d.y -= spanY;
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      this.splashes[i].life += clampedDt;
      if (this.splashes[i].life >= this.splashes[i].maxLife) {
        this.splashes.splice(i, 1);
      }
    }

    return this.snapshot();
  }

  /** Draws rain streaks, splashes, or fluttering snow particles in world coordinates. */
  drawParticles(ctx: CanvasRenderingContext2D, view: WeatherRect): void {
    if (this.intensity <= 0.015) return;
    this.ensureDrops(view);

    const activeCount = Math.min(MAX_DROPS, Math.max(12, Math.round(MAX_DROPS * this.intensity)));
    const precipitation = this.currentKind === 'clear' ? this.activeKind : this.currentKind;
    const isSnow = precipitation === 'snow' || precipitation === 'blizzard';
    const isSevere = precipitation === 'storm' || precipitation === 'blizzard';
    const alphaScale = Math.min(1, this.intensity * 1.15);

    ctx.save();
    if (isSnow) {
      for (let i = 0; i < activeCount; i++) {
        const d = this.drops[i];
        if (d.x < view.x - 4 || d.x > view.x + view.width + 4 || d.y < view.y - 4 || d.y > view.y + view.height + 4) {
          continue;
        }
        ctx.globalAlpha = (d.layer === 1 ? 0.92 : 0.62) * alphaScale;
        ctx.fillStyle = d.layer === 1 ? '#f8fcff' : '#cfe5f8';
        ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
      }
    } else {
      const len = isSevere ? 6 : 4;
      const slant = Math.round(this.windX * (isSevere ? 3 : 2));
      for (let i = 0; i < activeCount; i++) {
        const d = this.drops[i];
        if (d.x < view.x - 6 || d.x > view.x + view.width + 6 || d.y < view.y - 8 || d.y > view.y + view.height + 8) {
          continue;
        }
        ctx.globalAlpha = (d.layer === 1 ? 0.65 : 0.42) * alphaScale;
        ctx.fillStyle = d.layer === 1 ? '#cbe9ff' : '#8ac5f0';
        const px = Math.round(d.x);
        const py = Math.round(d.y);
        // Step 1px pixel segments for crisp angled pixel-art rain
        const half = Math.floor(len / 2);
        ctx.fillRect(px, py, 1, half);
        ctx.fillRect(px + (slant > 0 ? 1 : slant < 0 ? -1 : 0), py + half, 1, len - half);
      }

      for (const s of this.splashes) {
        const t = s.life / s.maxLife;
        ctx.globalAlpha = (1 - t) * 0.52 * alphaScale;
        ctx.fillStyle = '#d9f0ff';
        const sx = Math.round(s.x);
        const sy = Math.round(s.y);
        const spread = t > 0.5 ? 2 : 1;
        ctx.fillRect(sx - spread, sy, 1, 1);
        ctx.fillRect(sx + spread, sy, 1, 1);
      }
    }
    ctx.restore();
  }

  /**
   * Draws atmospheric weather haze and reduced-visibility perimeter fog in screen coordinates,
   * preserving a clear sight pocket centered on the player.
   */
  drawVisibility(
    ctx: CanvasRenderingContext2D,
    canvasWidth: number,
    canvasHeight: number,
    focusScreenX: number,
    focusScreenY: number,
  ): void {
    const fogStrength = Math.max(0, Math.min(0.68, (1 - this.currentVisibility) * 1.18));
    if (fogStrength <= 0.01 && this.flashAlpha <= 0.01) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const precipitation = this.currentKind === 'clear' ? this.activeKind : this.currentKind;
    const isSnow = precipitation === 'snow' || precipitation === 'blizzard';

    if (fogStrength > 0.01) {
      // Overall atmospheric tint
      const veilAlpha = (fogStrength * 0.36).toFixed(3);
      ctx.fillStyle = isSnow ? `rgba(210, 228, 248, ${veilAlpha})` : `rgba(14, 24, 42, ${veilAlpha})`;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // Radial reduced-visibility fog tightening around the player during storms & blizzards
      const minDim = Math.min(canvasWidth, canvasHeight);
      const innerR = Math.max(48, minDim * (0.13 + 0.17 * this.currentVisibility));
      const outerR = Math.max(innerR + 40, minDim * (0.42 + 0.38 * this.currentVisibility));
      if (typeof ctx.createRadialGradient === 'function') {
        const grad = ctx.createRadialGradient(focusScreenX, focusScreenY, innerR, focusScreenX, focusScreenY, outerR);
        const edgeAlpha = Math.min(0.62, fogStrength * 0.92).toFixed(3);
        const midAlpha = Math.min(0.32, fogStrength * 0.42).toFixed(3);
        if (isSnow) {
          grad.addColorStop(0, 'rgba(220, 236, 252, 0)');
          grad.addColorStop(0.55, `rgba(216, 232, 248, ${midAlpha})`);
          grad.addColorStop(1, `rgba(226, 238, 252, ${edgeAlpha})`);
        } else {
          grad.addColorStop(0, 'rgba(10, 18, 34, 0)');
          grad.addColorStop(0.55, `rgba(12, 22, 40, ${midAlpha})`);
          grad.addColorStop(1, `rgba(10, 18, 34, ${edgeAlpha})`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }
    }

    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(226, 242, 255, ${this.flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    ctx.restore();
  }
}
