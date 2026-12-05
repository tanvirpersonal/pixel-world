import { Terrain } from '../world/Terrain';
import type { TileMap } from '../world/TileMap';
import { hash2 } from '../world/WorldGenerator';
import type { MobEntity, MobSpecies, MobSpeciesSpec } from './MobTypes';
import { pickVariantForMob } from './MobVariants';

export const MOB_SPECIES_SPECS: Record<MobSpecies, MobSpeciesSpec> = {
  red_fox: {
    species: 'red_fox',
    label: 'Fox',
    habitat: 'land',
    baseDisposition: 'friendly',
    maxHp: 30,
    walkSpeed: 22,
    runSpeed: 42,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 22,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    dropLabel: 'Berry',
  },
  meadow_rabbit: {
    species: 'meadow_rabbit',
    label: 'Rabbit',
    habitat: 'land',
    baseDisposition: 'friendly',
    maxHp: 18,
    walkSpeed: 18,
    runSpeed: 40,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 24,
    canSwim: false,
    isPrey: true,
    isPredator: false,
    dropLabel: 'Clover',
  },
  otter: {
    species: 'otter',
    label: 'Otter',
    habitat: 'land',
    baseDisposition: 'friendly',
    maxHp: 28,
    walkSpeed: 20,
    runSpeed: 36,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 18,
    canSwim: true,
    isPrey: false,
    isPredator: false,
    dropLabel: 'Shell',
  },
  sheep: {
    species: 'sheep',
    label: 'Sheep',
    habitat: 'land',
    baseDisposition: 'friendly',
    maxHp: 34,
    walkSpeed: 16,
    runSpeed: 34,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 26,
    canSwim: false,
    isPrey: true,
    isPredator: false,
    dropLabel: 'Wool',
  },
  bird: {
    species: 'bird',
    label: 'Bird',
    habitat: 'air',
    baseDisposition: 'friendly',
    maxHp: 16,
    walkSpeed: 28,
    runSpeed: 54,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 22,
    canSwim: false,
    isPrey: true,
    isPredator: false,
    dropLabel: 'Feather',
  },
  butterfly: {
    species: 'butterfly',
    label: 'Butterfly',
    habitat: 'air',
    baseDisposition: 'friendly',
    maxHp: 10,
    walkSpeed: 15,
    runSpeed: 30,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 16,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    dropLabel: 'Silk Dust',
  },
  fish: {
    species: 'fish',
    label: 'Fish',
    habitat: 'water',
    baseDisposition: 'friendly',
    maxHp: 16,
    walkSpeed: 20,
    runSpeed: 42,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 28,
    canSwim: true,
    isPrey: true,
    isPredator: false,
    dropLabel: 'Scale',
  },
  shark: {
    species: 'shark',
    label: 'Shark',
    habitat: 'water',
    baseDisposition: 'hostile',
    maxHp: 78,
    walkSpeed: 24,
    runSpeed: 48,
    attackDamage: 15,
    aggroRange: 92,
    fleeRange: 0,
    canSwim: true,
    isPrey: false,
    isPredator: true,
    dropLabel: 'Shark Fin',
  },
  deer: {
    species: 'deer',
    label: 'Deer',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 40,
    walkSpeed: 20,
    runSpeed: 48,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 44,
    canSwim: false,
    isPrey: true,
    isPredator: false,
    dropLabel: 'Hide',
  },
  wild_boar: {
    species: 'wild_boar',
    label: 'Wild Boar',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 52,
    walkSpeed: 18,
    runSpeed: 44,
    attackDamage: 11,
    aggroRange: 54,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    dropLabel: 'Hide',
  },
  mountain_goat: {
    species: 'mountain_goat',
    label: 'Goat',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 46,
    walkSpeed: 17,
    runSpeed: 38,
    attackDamage: 9,
    aggroRange: 48,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    dropLabel: 'Horn',
  },
  marmot: {
    species: 'marmot',
    label: 'Marmot',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 20,
    walkSpeed: 14,
    runSpeed: 30,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 42,
    canSwim: false,
    isPrey: true,
    isPredator: false,
    dropLabel: 'Berry',
  },
  giraffe: {
    species: 'giraffe',
    label: 'Giraffe',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 74,
    walkSpeed: 16,
    runSpeed: 38,
    attackDamage: 0,
    aggroRange: 0,
    fleeRange: 40,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    isMegafauna: true,
    dropLabel: 'Acacia Leaf',
  },
  elephant: {
    species: 'elephant',
    label: 'Elephant',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 130,
    walkSpeed: 14,
    runSpeed: 32,
    attackDamage: 22,
    aggroRange: 64,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    isMegafauna: true,
    dropLabel: 'Ivory Charm',
  },
  rhinoceros: {
    species: 'rhinoceros',
    label: 'Rhinoceros',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 112,
    walkSpeed: 15,
    runSpeed: 42,
    attackDamage: 19,
    aggroRange: 62,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    isMegafauna: true,
    dropLabel: 'Rhino Horn',
  },
  snake: {
    species: 'snake',
    label: 'Snake',
    habitat: 'land',
    baseDisposition: 'neutral',
    maxHp: 26,
    walkSpeed: 16,
    runSpeed: 36,
    attackDamage: 8,
    aggroRange: 42,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: false,
    dropLabel: 'Scale',
  },
  wolf: {
    species: 'wolf',
    label: 'Wolf',
    habitat: 'land',
    baseDisposition: 'hostile',
    maxHp: 54,
    walkSpeed: 24,
    runSpeed: 47,
    attackDamage: 12,
    aggroRange: 84,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: true,
    dropLabel: 'Fang',
  },
  bear: {
    species: 'bear',
    label: 'Bear',
    habitat: 'land',
    baseDisposition: 'hostile',
    maxHp: 88,
    walkSpeed: 16,
    runSpeed: 36,
    attackDamage: 18,
    aggroRange: 74,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: true,
    dropLabel: 'Fang',
  },
  lynx: {
    species: 'lynx',
    label: 'Lynx',
    habitat: 'land',
    baseDisposition: 'hostile',
    maxHp: 46,
    walkSpeed: 25,
    runSpeed: 50,
    attackDamage: 11,
    aggroRange: 78,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: true,
    dropLabel: 'Fang',
  },
  tiger: {
    species: 'tiger',
    label: 'Tiger',
    habitat: 'land',
    baseDisposition: 'hostile',
    maxHp: 82,
    walkSpeed: 24,
    runSpeed: 52,
    attackDamage: 17,
    aggroRange: 88,
    fleeRange: 0,
    canSwim: false,
    isPrey: false,
    isPredator: true,
    dropLabel: 'Tiger Claw',
  },
};

