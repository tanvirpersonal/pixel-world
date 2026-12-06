import type { ClimbWorld } from '../../player/Climbing';
import type { SwimWorld } from '../../player/Swimming';
import type { MobEntity } from '../../mobs/MobTypes';
import type { TileMap } from '../../world/TileMap';
import { hash2 } from '../../world/WorldGenerator';
import { NpcManager } from './NpcManager';
import { generateVillageLayout } from './VillageGenerator';
import type { Tile } from './Pathfinding';
import type { VillagerPopup } from './Chatter';
import type { Wallet } from './Trade';
import type { NpcCitizen, NpcDepthItem, NpcHouse, NpcWorldState } from './NpcTypes';

const NAMES = ['Greenhaven', 'Stonebrook', 'Ashford', 'Willowmere'];
/** Distance, in tiles, between neighbouring villages. */
export const VILLAGE_SPACING = 70;
const SEED_STEP = 10007;
type View = { x: number; y: number; width: number; height: number };

/** The home village plus neighbouring villages. Each village keeps its own citizens, houses, economy and raids. */
export class VillageNetwork {
  private readonly villages: NpcManager[] = [];
  private focus = 0;

  constructor(map: TileMap, seed: number, tileSize: number, centerX: number, centerY: number, saved?: NpcWorldState, count = 2) {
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
  }

  get count(): number { return this.villages.length; }
  getVillages(): readonly NpcManager[] { return this.villages; }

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
  }

  getHouses(): NpcHouse[] { return this.villages.flatMap((v) => v.getHouses()); }
  getHouseSites() { return this.villages.flatMap((v) => v.getHouseSites()); }
  getDepthItems(ctx: CanvasRenderingContext2D, view: View, time: number): NpcDepthItem[] { return this.villages.flatMap((v) => v.getDepthItems(ctx, view, time)); }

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
  takeAlerts(): string[] { return this.villages.flatMap((v) => v.takeAlerts()); }
}
