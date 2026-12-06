import type { RaidState } from './Raids';
export type NpcGender = 'male' | 'female';
export type NpcJob = 'farmer' | 'woodcutter' | 'hunter' | 'builder' | 'guard' | 'trader';
export type NpcAction = 'idle' | 'working' | 'gathering' | 'building' | 'eating' | 'sleeping' | 'socializing' | 'fighting' | 'fleeing';
export type NpcTrait = 'brave' | 'kind' | 'curious' | 'hardworking' | 'social' | 'cautious' | 'strong' | 'clever';

export interface NpcAppearance {
  skin: string;
  hair: string;
  shirt: string;
  trousers: string;
  hairStyle: 0 | 1 | 2 | 3;
  accessory: 0 | 1 | 2 | 3;
}

export interface NpcCitizen {
  id: string;
  name: string;
  gender: NpcGender;
  age: number;
  appearance: NpcAppearance;
  traits: [NpcTrait, NpcTrait];
  job: NpcJob;
  x: number;
  y: number;
  homeId: string | null;
  spouseId: string | null;
  parentIds: string[];
  childIds: string[];
  hunger: number;
  energy: number;
  health: number;
  action: NpcAction;
  facing: 1 | -1;
  targetX: number;
  targetY: number;
  workTimer: number;
  lastBirthDay: number;
  alive: boolean;
}

export interface NpcHouse {
  id: string;
  x: number;
  y: number;
  ownerIds: string[];
  level: 1 | 2;
  specialty?: NpcJob;
  doorSide?: 'north' | 'south' | 'east' | 'west';
}

export interface NpcSettlement {
  id: string;
  name: string;
  centerX: number;
  centerY: number;
  houseIds: string[];
  food: number;
  wood: number;
  stone: number;
  coins?: number;
  tradeCount?: number;
  hasMarket: boolean;
  marketX: number;
  marketY: number;
}

export interface NpcResourceNode {
  id: string;
  kind: 'food' | 'wood' | 'stone';
  x: number;
  y: number;
  stock: number;
  maxStock: number;
}

export interface NpcWorldState {
  citizens: NpcCitizen[];
  houses: NpcHouse[];
  settlements: NpcSettlement[];
  resources?: NpcResourceNode[];
  /** Generated village street tiles; optional for older save compatibility. */
  villageRoads?: { x: number; y: number }[];
  nextId: number;
  lastSimulatedDay: number;
  raid?: RaidState | null;
  /** Neighbouring villages; only present on the home village's saved state. */
  extraVillages?: NpcWorldState[];
  lastRaidDay?: number;
}

export interface NpcDepthItem {
  y: number;
  draw: () => void;
}