const CELL_TILES = 16;
const MIXED_GROUP_SPECIES = new Set<MobSpecies>([
  'bird',
  'butterfly',
  'fish',
  'sheep',
  'meadow_rabbit',
  'mountain_goat',
]);

export interface MobSpawnGroup {
  groupId: string;
  species: MobSpecies;
  anchorTx: number;
  anchorTy: number;
  count: number;
  seed: number;
}

function pickSpeciesForTile(map: TileMap, tx: number, ty: number, seed: number): { species: MobSpecies; count: number } | null {
  const t = map.get(tx, ty);
  const roll = hash2(tx, ty, seed + 5113);
  const sub = hash2(tx, ty, seed + 6229);

  if (t === Terrain.Water) {
    if (roll < 0.78) return { species: 'fish', count: sub > 0.45 ? 4 : 3 };
    return { species: 'shark', count: 1 };
  }

  if (t === Terrain.DeepWater) {
    if (roll < 0.52) return { species: 'fish', count: 4 };
    return { species: 'shark', count: sub > 0.72 ? 2 : 1 };
  }

  if (t === Terrain.Sand) {
    const nearWater =
      map.get(tx - 1, ty) === Terrain.Water ||
      map.get(tx + 1, ty) === Terrain.Water ||
      map.get(tx, ty - 1) === Terrain.Water ||
      map.get(tx, ty + 1) === Terrain.Water;
    if (nearWater && roll < 0.56) return { species: 'otter', count: 2 };
    if (roll < 0.80) return { species: 'snake', count: 1 };
    return { species: 'red_fox', count: 1 };
  }

  if (t === Terrain.Grass) {
    if (roll < 0.14) return { species: 'sheep', count: sub > 0.5 ? 3 : 2 };
    if (roll < 0.25) return { species: 'meadow_rabbit', count: sub > 0.45 ? 3 : 2 };
    if (roll < 0.35) return { species: 'red_fox', count: sub > 0.65 ? 2 : 1 };
    if (roll < 0.46) return { species: 'giraffe', count: sub > 0.5 ? 2 : 1 };
    if (roll < 0.56) return { species: 'elephant', count: sub > 0.65 ? 2 : 1 };
    if (roll < 0.65) return { species: 'rhinoceros', count: 1 };
    if (roll < 0.75) return { species: 'deer', count: sub > 0.5 ? 3 : 2 };
    if (roll < 0.83) return { species: 'mountain_goat', count: 2 };
    if (roll < 0.90) return { species: 'wild_boar', count: sub > 0.6 ? 2 : 1 };
    if (roll < 0.95) return { species: 'snake', count: 1 };
    return { species: 'tiger', count: 1 };
  }

  if (t === Terrain.Forest) {
    if (roll < 0.16) return { species: 'deer', count: sub > 0.4 ? 3 : 2 };
    if (roll < 0.28) return { species: 'red_fox', count: 1 };
    if (roll < 0.40) return { species: 'tiger', count: 1 };
    if (roll < 0.52) return { species: 'bear', count: 1 };
    if (roll < 0.64) return { species: 'wolf', count: sub > 0.55 ? 2 : 1 };
    if (roll < 0.74) return { species: 'wild_boar', count: sub > 0.6 ? 2 : 1 };
    if (roll < 0.84) return { species: 'snake', count: 1 };
    if (roll < 0.93) return { species: 'elephant', count: 1 };
    return { species: 'lynx', count: 1 };
  }

  // Foothills / Mountain slopes
  if (t === Terrain.Foothills || t === Terrain.Mountain) {
    if (roll < 0.32) return { species: 'mountain_goat', count: 2 };
    if (roll < 0.52) return { species: 'marmot', count: 2 };
    if (roll < 0.68) return { species: 'sheep', count: 2 };
    if (roll < 0.84) return { species: 'wolf', count: 2 };
    if (roll < 0.94) return { species: 'bear', count: 1 };
    return { species: 'tiger', count: 1 };
  }

  return null;
}

