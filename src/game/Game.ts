import {
  BUILD_COSTS,
  canAffordBuild,
  EDITOR_PAN_SPEED,
  formatBuildCost,
  isTerrainBrush,
  STRUCTURE_SPACING,
  type BuildCostMode,
  type BuildTool,
} from '../building/BuildEditor';
import { CameraController } from '../camera/CameraController';
import { DEFAULT_ZONE_THRESHOLDS, type Mountain, type ResourceType } from '../engines/mountain';
import { UnderwaterBiome, type SeaResourceType } from '../engines/water';
import { MobManager, type MobInteractionHint } from '../mobs';
import { VillageNetwork } from '../engines/village';
import { drawBubble, type VillagerPopup } from '../engines/village';
import { drawNpcHouseSign } from '../engines/village/NpcRenderer';
import { Player } from '../player/Player';
import { LOW_OXYGEN_THRESHOLD, MAX_OXYGEN } from '../player/Swimming';
import { RoadManager, type RoadTile } from '../roads/RoadManager';
import { applyRoadStroke, tileLine } from '../roads/RoadPlacement';
import { RoadRenderer } from '../roads/RoadRenderer';
import { CaveScene, emptyGoods, GUEST_SPOTS, TRADE_TITLE, type Trade, InteriorScene, moveGoods, type Goods } from '../engines/interior';
import { BuildingEngine, FACING_NAMES, type GroundAt } from '../engines/building';
import { CRAFT_RECIPES, canCraft, spendRecipeCosts, type GearKey, type InventoryState } from '../systems/Crafting';
import { InputManager } from '../systems/InputManager';
import { saveWorldState, type SavedGameState } from '../systems/SaveSystem';
import { PLAYER_OWNER, TerritoryManager } from '../territory/TerritoryManager';
import { borderDots, drawBorders } from '../territory/BorderRenderer';
import { TreeAnimationController } from '../systems/TreeAnimationController';
import { spillsFor } from '../world/EdgeBlend';
import { LandChunkCache } from '../world/LandChunkCache';
import { MountainLayer } from '../world/MountainLayer';
import { StructureManager } from '../world/Structures';
import { TERRAIN, Terrain } from '../world/Terrain';
import { brushToTerrain, TerrainEdits, type PaintableTerrain } from '../world/TerrainEdits';
import { TerrainTileRenderer } from '../world/TerrainTileRenderer';
import { CHUNK_TILES, type TileMap } from '../world/TileMap';
import { TimeCycle } from '../world/TimeCycle';
import { collidesWithTrees, TreeLifecycle } from '../world/TreeLifecycle';
import { TreeParticles } from '../world/TreeParticles';
import { WaterLayer } from '../world/WaterLayer';
import {
  WeatherSystem,
  type WeatherContext,
  type WeatherRegime,
  type WeatherSnapshot,
} from '../world/WeatherSystem';
import { createInfiniteWorld, findSpawn, hash2, sampleRawTerrain } from '../world/WorldGenerator';
import { createForest, createTreeCache, drawTrees } from '../../pixel-trees/src/index.js';
import type { Biome, Forest, Season, TreeAnimationType, TreeInstance } from '../../pixel-trees/src/index.js';
import { CONFIG } from './GameConfig';

const T = CONFIG.tileSize;
const FOREST_BIOMES: Biome[] = [
  'temperate',
  'conifer',
  'birchwood',
  'autumnwood',
  'orchard',
  'blossom',
  'riverside',
  'tropical',
];
const BIOME_REGION_TILES = 18;

const RESOURCE_LABELS: Record<ResourceType, string> = {
  stone: 'Stone',
  coal: 'Coal',
  iron: 'Iron',
  gold: 'Gold',
  snow_water: 'Ice',
};

const SEA_RESOURCE_LABELS: Record<SeaResourceType, string> = {
  pearl: 'Pearl',
  coral_shard: 'Coral',
  sea_salt: 'Salt',
  kelp: 'Kelp',
  sunken_relic: 'Relic',
};

const MOUNTAIN_TITLES: Record<Mountain['type'], string> = {
  alpine: 'Alpine Peak',
  jagged: 'Jagged Spire',
  massif: 'Massif Ridge',
  rounded: 'High Crest',
};

export interface TreeHudState {
  animationType: TreeAnimationType;
  animationLabel: string;
  season: Season;
  seasonLabel: string;
  underwater: boolean;
  buildMode: boolean;
  buildTool: BuildTool;
  buildCostMode: BuildCostMode;
}

export class Game {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly map: TileMap;
  private readonly forests: Forest[];
  private readonly mountains: MountainLayer;
  private readonly water: WaterLayer;
  private readonly mobs: MobManager;
  private readonly npcs: VillageNetwork;
  private readonly territory: TerritoryManager;
  private readonly tileRenderer = new TerrainTileRenderer();
  private readonly landChunks = new LandChunkCache(96);
  private readonly seed: number;
  private readonly treeCache = createTreeCache({ maxEntries: 640 });
  private readonly input = new InputManager(window);
  private readonly player: Player;
  private readonly camera: CameraController;
  private readonly treeAnim = new TreeAnimationController();
  private readonly particles = new TreeParticles();
  private readonly timeCycle = new TimeCycle();
  private readonly weather: WeatherSystem;
  private readonly structures = new StructureManager();
  private readonly roads = new RoadManager((x, y) => this.isClearGround(x, y));
  private readonly groundKind: GroundAt = (x, y) => {
    const t = this.map.get(x, y);
    return t === Terrain.Sand ? 'sand' : t === Terrain.Forest ? 'forest' : 'grass';
  };
  private readonly buildings = new BuildingEngine(T, this.groundKind);
  private readonly roadRenderer = new RoadRenderer(T, this.groundKind);
  private interior: InteriorScene | null = null;
  private cave: CaveScene | null = null;
  private readonly minedCaveNodes = new Map<string, number>();
  private readonly stash: Goods = emptyGoods();
  private mealCooldown = 0;
  private visiting = false;
  private coins = 5;
  /** Shows a villager's call for attention without pausing play. */
  onVillagerPopup?: (popup: VillagerPopup) => void;
  /** Opens the conversation panel for a villager. */
  onTalk?: (npcId: string) => void;
  /** Lets the page open overlays requested from inside a cabin. */
  onPanelRequest?: (panel: 'craft' | 'map') => void;
  private buildMode = false;
  private buildTool: BuildTool = 'road';
  private buildCostMode: BuildCostMode = 'free';
  private buildRotation: 0 | 1 | 2 | 3 = 0;
  private editX = 0;
  private editY = 0;
  private editorPointerWorld: { x: number; y: number } | null = null;
  private readonly terrainEdits = new TerrainEdits();
  private readonly treeLifecycle = new TreeLifecycle();
  private lastRegrowthDay = 1;
  private readonly discoveredSummits = new Set<string>();
  private readonly discoveredUnderwater = new Set<string>();
  private readonly discoveredSpecies = new Set<string>();
  private readonly felledTreeIds = new Set<string>();
  private readonly gear: Record<GearKey, boolean> = {
    sturdyBlade: false,
    snorkel: false,
    woolCloak: false,
    compass: false,
    swiftBoots: false,
    shellBuckler: false,
  };
  private readonly minerals: Record<ResourceType, number> = {
    stone: 0,
    coal: 0,
    iron: 0,
    gold: 0,
    snow_water: 0,
  };
  private readonly seaResources: Record<SeaResourceType, number> = {
    pearl: 0,
    coral_shard: 0,
    sea_salt: 0,
    kelp: 0,
    sunken_relic: 0,
  };
  private readonly wildLoot: Record<string, number> = {};
  private wood = 0;
  private nearWarmth = false;
  private last = 0;
  private running = false;
  private lastPlayerX = 0;
  private lastPlayerY = 0;
  private feedbackText = '';
  private feedbackTimer = 0;
  private summitTimer = 0;
  private diveToggleRequested = false;
  private lastUnderwaterState = false;
  private readonly summitToast: HTMLElement | null;
  private readonly feedbackToast: HTMLElement | null;
  private readonly harvestButton: HTMLButtonElement | null;
  private readonly collectToggle: HTMLButtonElement | null;
  private onTreeHudChange?: (state: TreeHudState) => void;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly status: HTMLElement,
    seed: number = CONFIG.seed,
    onTreeHudChange?: (state: TreeHudState) => void,
    savedState?: SavedGameState,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported by this browser');
    this.ctx = ctx;
    this.seed = savedState?.seed ?? seed;
    this.weather = new WeatherSystem(this.seed, savedState?.weather);
    this.onTreeHudChange = onTreeHudChange;
    this.feedbackToast = typeof document !== 'undefined' ? document.getElementById('feedback-toast') : null;
    this.summitToast = typeof document !== 'undefined' ? document.getElementById('summit-toast') : null;
    this.harvestButton = typeof document !== 'undefined'
      ? (document.getElementById('harvest-button') as HTMLButtonElement | null)
      : null;
    this.collectToggle = typeof document !== 'undefined'
      ? (document.getElementById('collect-toggle') as HTMLButtonElement | null)
      : null;

    if (savedState) {
      this.treeAnim.setSeason(savedState.season);
      this.treeAnim.setAnimationType(savedState.animationType);
      this.timeCycle.setElapsedSeconds(savedState.elapsedTimeSeconds);
    }

    let postProcessChunk: ((cx: number, cy: number, tiles: Uint8Array) => void) | undefined;
    this.map = createInfiniteWorld(this.seed, (cx, cy, tiles) => postProcessChunk?.(cx, cy, tiles));
    this.mountains = new MountainLayer(this.map, this.seed, T, 'medium', (fn) => {
      postProcessChunk = fn;
    });
    if (savedState?.terrainEdits) {
      this.terrainEdits.applyAll(this.map, savedState.terrainEdits);
    }
    this.mountains.setSeason(this.treeAnim.currentSeason);
    this.water = new WaterLayer(this.map, this.seed, T);
    this.mobs = new MobManager(this.map, this.seed, T, this.mountains.isWall);

    const spawn = findSpawn(this.map, (x, y) => !this.mountains.owns(x, y));
    const startX = savedState ? savedState.playerX : (spawn.x + 0.5) * T;
    const startY = savedState ? savedState.playerY : (spawn.y + 0.5) * T;
    this.player = new Player(startX, startY);
    this.npcs = new VillageNetwork(this.map, this.seed, T, startX, startY, savedState?.npcs);
    this.territory = new TerritoryManager(savedState?.territory);
    this.territory.syncVillages(this.npcs.allSettlements());

