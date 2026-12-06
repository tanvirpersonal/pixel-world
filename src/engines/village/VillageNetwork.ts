import type { ClimbWorld } from '../../player/Climbing';
import type { SwimWorld } from '../../player/Swimming';
import type { MobEntity } from '../../mobs/MobTypes';
import type { TileMap } from '../../world/TileMap';
import { hash2 } from '../../world/WorldGenerator';
import { CaravanManager, type Caravan } from './Caravans';
import { NpcManager } from './NpcManager';
import { generateVillageLayout } from './VillageGenerator';
import type { Tile } from './Pathfinding';
import type { VillagerPopup } from './Chatter';
import type { Raider } from './Raids';
import type { Wallet } from './Trade';
import type { NpcCitizen, NpcDepthItem, NpcHouse, NpcSettlement, NpcWorldState } from './NpcTypes';

const NAMES = ['Greenhaven', 'Stonebrook', 'Ashford', 'Willowmere'];
/** Distance, in tiles, between neighbouring villages. */
export const VILLAGE_SPACING = 70;
export const VILLAGE_TERRITORY_RADIUS = 240;
export const OUTPOST_TERRITORY_RADIUS = 128;
const SEED_STEP = 10007;
type View = { x: number; y: number; width: number; height: number };

export interface ActiveRaidInfo {
  readonly villageName: string;
  readonly raiderCount: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly raiders: readonly Raider[];
}

export interface TerritoryZone {
  readonly owner: string;
  readonly kind: 'village' | 'outpost';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** The home village plus neighbouring villages. Each village keeps its own citizens, houses, economy and raids. */
export class VillageNetwork {
  private readonly villages: NpcManager[] = [];
  private readonly caravans: CaravanManager;
  private readonly mapRef: TileMap;
  private readonly tSize: number;
  private focus = 0;

  constructor(map: TileMap, seed: number, tileSize: number, centerX: number, centerY: number, saved?: NpcWorldState, count = 2) {
    this.mapRef = map;
    this.tSize = tileSize;
    this.villages.push(new NpcManager(map, seed, tileSize, centerX, centerY, saved));
    const home = this.villages[0].getState().settlements[0];
    const extras = saved?.extraVillages;
    for (let i = 1; i < count; i++) {
      const vSeed = seed + i * SEED_STEP;
      const prev = extras?.[i - 1];
      if (prev) { this.villages.push(new NpcManager(map, vSeed, tileSize, prev.settlements[0].centerX, prev.settlements[0].centerY, prev, { idPrefix: `v${i}-`, name: NAMES[i % NAMES.length] })); continue; }
      const angle = hash2(seed, i, 4242) * Math.PI * 2;
      const cx = home.centerX + Math.cos(angle) * VILLAGE_SPACING * tileSize * i;
      const cy = home.centerY + Math.sin(angle) * VILLAGE_SPACING * tileSize * i;
      if (!generateVillageLayout(map, vSeed, cx, cy, tileSize)) continue;
      this.villages.push(new NpcManager(map, vSeed, tileSize, cx, cy, undefined, { idPrefix: `v${i}-`, name: NAMES[i % NAMES.length] }));
    }
    this.caravans = new CaravanManager(this.allSettlements());
  }

  get count(): number { return this.villages.length; }
  getVillages(): readonly NpcManager[] { return this.villages; }

  allSettlements(): NpcSettlement[] {
    return this.villages.flatMap((v) => v.getState().settlements);
  }

  getCaravans(): readonly Caravan[] { return this.caravans.getAll(); }
  nearestCaravan(x: number, y: number, reach = 26): Caravan | null { return this.caravans.nearest(x, y, reach); }
  caravanConversation(caravan: Caravan) { return this.caravans.conversation(caravan, this.allSettlements()); }
  tradeWithCaravan(caravanId: string, offerId: string, wallet: Wallet) {
    return this.caravans.tradeWith(caravanId, offerId, wallet, this.allSettlements());
  }

  activeRaids(): ActiveRaidInfo[] {
    const out: ActiveRaidInfo[] = [];
    for (const v of this.villages) {
      const raid = v.getRaid();
      if (!raid || raid.raiders.length === 0) continue;
      const s = v.getState().settlements[0];
      out.push({
        villageName: s.name,
        raiderCount: raid.raiders.length,
        centerX: s.centerX,
        centerY: s.centerY,
        raiders: raid.raiders,
      });
    }
    return out;
  }

