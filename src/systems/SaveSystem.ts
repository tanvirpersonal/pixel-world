import type { Season, TreeAnimationType } from '../../pixel-trees/src/index.js';
import type { BuildCostMode } from '../building/BuildEditor';
import type { ResourceType } from '../engines/mountain';
import type { SeaResourceType } from '../engines/water';
import type { RoadTile } from '../roads/RoadManager';
import type { Goods } from '../engines/interior';
import type { WorldStructure } from '../world/Structures';
import type { TerrainEdit } from '../world/TerrainEdits';
import type { FelledTreeRecord } from '../world/TreeLifecycle';
import type { GearKey } from './Crafting';
import type { NpcWorldState } from '../engines/village';
import type { TerritoryClaim } from '../territory/TerritoryManager';
import type { SavedWeatherState } from '../world/WeatherSystem';

export const SAVE_STORAGE_KEY = 'pixel-world-save-v1';

export interface SavedGameState {
  readonly version: 1;
  readonly savedAt: number;
  readonly seed: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly hp: number;
  readonly oxygen: number;
  readonly elapsedTimeSeconds: number;
  readonly season: Season;
  readonly animationType: TreeAnimationType;
  readonly wood: number;
  readonly minerals: Record<ResourceType, number>;
  readonly seaResources: Record<SeaResourceType, number>;
  readonly wildLoot: Record<string, number>;
  readonly gear: Partial<Record<GearKey, boolean>>;
  readonly structures: WorldStructure[];
  /** Optional population and settlement state for older save compatibility. */
  readonly npcs?: NpcWorldState;
  /** Optional so saves made before roads still load. */
  readonly roads?: RoadTile[];
  readonly terrainEdits?: TerrainEdit[];
  /** Optional so saves made before territory ownership still load. */
  readonly territory?: TerritoryClaim[];
  readonly buildCostMode?: BuildCostMode;
  readonly coins?: number;
  /** Items kept in the cabin chest. */
  readonly stash?: Goods;
  readonly discoveredSummits: string[];
  readonly discoveredUnderwater: string[];
  readonly felledTreeIds: string[];
  readonly felledTrees?: FelledTreeRecord[];
  readonly minedCaveNodes?: Record<string, number>;
  readonly discoveredSpecies?: string[];
  readonly weather?: SavedWeatherState;
}

export function saveWorldState(state: SavedGameState, storage: Storage | undefined = getSafeStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadWorldState(storage: Storage | undefined = getSafeStorage()): SavedGameState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedGameState>;
    if (!parsed || parsed.version !== 1 || typeof parsed.seed !== 'number') return null;
    return parsed as SavedGameState;
  } catch {
    return null;
  }
}

export function hasSavedWorld(storage: Storage | undefined = getSafeStorage()): boolean {
  return loadWorldState(storage) !== null;
}

export function clearSavedWorld(storage: Storage | undefined = getSafeStorage()): void {
  try {
    storage?.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function getSafeStorage(): Storage | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
