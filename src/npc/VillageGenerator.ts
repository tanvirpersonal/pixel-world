import { hash2 } from '../world/WorldGenerator';
import { Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';

export type VillageDoorSide = 'north' | 'south' | 'east' | 'west';
export interface VillageHouseSite {
  readonly x: number;
  readonly y: number;
  /** Side of the house containing the door; always faces the nearest village road. */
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

const JOBS: VillageHouseSite['specialty'][] = ['farmer', 'woodcutter', 'hunter', 'builder'];
const key = (x: number, y: number) => `${x},${y}`;

function walkableBuildingGround(map: TileMap, x: number, y: number): boolean {
  const t = map.get(x, y);
  return t === Terrain.Grass || t === Terrain.Forest || t === Terrain.Sand;
}

/** Continuous Manhattan road branch between two tile coordinates. */
function corridor(a: VillageRoadTile, b: VillageRoadTile): VillageRoadTile[] {
  const out: VillageRoadTile[] = [];
  let x = a.x, y = a.y;
  out.push({ x, y });
  while (x !== b.x) { x += Math.sign(b.x - x); out.push({ x, y }); }
  while (y !== b.y) { y += Math.sign(b.y - y); out.push({ x, y }); }
  return out;
}

export function generateVillageLayout(map: TileMap, seed: number, requestedCenterX: number, requestedCenterY: number, tileSize: number): VillageLayout | null {
  const requestedX = Math.floor(requestedCenterX / tileSize);
  const requestedY = Math.floor(requestedCenterY / tileSize);
  const spawnRoll = hash2(seed, 0, 9001);
  const angle = hash2(seed, 1, 9001) * Math.PI * 2;
  const radius = 13 + Math.floor(hash2(seed, 2, 9001) * 8);
  const preferredX = spawnRoll < 0.01 ? requestedX : requestedX + Math.round(Math.cos(angle) * radius);
  const preferredY = spawnRoll < 0.01 ? requestedY : requestedY + Math.round(Math.sin(angle) * radius);

  const candidates: Array<{x:number;y:number;score:number}> = [];
  for (let r = 0; r <= 12; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = preferredX + dx, y = preferredY + dy;
      candidates.push({ x, y, score: r * 2 + hash2(seed + x, y, 9003) });
    }
    if (candidates.length && r >= 2) break;
  }
  candidates.sort((a,b) => a.score - b.score);

  // Four homes surround a crossroad. Each entrance points inward to the nearest road arm.
  const sites = [
    { dx: 0, dy: -8, doorSide: 'south' as const, road: { dx: 0, dy: -6 } },
    { dx: 8, dy: 0, doorSide: 'west' as const, road: { dx: 6, dy: 0 } },
    { dx: 0, dy: 8, doorSide: 'north' as const, road: { dx: 0, dy: 6 } },
    { dx: -8, dy: 0, doorSide: 'east' as const, road: { dx: -6, dy: 0 } },
  ];

  for (const center of candidates) {
    const houses: VillageHouseSite[] = [];
    let valid = true;
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i], hx = center.x + site.dx, hy = center.y + site.dy;
      for (let fy = hy - 1; fy <= hy + 1; fy++) {
        for (let fx = hx - 1; fx <= hx + 1; fx++) {
          if (!walkableBuildingGround(map, fx, fy)) valid = false;
        }
      }
      if (!valid) break;
      houses.push({
        x: (hx + 0.5) * tileSize,
        y: (hy + 1) * tileSize,
        doorSide: site.doorSide,
        specialty: JOBS[i],
      });
    }
    if (!valid) continue;

    const roads: VillageRoadTile[] = [];
    for (let x = center.x - 6; x <= center.x + 6; x++) roads.push({ x, y: center.y });
    for (let y = center.y - 6; y <= center.y + 6; y++) roads.push({ x: center.x, y });
    for (const site of sites) {
      const hx = center.x + site.dx, hy = center.y + site.dy;
      roads.push(...corridor({ x: center.x, y: center.y }, { x: center.x + site.road.dx, y: center.y + site.road.dy }));
      roads.push(...corridor({ x: center.x + site.road.dx, y: center.y + site.road.dy }, { x: hx, y: hy }));
    }

    const roadSet = new Set(roads.map(r => key(r.x, r.y)));
    for (const site of sites) {
      const hx = center.x + site.dx, hy = center.y + site.dy;
      for (let y = hy - 1; y <= hy + 1; y++) for (let x = hx - 1; x <= hx + 1; x++) {
        if (roadSet.has(key(x, y))) valid = false;
      }
    }
    if (!valid) continue;

    const reserved = new Set<string>();
    for (const site of sites) {
      const hx = center.x + site.dx, hy = center.y + site.dy;
      for (let y = hy - 2; y <= hy + 2; y++) for (let x = hx - 2; x <= hx + 2; x++) reserved.add(key(x, y));
    }
    for (const road of roads) reserved.add(key(road.x, road.y));
    return {
      centerX: (center.x + 0.5) * tileSize,
      centerY: (center.y + 0.5) * tileSize,
      houses, roads, reservedTiles: reserved,
    };
  }
  return null;
}
