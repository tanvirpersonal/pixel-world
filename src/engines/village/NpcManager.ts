import { hash2 } from '../../world/WorldGenerator';
import { Player } from '../../player/Player';
import type { ClimbWorld } from '../../player/Climbing';
import type { SwimWorld } from '../../player/Swimming';
import { generateVillageLayout } from './VillageGenerator';
import { Terrain } from '../../world/Terrain';
import type { TileMap } from '../../world/TileMap';
import type { MobEntity } from '../../mobs/MobTypes';
import { npcDepthItems, npcHouseSite } from './NpcRenderer';
import { doorOf, facingOf } from '../building/Facing';
import { findPath, houseFootprint, type Tile } from './Pathfinding';
import { chooseActivity } from './Routine';
import { Chatter, type VillagerPopup } from './Chatter';
import { describe, greeting, offersFor, trade, type Wallet } from './Trade';
import { chooseCareer, CAREER_AGE } from './Careers';
import { shouldRaid, spawnRaid, stepRaid } from './Raids';
import type { NpcCitizen, NpcDepthItem, NpcGender, NpcHouse, NpcJob, NpcSettlement, NpcTrait, NpcWorldState, NpcResourceNode } from './NpcTypes';

const MALE_NAMES = ['Aren','Bram','Cai','Darin','Eren','Finn','Galen','Hale','Ilan','Jory','Kellan','Lio'];
const FEMALE_NAMES = ['Ayla','Bryn','Cora','Dara','Elin','Faye','Gwen','Hana','Iris','Juna','Kira','Lumi'];
const SKIN = ['#f0c6a0','#dba77f','#bd805d','#8e5d45','#f5d3b1'];
const HAIR = ['#30231f','#5a3928','#a66a36','#d1b078','#25232a','#76513d'];
const SHIRTS = ['#527f65','#a65349','#52749a','#b38a48','#87649a','#4c9991','#b36e42'];
const TROUSERS = ['#354b56','#51413a','#4a536e','#6b5944','#343d42'];
const TRAITS: NpcTrait[] = ['brave','kind','curious','hardworking','social','cautious','strong','clever'];

function pick<T>(items: readonly T[], n: number): T { return items[Math.abs(n) % items.length]; }
function uniqueName(gender: NpcGender, seed: number, existing: readonly NpcCitizen[]): string {
  const names = gender === 'male' ? MALE_NAMES : FEMALE_NAMES;
  const base = pick(names, Math.floor(hash2(seed, 3, 11) * 100000));
  const used = new Set(existing.map(n => n.name));
  let name = base, suffix = 2;
  while (used.has(name)) name = `${base} ${suffix++}`;
  return name;
}

function makeCitizen(id: string, seed: number, x: number, y: number, gender: NpcGender, age: number, job: NpcJob): NpcCitizen {
  const a = Math.floor(hash2(seed, 3, 11) * 100000);
  return {
    id, name: pick(gender === 'male' ? MALE_NAMES : FEMALE_NAMES, a),
    gender, age,
    appearance: {
      skin: pick(SKIN, a + 1), hair: pick(HAIR, a + 4), shirt: pick(SHIRTS, a + 7),
      trousers: pick(TROUSERS, a + 9), hairStyle: (a % 4) as 0|1|2|3, accessory: ((a >> 2) % 4) as 0|1|2|3,
    },
    traits: [pick(TRAITS, a + 2), pick(TRAITS, a + 5)], job,
    x, y, homeId: null, spouseId: null, parentIds: [], childIds: [],
    hunger: 12 + hash2(a, seed, 2) * 28, energy: 65 + hash2(a, seed, 4) * 30,
    health: 100, action: 'idle', facing: hash2(a, seed, 5) > .5 ? 1 : -1,
    targetX: x, targetY: y, workTimer: 0, lastBirthDay: -99, alive: true,
  };
}

/** Door side that faces a point (dx, dy) away from the house. */
export const doorToward = (dx: number, dy: number): 'north' | 'south' | 'east' | 'west' =>
  Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');

export class NpcManager {
  private state: NpcWorldState;
  /** Runtime Player controllers are deliberately not serialized; they are rebuilt from citizen positions. */
  private readonly actors = new Map<string, Player>();
  private readonly routes = new Map<string, { goal: string; path: Tile[] }>();
  private readonly newRoads: Tile[] = [];
  private progress = 0.3;
  private clock = 0;
  private readonly alerts: string[] = [];
  readonly chatter = new Chatter();

