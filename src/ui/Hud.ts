import type { Game } from '../game/Game';
import type { TimeSnapshot } from '../world/TimeCycle';
import type { WeatherKind, WeatherSnapshot } from '../world/WeatherSystem';
import { MAX_OXYGEN } from '../player/Swimming';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  oxygen: number;
  maxOxygen: number;
  underwater: boolean;
  day: number;
  phase: TimeSnapshot['phase'];
  phaseLabel: string;
  seasonLabel: string;
  wood: number;
  coins: number;
  minerals: number;
  weatherKind: WeatherKind;
  weatherIcon: string;
  weatherLabel: string;
  weatherSpeedPct: number;
  weatherVisPct: number;
  raidAlert: string | null;
}

/**
 * Game keeps its vitals private. The HUD only reads them, so it goes through one narrow, typed
 * view instead of widening Game's public API (Game.ts is large and shared with other work).
 */
interface GameInternals {
  player: { hp: number; maxHp: number; oxygen: number; waterMode: string };
  timeCycle: { snapshot(): TimeSnapshot };
  treeAnim: { seasonLabel: string };
  coins: number;
  wood: number;
  getActiveRaidAlert?(): string | null;
  getWeatherSnapshot?(): WeatherSnapshot;
}

export function readHud(game: Game): HudSnapshot {
  const g = game as unknown as GameInternals;
  const time = g.timeCycle.snapshot();
  const minerals = Object.values(game.getInventoryState().minerals).reduce((sum, n) => sum + n, 0);
  const wx = g.getWeatherSnapshot?.();
  return {
    hp: Math.ceil(g.player.hp),
    maxHp: g.player.maxHp,
    oxygen: Math.round(g.player.oxygen),
    maxOxygen: MAX_OXYGEN,
    underwater: g.player.waterMode === 'underwater',
    day: time.day,
    phase: time.phase,
    phaseLabel: time.phaseLabel,
    seasonLabel: g.treeAnim.seasonLabel,
    wood: g.wood,
    coins: g.coins,
    minerals,
    weatherKind: wx?.kind ?? 'clear',
    weatherIcon: wx?.icon ?? '☀',
    weatherLabel: wx?.label ?? 'Clear',
    weatherSpeedPct: Math.round((wx?.speedMult ?? 1) * 100),
    weatherVisPct: Math.round((wx?.visibility ?? 1) * 100),
    raidAlert: g.getActiveRaidAlert?.() ?? null,
  };
}

const PHASE_ICON: Record<TimeSnapshot['phase'], string> = { dawn: '🌅', day: '☀', dusk: '🌇', night: '🌙' };

/** Vitals, day clock and resource counters, refreshed a few times per second. */
export class Hud {
  private readonly root = document.createElement('aside');
  private readonly refs: Record<string, HTMLElement> = {};
  private timer: number | undefined;
  private lastSignature = '';

  constructor(private readonly game: Game) {
    this.root.id = 'hud';
    this.root.setAttribute('aria-label', 'Player vitals and resources');
    this.root.innerHTML = `
      <div class="hud-clock"><span class="hud-sun" data-ref="sun"></span><span data-ref="day"></span><span class="hud-phase" data-ref="phase"></span><span class="hud-season" data-ref="season"></span></div>
      <div class="hud-bar" data-ref="hpBar"><span class="hud-label">HP</span><div class="hud-track"><div class="hud-fill" data-ref="hpFill"></div></div><span class="hud-num" data-ref="hpNum"></span></div>
      <div class="hud-bar hud-o2" data-ref="o2Bar" hidden><span class="hud-label">O2</span><div class="hud-track"><div class="hud-fill" data-ref="o2Fill"></div></div><span class="hud-num" data-ref="o2Num"></span></div>
      <div class="hud-res"><span>🪵 <b data-ref="wood"></b></span><span>🪙 <b data-ref="coins"></b></span><span>⛏ <b data-ref="minerals"></b></span></div>
      <div class="hud-weather" data-ref="weather"></div>
      <div class="hud-raid" data-ref="raidAlert" hidden></div>`;
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-ref]')) this.refs[el.dataset.ref!] = el;
    document.body.appendChild(this.root);
    this.refresh();
    this.timer = window.setInterval(() => this.refresh(), 125);
  }

  refresh(): void {
    if (!document.body.classList.contains('in-game')) return;
    const s = readHud(this.game);
    const signature = JSON.stringify(s);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;

    const { refs } = this;
    refs.sun.textContent = PHASE_ICON[s.phase];
    refs.day.textContent = `Day ${s.day}`;
    refs.phase.textContent = s.phaseLabel;
    refs.season.textContent = s.seasonLabel;

    const hpRatio = s.maxHp > 0 ? Math.max(0, Math.min(1, s.hp / s.maxHp)) : 0;
    refs.hpFill.style.width = `${Math.round(hpRatio * 100)}%`;
    refs.hpNum.textContent = String(s.hp);
    refs.hpBar.classList.toggle('low', hpRatio <= 0.3);

    // The oxygen bar only appears while there is something to watch.
    const o2Ratio = Math.max(0, Math.min(1, s.oxygen / s.maxOxygen));
    refs.o2Bar.hidden = !(s.underwater || o2Ratio < 1);
    refs.o2Fill.style.width = `${Math.round(o2Ratio * 100)}%`;
    refs.o2Num.textContent = String(s.oxygen);
    refs.o2Bar.classList.toggle('low', o2Ratio <= 0.25);

    refs.wood.textContent = String(s.wood);
    refs.coins.textContent = String(s.coins);
    refs.minerals.textContent = String(s.minerals);

    const isSnow = s.weatherKind === 'snow' || s.weatherKind === 'blizzard';
    const isRain = s.weatherKind === 'rain' || s.weatherKind === 'storm';
    refs.weather.classList.toggle('is-snow', isSnow);
    refs.weather.classList.toggle('is-rain', isRain);
    refs.weather.textContent = s.weatherKind === 'clear'
      ? `${s.weatherIcon} ${s.weatherLabel}`
      : `${s.weatherIcon} ${s.weatherLabel} · ${s.weatherSpeedPct}% spd · ${s.weatherVisPct}% vis`;

    refs.raidAlert.hidden = !s.raidAlert;
    refs.raidAlert.textContent = s.raidAlert ? `⚔ ${s.raidAlert}` : '';
  }

  dispose(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.root.remove();
  }
}