    // Place the village before creating forests so generated trees can respect building and road clearances.
    const villageStates = this.npcs.allStates();
    const villageState = { villageRoads: villageStates.flatMap((s) => s.villageRoads ?? []), houses: villageStates.flatMap((s) => s.houses) };
    this.roads.load(savedState?.roads ?? villageState.villageRoads);
    const reservedVillageTiles = new Set<string>();
    for (const road of villageState.villageRoads) reservedVillageTiles.add(`${road.x},${road.y}`);
    for (const house of villageState.houses) {
      const hx = Math.floor(house.x / T), hy = Math.floor(house.y / T);
      for (let ty = hy - 3; ty <= hy + 4; ty++) for (let tx = hx - 3; tx <= hx + 3; tx++) reservedVillageTiles.add(`${tx},${ty}`);
    }
    this.forests = FOREST_BIOMES.map((biome, index) =>
      createForest(
        { seed: this.seed + (index + 1) * 7919, biome, density: 'normal', variants: 8 },
        {
          canPlace: (tree) => {
            const tx = Math.floor(tree.x / T), ty = Math.floor(tree.y / T);
            return this.map.get(tx, ty) === Terrain.Forest
              && this.biomeAt(tx, ty) === biome
              && !reservedVillageTiles.has(`${tx},${ty}`);
          },
        },
      ),
    );

    if (savedState) {
      this.player.hp = Math.max(10, Math.min(this.player.maxHp, savedState.hp ?? this.player.maxHp));
      this.player.oxygen = Math.max(0, Math.min(MAX_OXYGEN, savedState.oxygen ?? MAX_OXYGEN));
      this.wood = savedState.wood ?? 0;
      Object.assign(this.minerals, savedState.minerals ?? {});
      Object.assign(this.seaResources, savedState.seaResources ?? {});
      Object.assign(this.wildLoot, savedState.wildLoot ?? {});
      Object.assign(this.gear, savedState.gear ?? {});
      if (savedState.buildCostMode === 'free' || savedState.buildCostMode === 'survival') {
        this.buildCostMode = savedState.buildCostMode;
      }
      this.structures.load(savedState.structures ?? []);
      this.roads.load(savedState.roads ?? villageState.villageRoads ?? []);
      this.coins = savedState.coins ?? this.coins;
      if (savedState.stash) Object.assign(this.stash, structuredClone(savedState.stash));
      for (const s of savedState.discoveredSummits ?? []) this.discoveredSummits.add(s);
      for (const u of savedState.discoveredUnderwater ?? []) this.discoveredUnderwater.add(u);
      for (const sp of savedState.discoveredSpecies ?? []) this.discoveredSpecies.add(sp);
      for (const [k, v] of Object.entries(savedState.minedCaveNodes ?? {})) {
        this.minedCaveNodes.set(k, v);
      }
      this.treeLifecycle.load(savedState.felledTrees, savedState.felledTreeIds);
      for (const rec of this.treeLifecycle.getAll()) {
        this.felledTreeIds.add(rec.id);
        for (const f of this.forests) f.remove(rec.id);
      }
      this.lastRegrowthDay = this.timeCycle.snapshot().day;
      this.setFeedback(`Welcome back · Day ${this.lastRegrowthDay}`, 2.4);
    }

