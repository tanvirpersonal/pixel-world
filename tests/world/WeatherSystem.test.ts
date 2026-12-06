import { describe, expect, it } from 'vitest';
import { MountainZone } from '../../src/engines/mountain';
import { Player } from '../../src/player/Player';
import { SAVE_STORAGE_KEY, loadWorldState, saveWorldState, type SavedGameState } from '../../src/systems/SaveSystem';
import { Terrain } from '../../src/world/Terrain';
import { TileMap } from '../../src/world/TileMap';
import {
  WeatherSystem,
  biomePrefersSnow,
  resolveWeatherSpec,
  type WeatherContext,
} from '../../src/world/WeatherSystem';

function createMockWeatherCtx() {
  const fills: Array<{ style: string; x: number; y: number; w: number; h: number }> = [];
  let currentStyle = '';
  let gradients = 0;
  const ctx = {
    globalAlpha: 1,
    set fillStyle(v: unknown) {
      currentStyle = typeof v === 'string' ? v : 'gradient';
    },
    get fillStyle() {
      return currentStyle;
    },
    save() {},
    restore() {},
    setTransform() {},
    fillRect(x: number, y: number, w: number, h: number) {
      fills.push({ style: currentStyle, x, y, w, h });
    },
    createRadialGradient() {
      gradients++;
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fills, getGradients: () => gradients };
}

describe('WeatherSystem', () => {
  it('chooses rain vs snow based on biome, elevation zone, and season', () => {
    const temperateSummer: WeatherContext = {
      terrain: Terrain.Forest,
      forestBiome: 'temperate',
      season: 'summer',
      mountainZone: MountainZone.Lowland,
    };
    const tropicalWinter: WeatherContext = {
      terrain: Terrain.Forest,
      forestBiome: 'tropical',
      season: 'winter',
      mountainZone: MountainZone.Lowland,
    };
    const snowMountainSummer: WeatherContext = {
      terrain: Terrain.Foothills,
      forestBiome: 'conifer',
      season: 'summer',
      mountainZone: MountainZone.SnowMountain,
    };
    const coniferAutumn: WeatherContext = {
      terrain: Terrain.Forest,
      forestBiome: 'conifer',
      season: 'autumn',
      mountainZone: MountainZone.Lowland,
    };

    expect(biomePrefersSnow(temperateSummer)).toBe(false);
    expect(biomePrefersSnow(tropicalWinter)).toBe(false);
    expect(biomePrefersSnow(snowMountainSummer)).toBe(true);
    expect(biomePrefersSnow(coniferAutumn)).toBe(true);

    expect(resolveWeatherSpec('light', temperateSummer).kind).toBe('rain');
    expect(resolveWeatherSpec('heavy', temperateSummer).kind).toBe('storm');
    expect(resolveWeatherSpec('light', snowMountainSummer).kind).toBe('snow');
    expect(resolveWeatherSpec('heavy', snowMountainSummer).kind).toBe('blizzard');
    expect(resolveWeatherSpec('heavy', { ...snowMountainSummer, sheltered: true })).toMatchObject({
      kind: 'clear',
      targetIntensity: 0,
      speedMult: 1,
      visibility: 1,
    });
  });

  it('cycles regimes dynamically and smoothly ramps intensity, speed, and visibility', () => {
    const wx = new WeatherSystem(1337);
    const ctx: WeatherContext = {
      terrain: Terrain.Grass,
      forestBiome: 'temperate',
      season: 'summer',
      mountainZone: MountainZone.Lowland,
    };
    const view = { x: 0, y: 0, width: 320, height: 180 };

    const seen = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      const snap = wx.update(0.05, ctx, view);
      seen.add(snap.kind);
    }
    expect(seen.has('clear')).toBe(true);
    expect(seen.has('rain') || seen.has('storm')).toBe(true);

    wx.setRegime('heavy', 40);
    for (let i = 0; i < 80; i++) wx.update(0.05, ctx, view);
    const storm = wx.snapshot();
    expect(storm.kind).toBe('storm');
    expect(storm.intensity).toBeGreaterThan(0.85);
    expect(storm.speedMult).toBeLessThan(0.85);
    expect(storm.visibility).toBeLessThan(0.7);

    // Entering snow zone switches precipitation to blizzard with even stronger cold slow/fog
    const snowCtx: WeatherContext = { ...ctx, mountainZone: MountainZone.SnowMountain };
    for (let i = 0; i < 80; i++) wx.update(0.05, snowCtx, view);
    const blizzard = wx.snapshot();
    expect(blizzard.kind).toBe('blizzard');
    expect(blizzard.speedMult).toBeLessThan(0.75);
    expect(blizzard.visibility).toBeLessThan(0.6);
  });

  it('renders rain streaks/splashes or snow flakes and draws radial visibility mist on canvas', () => {
    const wx = new WeatherSystem(99);
    const view = { x: 100, y: 100, width: 320, height: 180 };
    const rainCtx: WeatherContext = {
      terrain: Terrain.Forest,
      forestBiome: 'riverside',
      season: 'spring',
      mountainZone: MountainZone.Lowland,
    };
    const snowCtx: WeatherContext = {
      terrain: Terrain.Foothills,
      forestBiome: 'conifer',
      season: 'winter',
      mountainZone: MountainZone.SnowMountain,
    };

    wx.setRegime('heavy', 30);
    for (let i = 0; i < 60; i++) wx.update(0.05, rainCtx, view);
    const rainMock = createMockWeatherCtx();
    wx.drawParticles(rainMock.ctx, view);
    wx.drawVisibility(rainMock.ctx, 640, 360, 320, 180);
    expect(rainMock.fills.some((f) => f.style === '#cbe9ff' || f.style === '#8ac5f0')).toBe(true);
    expect(rainMock.getGradients()).toBe(1);

    for (let i = 0; i < 60; i++) wx.update(0.05, snowCtx, view);
    const snowMock = createMockWeatherCtx();
    wx.drawParticles(snowMock.ctx, view);
    wx.drawVisibility(snowMock.ctx, 640, 360, 320, 180);
    expect(snowMock.fills.some((f) => f.style === '#f8fcff' || f.style === '#cfe5f8')).toBe(true);
    expect(snowMock.getGradients()).toBe(1);

    // Sheltered interiors stop weather particles & visibility haze
    for (let i = 0; i < 80; i++) wx.update(0.05, { ...snowCtx, sheltered: true }, view);
    const clearMock = createMockWeatherCtx();
    wx.drawParticles(clearMock.ctx, view);
    wx.drawVisibility(clearMock.ctx, 640, 360, 320, 180);
    expect(clearMock.fills.length).toBe(0);
    expect(clearMock.getGradients()).toBe(0);
  });

  it('slows player movement speed when weather speedMult drops below 1', () => {
    const map = new TileMap(32, 32);
    const clearPlayer = new Player(120, 120);
    const blizzardPlayer = new Player(120, 120);

    const wx = new WeatherSystem(42);
    wx.setRegime('heavy', 30);
    const snowCtx: WeatherContext = {
      terrain: Terrain.Grass,
      forestBiome: 'conifer',
      season: 'winter',
      mountainZone: MountainZone.SnowMountain,
    };
    for (let i = 0; i < 80; i++) wx.update(0.05, snowCtx, { x: 0, y: 0, width: 320, height: 180 });
    const speedMult = wx.snapshot().speedMult;
    expect(speedMult).toBeLessThan(0.75);

    for (let i = 0; i < 20; i++) {
      clearPlayer.update(map, [1, 0], false, 0.05, undefined, () => 0.99, false, undefined, false, { speedMult: 1 });
      blizzardPlayer.update(map, [1, 0], false, 0.05, undefined, () => 0.99, false, undefined, false, { speedMult });
    }
    const clearDist = clearPlayer.box.x - 120;
    const blizzardDist = blizzardPlayer.box.x - 120;
    expect(blizzardDist).toBeLessThan(clearDist * 0.8);
  });

  it('persists and restores weather state cleanly via SaveSystem', () => {
    const wx = new WeatherSystem(777);
    wx.setRegime('heavy', 28);
    wx.update(0.05, {
      terrain: Terrain.Grass,
      forestBiome: 'temperate',
      season: 'summer',
      mountainZone: MountainZone.Lowland,
    });

    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    } as unknown as Storage;

    const payload: SavedGameState = {
      version: 1,
      savedAt: Date.now(),
      seed: 777,
      playerX: 100,
      playerY: 100,
      hp: 100,
      oxygen: 100,
      elapsedTimeSeconds: 40,
      season: 'summer',
      animationType: 'species',
      wood: 0,
      minerals: { stone: 0, coal: 0, iron: 0, gold: 0, snow_water: 0 },
      seaResources: { pearl: 0, coral_shard: 0, sea_salt: 0, kelp: 0, sunken_relic: 0 },
      wildLoot: {},
      gear: {},
      structures: [],
      discoveredSummits: [],
      discoveredUnderwater: [],
      felledTreeIds: [],
      weather: wx.serialize(),
    };

    expect(saveWorldState(payload, mockStorage)).toBe(true);
    const loaded = loadWorldState(mockStorage);
    expect(loaded?.weather?.regime).toBe('heavy');
    expect(store.has(SAVE_STORAGE_KEY)).toBe(true);

    const restored = new WeatherSystem(777, loaded?.weather);
    expect(restored.serialize().regime).toBe('heavy');
  });
});
