import { hash2 } from '../world/WorldGenerator';
import { Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';

export type VillageDoorSide = 'north' | 'south';
export interface VillageHouseSite {
  readonly x: number;
  readonly y: number;
  readonly doorSide: VillageDoorSide;
  readonly specialty: 'farmer' | 'woodcutter' | 'hunter' | 'builder' | 'guard' | 'trader';
}
export interface VillageRoadTile { readonly x: number; readonly y: number; }
export interface VillageLayout {
  readonly centerX: number;
  readonly centerY: number;
  readonly houses: readonly VillageHouseSite[];
  readonly roads: readonly VillageRoadTile[];
  readonly reservedTiles: ReadonlySet<string>;
}

const JOBS: VillageHouseSite['specialty'][] = ['farmer', 'woodcutter', 'hunter', 'builder', 'guard', 'trader'];
const key = (x: number, y: number) => `${x},${y}`;

function walkableBuildingGround(map: TileMap, x: number, y: number): boolean {
  const t = map.get(x, y);
  return t === Terrain.Grass || t === Terrain.Forest || t === Terrain.Sand;
}

/** Manhattan corridor. It intentionally avoids diagonal gaps so RoadManager connections remain continuous. */
function corridor(a: VillageRoadTile, b: VillageRoadTile): VillageRoadTile[] {
  const out: VillageRoadTile[] = [];
  let x = a.x, y = a.y;
  out.push({ x, y });
  while (x !== b.x) { x += Math.sign(b.x - x); out.push({ x, y }); }
  while (y !== b.y) { y += Math.sign(b.y - y); out.push({ x, y }); }
  return out;
}

/**
 * Deterministic village site planner.
 * Buildings are laid out first with a six-tile minimum horizontal gap; a central street and
 * short door paths are then routed to every house. Tree generation can use reservedTiles.
 */
export function generateVillageLayout(map: TileMap, seed: number, requestedCenterX: number, requestedCenterY: number, tileSize: number): VillageLayout | null {
  const requestedX = Math.floor(requestedCenterX / tileSize);
  const requestedY = Math.floor(requestedCenterY / tileSize);
  const spawnRoll = hash2(seed, 0, 9001);
  const angle = hash2(seed, 1, 9001) * Math.PI * 2;
  const radius = 13 + Math.floor(hash2(seed, 2, 9001) * 8);
  const preferredX = spawnRoll < 0.01 ? requestedX : requestedX + Math.round(Math.cos(angle) * radius);
  const preferredY = spawnRoll < 0.01 ? requestedY : requestedY + Math.round(Math.sin(angle) * radius);

  // Search nearby for a sufficiently flat, dry site. The first successful candidate is stable per seed.
  const candidates: Array<{x:number;y:number;score:number}> = [];
  for (let r = 0; r <= 12; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = preferredX + dx, y = preferredY + dy;
      const roll = hash2(seed + x, y, 9003);
      candidates.push({ x, y, score: r * 2 + roll });
    }
    if (candidates.length && r >= 2) break;
  }
  candidates.sort((a,b) => a.score - b.score);

  for (const center of candidates) {
    const houses: VillageHouseSite[] = [];
    const roads: VillageRoadTile[] = [];
    const reserved = new Set<string>();
    const roadY = center.y;
    const offsets = [-9, -3, 3, 9];
    let valid = true;
    for (let i = 0; i < offsets.length; i++) {
      const hx = center.x + offsets[i];
      const north = i % 2 === 0;
      const hy = north ? center.y - 5 : center.y + 5;
      // A 3x3 footprint keeps roofs, walls and doorstep clear of water and steep terrain.
      for (let fy = hy - 1; fy <= hy + 1; fy++) {
        for (let fx = hx - 1; fx <= hx + 1; fx++) {
          if (!walkableBuildingGround(map, fx, fy)) valid = false;
        }
      }
      if (!valid) break;
      houses.push({ x: (hx + 0.5) * tileSize, y: (hy + 1) * tileSize, doorSide: north ? 'south' : 'north', specialty: JOBS[i] });
    }
    if (!valid) continue;

    // Main street, plus branches that meet each home's road-facing door.
    for (let x = center.x - 12; x <= center.x + 12; x++) roads.push({ x, y: roadY });
    for (let i = 0; i < houses.length; i++) {
      const hx = center.x + offsets[i];
      const hy = i % 2 === 0 ? center.y - 5 : center.y + 5;
      const doorY = i % 2 === 0 ? hy + 2 : hy - 2;
      roads.push(...corridor({ x: hx, y: roadY }, { x: hx, y: doorY }));
    }
    for (const h of houses) {
      const hx = Math.floor(h.x / tileSize), hy = Math.floor(h.y / tileSize);
      for (let y = hy - 2; y <= hy + 1; y++) for (let x = hx - 2; x <= hx + 2; x++) reserved.add(key(x, y));
    }
    for (const road of roads) reserved.add(key(road.x, road.y));
    // No road may pass through a house footprint; the door path touches the outer edge only.
    const roadSet = new Set(roads.map(r => key(r.x, r.y)));
    for (let i = 0; i < houses.length; i++) {
      const hx = center.x + offsets[i], hy = i % 2 === 0 ? center.y - 5 : center.y + 5;
      for (let y = hy - 1; y <= hy + 1; y++) for (let x = hx - 1; x <= hx + 1; x++) {
        if (roadSet.has(key(x,y))) valid = false;
      }
    }
    if (!valid) continue;
    return { centerX: (center.x + 0.5) * tileSize, centerY: (center.y + 0.5) * tileSize, houses, roads, reservedTiles: reserved };
  }
  return null;
}