    this.lastPlayerX = this.player.box.x;
    this.lastPlayerY = this.player.box.y;
    this.camera = new CameraController(this.player.box.x, this.player.box.y);
    this.bindEditorPointer();
    this.notifyHud();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.notifyHud();
    requestAnimationFrame(this.frame);
  }

  pause(): void {
    this.running = false;
  }

  resume(): void {
    this.start();
  }

  cycleAnimationType(): TreeAnimationType {
    const next = this.treeAnim.cycleAnimationType();
    this.notifyHud();
    return next;
  }

  cycleSeason(): Season {
    const next = this.treeAnim.cycleSeason();
    this.mountains.setSeason(next);
    this.landChunks.invalidate();
    this.notifyHud();
    return next;
  }

  private cabinAtDoor() {
    if (this.player.inWater || this.player.climb || this.player.jumping) return null;
    return this.structures.findNearestRestable(this.player.box.x, this.player.box.y, 28);
  }

  /** What pressing E would do with the village here, if anything. */
  private villageTarget(): { shortLabel: string; buttonLabel: string; hintText: string; run: () => void } | null {
    if (this.player.inWater || this.player.climb || this.player.jumping) return null;
    const { x, y } = this.player.box;
    const caravan = this.npcs.nearestCaravan(x, y, 26);
    if (caravan) {
      return {
        shortLabel: 'TRADE',
        buttonLabel: `Trade with ${caravan.traderName} [E]`,
        hintText: 'E: Trade Caravan',
        run: () => this.onTalk?.(`caravan:${caravan.id}`),
      };
    }
    const npc = this.npcs.nearestCitizen(x, y);
    if (npc) return { shortLabel: 'TALK', buttonLabel: `Talk to ${npc.name} [E]`, hintText: 'E: Talk', run: () => this.onTalk?.(npc.id) };
    const house = this.npcs.houseAtDoor(x, y);
    if (house) return { shortLabel: 'VISIT', buttonLabel: 'Visit House [E]', hintText: 'E: Visit', run: () => this.visitHouse(house.id, house.specialty) };
    return null;
  }

  private visitHouse(houseId: string, trade?: Trade): void {
    const guests = this.npcs.residentsAtHome(houseId).slice(0, GUEST_SPOTS.length).map((npc, i) => {
      const spot = GUEST_SPOTS[i];
      const actor = new Player(spot.x, spot.y);
      actor.setAppearance(npc.appearance);
      return { id: npc.id, name: npc.name, x: spot.x, y: spot.y, draw: (ctx: CanvasRenderingContext2D) => actor.draw(ctx) };
    });
    this.visiting = true;
    this.setIndoors(new InteriorScene(guests, trade));
    this.setFeedback(trade ? TRADE_TITLE[trade] + (guests.length ? `: ${guests.map((g) => g.name).join(', ')}` : ' (empty)') : guests.length ? `${guests.map((g) => g.name).join(', ')} at home` : 'Nobody is home right now', 2.4);
  }

  getConversation(npcId: string) {
    if (npcId.startsWith('caravan:')) {
      const id = npcId.slice('caravan:'.length);
      const caravan = this.npcs.getCaravans().find((c) => c.id === id);
      if (!caravan) return null;
      return {
        ...this.npcs.caravanConversation(caravan),
        purse: `Your wood ${this.wood} · coins ${this.coins} · HP ${Math.ceil(this.player.hp)}`,
      };
    }
    const talk = this.npcs.conversation(npcId);
    return talk && { ...talk, purse: `Your wood ${this.wood} · coins ${this.coins} · HP ${Math.ceil(this.player.hp)}` };
  }

  getVillageReport() {
    return { ...this.npcs.report(), purse: `Your wood ${this.wood} · coins ${this.coins}` };
  }

  getActiveRaidAlert(): string | null {
    const raids = this.npcs.activeRaids();
    if (raids.length === 0) return null;
    const r = raids[0];
    return `Raid on ${r.villageName} (${r.raiderCount})`;
  }

  getDiscoveredSpecies(): ReadonlySet<string> {
    return this.discoveredSpecies;
  }

  private wallet() {
    return { wood: this.wood, coins: this.coins, hp: this.player.hp, maxHp: this.player.maxHp };
  }

  tradeWith(npcId: string, offerId: string): { ok: boolean; message: string } {
    const wallet = this.wallet();
    if (npcId.startsWith('caravan:')) {
      return this.settle(wallet, this.npcs.tradeWithCaravan(npcId.slice('caravan:'.length), offerId, wallet));
    }
    return this.settle(wallet, this.npcs.tradeWith(npcId, offerId, wallet));
  }

  answerVillager(npcId: string, replyId: string): void {
    const wallet = this.wallet();
    this.settle(wallet, this.npcs.answer(npcId, replyId, wallet));
  }

  private settle(wallet: ReturnType<Game['wallet']>, result: { ok: boolean; message: string }) {
    if (result.ok) {
      this.wood = wallet.wood;
      this.coins = wallet.coins;
      this.player.heal(wallet.hp - this.player.hp);
      this.saveProgress();
    }
    return result;
  }

  private setIndoors(scene: InteriorScene | null): void {
    this.interior = scene;
    if (typeof document !== 'undefined') document.body.classList.toggle('indoors', scene !== null || this.cave !== null);
    this.player.facing = scene ? 'up' : 'down';
    this.saveProgress();
  }

  private setCave(scene: CaveScene | null): void {
    this.cave = scene;
    if (typeof document !== 'undefined') document.body.classList.toggle('indoors', scene !== null || this.interior !== null);
    this.player.facing = scene ? 'up' : 'down';
    this.saveProgress();
  }

  private caveFrame(dt: number): void {
    const scene = this.cave!;
    for (const code of ['KeyT', 'KeyQ', 'KeyB', 'KeyF', 'Space']) this.input.consumePressed(code);
    this.diveToggleRequested = false;
    this.input.takeWheel();
    this.timeCycle.update(dt);
    this.weather.update(dt, { ...this.getWeatherContext(), sheltered: true });
    this.treeAnim.update(dt);
    this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    const [ax, ay] = this.input.axis();
    scene.move(ax, ay, dt);
    scene.render(
      this.ctx,
      this.canvas.width,
      this.canvas.height,
      this.treeAnim.time,
      (x, y) => this.player.drawAt(this.ctx, Math.round(x), Math.round(y), ax, ay, dt),
    );
    const near = scene.target();
    this.showPrompt(near ? { shortLabel: near.label, buttonLabel: near.action } : null);
    this.showFeedbackToast();
    if (this.input.consumePressed('KeyE') && near) {
      if (near.kind === 'exit') {
        this.setCave(null);
      } else if (near.kind === 'vein' && near.vein) {
        const res = scene.mineVein(near.vein);
        if (res.gained > 0) {
          this.player.triggerHarvest();
          const total = res.gained + (this.gear.sturdyBlade ? 1 : 0);
          this.minerals[near.vein.type] += total;
          this.minedCaveNodes.set(near.vein.id, (this.minedCaveNodes.get(near.vein.id) ?? 0) + 1);
          this.saveProgress();
          this.setFeedback(`+${total} ${RESOURCE_LABELS[near.vein.type]}`, 1.8);
        }
      }
    }
  }

  private interiorFrame(dt: number): void {
    const scene = this.interior!;
    for (const code of ['KeyT', 'KeyQ', 'KeyB', 'KeyF', 'Space']) this.input.consumePressed(code);
    this.diveToggleRequested = false;
    this.input.takeWheel();
    this.timeCycle.update(dt);
    this.weather.update(dt, { ...this.getWeatherContext(), sheltered: true });
    this.treeAnim.update(dt);
    this.mealCooldown = Math.max(0, this.mealCooldown - dt);
    this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    const [ax, ay] = this.input.axis();
    scene.move(ax, ay, dt);
    scene.render(this.ctx, this.canvas.width, this.canvas.height, this.treeAnim.time, this.timeCycle.snapshot().nightFactor,
      (x, y) => this.player.drawAt(this.ctx, Math.round(x), Math.round(y), ax, ay, dt));

    const guest = scene.guestNear();
    const near = guest ? null : scene.target();
    this.showPrompt(guest ? { shortLabel: 'TALK', buttonLabel: `Talk to ${guest.name} [E]` }
      : near ? { shortLabel: near.label, buttonLabel: near.action } : null);
    this.showFeedbackToast();
    if (this.input.consumePressed('KeyE')) {
      if (guest) this.onTalk?.(guest.id);
      else if (near) this.useFurniture(near.kind);
    }
  }

  private useFurniture(kind: string): void {
    if (kind === 'door') {
      this.visiting = false;
      this.setIndoors(null);
    } else if (this.visiting && kind !== 'fireplace') {
      this.setFeedback('That belongs to the family', 2.0);
    } else if (kind === 'bed') {
      this.timeCycle.advanceToDawn();
      this.weather.skipSeconds(240);
      const healed = this.player.heal(this.player.maxHp);
      this.saveProgress();
      this.setFeedback(healed > 0 ? `You slept until Dawn (+${healed} HP)` : 'You slept until Dawn', 2.4);
    } else if (kind === 'fireplace') {
      this.setFeedback('The fire is warm and cozy ♥', 2.0);
    } else if (kind === 'table') {
      if (this.mealCooldown > 0) {
        this.setFeedback('You are still full', 2.0);
      } else {
        this.mealCooldown = 60;
        this.setFeedback(`A warm meal (+${this.player.heal(25)} HP)`, 2.0);
      }
    } else if (kind === 'chest') {
      const bag: Goods = { wood: this.wood, minerals: this.minerals, seaResources: this.seaResources, wildLoot: this.wildLoot };
      const stored = moveGoods(bag, this.stash);
      const taken = stored ? 0 : moveGoods(this.stash, bag);
      this.wood = bag.wood;
      this.saveProgress();
      this.setFeedback(stored ? `Stored ${stored} items in the chest` : taken ? `Took ${taken} items from the chest` : 'The chest is empty', 2.4);
    } else {
      this.onPanelRequest?.(kind === 'workbench' ? 'craft' : 'map');
    }
  }

  get isBuilding(): boolean {
    return this.buildMode;
  }

  /** Switches between playing and the editor. The player is hidden and frozen while editing. */
  toggleBuildMode(): boolean {
    if (!this.buildMode && this.player.underwater) {
      this.setFeedback('Surface before building', 2.0);
      return false;
    }
    this.buildMode = !this.buildMode;
    this.editX = this.player.box.x;
    this.editY = this.player.box.y;
    if (typeof document !== 'undefined') document.body.classList.toggle('build-mode', this.buildMode);
    if (!this.buildMode) this.saveProgress();
    this.notifyHud();
    return this.buildMode;
  }

  /** Turns the next cabin's door a quarter turn. */
  rotateCabin(): void {
    this.buildRotation = ((this.buildRotation + 1) % 4) as 0 | 1 | 2 | 3;
    this.setFeedback(`Door faces ${FACING_NAMES[this.buildRotation]}`, 1.6);
  }

  setBuildTool(tool: BuildTool): void {
    this.buildTool = tool;
    this.notifyHud();
  }

  getBuildCostMode(): BuildCostMode {
    return this.buildCostMode;
  }

  toggleBuildCostMode(): BuildCostMode {
    this.buildCostMode = this.buildCostMode === 'free' ? 'survival' : 'free';
    this.setFeedback(
      this.buildCostMode === 'survival'
        ? 'Build Cost: Survival (uses Wood & Stone)'
        : 'Build Cost: Free Creative',
      2.0,
    );
    this.saveProgress();
    this.notifyHud();
    return this.buildCostMode;
  }

  private spendBuildCost(tool: BuildTool): boolean {
    if (this.buildCostMode === 'free') return true;
    const cost = BUILD_COSTS[tool];
    if (!cost) return true;
    if (!canAffordBuild(tool, this.buildCostMode, { wood: this.wood, stone: this.minerals.stone })) {
      this.setFeedback(`Need ${formatBuildCost(tool)}`, 1.8);
      return false;
    }
    this.wood -= cost.wood ?? 0;
    this.minerals.stone -= cost.stone ?? 0;
    return true;
  }

  private updateEditor(dt: number): void {
    // Drop one-shot play actions so they do not fire after leaving the editor.
    for (const code of ['KeyE', 'KeyF', 'Space']) this.input.consumePressed(code);
    this.diveToggleRequested = false;
    const [ax, ay] = this.input.axis();
    const speed = EDITOR_PAN_SPEED * (this.input.down('ShiftLeft', 'ShiftRight') ? 2.5 : 1) / this.camera.zoom;
    this.editX += ax * speed * dt;
    this.editY += ay * speed * dt;
  }

  private isClearGround(x: number, y: number): boolean {
    const t = this.map.get(x, y);
    if (t !== Terrain.Grass && t !== Terrain.Sand && t !== Terrain.Forest) return false;
    if (this.mountains.owns(x, y)) return false;
    const onTile = (p: { x: number; y: number }) => Math.floor(p.x / T) === x && Math.floor(p.y / T) === y;
    const underCabin = (s: { kind: string; x: number; y: number }) => s.kind === 'cabin'
      && (x + 1) * T > s.x - 24 && x * T < s.x + 28 && (y + 1) * T > s.y - 16 && y * T < s.y + 2;
    if ([...this.structures.getAll(), ...this.npcs.getHouseSites()].some((s) => onTile(s) || underCabin(s))) return false;
    return !this.visibleTrees({ x: x * T, y: y * T, width: T, height: T }).some(onTile);
  }

  private worldAtPointer(event: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = (event.clientX - rect.left) * (this.canvas.width / rect.width) - this.canvas.width / 2;
    const sy = (event.clientY - rect.top) * (this.canvas.height / rect.height) - this.canvas.height / 2;
    return { x: this.camera.x + sx / this.camera.zoom, y: this.camera.y + sy / this.camera.zoom };
  }

  private canPlaceStructure(kind: 'cabin' | 'campfire', x: number, y: number): boolean {
    const ty = Math.floor(y / T);
    const halfWidth = kind === 'cabin' ? 24 : 6, depth = kind === 'cabin' ? 14 : 4;
    for (let cy = Math.floor((y - depth) / T); cy <= ty; cy++) {
      for (let cx = Math.floor((x - halfWidth) / T); cx <= Math.floor((x + halfWidth) / T); cx++) {
        if (!this.isClearGround(cx, cy) || this.roads.has(cx, cy)) return false;
      }
    }
    return ![...this.structures.getAll(), ...this.npcs.getHouseSites()].some((s) => Math.hypot(s.x - x, s.y - y) < STRUCTURE_SPACING);
  }

  private placeStructure(kind: 'cabin' | 'campfire', x: number, y: number): boolean {
    if (!this.canPlaceStructure(kind, x, y)) return false;
    if (!this.spendBuildCost(kind)) return false;
    this.structures.place(kind, x, y, kind === 'cabin' ? this.buildRotation : 0);
    return true;
  }

  private canPaintTerrainAt(tx: number, ty: number, brush: PaintableTerrain): boolean {
    if (!this.map.inBounds(tx, ty) || this.mountains.owns(tx, ty)) return false;
    if (this.roads.has(tx, ty)) return false;
    const onTile = (p: { x: number; y: number }) => Math.floor(p.x / T) === tx && Math.floor(p.y / T) === ty;
    const underCabin = (s: { kind: string; x: number; y: number }) => s.kind === 'cabin'
      && (tx + 1) * T > s.x - 24 && tx * T < s.x + 28 && (ty + 1) * T > s.y - 16 && ty * T < s.y + 2;
    if ([...this.structures.getAll(), ...this.npcs.getHouseSites()].some((s) => onTile(s) || underCabin(s))) return false;
    return this.map.get(tx, ty) !== brushToTerrain(brush);
  }

  private paintTerrainAt(tx: number, ty: number, brush: PaintableTerrain): boolean {
    if (!this.canPaintTerrainAt(tx, ty, brush)) return false;
    if (!this.spendBuildCost(brush)) return false;
    const changed = this.terrainEdits.paint(this.map, tx, ty, brushToTerrain(brush));
    if (!changed) return false;
    this.landChunks.invalidateAt(tx, ty);
    if (brush === 'water') {
      for (const tree of this.visibleTrees({ x: tx * T, y: ty * T, width: T, height: T })) {
        if (Math.floor(tree.x / T) === tx && Math.floor(tree.y / T) === ty) {
          const biomeIdx = FOREST_BIOMES.indexOf(this.biomeAt(tx, ty));
          this.forests[biomeIdx]?.remove(tree.id);
          this.felledTreeIds.add(tree.id);
          this.treeLifecycle.recordFelled(tree, T, biomeIdx, this.timeCycle.snapshot().day, true);
        }
      }
    }
    return true;
  }

  /** Removes one thing under the pointer: a structure first, then a road, then a tree. */
  private eraseAt(x: number, y: number): boolean {
    if (this.structures.removeNear(x, y + 12, 28)) return true;
    if (this.roads.remove(Math.floor(x / T), Math.floor(y / T))) return true;
    // Tree sprites rise above their base, so accept taps on the trunk and lower canopy.
    let target: TreeInstance | null = null;
    let best = Infinity;
    for (const tree of this.visibleTrees({ x: x - T, y: y - T, width: T * 2, height: T * 2 })) {
      if (Math.abs(tree.x - x) > 14 || y > tree.y + 6 || y < tree.y - 40) continue;
      const d = Math.hypot(tree.x - x, tree.y - 12 - y);
      if (d < best) { best = d; target = tree; }
    }
    if (!target) return false;
    const tx = Math.floor(target.x / T), ty = Math.floor(target.y / T);
    const biomeIdx = FOREST_BIOMES.indexOf(this.biomeAt(tx, ty));
    this.forests[biomeIdx]?.remove(target.id);
    this.felledTreeIds.add(target.id);
    this.treeLifecycle.recordFelled(target, T, biomeIdx, this.timeCycle.snapshot().day, true);
    return true;
  }

  private bindEditorPointer(): void {
    let pointer: number | null = null;
    let lastWorld = { x: 0, y: 0 };
    let lastClient = { x: 0, y: 0 };
    let changed = false;
    const tileOf = (p: { x: number; y: number }): RoadTile => ({ x: Math.floor(p.x / T), y: Math.floor(p.y / T) });
    const apply = (event: PointerEvent, first: boolean) => {
      const world = this.worldAtPointer(event);
      this.editorPointerWorld = world;
      const from = first ? world : lastWorld;
      if (this.buildTool === 'move') {
        if (!first) {
          this.editX -= (event.clientX - lastClient.x) / this.camera.zoom;
          this.editY -= (event.clientY - lastClient.y) / this.camera.zoom;
        }
      } else if (this.buildTool === 'road') {
        if (this.buildCostMode === 'free') {
          changed = applyRoadStroke(this.roads, 'build', tileOf(from), tileOf(world)) > 0 || changed;
        } else {
          for (const tile of tileLine(tileOf(from), tileOf(world))) {
            if (!this.roads.has(tile.x, tile.y) && this.isClearGround(tile.x, tile.y) && this.spendBuildCost('road')) {
              changed = this.roads.add(tile.x, tile.y) || changed;
            }
          }
        }
      } else if (isTerrainBrush(this.buildTool)) {
        for (const tile of tileLine(tileOf(from), tileOf(world))) {
          changed = this.paintTerrainAt(tile.x, tile.y, this.buildTool) || changed;
        }
      } else if (this.buildTool === 'erase') {
        for (const tile of tileLine(tileOf(from), tileOf(world))) {
          changed = this.roads.remove(tile.x, tile.y) || changed;
        }
        if (first) changed = this.eraseAt(world.x, world.y) || changed;
      } else if (first && (this.buildTool === 'cabin' || this.buildTool === 'campfire')) {
        changed = this.placeStructure(this.buildTool, world.x, world.y) || changed;
      }
      lastWorld = world;
      lastClient = { x: event.clientX, y: event.clientY };
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      if (changed) this.saveProgress();
      changed = false;
    };
    this.canvas.addEventListener('pointerdown', (event) => {
      if (!this.running || !this.buildMode || pointer !== null || event.button !== 0) return;
      event.preventDefault();
      pointer = event.pointerId;
      this.canvas.setPointerCapture(pointer);
      apply(event, true);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.running || !this.buildMode) return;
      this.editorPointerWorld = this.worldAtPointer(event);
      if (event.pointerId === pointer) apply(event, false);
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.editorPointerWorld = null;
    });
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('lostpointercapture', end);
  }

  requestDiveToggle(): void {
    this.diveToggleRequested = true;
  }

  getTreeHudState(): TreeHudState {
    return {
      animationType: this.treeAnim.type,
      animationLabel: this.treeAnim.typeLabel,
      season: this.treeAnim.currentSeason,
      seasonLabel: this.treeAnim.seasonLabel,
      underwater: this.player?.underwater ?? false,
      buildMode: this.buildMode,
      buildTool: this.buildTool,
      buildCostMode: this.buildCostMode,
    };
  }

  private notifyHud(): void {
    this.onTreeHudChange?.(this.getTreeHudState());
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;
    if (this.canvas.width !== viewW || this.canvas.height !== viewH) {
      this.canvas.width = viewW;
      this.canvas.height = viewH;
    }

    if (this.cave) {
      this.caveFrame(dt);
      if (this.running) requestAnimationFrame(this.frame);
      return;
    }

    if (this.interior) {
      this.interiorFrame(dt);
      if (this.running) requestAnimationFrame(this.frame);
      return;
    }

    if (this.input.consumePressed('KeyT')) this.cycleAnimationType();
    if (this.input.consumePressed('KeyQ')) this.cycleSeason();
    if (this.input.consumePressed('KeyB')) this.toggleBuildMode();
    if (this.feedbackTimer > 0) this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    if (this.summitTimer > 0) {
      this.summitTimer = Math.max(0, this.summitTimer - dt);
      if (this.summitTimer === 0 && this.summitToast) this.summitToast.hidden = true;
    }

    if (this.buildMode) {
      if (this.buildTool === 'cabin' && this.input.consumePressed('KeyR')) this.rotateCabin();
      this.updateEditor(dt);
    } else {
      const divePressed = this.input.consumePressed('KeyF') || this.diveToggleRequested;
      this.diveToggleRequested = false;
      this.timeCycle.update(dt);
      const curDay = this.timeCycle.snapshot().day;
      if (curDay > this.lastRegrowthDay) {
        this.lastRegrowthDay = curDay;
        const regrown = this.treeLifecycle.stepRegrowth(
          curDay,
          (rec) => {
            const ter = this.map.get(rec.tx, rec.ty);
            if (ter !== Terrain.Forest || this.mountains.owns(rec.tx, rec.ty) || this.roads.has(rec.tx, rec.ty)) return false;
            if ([...this.structures.getAll(), ...this.npcs.getHouseSites()].some((s) => Math.hypot(s.x - rec.x, s.y - rec.y) < 28)) return false;
            return Math.hypot(this.player.box.x - rec.x, this.player.box.y - rec.y) >= 12;
          },
          (rec) => {
            this.felledTreeIds.delete(rec.id);
            this.forests[rec.biomeIndex]?.restore(rec.id);
          },
        );
        if (regrown.length > 0) this.setFeedback(`${regrown.length} tree${regrown.length > 1 ? 's' : ''} regrew`, 2.0);
      }

      this.nearWarmth = !this.player.inWater && this.structures.isNearWarmth(this.player.box.x, this.player.box.y);
      const z = this.camera.zoom;
      const hw = this.canvas.width / z / 2;
      const hh = this.canvas.height / z / 2;
      const weatherView = { x: this.camera.x - hw, y: this.camera.y - hh, width: hw * 2, height: hh * 2 };
      const wx = this.weather.update(dt, this.getWeatherContext(), weatherView);
      const cloakSnowMitigation =
        this.gear.woolCloak && (wx.kind === 'snow' || wx.kind === 'blizzard') ? 0.65 : 1;
      const weatherSpeedMult = 1 - (1 - wx.speedMult) * cloakSnowMitigation;

      const nearTrees = this.visibleTrees({
        x: this.player.box.x - 42,
        y: this.player.box.y - 42,
        width: 84,
        height: 84,
      });

      this.player.update(
        this.map,
        this.input.axis(),
        this.input.down('ShiftLeft', 'ShiftRight'),
        dt,
        this.mountains,
        Math.random,
        this.input.consumePressed('Space'),
        this.water,
        divePressed,
        {
          oxygenDrainMult: this.gear.snorkel ? 0.55 : 1,
          gripDrainMult: this.gear.woolCloak ? 0.5 : 1,
          nearWarmth: this.nearWarmth,
          speedMult: (this.gear.swiftBoots ? 1.25 : 1) * weatherSpeedMult,
          extraBlocked: (box) => collidesWithTrees(nearTrees, box),
        },
      );
      for (const sp of this.mobs.nearbySpecies(this.player.box.x, this.player.box.y, 96)) {
        this.discoveredSpecies.add(sp);
      }
      if (this.player.autoSurfacedOutOfBreath) {
        this.setFeedback('Out of breath · Surfaced!', 2.0);
      }
      if (this.player.underwater !== this.lastUnderwaterState) {
        this.lastUnderwaterState = this.player.underwater;
        this.notifyHud();
      }
    }
    this.camera.zoomBy(this.input.takeWheel());
    const worldSpanW = this.map.infinite ? Infinity : this.map.width * T;
    const worldSpanH = this.map.infinite ? Infinity : this.map.height * T;
    this.camera.update(this.buildMode ? this.editX : this.player.box.x, this.buildMode ? this.editY : this.player.box.y, this.canvas.width, this.canvas.height, worldSpanW, worldSpanH, dt);
    this.treeAnim.update(dt);
    this.render(dt);
    requestAnimationFrame(this.frame);
  };

  /** Large deterministic regions give each forest a distinct ecological identity. */
  private biomeIndexAt(tileX: number, tileY: number): number {
    const gx = Math.floor(tileX / BIOME_REGION_TILES);
    const gy = Math.floor(tileY / BIOME_REGION_TILES);
    const roll = hash2(gx, gy, this.seed + 505);
    return Math.min(FOREST_BIOMES.length - 1, Math.floor(roll * FOREST_BIOMES.length));
  }

  private biomeAt = (tileX: number, tileY: number): Biome => {
    if (this.mountains.isHighForest(tileX, tileY)) return 'conifer';
    return FOREST_BIOMES[this.biomeIndexAt(tileX, tileY)];
  };

  private getWeatherContext(): WeatherContext {
    const px = this.buildMode ? this.editX : this.player.box.x;
    const py = this.buildMode ? this.editY : this.player.box.y;
    const tx = Math.floor(px / T);
    const ty = Math.floor(py / T);
    return {
      terrain: this.map.get(tx, ty),
      forestBiome: this.biomeAt(tx, ty),
      season: this.treeAnim.currentSeason,
      mountainZone: this.mountains.tileInfoAt(tx, ty).zone,
      sheltered: Boolean(this.interior || this.cave || this.player.underwater),
      nearWarmth: this.nearWarmth,
    };
  }

  getWeatherSnapshot(): WeatherSnapshot {
    return this.weather.snapshot();
  }

  setWeatherRegime(regime: WeatherRegime, durationSeconds = 36): void {
    this.weather.setRegime(regime, durationSeconds);
  }

  private visibleTrees(view: { x: number; y: number; width: number; height: number }): TreeInstance[] {
    const tx0 = Math.floor((view.x - 110) / T);
    const ty0 = Math.floor((view.y - 16) / T);
    const tx1 = Math.floor((view.x + view.width + 110) / T);
    const ty1 = Math.floor((view.y + view.height + 164) / T);
    const gx0 = Math.floor(tx0 / BIOME_REGION_TILES);
    const gx1 = Math.floor(tx1 / BIOME_REGION_TILES);
    const gy0 = Math.floor(ty0 / BIOME_REGION_TILES);
    const gy1 = Math.floor(ty1 / BIOME_REGION_TILES);

    const active = new Set<number>();
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const roll = hash2(gx, gy, this.seed + 505);
        active.add(Math.min(FOREST_BIOMES.length - 1, Math.floor(roll * FOREST_BIOMES.length)));
      }
    }
    // High mountain slopes always grow conifers, so include conifer (index 1) whenever elevation reaches hills
    if (!active.has(1)) {
      const forestThresh = DEFAULT_ZONE_THRESHOLDS.forest - 0.08;
      outer: for (let ty = ty0; ty <= ty1; ty += 8) {
        for (let tx = tx0; tx <= tx1; tx += 8) {
          if (this.mountains.elevationAt(tx, ty) >= forestThresh) {
            active.add(1);
            break outer;
          }
        }
      }
    }

    const out: TreeInstance[] = [];
    for (const idx of active) {
      out.push(...this.forests[idx].treesVisible(view));
    }
    return out;
  }

  private rustleNearbyTrees(trees: TreeInstance[]): void {
    const moveDx = this.player.box.x - this.lastPlayerX;
    const moveDy = this.player.box.y - this.lastPlayerY;
    this.lastPlayerX = this.player.box.x;
    this.lastPlayerY = this.player.box.y;
    const speed = Math.hypot(moveDx, moveDy);
    if (speed < 0.08 || this.treeAnim.type === 'still') return;

    const dirX = Math.abs(moveDx) > 0.05 ? moveDx : (this.player.facing === 'left' ? -1 : 1);
    for (const tree of trees) {
      const dx = tree.x - this.player.box.x;
      const dy = tree.y - this.player.box.y;
      if (Math.abs(dx) > 18 || dy < -6 || dy > 16) continue;
      if (Math.hypot(dx, dy) <= 18) {
        if (this.treeAnim.brushTree(tree.id, dirX, Math.min(1.5, speed * 0.5))) {
          this.particles.burst(tree, tree.season ?? this.treeAnim.currentSeason, 4, 12);
        }
      }
    }
  }

  private setFeedback(text: string, duration = 1.6): void {
    this.feedbackText = text;
    this.feedbackTimer = duration;
  }

  private formatMobTarget(mobHint: MobInteractionHint): { shortLabel: string; buttonLabel: string; hintText: string } {
    const shortLabel = mobHint.verb === 'Strike' ? 'STRIKE' : mobHint.verb.toUpperCase();
    return {
      shortLabel,
      buttonLabel: `${mobHint.actionLabel} [E]`,
      hintText: `E: ${mobHint.actionLabel}`,
    };
  }

  private findCollectableTarget(trees: TreeInstance[]): { shortLabel: string; buttonLabel: string; hintText: string } | null {
    if (this.player.climb || this.player.jumping) return null;
    if (this.cabinAtDoor()) return { shortLabel: 'ENTER', buttonLabel: 'Enter Cabin [E]', hintText: 'E: Enter Cabin' };
    if (!this.player.inWater && this.mountains.findNearestCave(this.player.box.x, this.player.box.y, 22)) {
      return { shortLabel: 'CAVE', buttonLabel: 'Enter Cave [E]', hintText: 'E: Enter Cave' };
    }
    const village = this.villageTarget();
    if (village) return village;

    if (this.player.inWater) {
      const seaNode = this.water.findNearestHarvestable(
        this.player.box.x,
        this.player.box.y,
        this.player.underwater,
      );
      if (seaNode) {
        const label = SEA_RESOURCE_LABELS[seaNode.type];
        return {
          shortLabel: label.toUpperCase(),
          buttonLabel: `Collect ${label} [E]`,
          hintText: `E: Collect ${label}`,
        };
      }
      if (this.player.underwater) {
        const uwMobHint = this.mobs.findNearestInteractable(
          this.player.box.x,
          this.player.box.y,
          28,
          true,
          true,
        );
        return uwMobHint ? this.formatMobTarget(uwMobHint) : null;
      }
    }

    const mobHint = this.mobs.findNearestInteractable(
      this.player.box.x,
      this.player.box.y,
      28,
      false,
      this.player.inWater,
    );
    const mobDist = mobHint
      ? Math.hypot(mobHint.mob.x - this.player.box.x, mobHint.mob.y - this.player.box.y)
      : Infinity;
    if (mobHint && (mobHint.verb === 'Strike' || mobHint.mob.disposition === 'hostile')) {
      return this.formatMobTarget(mobHint);
    }

    const facing = this.player.facing;
    const fx = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    const fy = facing === 'up' ? -1 : facing === 'down' ? 1 : 0;

    let treeTarget: TreeInstance | undefined;
    let bestTreeDist = 34;
    for (const tree of trees) {
      const dx = tree.x - this.player.box.x;
      const dy = tree.y - this.player.box.y;
      const distance = Math.hypot(dx, dy);
      if (distance > bestTreeDist || dx * fx + dy * fy < 0) continue;
      bestTreeDist = distance;
      treeTarget = tree;
    }

    const deposit = this.mountains.findNearestMineable(this.player.box.x, this.player.box.y, fx, fy, 28);
    const mineDist = deposit
      ? Math.hypot(deposit.x - this.player.box.x, deposit.y - this.player.box.y)
      : Infinity;

    const bestResDist = Math.min(treeTarget ? bestTreeDist : Infinity, deposit ? mineDist : Infinity);
    if (mobHint && mobDist <= bestResDist) {
      return this.formatMobTarget(mobHint);
    }

    if (deposit && (!treeTarget || mineDist <= bestTreeDist)) {
      const label = RESOURCE_LABELS[deposit.type];
      return {
        shortLabel: label.toUpperCase(),
        buttonLabel: `Collect ${label} [E]`,
        hintText: `E: Collect ${label}`,
      };
    }
    if (treeTarget) {
      return {
        shortLabel: 'WOOD',
        buttonLabel: 'Collect Wood [E]',
        hintText: 'E: Collect Wood',
      };
    }

    if (!this.player.inWater) {
    }
    return null;
  }

  private updateHarvestAvailability(trees: TreeInstance[]): void {
    this.showPrompt(this.findCollectableTarget(trees));
  }

  private showPrompt(target: { shortLabel: string; buttonLabel: string } | null): void {
    const active = target !== null;
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('can-harvest', active);
    }
    if (this.harvestButton) {
      this.harvestButton.hidden = !active;
      this.harvestButton.disabled = !active;
      if (target) {
        this.harvestButton.innerHTML = `E<br/>${target.shortLabel}`;
      }
    }
    if (this.collectToggle) {
      this.collectToggle.hidden = !active;
      this.collectToggle.disabled = !active;
      if (target) {
        this.collectToggle.textContent = target.buttonLabel;
      }
    }
  }

  private handleMobInteraction(): void {
    const mobOutcome = this.mobs.interactNearest(
      this.player.box.x,
      this.player.box.y,
      28,
      this.player.underwater,
      this.player.inWater,
      this.gear.sturdyBlade ? 30 : 18,
    );
    if (!mobOutcome) return;
    this.player.triggerHarvest();
    this.discoveredSpecies.add(mobOutcome.mob.species);
    const label = mobOutcome.mob.variantName;
    if (mobOutcome.kind === 'pet') {
      if (mobOutcome.tamedNow) {
        this.setFeedback(
          mobOutcome.rewardLabel
            ? `Tamed ${label}! ♥ +${mobOutcome.rewardAmount} ${mobOutcome.rewardLabel}`
            : `Tamed ${label}! ♥`,
          2.4,
        );
      } else if (mobOutcome.rewardLabel && mobOutcome.rewardAmount > 0) {
        this.wildLoot[mobOutcome.rewardLabel] = (this.wildLoot[mobOutcome.rewardLabel] ?? 0) + mobOutcome.rewardAmount;
        this.setFeedback(`Petted ${label} ♥ +${mobOutcome.rewardAmount} ${mobOutcome.rewardLabel}`);
      } else {
        this.setFeedback(`Petted ${label} ♥`);
      }
    } else if (mobOutcome.kind === 'soothe') {
      this.setFeedback(`Soothed ${label}`);
    } else if (mobOutcome.defeated) {
      if (mobOutcome.rewardLabel && mobOutcome.rewardAmount > 0) {
        this.wildLoot[mobOutcome.rewardLabel] = (this.wildLoot[mobOutcome.rewardLabel] ?? 0) + mobOutcome.rewardAmount;
        this.setFeedback(`Defeated ${label} +${mobOutcome.rewardAmount} ${mobOutcome.rewardLabel}`);
      } else {
        this.setFeedback(`Defeated ${label}`);
      }
    } else {
      this.setFeedback(`Fended ${label} (${Math.ceil(mobOutcome.mob.hp)}/${mobOutcome.mob.maxHp} HP)`);
    }
  }

  private harvestFacingTarget(trees: TreeInstance[]): void {
    if (!this.input.consumePressed('KeyE') || this.player.climb || this.player.jumping) return;
    if (this.cabinAtDoor()) {
      this.setIndoors(new InteriorScene());
      return;
    }
    const caveEntrance = !this.player.inWater ? this.mountains.findNearestCave(this.player.box.x, this.player.box.y, 22) : null;
    if (caveEntrance) {
      this.setCave(new CaveScene(caveEntrance, this.seed, this.minedCaveNodes));
      this.setFeedback('Entered Mountain Cavern', 2.0);
      return;
    }
    const village = this.villageTarget();
    if (village) {
      village.run();
      return;
    }

    if (this.player.inWater) {
      const seaOutcome = this.water.harvestNearest(this.player.box.x, this.player.box.y, this.player.underwater);
      if (seaOutcome) {
        this.player.triggerHarvest();
        this.seaResources[seaOutcome.node.type] += seaOutcome.gained;
        this.setFeedback(`+${seaOutcome.gained} ${SEA_RESOURCE_LABELS[seaOutcome.node.type]}`);
        return;
      }
      if (this.player.underwater) {
        this.handleMobInteraction();
        return;
      }
    }

    const mobHint = this.mobs.findNearestInteractable(
      this.player.box.x,
      this.player.box.y,
      28,
      false,
      this.player.inWater,
    );
    const mobDist = mobHint
      ? Math.hypot(mobHint.mob.x - this.player.box.x, mobHint.mob.y - this.player.box.y)
      : Infinity;
    if (mobHint && (mobHint.verb === 'Strike' || mobHint.mob.disposition === 'hostile')) {
      this.handleMobInteraction();
      return;
    }

    const facing = this.player.facing;
    const fx = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    const fy = facing === 'up' ? -1 : facing === 'down' ? 1 : 0;

    let treeTarget: TreeInstance | undefined;
    let bestTreeDist = 34;
    for (const tree of trees) {
      const dx = tree.x - this.player.box.x;
      const dy = tree.y - this.player.box.y;
      const distance = Math.hypot(dx, dy);
      if (distance > bestTreeDist || dx * fx + dy * fy < 0) continue;
      bestTreeDist = distance;
      treeTarget = tree;
    }

    const minePreview = this.mountains.findNearestMineable(this.player.box.x, this.player.box.y, fx, fy, 28);
    const mineDist = minePreview
      ? Math.hypot(minePreview.x - this.player.box.x, minePreview.y - this.player.box.y)
      : Infinity;

    const bestResDist = Math.min(treeTarget ? bestTreeDist : Infinity, minePreview ? mineDist : Infinity);
    if (mobHint && mobDist <= bestResDist) {
      this.handleMobInteraction();
      return;
    }

    const mineOutcome = this.mountains.mineNearest(this.player.box.x, this.player.box.y, fx, fy, 28);

    // Prefer an extractable mineral deposit if closer than any facing tree.
    if (mineOutcome && !mineOutcome.blockedReason && (!treeTarget || mineDist <= bestTreeDist)) {
      this.player.triggerHarvest();
      const gained = mineOutcome.gained + (this.gear.sturdyBlade ? 1 : 0);
      this.minerals[mineOutcome.deposit.type] += gained;
      this.particles.burstMineral(
        mineOutcome.deposit.x,
        mineOutcome.deposit.y,
        mineOutcome.deposit.type,
        mineOutcome.depleted ? 14 : 7,
      );
      this.setFeedback(`+${gained} ${RESOURCE_LABELS[mineOutcome.deposit.type]}`);
      return;
    }

    if (treeTarget) {
      this.player.triggerHarvest();
      const tx = Math.floor(treeTarget.x / T), ty = Math.floor(treeTarget.y / T);
      const biomeIdx = FOREST_BIOMES.indexOf(this.biomeAt(tx, ty));
      const forest = this.forests[biomeIdx];
      forest?.remove(treeTarget.id);
      this.felledTreeIds.add(treeTarget.id);
      this.treeLifecycle.recordFelled(treeTarget, T, biomeIdx, this.timeCycle.snapshot().day, false);
      const awayDir = treeTarget.x - this.player.box.x || (fx || 1);
      this.treeAnim.startFelling(treeTarget, awayDir);
      this.particles.burst(treeTarget, treeTarget.season ?? this.treeAnim.currentSeason, 14, 16);
      const gained = (treeTarget.size === 'large' ? 4 : treeTarget.size === 'medium' ? 3 : 1) + (this.gear.sturdyBlade ? 1 : 0);
      this.wood += gained;
      this.setFeedback(`+${gained} Wood`);
      return;
    }

    if (mineOutcome?.blockedReason) {
      this.player.triggerHarvest();
      this.particles.burstMineral(mineOutcome.deposit.x, mineOutcome.deposit.y, 'stone', 3);
      this.setFeedback(mineOutcome.blockedReason === 'too_steep' ? 'Too steep to mine' : 'Submerged deposit');
      return;
    }

  }

  private checkSummitReached(tx: number, ty: number): void {
    if (this.player.underwater) return;
    const summit = this.mountains.checkSummitDiscovery(tx, ty);
    if (!summit || this.discoveredSummits.has(summit.id)) return;
    this.discoveredSummits.add(summit.id);
    this.particles.burstMineral(this.player.box.x, this.player.box.y - 12, 'gold', 22);
    const title = MOUNTAIN_TITLES[summit.type];
    const meters = Math.round(summit.elevation.meters).toLocaleString();
    this.showBanner(`SUMMIT REACHED · ${title} · ${meters} m`);
  }

  private checkUnderwaterDiscovery(tx: number, ty: number): void {
    if (!this.player.underwater) return;
    const info = this.water.tileInfoAt(tx, ty);
    if (!this.discoveredUnderwater.has('first_dive')) {
      this.discoveredUnderwater.add('first_dive');
      this.showBanner(`UNDERWATER BIOME · ${info.biomeName}`);
      return;
    }
    if (
      (info.underwaterBiome === UnderwaterBiome.SunkenRuins ||
        info.underwaterBiome === UnderwaterBiome.DeepTrench) &&
      !this.discoveredUnderwater.has(info.underwaterBiome)
    ) {
      this.discoveredUnderwater.add(info.underwaterBiome);
      this.showBanner(`DISCOVERED · ${info.biomeName} · -${info.depthMeters} m`);
    }
  }

  private showBanner(message: string): void {
    if (this.summitToast) {
      this.summitToast.textContent = message;
      this.summitToast.hidden = false;
    }
    this.summitTimer = 3.8;
  }

  private updateColdVignette(): void {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('hazard-cold', !this.player.underwater && this.player.hazard === 'cold');
    document.body.classList.toggle('hazard-extreme', !this.player.underwater && this.player.hazard === 'extreme');
    document.body.classList.toggle('water-surface', this.player.waterMode === 'surface');
    document.body.classList.toggle('water-underwater', this.player.waterMode === 'underwater');
    document.body.classList.toggle(
      'water-low-oxygen',
      this.player.waterMode === 'underwater' && this.player.oxygen < LOW_OXYGEN_THRESHOLD,
    );
    document.body.classList.toggle('player-hurt', this.player.damageFlash > 0);
  }

  getInventoryState(): InventoryState {
    return {
      wood: this.wood,
      minerals: { ...this.minerals },
      seaResources: { ...this.seaResources },
      wildLoot: { ...this.wildLoot },
      gear: { ...this.gear },
    };
  }

  getGearBadges(): { key: GearKey; label: string; owned: boolean }[] {
    return [
      { key: 'sturdyBlade', label: 'Iron Kit', owned: this.gear.sturdyBlade },
      { key: 'snorkel', label: 'Snorkel', owned: this.gear.snorkel },
      { key: 'woolCloak', label: 'Wool Cloak', owned: this.gear.woolCloak },
      { key: 'swiftBoots', label: 'Swift Boots', owned: this.gear.swiftBoots },
      { key: 'shellBuckler', label: 'Shell Buckler', owned: this.gear.shellBuckler },
      { key: 'compass', label: 'Compass', owned: this.gear.compass },
    ];
  }

  craft(recipeId: string): { ok: boolean; message: string } {
    const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { ok: false, message: 'Unknown recipe' };
    if (recipe.structureKind && (this.player.inWater || this.player.climb)) {
      return { ok: false, message: 'Move onto flat land to build' };
    }
    if (recipe.structureKind && this.interior) return { ok: false, message: 'Go outside to build' };
    const inv = this.getInventoryState();
    if (!canCraft(inv, recipe) || !spendRecipeCosts(inv, recipe)) {
      return { ok: false, message: 'Not enough resources' };
    }

    this.wood = inv.wood;
    Object.assign(this.minerals, inv.minerals);
    Object.assign(this.seaResources, inv.seaResources);
    Object.assign(this.wildLoot, inv.wildLoot);
    Object.assign(this.gear, inv.gear);

    let msg = `Crafted ${recipe.name}!`;
    if (recipe.healAmount) {
      const gainedHp = this.player.heal(recipe.healAmount);
      if (recipe.id === 'ration_kelp') {
        this.player.oxygen = Math.min(MAX_OXYGEN, this.player.oxygen + 35);
      }
      msg = gainedHp > 0 ? `${recipe.name}: +${gainedHp} HP` : `${recipe.name} used ♥`;
    } else if (recipe.structureKind) {
      const fx = this.player.facing === 'left' ? -1 : this.player.facing === 'right' ? 1 : 0;
      const fy = this.player.facing === 'up' ? -1 : this.player.facing === 'down' ? 1 : 0;
      const rawSx = this.player.box.x + fx * 18;
      const rawSy = this.player.box.y + (fy === 0 ? -14 : fy * 18);
      const sx = this.map.infinite ? rawSx : Math.max(T, Math.min(this.map.width * T - T, rawSx));
      const sy = this.map.infinite ? rawSy : Math.max(T, Math.min(this.map.height * T - T, rawSy));
      this.structures.place(recipe.structureKind, sx, sy);
      msg = recipe.structureKind === 'campfire' ? 'Campfire lit! Warmth & glow nearby' : 'Cabin built! Press E near door to rest';
    } else if (recipe.gearKey === 'compass') {
      msg = 'Golden Compass equipped · Summits & Ruins charted!';
    }

    this.setFeedback(msg, 2.4);
    this.saveProgress();
    return { ok: true, message: msg };
  }

  saveProgress(): boolean {
    return saveWorldState({
      version: 1,
      savedAt: Date.now(),
      seed: this.seed,
      playerX: this.player.box.x,
      playerY: this.player.box.y,
      hp: this.player.hp,
      oxygen: this.player.oxygen,
      elapsedTimeSeconds: this.timeCycle.getElapsedSeconds(),
      season: this.treeAnim.currentSeason,
      animationType: this.treeAnim.type,
      wood: this.wood,
      minerals: { ...this.minerals },
      seaResources: { ...this.seaResources },
      wildLoot: { ...this.wildLoot },
      gear: { ...this.gear },
      structures: [...this.structures.getAll()],
      npcs: this.npcs.getState(),
      territory: this.territory.serialize(),
      roads: this.roads.serialize(),
      terrainEdits: this.terrainEdits.serialize(),
      buildCostMode: this.buildCostMode,
      stash: structuredClone(this.stash),
      coins: this.coins,
      discoveredSummits: [...this.discoveredSummits],
      discoveredUnderwater: [...this.discoveredUnderwater],
      discoveredSpecies: [...this.discoveredSpecies],
      felledTreeIds: this.treeLifecycle.serializeIds(),
      felledTrees: this.treeLifecycle.serialize(),
      minedCaveNodes: Object.fromEntries(this.minedCaveNodes),
      weather: this.weather.serialize(),
    });
  }

  drawWorldMap(mapCanvas: HTMLCanvasElement): void {
    const mctx = mapCanvas.getContext('2d');
    if (!mctx) return;
    const w = mapCanvas.width;
    const h = mapCanvas.height;
    mctx.imageSmoothingEnabled = false;
    mctx.clearRect(0, 0, w, h);

    const centerTx = Math.floor(this.player.box.x / T);
    const centerTy = Math.floor(this.player.box.y / T);
    const minTx = centerTx - Math.floor(w / 2);
    const minTy = centerTy - Math.floor(h / 2);
    const season = this.treeAnim.currentSeason;
    const zt = DEFAULT_ZONE_THRESHOLDS;

    const img = mctx.createImageData(w, h);
    const data = img.data;
    const forestRGB: readonly [number, number, number] =
      season === 'autumn'
        ? [158, 83, 43]
        : season === 'winter'
          ? [140, 168, 186]
          : season === 'spring'
            ? [76, 163, 88]
            : [47, 109, 60];
    const grassRGB: readonly [number, number, number] =
      season === 'winter' ? [184, 200, 214] : season === 'autumn' ? [126, 148, 66] : [91, 163, 67];

    for (let py = 0; py < h; py++) {
      const ty = minTy + py;
      for (let px = 0; px < w; px++) {
        const tx = minTx + px;
        const raw = this.terrainEdits.get(tx, ty) ?? sampleRawTerrain(tx, ty, this.seed);
        let r: number;
        let g: number;
        let b: number;

        if (raw === Terrain.DeepWater) {
          r = 29;
          g = 78;
          b = 137;
          if (this.gear.compass && px % 5 === 0 && py % 5 === 0) {
            const wi = this.water.tileInfoAt(tx, ty);
            if (wi.underwaterBiome === UnderwaterBiome.SunkenRuins) {
              r = 94;
              g = 234;
              b = 212;
            }
          }
        } else if (raw === Terrain.Water) {
          r = 47;
          g = 127;
          b = 193;
        } else if (raw === Terrain.Sand) {
          r = 220;
          g = 199;
          b = 133;
        } else {
          const e = this.mountains.elevationAt(tx, ty);
          if (e >= zt.summit) {
            r = 238;
            g = 245;
            b = 252;
          } else if (e >= zt.snow) {
            r = 199;
            g = 217;
            b = 235;
          } else if (e >= zt.rocky) {
            r = 118;
            g = 130;
            b = 150;
          } else if (e >= zt.forest || raw === Terrain.Forest) {
            [r, g, b] = forestRGB;
          } else {
            [r, g, b] = grassRGB;
          }
        }

        const off = (py * w + px) * 4;
        data[off] = r;
        data[off + 1] = g;
        data[off + 2] = b;
        data[off + 3] = 255;
      }
    }
    mctx.putImageData(img, 0, 0);

    // Territory boundaries, coloured by owner
    for (const c of this.territory.getClaims()) {
      const zx = c.x / T - minTx;
      const zy = c.y / T - minTy;
      const zr = c.radius / T;
      mctx.strokeStyle = c.owner === PLAYER_OWNER ? 'rgba(74, 222, 128, 0.6)' : 'rgba(96, 165, 250, 0.55)';
      mctx.lineWidth = 1;
      mctx.beginPath();
      mctx.arc(zx, zy, zr, 0, Math.PI * 2);
      mctx.stroke();
    }

    // Nearby summits (charted if discovered or Compass equipped)
    for (const m of this.mountains.getMountains(centerTx, centerTy)) {
      const known = this.gear.compass || this.discoveredSummits.has(m.id);
      if (!known) continue;
      const mx = m.position.tx - minTx;
      const my = m.position.ty - minTy;
      if (mx < -4 || my < -4 || mx > w + 4 || my > h + 4) continue;
      mctx.fillStyle = '#0f172a';
      mctx.fillRect(mx - 3, my - 3, 7, 7);
      mctx.fillStyle = this.discoveredSummits.has(m.id) ? '#ffe066' : '#f59e0b';
      mctx.fillRect(mx - 2, my - 2, 5, 5);
    }

    // Built campfires & cabins within view
    for (const s of this.structures.getAll()) {
      const px = Math.round(s.x / T - minTx);
      const py = Math.round(s.y / T - minTy);
      if (px < -4 || py < -4 || px > w + 4 || py > h + 4) continue;
      mctx.fillStyle = '#0f172a';
      mctx.fillRect(px - 3, py - 3, 6, 6);
      mctx.fillStyle = s.kind === 'cabin' ? '#ff9f43' : '#ff5e3a';
      mctx.fillRect(px - 2, py - 2, 4, 4);
    }

    // Inter-village trade caravans
    for (const c of this.npcs.getCaravans()) {
      const cx = Math.round(c.x / T - minTx);
      const cy = Math.round(c.y / T - minTy);
      if (cx < -4 || cy < -4 || cx > w + 4 || cy > h + 4) continue;
      mctx.fillStyle = '#0f172a';
      mctx.fillRect(cx - 2, cy - 2, 5, 5);
      mctx.fillStyle = '#fde047';
      mctx.fillRect(cx - 1, cy - 1, 3, 3);
    }

    // Active raid threats
    for (const raid of this.npcs.activeRaids()) {
      for (const raider of raid.raiders) {
        const rx = Math.round(raider.x / T - minTx);
        const ry = Math.round(raider.y / T - minTy);
        if (rx < -4 || ry < -4 || rx > w + 4 || ry > h + 4) continue;
        mctx.fillStyle = '#0f172a';
        mctx.fillRect(rx - 2, ry - 2, 5, 5);
        mctx.fillStyle = '#ef4444';
        mctx.fillRect(rx - 1, ry - 1, 3, 3);
      }
    }

    // Player beacon at atlas center
    const plx = Math.floor(w / 2);
    const ply = Math.floor(h / 2);
    mctx.fillStyle = '#0f172a';
    mctx.fillRect(plx - 4, ply - 4, 9, 9);
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(plx - 3, ply - 3, 7, 7);
    mctx.fillStyle = '#38bdf8';
    mctx.fillRect(plx - 2, ply - 2, 5, 5);

    const legend = typeof document !== 'undefined' ? document.getElementById('map-legend') : null;
    if (legend) {
      legend.textContent = `X ${centerTx} · Y ${centerTy}  |  ● YOU · ▲ SUMMIT · ★ CABIN · ◆ CARAVAN · ■ RAIDER`;
    }
  }

  private ownsMountain = (tx: number, ty: number): boolean => this.mountains.owns(tx, ty);

  private render(dt: number): void {
    const { ctx, canvas, camera } = this;
    const z = camera.zoom;
    const time = this.treeAnim.time;
    const season = this.treeAnim.currentSeason;
    const timeSnap = this.timeCycle.snapshot();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.player.underwater ? '#071528' : '#0b1020';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(z, 0, 0, z, Math.round(canvas.width / 2 - camera.x * z), Math.round(canvas.height / 2 - camera.y * z));
    const hw = canvas.width / z / 2, hh = canvas.height / z / 2;
    const view = { x: camera.x - hw, y: camera.y - hh, width: hw * 2, height: hh * 2 };

    const focus = this.buildMode ? { x: this.editX, y: this.editY } : this.player.box;
    const simDt = this.buildMode ? 0 : dt;
    this.water.update(view, simDt, focus.x, focus.y, this.player.inWater, this.player.underwater, time);
    const mobAttacks = this.buildMode ? [] : this.mobs.update(view, dt, time, {
      x: this.player.box.x,
      y: this.player.box.y,
      running: this.player.running,
      inWater: this.player.inWater,
      underwater: this.player.underwater,
    });
    this.territory.syncVillages(this.npcs.allSettlements());
    this.territory.syncOutposts(this.structures.getAll());
    if (!this.buildMode) {
      const clock = this.timeCycle.snapshot();
      this.npcs.update(view, dt, clock.day, this.mobs.getActiveMobs(), this.mountains, this.water, clock.progress);
      for (const road of this.npcs.takeNewRoads()) this.roads.add(road.x, road.y);
      for (const alert of this.npcs.takeAlerts()) this.setFeedback(alert, 3.2);
      const popup = this.npcs.chat(dt, this.player.box.x, this.player.box.y, this.wallet());
      if (popup) this.onVillagerPopup?.(popup);
    }
    for (const atk of mobAttacks) {
      const dmg = this.gear.shellBuckler ? Math.max(1, Math.round(atk.damage * 0.65)) : atk.damage;
      const dealt = this.player.takeDamage(dmg, atk.mob.x, atk.mob.y, this.map, this.water);
      if (dealt > 0) {
        const label = atk.mob.variantName;
        this.setFeedback(
          this.player.rescuedThisFrame
            ? `Rescued from ${label}! HP restored`
            : `${label} attacked (-${dealt} HP)`,
          1.8,
        );
      }
    }

    if (this.player.underwater) {
      this.water.drawUnderwaterGround(ctx, view, time);
      this.harvestFacingTarget([]);
      this.updateHarvestAvailability([]);
      const items = [
        ...this.water.getDepthItems(ctx, view, true, time),
        ...this.mobs.getDepthItems(ctx, view, season, time, true),
        { y: this.player.box.y, draw: () => this.player.draw(ctx) },
      ].sort((a, b) => a.y - b.y);
      for (const item of items) item.draw();
      this.water.drawParticles(ctx);
      this.mobs.drawParticles(ctx);
      if (timeSnap.nightFactor > 0.15) {
        ctx.fillStyle = `rgba(4, 10, 26, ${(timeSnap.nightFactor * 0.24).toFixed(2)})`;
        ctx.fillRect(view.x - 4, view.y - 4, view.width + 8, view.height + 8);
      }
    } else {
      this.mountains.drawGround(ctx, view);
      this.landChunks.prepare(
        view,
        {
          map: this.map,
          tileRenderer: this.tileRenderer,
          tileSize: T,
          seed: this.seed,
          season,
          biomeAt: this.biomeAt,
          ownsMountain: this.ownsMountain,
          groundRank: this.groundRank,
        },
        2.5,
        2,
      );

      const span = CHUNK_TILES * T;
      const minCx = Math.floor((view.x - T) / span);
      const minCy = Math.floor((view.y - T) / span);
      const maxCx = Math.floor((view.x + view.width + T) / span);
      const maxCy = Math.floor((view.y + view.height + T) / span);

      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const ox = cx * CHUNK_TILES;
          const oy = cy * CHUNK_TILES;
          const baked = this.landChunks.get(cx, cy);
          if (baked) {
            const wOffs = baked.waterOffsets;
            for (let i = 0; i < wOffs.length; i++) {
              const k = wOffs[i];
              this.water.drawSurfaceTile(ctx, ox + (k & 15), oy + (k >> 4), time, season);
            }
            const mOffs = baked.mountainOffsets;
            for (let i = 0; i < mOffs.length; i++) {
              const k = mOffs[i];
              const mx = ox + (k & 15);
              const my = oy + (k >> 4);
              if (!this.mountains.isReady(mx, my)) {
                ctx.fillStyle = TERRAIN[this.map.get(mx, my)].color;
                ctx.fillRect(mx * T, my * T, T, T);
              }
            }
            if (baked.hasLand) {
              ctx.drawImage(baked.surface as CanvasImageSource, ox * T, oy * T);
            }
          } else {
            for (let ly = 0; ly < CHUNK_TILES; ly++) {
              for (let lx = 0; lx < CHUNK_TILES; lx++) this.drawTile(ox + lx, oy + ly, time, season);
            }
            for (let ly = 0; ly < CHUNK_TILES; ly++) {
              for (let lx = 0; lx < CHUNK_TILES; lx++) this.blendEdges(ox + lx, oy + ly, time, season);
            }
          }
        }
      }

      const villageHomes = this.npcs.getHouseSites();
      this.buildings.drawGround(ctx, [...this.structures.getAll(), ...villageHomes], view, season, this.roads);
      this.roadRenderer.draw(ctx, this.roads, view, season);
      drawBorders(ctx, borderDots(this.territory, view), time);

      const standingTrees = this.visibleTrees(view);
      this.mountains.updateWildlife(view, simDt, focus.x, focus.y, time);
      if (!this.buildMode) {
        this.rustleNearbyTrees(standingTrees);
        this.harvestFacingTarget(standingTrees);
        this.updateHarvestAvailability(standingTrees);
      }

      const fellingTrees = this.treeAnim.getFellingTrees();
      const renderTrees = fellingTrees.length > 0 ? [...standingTrees, ...fellingTrees] : standingTrees;
      this.treeCache.prewarm(renderTrees, season, 4);

      this.particles.update(
        standingTrees,
        season,
        this.treeAnim.type,
        time,
        this.treeAnim.strength,
        this.treeAnim.angle,
        dt,
      );

      this.treeLifecycle.drawStumps(ctx, view, timeSnap.day);

      drawTrees(ctx, renderTrees, {
        cache: this.treeCache,
        season,
        camera: { x: 0, y: 0 },
        focus: { x: focus.x, y: focus.y },
        windTime: time,
        windStrength: this.treeAnim.strength,
        animationType: this.treeAnim.type,
        previousAnimationType: this.treeAnim.previousType,
        animationBlend: this.treeAnim.blend,
        windAngle: this.treeAnim.angle,
        interactions: this.treeAnim.getInteractions(),
        entities: [
          ...(this.buildMode ? [] : [{ y: this.player.box.y, draw: () => this.player.draw(ctx) }]),
          ...this.buildings.getDepthItems(ctx, [...this.structures.getAll(), ...villageHomes], view, season, time),
          ...this.npcs.getHouses().map((house) => ({ y: house.y + 0.1, draw: () => drawNpcHouseSign(ctx, house) })),
          ...this.mountains.depthItems(ctx, view, time, false),
          ...this.water.getDepthItems(ctx, view, false, time),
          ...this.mobs.getDepthItems(ctx, view, season, time),
          ...this.npcs.getDepthItems(ctx, view, time),
        ],
      });
      this.particles.draw(ctx);
      this.water.drawParticles(ctx);
      this.mobs.drawParticles(ctx);

      if (timeSnap.darknessAlpha > 0.01) {
        ctx.fillStyle = `rgba(${timeSnap.overlayColor}, ${timeSnap.darknessAlpha.toFixed(2)})`;
        ctx.fillRect(view.x - 4, view.y - 4, view.width + 8, view.height + 8);
      }
      this.structures.drawWarmthHalos(ctx, view, timeSnap.nightFactor, time);
      if (timeSnap.nightFactor > 0.15) {
        this.drawNightFireflies(ctx, view, time, timeSnap.nightFactor);
      }
      this.weather.drawParticles(ctx, view);
      if (!this.buildMode) {
        const psx = canvas.width / 2 + (this.player.box.x - camera.x) * z;
        const psy = canvas.height / 2 + (this.player.box.y - 6 - camera.y) * z;
        this.weather.drawVisibility(ctx, canvas.width, canvas.height, psx, psy);
      }
    }

    if (this.buildMode) this.drawBuildGhostPreview(ctx);
    if (!this.buildMode && !this.player.underwater) this.drawSpeech();

    const tx = Math.floor(this.player.box.x / T), ty = Math.floor(this.player.box.y / T);
    this.checkSummitReached(tx, ty);
    this.checkUnderwaterDiscovery(tx, ty);
    this.updateColdVignette();

    const shown = this.buildMode ? focus : this.player.box;
    const text = `X ${Math.floor(shown.x / T)} · Y ${Math.floor(shown.y / T)}`;
    if (this.status.textContent !== text) this.status.textContent = text;
    this.showFeedbackToast();
  }

  private drawBuildGhostPreview(ctx: CanvasRenderingContext2D): void {
    const p = this.editorPointerWorld;
    if (!p || this.buildTool === 'move') return;
    const tx = Math.floor(p.x / T);
    const ty = Math.floor(p.y / T);
    const affordable = canAffordBuild(this.buildTool, this.buildCostMode, {
      wood: this.wood,
      stone: this.minerals.stone,
    });

    if (this.buildTool === 'cabin' || this.buildTool === 'campfire') {
      const valid = this.canPlaceStructure(this.buildTool, p.x, p.y) && affordable;
      ctx.fillStyle = valid ? 'rgba(99, 212, 113, 0.34)' : 'rgba(239, 68, 68, 0.34)';
      ctx.strokeStyle = valid ? '#63d471' : '#f87171';
      ctx.lineWidth = 1;
      if (this.buildTool === 'cabin') {
        ctx.fillRect(p.x - 24, p.y - 16, 48, 18);
        ctx.strokeRect(p.x - 24, p.y - 16, 48, 18);
        const dir = [
          { dx: 0, dy: 8 },
          { dx: -28, dy: -6 },
          { dx: 0, dy: -22 },
          { dx: 28, dy: -6 },
        ][this.buildRotation];
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(Math.round(p.x + dir.dx - 2), Math.round(p.y + dir.dy - 2), 4, 4);
      } else {
        ctx.fillRect(p.x - 6, p.y - 5, 12, 8);
        ctx.strokeRect(p.x - 6, p.y - 5, 12, 8);
      }
      return;
    }

    let valid = false;
    if (this.buildTool === 'road') {
      valid = !this.roads.has(tx, ty) && this.isClearGround(tx, ty) && affordable;
    } else if (isTerrainBrush(this.buildTool)) {
      valid = this.canPaintTerrainAt(tx, ty, this.buildTool) && affordable;
    } else if (this.buildTool === 'erase') {
      valid = true;
    }

    ctx.fillStyle = this.buildTool === 'erase'
      ? 'rgba(245, 158, 11, 0.32)'
      : valid ? 'rgba(99, 212, 113, 0.32)' : 'rgba(239, 68, 68, 0.32)';
    ctx.strokeStyle = this.buildTool === 'erase' ? '#fbbf24' : valid ? '#63d471' : '#f87171';
    ctx.lineWidth = 1;
    ctx.fillRect(tx * T, ty * T, T, T);
    ctx.strokeRect(tx * T + 0.5, ty * T + 0.5, T - 1, T - 1);
  }

  /** Villager speech bubbles, drawn in screen pixels above the night tint. */
  private drawSpeech(): void {
    const { ctx, canvas, camera } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const s of this.npcs.speech()) {
      drawBubble(ctx, canvas.width / 2 + (s.x - camera.x) * camera.zoom, canvas.height / 2 + (s.y - camera.y) * camera.zoom, s.text);
    }
    ctx.restore();
  }

  private showFeedbackToast(): void {
    if (this.feedbackToast) {
      const message = this.feedbackTimer > 0 ? this.feedbackText : '';
      if (this.feedbackToast.textContent !== message) this.feedbackToast.textContent = message;
      this.feedbackToast.hidden = message === '';
    }
  }

  private drawNightFireflies(
    ctx: CanvasRenderingContext2D,
    view: { x: number; y: number; width: number; height: number },
    time: number,
    nightFactor: number,
  ): void {
    const gx0 = Math.floor(view.x / (T * 4)) - 1;
    const gx1 = Math.ceil((view.x + view.width) / (T * 4)) + 1;
    const gy0 = Math.floor(view.y / (T * 4)) - 1;
    const gy1 = Math.ceil((view.y + view.height) / (T * 4)) + 1;

    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        if (hash2(gx, gy, this.seed + 909) > 0.34) continue;
        const tx = gx * 4 + 2;
        const ty = gy * 4 + 2;
        if (!this.map.inBounds(tx, ty)) continue;
        const ter = this.map.get(tx, ty);
        if (ter === Terrain.Water || ter === Terrain.DeepWater || this.mountains.owns(tx, ty)) continue;

        const phase = hash2(gx, gy, this.seed + 911) * Math.PI * 2;
        const pulse = 0.45 + 0.55 * Math.sin(time * 2.6 + phase);
        if (pulse < 0.25) continue;
        const fx = tx * T + Math.sin(time * 0.9 + phase) * 8;
        const fy = ty * T - 6 + Math.cos(time * 1.1 + phase * 1.3) * 5;
        ctx.fillStyle = `rgba(218, 255, 130, ${(pulse * nightFactor * 0.78).toFixed(2)})`;
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
    }
  }

  /** Which ground creeps over which: grass over dirt, dirt over sand, any soil over mountain rock. */
  private groundRank = (x: number, y: number): number => {
    if (!this.map.inBounds(x, y)) return -1;
    if (this.mountains.owns(x, y)) return 0;
    const t = this.map.get(x, y);
    if (t === Terrain.Water || t === Terrain.DeepWater) return -1;
    return t === Terrain.Sand ? 1 : t === Terrain.Forest ? 2 : 3;
  };

  private blendEdges(x: number, y: number, time: number, season: Season): void {
    const ctx = this.ctx;
    for (const spill of spillsFor(x, y, T, this.groundRank)) {
      ctx.save();
      ctx.beginPath();
      for (const [rx, ry, w, h] of spill.rects) ctx.rect(x * T + rx, y * T + ry, w, h);
      ctx.clip();
      // Paint the neighbour's own texture, shifted into this tile.
      ctx.translate((x - spill.nx) * T, (y - spill.ny) * T);
      this.drawTile(spill.nx, spill.ny, time, season);
      ctx.restore();
    }
  }

  private drawTile(x: number, y: number, time: number, season: Season): void {
    const t = this.map.get(x, y), ctx = this.ctx;
    if (t === Terrain.Water || t === Terrain.DeepWater) {
      this.water.drawSurfaceTile(ctx, x, y, time, season);
      return;
    }
    if (this.mountains.owns(x, y)) {
      // Engine chunks are already on screen; fill with a flat color only while one is still painting.
      if (!this.mountains.isReady(x, y)) {
        ctx.fillStyle = TERRAIN[t].color;
        ctx.fillRect(x * CONFIG.tileSize, y * CONFIG.tileSize, CONFIG.tileSize, CONFIG.tileSize);
      }
      return;
    }
    this.tileRenderer.drawTile(ctx, this.map, x, y, this.seed, time, season, this.biomeAt(x, y));
  }
}