  territoryZones(structures: readonly { kind: string; x: number; y: number }[] = []): TerritoryZone[] {
    const zones: TerritoryZone[] = [];
    for (const s of this.allSettlements()) {
      zones.push({
        owner: s.name,
        kind: 'village',
        x: s.centerX,
        y: s.centerY,
        radius: VILLAGE_TERRITORY_RADIUS + Math.min(80, s.houseIds.length * 10),
      });
    }
    for (const st of structures) {
      if (st.kind !== 'cabin') continue;
      zones.push({ owner: 'Your Outpost', kind: 'outpost', x: st.x, y: st.y, radius: OUTPOST_TERRITORY_RADIUS });
    }
    return zones;
  }

  territoryAt(x: number, y: number, structures: readonly { kind: string; x: number; y: number }[] = []): TerritoryZone | null {
    for (const z of this.territoryZones(structures)) {
      if (Math.hypot(z.x - x, z.y - y) <= z.radius) return z;
    }
    return null;
  }

  getState(): NpcWorldState {
    const home = this.villages[0].getState();
    return { ...home, extraVillages: this.villages.slice(1).map((v) => v.getState()) };
  }

  /** All street tiles and houses, for road loading and tree clearances. */
  allStates(): NpcWorldState[] { return this.villages.map((v) => v.getState()); }

  getCitizens(): NpcCitizen[] { return this.villages.flatMap((v) => [...v.getCitizens()]); }
  getPopulation(): number { return this.villages.reduce((n, v) => n + v.getPopulation(), 0); }

  update(view: View, dt: number, day: number, mobs: readonly MobEntity[] = [], mountain?: ClimbWorld, water?: SwimWorld, progress = 0.3): void {
    const cx = view.x + view.width / 2, cy = view.y + view.height / 2;
    let best = Infinity;
    this.villages.forEach((v, i) => {
      const s = v.getState().settlements[0];
      const d = Math.hypot(s.centerX - cx, s.centerY - cy);
      if (d < best) { best = d; this.focus = i; }
      v.update(view, dt, day, mobs, mountain, water, progress);
    });
    this.caravans.update(dt, this.mapRef, this.tSize, this.allSettlements());
  }

  getHouses(): NpcHouse[] { return this.villages.flatMap((v) => v.getHouses()); }
  getHouseSites() { return this.villages.flatMap((v) => v.getHouseSites()); }
  getDepthItems(ctx: CanvasRenderingContext2D, view: View, time: number): NpcDepthItem[] {
    return [
      ...this.villages.flatMap((v) => v.getDepthItems(ctx, view, time)),
      ...this.caravans.getDepthItems(ctx, view, time),
    ];
  }

  nearestCitizen(x: number, y: number, reach = 22): NpcCitizen | null {
    let best: NpcCitizen | null = null, bestD = Infinity;
    for (const v of this.villages) {
      const n = v.nearestCitizen(x, y, reach);
      if (n) { const d = Math.hypot(n.x - x, n.y - y); if (d < bestD) { best = n; bestD = d; } }
    }
    return best;
  }
  houseAtDoor(x: number, y: number, reach = 20): NpcHouse | null {
    for (const v of this.villages) { const h = v.houseAtDoor(x, y, reach); if (h) return h; }
    return null;
  }
  residentsAtHome(houseId: string): NpcCitizen[] { return this.villages.flatMap((v) => v.residentsAtHome(houseId)); }

  private ownerOf(npcId: string): NpcManager | undefined { return this.villages.find((v) => v.getCitizens().some((n) => n.id === npcId)); }
  conversation(id: string) { return this.ownerOf(id)?.conversation(id) ?? null; }
  tradeWith(id: string, offerId: string, wallet: Wallet) { return this.ownerOf(id)?.tradeWith(id, offerId, wallet) ?? { ok: false, message: 'That offer is gone' }; }
  answer(npcId: string, replyId: string, wallet: Wallet) { return this.ownerOf(npcId)?.answer(npcId, replyId, wallet) ?? { ok: false, message: '' }; }
  /** The report is for the village the player is closest to. */
  report() { return this.villages[this.focus].report(); }

  chat(dt: number, x: number, y: number, wallet: Wallet): VillagerPopup | null {
    let popup: VillagerPopup | null = null;
    for (const v of this.villages) popup = v.chat(dt, x, y, wallet) ?? popup;
    return popup;
  }
  speech() { return this.villages.flatMap((v) => v.speech()); }
  takeNewRoads(): Tile[] { return this.villages.flatMap((v) => v.takeNewRoads()); }
  takeAlerts(): string[] { return [...this.villages.flatMap((v) => v.takeAlerts()), ...this.caravans.takeAlerts()]; }
}