export function spawnGroupsInRect(
  map: TileMap,
  seed: number,
  minTx: number,
  minTy: number,
  maxTx: number,
  maxTy: number,
): MobSpawnGroup[] {
  let minCx = Math.floor(minTx / CELL_TILES);
  let maxCx = Math.floor(maxTx / CELL_TILES);
  let minCy = Math.floor(minTy / CELL_TILES);
  let maxCy = Math.floor(maxTy / CELL_TILES);
  if (!map.infinite) {
    minCx = Math.max(0, minCx);
    maxCx = Math.min(Math.ceil(map.width / CELL_TILES) - 1, maxCx);
    minCy = Math.max(0, minCy);
    maxCy = Math.min(Math.ceil(map.height / CELL_TILES) - 1, maxCy);
  }

  const groups: MobSpawnGroup[] = [];
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const cellRoll = hash2(cx, cy, seed + 4099);
      if (cellRoll <= 0.88) {
        const rawAnchorTx = cx * CELL_TILES + 3 + Math.floor(hash2(cx, cy, seed + 4127) * 10);
        const rawAnchorTy = cy * CELL_TILES + 3 + Math.floor(hash2(cx, cy, seed + 4159) * 10);
        const anchorTx = map.infinite ? rawAnchorTx : Math.min(map.width - 1, rawAnchorTx);
        const anchorTy = map.infinite ? rawAnchorTy : Math.min(map.height - 1, rawAnchorTy);
        const picked = pickSpeciesForTile(map, anchorTx, anchorTy, seed);
        if (picked) {
          groups.push({
            groupId: `mobgrp:${cx},${cy}`,
            species: picked.species,
            anchorTx,
            anchorTy,
            count: picked.count,
            seed: Math.floor(hash2(cx, cy, seed + 4211) * 0x7fffffff),
          });
        }
      }

      // Secondary aerial ambient wildlife (birds & butterflies fluttering above terrain)
      const airRoll = hash2(cx, cy, seed + 7717);
      if (airRoll <= 0.72) {
        const rawAirTx = cx * CELL_TILES + 2 + Math.floor(hash2(cx, cy, seed + 7741) * 11);
        const rawAirTy = cy * CELL_TILES + 2 + Math.floor(hash2(cx, cy, seed + 7753) * 11);
        const airTx = map.infinite ? rawAirTx : Math.min(map.width - 1, rawAirTx);
        const airTy = map.infinite ? rawAirTy : Math.min(map.height - 1, rawAirTy);
        const t = map.get(airTx, airTy);
        if (t !== Terrain.Water && t !== Terrain.DeepWater && t !== Terrain.Peak) {
          const isButter = airRoll < 0.38 && (t === Terrain.Grass || t === Terrain.Forest || t === Terrain.Sand);
          groups.push({
            groupId: `mobair:${cx},${cy}`,
            species: isButter ? 'butterfly' : 'bird',
            anchorTx: airTx,
            anchorTy: airTy,
            count: isButter ? 3 : 2,
            seed: Math.floor(hash2(cx, cy, seed + 7793) * 0x7fffffff),
          });
        }
      }
    }
  }
  return groups;
}