  constructor(private readonly map: TileMap, private readonly seed: number, private readonly tileSize: number, centerX: number, centerY: number, saved?: NpcWorldState, private readonly origin: { idPrefix: string; name: string } = { idPrefix: '', name: 'Greenhaven' }) {
    if (saved && Array.isArray(saved.citizens) && Array.isArray(saved.houses) && Array.isArray(saved.settlements)) {
      this.state = structuredClone(saved);
      for (const settlement of this.state.settlements) { settlement.coins ??= 0; settlement.tradeCount ??= 0; }
      this.state.resources ??= this.createResourceNodes(centerX, centerY);
      return;
    }
    const layout = generateVillageLayout(map, seed, centerX, centerY, tileSize);
    const cx = layout?.centerX ?? centerX, cy = layout?.centerY ?? centerY;
    const initialHouses: NpcHouse[] = (layout?.houses ?? []).map((site, i) => ({
      id: `${this.origin.idPrefix}house-${7 + i}`, x: site.x, y: site.y, ownerIds: [], level: 1, specialty: site.specialty, doorSide: site.doorSide,
    }));
    const citizens: NpcCitizen[] = [];
    const jobs: NpcJob[] = ['farmer','woodcutter','builder','hunter','guard','trader'];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const x = cx + Math.cos(angle) * (26 + (i % 2) * 10);
      const y = cy + Math.sin(angle) * (20 + (i % 2) * 8);
      const gender: NpcGender = i % 2 === 0 ? 'male' : 'female';
      const citizen = makeCitizen(`${this.origin.idPrefix}npc-${i + 1}`, seed + i * 173, x, y, gender, 22 + (i * 7) % 18, jobs[i]);
      citizen.name = uniqueName(gender, seed + i * 173, citizens);
      citizens.push(citizen);
    }
    this.state = {
      citizens, houses: initialHouses, villageRoads: layout?.roads.map(r => ({ x: r.x, y: r.y })) ?? [], resources: this.createResourceNodes(cx, cy), settlements: [{
        id: `${this.origin.idPrefix}settlement-1`, name: this.origin.name, centerX: cx, centerY: cy,
        houseIds: initialHouses.map(h => h.id), food: 48, wood: 36, stone: 8, coins: 12, tradeCount: 0, hasMarket: false, marketX: cx + 54, marketY: cy + 34,
      }], nextId: 7 + initialHouses.length, lastSimulatedDay: 0,
    };
    this.assignInitialHomes();
  }

  getState(): NpcWorldState { return structuredClone(this.state); }
  getCitizens(): readonly NpcCitizen[] { return this.state.citizens; }
  getPopulation(): number { return this.state.citizens.filter(n => n.alive).length; }

  update(view: {x:number;y:number;width:number;height:number}, dt: number, day: number, mobs: readonly MobEntity[] = [], mountain?: ClimbWorld, water?: SwimWorld, progress = 0.3): void {
    this.progress = progress;
    const step = Math.min(.05, Math.max(0, dt));
    this.clock += step;
    const visiblePad = 160;
    const minX = view.x - visiblePad, maxX = view.x + view.width + visiblePad;
    const minY = view.y - visiblePad, maxY = view.y + view.height + visiblePad;
    for (const npc of this.state.citizens) {
      if (!npc.alive) continue;
      const near = npc.x >= minX && npc.x <= maxX && npc.y >= minY && npc.y <= maxY;
      if (!near) continue;
      this.updateNeeds(npc, step);
      npc.action = chooseActivity(npc, this.progress);
      this.chooseDestination(npc);
      if (npc.action === 'gathering' || npc.action === 'working' || npc.action === 'building') this.performWork(npc);
      this.reactToThreats(npc, mobs);
      this.moveCitizen(npc, step, mountain, water);
    }
    if (this.state.raid) {
      const outcome = stepRaid(this.state.raid, step, this.state.citizens, (n) => this.isIndoors(n));
      if (outcome) this.endRaid(outcome);
    }
    if (day > this.state.lastSimulatedDay) {
      for (let d = this.state.lastSimulatedDay + 1; d <= day; d++) this.simulateDay(d);
      this.state.lastSimulatedDay = day;
    }
  }

  getHouses() {
    return this.state.houses;
  }

  getHouseSites() {
    return this.state.houses.map(npcHouseSite);
  }

  getDepthItems(ctx: CanvasRenderingContext2D, view: {x:number;y:number;width:number;height:number}, time: number): NpcDepthItem[] {
    const pad = 50;
    const citizens = this.state.citizens.filter(n => n.alive && !this.isIndoors(n) && n.x >= view.x-pad && n.x <= view.x+view.width+pad && n.y >= view.y-pad && n.y <= view.y+view.height+pad);
    const settlements = this.state.settlements.filter(s => s.centerX >= view.x-300 && s.centerX <= view.x+view.width+300 && s.centerY >= view.y-300 && s.centerY <= view.y+view.height+300);
    const resources = (this.state.resources ?? []).filter(n => n.stock > 0 && n.x >= view.x-pad && n.x <= view.x+view.width+pad && n.y >= view.y-pad && n.y <= view.y+view.height+pad);
    return npcDepthItems(ctx, citizens, settlements, time, resources, this.actors, this.state.raid?.raiders ?? []);
  }

  private assignInitialHomes(): void {
    const settlement = this.state.settlements[0];
    for (let i = 0; i < 2; i++) {
      const pair = this.state.citizens.slice(i*2, i*2+2);
      const house = this.state.houses[i] ?? this.createHouse(settlement.centerX + (i-0.5)*96, settlement.centerY + 80, pair[0].job);
      for (const n of pair) n.homeId = house.id;
      house.ownerIds.push(...pair.map(n => n.id));
      pair[0].spouseId = pair[1].id; pair[1].spouseId = pair[0].id;
    }
  }

  private createHouse(x: number, y: number, specialty: NpcJob = 'farmer'): NpcHouse {
    const center = this.state.settlements[0];
    let px = x, py = y;
    for (let i = 0; i < 32; i++) {
      const ring = 2 + Math.floor(i / 8);
      const angle = (i % 8) * Math.PI / 4;
      const tx = Math.floor(center.centerX / this.tileSize + Math.cos(angle) * ring * 2);
      const ty = Math.floor(center.centerY / this.tileSize + Math.sin(angle) * ring * 2);
      const clear = this.state.houses.every(h => Math.hypot(h.x - (tx + 0.5) * this.tileSize, h.y - (ty + 1) * this.tileSize) >= this.tileSize * 5);
      const onRoad = (this.state.villageRoads ?? []).some(r => Math.abs(r.x - tx) <= 1 && r.y >= ty - 2 && r.y <= ty);
      if (clear && !onRoad && this.map.isWalkable(tx, ty) && this.map.isWalkable(tx - 1, ty) && this.map.isWalkable(tx + 1, ty)) {
        px = (tx + 0.5) * this.tileSize; py = (ty + 1) * this.tileSize; break;
      }
    }
    const house: NpcHouse = { id: `${this.origin.idPrefix}house-${this.state.nextId++}`, x: px, y: py, ownerIds: [], level: 1, specialty, doorSide: doorToward(center.centerX - px, center.centerY - py) };
    this.state.houses.push(house);
    this.state.settlements[0].houseIds.push(house.id);
    this.layRoad(house);
    return house;
  }

  private createResourceNodes(cx: number, cy: number): NpcResourceNode[] {
    const nodes: NpcResourceNode[] = [];
    const centerTileX = Math.floor(cx / this.tileSize), centerTileY = Math.floor(cy / this.tileSize);
    for (let y = centerTileY - 18; y <= centerTileY + 18; y += 2) {
      for (let x = centerTileX - 18; x <= centerTileX + 18; x += 2) {
        const terrain = this.map.get(x, y);
        const roll = hash2(this.seed + x, y, 231);
        let kind: NpcResourceNode['kind'] | null = null;
        if (terrain === Terrain.Forest && roll > .52) kind = 'wood';
        else if (terrain === Terrain.Foothills && roll > .62) kind = 'stone';
        else if ((terrain === Terrain.Grass || terrain === Terrain.Forest) && roll < .09) kind = 'food';
        if (kind) nodes.push({ id: `resource-${x}-${y}`, kind, x: (x + .5) * this.tileSize, y: (y + .5) * this.tileSize, stock: kind === 'food' ? 3 : 5, maxStock: kind === 'food' ? 3 : 5 });
      }
    }
    return nodes;
  }

  private performWork(npc: NpcCitizen): void {
    if (npc.age < 10 || npc.energy < 18 || npc.hunger > 82) return;
    const kind: NpcResourceNode['kind'] | null = npc.job === 'woodcutter' ? 'wood' : npc.job === 'builder' ? 'stone' : npc.job === 'farmer' || npc.job === 'hunter' ? 'food' : null;
    if (!kind) return;
    const resources = this.state.resources ?? [];
    let node = resources.find(r => r.kind === kind && r.stock > 0 && Math.hypot(r.x - npc.targetX, r.y - npc.targetY) < this.tileSize);
    if (!node || Math.hypot(node.x - npc.targetX, node.y - npc.targetY) > this.tileSize) {
      node = resources.filter(r => r.kind === kind && r.stock > 0).sort((a,b) => Math.hypot(a.x-npc.x,a.y-npc.y)-Math.hypot(b.x-npc.x,b.y-npc.y))[0];
      if (node) { npc.targetX = node.x; npc.targetY = node.y; }
    }
    if (!node) return;
    const distance = Math.hypot(node.x - npc.x, node.y - npc.y);
    if (distance > 7) { npc.action = 'gathering'; return; }
    npc.action = 'working';
    if (npc.workTimer <= 0) {
      node.stock--;
      const settlement = this.state.settlements[0];
      if (kind === 'wood') settlement.wood++;
      else if (kind === 'stone') settlement.stone++;
      else settlement.food++;
      npc.workTimer = 2.4;
    }
  }

  private updateNeeds(npc: NpcCitizen, dt: number): void {
    if (npc.workTimer > 0) npc.workTimer = Math.max(0, npc.workTimer - dt);
    npc.hunger = Math.min(100, npc.hunger + dt * (npc.traits.includes('hardworking') ? 0.03 : 0.025));
    npc.energy = Math.max(0, npc.energy - dt * (npc.action === 'working' ? 0.08 : .025));
    if (npc.hunger > 88) { npc.health = Math.max(0, npc.health - dt * .15); if (npc.health <= 0) npc.alive = false; }
  }

  private moveCitizen(npc: NpcCitizen, dt: number, mountain?: ClimbWorld, water?: SwimWorld): void {
    // Every citizen owns a real Player controller. AI chooses a direction; Player.update
    // performs the actual movement, collision, climbing, swimming, diving and oxygen logic.
    let actor = this.actors.get(npc.id);
    if (!actor) {
      actor = new Player(npc.x, npc.y);
      actor.setAppearance(npc.appearance);
      actor.facing = npc.facing < 0 ? 'left' : 'right';
      this.actors.set(npc.id, actor);
    }
    actor.box.x = npc.x;
    actor.box.y = npc.y;

    const distance = Math.hypot(npc.targetX - npc.x, npc.targetY - npc.y);
    const [tx, ty] = this.nextWaypoint(npc);
    const dx = tx - npc.x;
    const dy = ty - npc.y;
    const length = Math.hypot(dx, dy);
    const axis: [number, number] = distance > 3 && length > 0.5 ? [dx / length, dy / length] : [0, 0];
    const tileX = Math.floor(npc.x / this.tileSize);
    const tileY = Math.floor(npc.y / this.tileSize);
    // Citizens dive into deep water when crossing it, then use the same oxygen limit
    // and automatic surfacing behaviour as the player.
    const divePressed = actor.waterMode === 'surface'
      && (water?.isDeepWater?.(tileX, tileY) ?? false)
      && actor.oxygen > 35;

    actor.update(this.map, axis, false, dt, mountain, Math.random, false, water, divePressed);
    npc.x = actor.box.x;
    npc.y = actor.box.y;
    npc.facing = actor.facing === 'left' ? -1 : actor.facing === 'right' ? 1 : npc.facing;

    if (distance <= 8) {
      if (npc.action === 'sleeping') npc.energy = Math.min(100, npc.energy + dt * .6);
      if (npc.action === 'eating' && this.state.settlements[0].food > 0) {
        npc.hunger = Math.max(10, npc.hunger - dt * 5);
        this.state.settlements[0].food = Math.max(0, this.state.settlements[0].food - dt * .4);
      }
    }
  }

  /** Where the current activity takes place; resource jobs are refined by performWork. */
  private chooseDestination(npc: NpcCitizen): void {
    const village = this.state.settlements[0];
    const n = Number(npc.id.replace(/\D/g, '')) || 0;
    const home = this.state.houses.find(h => h.id === npc.homeId);
    if (npc.action === 'sleeping' || npc.action === 'eating') {
      const door = home ? doorOf({ x: home.x, y: home.y, rotation: facingOf(home.doorSide) }) : null;
      npc.targetX = door ? door.x + door.dx * 3 : village.centerX + (n % 5) * 7;
      npc.targetY = door ? door.y + door.dy * 3 : village.centerY + 6;
    } else if (npc.job === 'guard' && npc.age >= 16) {
      const corner = (Math.floor(this.clock / 8) + n) % 4;
      npc.targetX = village.centerX + [70, 0, -70, 0][corner];
      npc.targetY = village.centerY + [0, 70, 0, -70][corner];
    } else if (npc.action === 'socializing' || npc.job === 'trader') {
      const atMarket = village.hasMarket && (npc.job === 'trader' || n % 2 === 0);
      npc.targetX = (atMarket ? village.marketX : village.centerX) + ((n * 17) % 41) - 20;
      npc.targetY = (atMarket ? village.marketY + 14 : village.centerY) + ((n * 11) % 21) - 10;
    }
  }

  /** Closest villager who is outdoors and within reach. */
  nearestCitizen(x: number, y: number, reach = 22): NpcCitizen | null {
    let best: NpcCitizen | null = null, bestD = reach;
    for (const n of this.state.citizens) {
      if (!n.alive || this.isIndoors(n)) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { best = n; bestD = d; }
    }
    return best;
  }

  /** Village house whose doorstep is within reach. */
  houseAtDoor(x: number, y: number, reach = 20): NpcHouse | null {
    return this.state.houses.find(h => {
      const door = doorOf({ x: h.x, y: h.y, rotation: facingOf(h.doorSide) });
      return Math.hypot(door.x - x, door.y - y) < reach;
    }) ?? null;
  }

  residentsAtHome(houseId: string): NpcCitizen[] {
    return this.state.citizens.filter(n => n.homeId === houseId && this.isIndoors(n));
  }

  conversation(id: string) {
    const npc = this.state.citizens.find(n => n.id === id && n.alive);
    if (!npc) return null;
    return { title: npc.name, subtitle: describe(npc), line: greeting(npc, this.state.settlements[0]), offers: offersFor(npc) };
  }

  tradeWith(id: string, offerId: string, wallet: Wallet): { ok: boolean; message: string } {
    const offer = this.conversation(id)?.offers.find(o => o.id === offerId);
    return offer ? trade(offer, wallet, this.state.settlements[0]) : { ok: false, message: 'That offer is gone' };
  }

  report() {
    const v = this.state.settlements[0];
    const living = this.state.citizens.filter(n => n.alive);
    return {
      title: v.name,
      subtitle: `${living.length} villagers · ${this.state.houses.length} houses${v.hasMarket ? ' · market open' : ''}`,
      line: `Food ${Math.floor(v.food)} · Wood ${Math.floor(v.wood)} · Stone ${Math.floor(v.stone)} · Coins ${v.coins ?? 0}`,
      residents: living.map(n => `${n.name}: ${describe(n)}`),
    };
  }

  /** Advances speech around the player; returns a popup when a villager calls out. */
  chat(dt: number, x: number, y: number, wallet: Wallet): VillagerPopup | null {
    const nearby = this.state.citizens.filter(n => n.alive && !this.isIndoors(n) && Math.hypot(n.x - x, n.y - y) < 130);
    return this.chatter.update(dt, nearby, x, y, wallet, this.state.settlements[0]);
  }

  /** Visible bubbles with the speaker's world position. */
  speech(): { x: number; y: number; text: string }[] {
    return this.chatter.bubbles.flatMap(b => {
      const n = this.state.citizens.find(c => c.id === b.npcId);
      return n && n.alive && !this.isIndoors(n) ? [{ x: n.x, y: n.y - 16, text: b.text }] : [];
    });
  }

  answer(npcId: string, replyId: string, wallet: Wallet): { ok: boolean; message: string } {
    const npc = this.state.citizens.find(n => n.id === npcId && n.alive);
    if (!npc) return { ok: false, message: '' };
    const result = replyId === 'news' ? { ok: false, message: this.chatter.news(npc, this.state.settlements[0]) }
      : replyId === 'bye' ? { ok: false, message: 'See you soon!' }
        : this.tradeWith(npcId, replyId, wallet);
    this.chatter.say(npcId, result.message, 4);
    return result;
  }

  /** True while a citizen is inside their home, sleeping or eating. */
  isIndoors(npc: NpcCitizen): boolean {
    return npc.alive && npc.homeId !== null && (npc.action === 'sleeping' || npc.action === 'eating')
      && Math.hypot(npc.targetX - npc.x, npc.targetY - npc.y) <= 8;
  }

  /** Road tiles laid since the last call, for the game to add to the world. */
  takeNewRoads(): Tile[] {
    return this.newRoads.splice(0);
  }

  private blockedTiles(): Set<string> {
    return new Set(this.state.houses.flatMap(h => houseFootprint(h.x, h.y, this.tileSize)).map(t => `${t.x},${t.y}`));
  }

  private walkCost(): (x: number, y: number) => number {
    const houses = this.blockedTiles();
    const roads = new Set((this.state.villageRoads ?? []).map(r => `${r.x},${r.y}`));
    return (x, y) => {
      const id = `${x},${y}`;
      if (houses.has(id) || !this.map.isWalkable(x, y)) return Infinity;
      return roads.has(id) ? 0.6 : 1;
    };
  }

  private nextWaypoint(npc: NpcCitizen): [number, number] {
    const t = this.tileSize;
    const here = { x: Math.floor(npc.x / t), y: Math.floor(npc.y / t) };
    const goal = { x: Math.floor(npc.targetX / t), y: Math.floor(npc.targetY / t) };
    const id = `${goal.x},${goal.y}`;
    let route = this.routes.get(npc.id);
    if (!route || route.goal !== id) {
      route = { goal: id, path: findPath(here, goal, this.walkCost()) ?? [] };
      this.routes.set(npc.id, route);
    }
    while (route.path.length && Math.hypot((route.path[0].x + .5) * t - npc.x, (route.path[0].y + .5) * t - npc.y) < 4) route.path.shift();
    // The last tile is replaced by the exact target.
    return route.path.length > 1 ? [(route.path[0].x + .5) * t, (route.path[0].y + .5) * t] : [npc.targetX, npc.targetY];
  }

  /** Connects a new house's doorstep to the existing streets. */
  private layRoad(house: NpcHouse): void {
    const t = this.tileSize;
    const door = doorOf({ x: house.x, y: house.y, rotation: facingOf(house.doorSide) });
    const start = { x: Math.floor((door.x + door.dx * 6) / t), y: Math.floor((door.y + door.dy * 6) / t) };
    const roads = (this.state.villageRoads ??= []);
    const village = this.state.settlements[0];
    const goal = [...roads].sort((a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y))[0]
      ?? { x: Math.floor(village.centerX / t), y: Math.floor(village.centerY / t) };
    const cost = this.walkCost();
    if (!Number.isFinite(cost(start.x, start.y))) return;
    const path = findPath(start, goal, cost);
    if (!path) return;
    const known = new Set(roads.map(r => `${r.x},${r.y}`));
    const covered = this.blockedTiles();
    for (const tile of [start, ...path]) {
      const id = `${tile.x},${tile.y}`;
      if (known.has(id) || covered.has(id)) continue;
      known.add(id);
      roads.push({ x: tile.x, y: tile.y });
      this.newRoads.push({ x: tile.x, y: tile.y });
    }
    this.routes.clear();
  }

  private reactToThreats(npc: NpcCitizen, mobs: readonly MobEntity[]): void {
    for (const mob of mobs) {
      if (mob.dead || mob.disposition !== 'hostile') continue;
      const d = Math.hypot(mob.x - npc.x, mob.y - npc.y);
      if (d > 44) continue;
      if (npc.job === 'guard' || npc.traits.includes('brave')) {
        npc.action = 'fighting';
        if (npc.workTimer <= 0) { mob.hp = Math.max(0, mob.hp - 3); mob.hitFlash = .12; npc.workTimer = .65; }
        if (mob.hp <= 0) mob.dead = true;
      } else {
        npc.action = 'fleeing';
        const dx = npc.x - mob.x, dy = npc.y - mob.y, len = Math.hypot(dx,dy) || 1;
        npc.targetX = npc.x + dx/len*64; npc.targetY = npc.y + dy/len*64;
      }
      return;
    }
  }

  getRaid() { return this.state.raid ?? null; }
  takeAlerts(): string[] { return this.alerts.splice(0); }

  private endRaid(outcome: 'won' | 'lost'): void {
    const village = this.state.settlements[0];
    this.state.raid = null;
    if (outcome === 'won') {
      village.coins = (village.coins ?? 0) + 8;
      this.alerts.push('The raiders were driven off! The village gains 8 coins');
    } else {
      const lostFood = Math.floor(village.food * 0.25), lostCoins = Math.floor((village.coins ?? 0) * 0.25);
      village.food -= lostFood; village.coins = (village.coins ?? 0) - lostCoins;
      this.alerts.push(`Raiders looted ${lostFood} food and ${lostCoins} coins and left`);
    }
  }

  private simulateDay(day: number): void {
    const settlement = this.state.settlements[0];
    if (!this.state.raid && shouldRaid(this.seed, day, this.state.lastRaidDay ?? -99, this.state.citizens)) {
      this.state.raid = spawnRaid(this.seed, day, settlement.centerX, settlement.centerY, this.state.citizens);
      this.state.lastRaidDay = day;
      this.alerts.push(`Raiders are approaching ${settlement.name}!`);
    }
    const living = this.state.citizens.filter(n => n.alive);
    for (const npc of living) {
      npc.age += 1;
      if (npc.age === CAREER_AGE) {
        const job = chooseCareer(npc, this.state.citizens, this.seed);
        if (job !== npc.job) { npc.job = job; }
        this.alerts.push(`${npc.name} has grown up and became a ${job}`);
      }
      npc.hunger = Math.min(100, npc.hunger + 14);
      if (npc.job === 'trader') { settlement.food += 1; settlement.wood += 1; }
      const workOffset = (hash2(this.seed + day, Number(npc.id.replace(/\D/g, '')) || 0, 77) - .5) * 90;
      const resourceKind = npc.job === 'woodcutter' ? 'wood' : npc.job === 'builder' ? 'stone' : npc.job === 'farmer' || npc.job === 'hunter' ? 'food' : null;
      const resource = resourceKind ? (this.state.resources ?? []).filter(r => r.kind === resourceKind && r.stock > 0).sort((a,b) => Math.hypot(a.x-npc.x,a.y-npc.y)-Math.hypot(b.x-npc.x,b.y-npc.y))[0] : undefined;
      npc.targetX = resource?.x ?? settlement.centerX + workOffset + (npc.job === 'woodcutter' ? -48 : npc.job === 'farmer' ? 48 : 0);
      npc.targetY = resource?.y ?? settlement.centerY + (npc.job === 'builder' ? 70 : npc.job === 'hunter' ? -54 : 18);
      npc.action = npc.job === 'builder' ? 'building' : npc.job === 'farmer' || npc.job === 'hunter' ? 'gathering' : 'working';
      if (npc.age >= 18 && !npc.spouseId) this.tryMarriage(npc, day);
      if (npc.age >= 18 && npc.spouseId && npc.gender === 'female' && day - npc.lastBirthDay >= 3 && settlement.food >= 12 && this.state.citizens.filter(c => c.alive).length < 40) {
        this.createBaby(npc, day);
      }
    }
    for (const node of this.state.resources ?? []) if (node.stock < node.maxStock) node.stock = Math.min(node.maxStock, node.stock + (node.kind === 'food' ? 1 : 0.5));
    this.growSettlement();
    if (settlement.hasMarket) this.runMarketTrades(settlement);
    for (const npc of living) {
      if (npc.age >= 18 && !npc.homeId) this.assignHome(npc);
      if (npc.age >= 18 && npc.homeId && !npc.spouseId && !this.state.citizens.some(c => c.alive && c.spouseId === npc.id)) this.tryMarriage(npc, day);
    }
    settlement.food = Math.max(0, settlement.food - living.length * 1.2);
    if (settlement.food === 0) for (const npc of living) npc.health = Math.max(0, npc.health - 2);
  }

  private tryMarriage(npc: NpcCitizen, day: number): void {
    if (npc.age < 18 || npc.spouseId) return;
    const match = this.state.citizens.find(other => other.alive && other.id !== npc.id && other.age >= 18 && other.gender !== npc.gender && !other.spouseId && Math.abs(other.age - npc.age) < 22 && !this.areRelated(npc, other));
    if (!match) return;
    npc.spouseId = match.id; match.spouseId = npc.id;
    const settlement = this.state.settlements[0];
    const familyIndex = this.state.houses.length;
    const house = this.createHouse(settlement.centerX + ((familyIndex % 5) - 2) * 34, settlement.centerY + 58 + Math.floor(familyIndex / 5) * 34, npc.job);
    npc.homeId = house.id; match.homeId = house.id;
    if (!house.ownerIds.includes(npc.id)) house.ownerIds.push(npc.id);
    if (!house.ownerIds.includes(match.id)) house.ownerIds.push(match.id);
    npc.action = 'socializing'; match.action = 'socializing';
    npc.lastBirthDay = day;
    match.lastBirthDay = day;
  }

  private createBaby(mother: NpcCitizen, day: number): void {
    const father = this.state.citizens.find(n => n.id === mother.spouseId && n.alive);
    if (!father) return;
    const id = `${this.origin.idPrefix}npc-${this.state.nextId++}`;
    const gender: NpcGender = hash2(this.seed, day + this.state.nextId, 91) > .5 ? 'male' : 'female';
    const baby = makeCitizen(id, this.seed + day * 13 + this.state.nextId, mother.x, mother.y, gender, 0, mother.job);
    baby.name = uniqueName(gender, this.seed + day * 13 + this.state.nextId, this.state.citizens);
    baby.parentIds = [mother.id, father.id]; baby.homeId = mother.homeId;
    baby.action = 'idle'; baby.targetX = mother.x; baby.targetY = mother.y;
    mother.childIds.push(id); father.childIds.push(id); mother.lastBirthDay = day;
    this.state.citizens.push(baby);
    const house = this.state.houses.find(h => h.id === mother.homeId);
    if (house && house.ownerIds.length >= 4) house.level = 2;
  }

  private assignHome(npc: NpcCitizen): NpcHouse {
    const available = this.state.houses.find(h => h.ownerIds.length < 4);
    const house = available ?? this.createHouse(npc.x + 26, npc.y + 20, npc.job);
    if (!house.ownerIds.includes(npc.id)) house.ownerIds.push(npc.id);
    npc.homeId = house.id;
    return house;
  }

  private runMarketTrades(settlement: NpcSettlement): void {
    settlement.coins ??= 0;
    settlement.tradeCount ??= 0;
    if (settlement.food > 55 && settlement.wood < 24) {
      settlement.food -= 5; settlement.wood += 8; settlement.coins += 2; settlement.tradeCount++;
    } else if (settlement.wood > 55 && settlement.food < 24) {
      settlement.wood -= 6; settlement.food += 8; settlement.coins += 2; settlement.tradeCount++;
    } else if (settlement.stone > 18 && settlement.food < 34) {
      settlement.stone -= 4; settlement.food += 5; settlement.coins += 1; settlement.tradeCount++;
    }
  }

  private areRelated(a: NpcCitizen, b: NpcCitizen): boolean {
    return a.parentIds.includes(b.id) || b.parentIds.includes(a.id) || a.parentIds.some(id => b.parentIds.includes(id));
  }

  private growSettlement(): void {
    const settlement = this.state.settlements[0];
    const adults = this.state.citizens.filter(n => n.alive && n.age >= 18);
    const housed = new Set(adults.map(n => n.homeId).filter((id): id is string => id !== null));
    const unhoused = adults.filter(n => !n.homeId).length;
    const homesNeeded = housed.size + Math.ceil(unhoused / 2);
    while (settlement.houseIds.length < homesNeeded) {
      const i = settlement.houseIds.length;
      const worker = adults[i % Math.max(1, adults.length)];
      this.createHouse(settlement.centerX + ((i % 4) - 1.5) * 38, settlement.centerY + 54 + Math.floor(i / 4) * 32, worker?.job ?? 'farmer');
    }
    if (settlement.houseIds.length >= 6 && !settlement.hasMarket) {
      settlement.hasMarket = true;
      settlement.marketX = settlement.centerX + 70;
      settlement.marketY = settlement.centerY - 34;
    }
  }
}
