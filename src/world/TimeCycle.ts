export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface TimeSnapshot {
  day: number;
  /** Normalized progress within the current day [0, 1). 0 = dawn, 0.35 = noon, 0.65 = dusk, 0.8 = midnight */
  progress: number;
  phase: DayPhase;
  phaseLabel: string;
  /** Darkness tint alpha [0, 0.56] */
  darknessAlpha: number;
  /** Ambient RGB overlay color */
  overlayColor: string;
  /** [0, 1] strength of fireflies and warm lantern glow */
  nightFactor: number;
}

const DAY_LENGTH_SECONDS = 240; // 4 minutes per full in-game day

/** Latest day progress, for systems that only need to know the hour (wildlife sleep). */
export const worldClock = { progress: 0.16 };

export class TimeCycle {
  private elapsedSeconds: number;

  constructor(initialNormalizedTime = 0.16) {
    // Start in bright morning light by default
    this.elapsedSeconds = Math.max(0, initialNormalizedTime) * DAY_LENGTH_SECONDS;
  }

  update(dt: number): void {
    const clamped = Math.min(0.1, Math.max(0, dt));
    this.elapsedSeconds += clamped;
  }

  advanceToDawn(): void {
    const currentDay = Math.floor(this.elapsedSeconds / DAY_LENGTH_SECONDS);
    this.elapsedSeconds = (currentDay + 1.08) * DAY_LENGTH_SECONDS;
  }

  getElapsedSeconds(): number {
    return this.elapsedSeconds;
  }

  setElapsedSeconds(seconds: number): void {
    this.elapsedSeconds = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  }

  snapshot(): TimeSnapshot {
    const totalDays = this.elapsedSeconds / DAY_LENGTH_SECONDS;
    const day = Math.floor(totalDays) + 1;
    const p = totalDays - Math.floor(totalDays);

    let phase: DayPhase;
    let phaseLabel: string;
    let darknessAlpha = 0;
    let overlayColor = '14, 22, 48';
    let nightFactor = 0;

    if (p < 0.12) {
      // Dawn: warm rose/gold fading into daylight
      phase = 'dawn';
      phaseLabel = 'Dawn';
      const t = 1 - p / 0.12;
      darknessAlpha = t * 0.24;
      overlayColor = '64, 42, 68';
      nightFactor = t * 0.55;
    } else if (p < 0.58) {
      // Crisp bright daytime
      phase = 'day';
      phaseLabel = p < 0.32 ? 'Morning' : 'Afternoon';
      darknessAlpha = 0;
      overlayColor = '14, 22, 48';
      nightFactor = 0;
    } else if (p < 0.72) {
      // Sunset / golden dusk
      phase = 'dusk';
      phaseLabel = 'Sunset';
      const t = (p - 0.58) / 0.14;
      darknessAlpha = t * 0.32;
      overlayColor = t < 0.55 ? '92, 44, 38' : '32, 28, 62';
      nightFactor = t * 0.85;
    } else {
      // Starlit night
      phase = 'night';
      phaseLabel = 'Night';
      const mid = (p - 0.72) / 0.28;
      const bell = Math.sin(mid * Math.PI);
      darknessAlpha = 0.32 + bell * 0.22;
      overlayColor = '10, 16, 40';
      nightFactor = 0.85 + bell * 0.15;
    }

    worldClock.progress = p;
    return {
      day,
      progress: p,
      phase,
      phaseLabel,
      darknessAlpha,
      overlayColor,
      nightFactor,
    };
  }
}