export function createMobEntitiesForGroup(group: MobSpawnGroup, tileSize: number): MobEntity[] {
  const spec = MOB_SPECIES_SPECS[group.species];
  const anchorX = (group.anchorTx + 0.5) * tileSize;
  const anchorY = (group.anchorTy + 0.5) * tileSize;
  const out: MobEntity[] = [];
  const mixVariants = MIXED_GROUP_SPECIES.has(group.species);

  for (let i = 0; i < group.count; i++) {
    const s = (group.seed + i * 977) >>> 0;
    const variant = pickVariantForMob(group.species, mixVariants ? s : group.seed);
    const maxHp = Math.max(8, Math.round(spec.maxHp * (variant.hpMult ?? 1)));
    const disposition = variant.dispositionOverride ?? spec.baseDisposition;
    const angle = hash2(i, s, 11) * Math.PI * 2;
    const dist = 6 + hash2(i, s, 23) * 26;
    out.push({
      id: `${group.groupId}#${i}`,
      species: group.species,
      variantId: variant.id,
      variantName: variant.label,
      baseDisposition: disposition,
      disposition,
      aiState: 'idle',
      x: anchorX + Math.cos(angle) * dist,
      y: anchorY + Math.sin(angle) * dist,
      vx: 0,
      vy: 0,
      homeX: anchorX,
      homeY: anchorY,
      maxRadiusPx: spec.habitat === 'air' ? 148 : 118,
      facing: hash2(i, s, 37) > 0.5 ? 1 : -1,
      hp: maxHp,
      maxHp,
      stateTimer: 0.4 + hash2(i, s, 41) * 2.0,
      walkPhase: hash2(i, s, 53) * Math.PI * 2,
      aggroTimer: 0,
      warnTimer: 0,
      attackCooldown: 0,
      hitFlash: 0,
      befriendedTimer: 0,
      trust: 0,
      targetMobId: null,
      emote: 'none',
      emoteTimer: 0,
      seed: s,
      dead: false,
    });
  }

  return out;
}
