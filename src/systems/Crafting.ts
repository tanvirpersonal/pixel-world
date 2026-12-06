import type { ResourceType } from '../engines/mountain';
import type { SeaResourceType } from '../engines/water';

export type GearKey = 'sturdyBlade' | 'snorkel' | 'woolCloak' | 'compass' | 'swiftBoots' | 'shellBuckler';

export interface InventoryState {
  wood: number;
  minerals: Record<ResourceType, number>;
  seaResources: Record<SeaResourceType, number>;
  wildLoot: Record<string, number>;
  gear: Partial<Record<GearKey, boolean>>;
}

export interface CraftCost {
  kind: 'wood' | 'mineral' | 'sea' | 'wild';
  key: string;
  label: string;
  amount: number;
}

export interface CraftRecipe {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly category: 'build' | 'gear' | 'consume';
  readonly costs: readonly CraftCost[];
  readonly gearKey?: GearKey;
  readonly structureKind?: 'campfire' | 'cabin';
  readonly healAmount?: number;
}

export const CRAFT_RECIPES: readonly CraftRecipe[] = [
  {
    id: 'ration_berry',
    name: 'Trail Ration',
    summary: 'Restore +35 HP immediately',
    category: 'consume',
    costs: [{ kind: 'wild', key: 'Berry', label: 'Berry', amount: 2 }],
    healAmount: 35,
  },
  {
    id: 'ration_kelp',
    name: 'Seaweed Tonic',
    summary: 'Restore +40 HP & +35% O₂',
    category: 'consume',
    costs: [{ kind: 'sea', key: 'kelp', label: 'Kelp', amount: 2 }],
    healAmount: 40,
  },
  {
    id: 'roast_meat',
    name: 'Roast Meat',
    summary: 'Restore +45 HP from the hunt',
    category: 'consume',
    costs: [{ kind: 'wild', key: 'Raw Meat', label: 'Raw Meat', amount: 2 }],
    healAmount: 45,
  },
  {
    id: 'grilled_fish',
    name: 'Grilled Fish',
    summary: 'Restore +40 HP',
    category: 'consume',
    costs: [{ kind: 'wild', key: 'Raw Fish', label: 'Raw Fish', amount: 2 }],
    healAmount: 40,
  },
  {
    id: 'honey_tonic',
    name: 'Honey Tonic',
    summary: 'Restore +30 HP',
    category: 'consume',
    costs: [{ kind: 'wild', key: 'Honey', label: 'Honey', amount: 2 }],
    healAmount: 30,
  },
  {
    id: 'herbal_salve',
    name: 'Herbal Salve',
    summary: 'Restore +55 HP using wild remedies',
    category: 'consume',
    costs: [
      { kind: 'wild', key: 'Honey', label: 'Honey', amount: 1 },
      { kind: 'wild', key: 'Clover', label: 'Clover', amount: 2 },
      { kind: 'wild', key: 'Scale', label: 'Scale', amount: 1 },
    ],
    healAmount: 55,
  },
  {
    id: 'crab_cake',
    name: 'Spiced Crab Cake',
    summary: 'Restore +50 HP coastal feast',
    category: 'consume',
    costs: [
      { kind: 'wild', key: 'Crab Meat', label: 'Crab Meat', amount: 2 },
      { kind: 'sea', key: 'kelp', label: 'Kelp', amount: 1 },
    ],
    healAmount: 50,
  },
  {
    id: 'campfire',
    name: 'Build Campfire',
    summary: 'Warmth vs cold, night light & +HP regen',
    category: 'build',
    costs: [
      { kind: 'wood', key: 'wood', label: 'Wood', amount: 4 },
      { kind: 'mineral', key: 'stone', label: 'Stone', amount: 2 },
    ],
    structureKind: 'campfire',
  },
  {
    id: 'cabin',
    name: 'Build Cabin',
    summary: 'Cozy shelter — rest until Dawn & heal',
    category: 'build',
    costs: [
      { kind: 'wood', key: 'wood', label: 'Wood', amount: 10 },
      { kind: 'mineral', key: 'stone', label: 'Stone', amount: 4 },
    ],
    structureKind: 'cabin',
  },
  {
    id: 'sturdy_blade',
    name: 'Iron Explorer Kit',
    summary: '30 Strike damage & +1 Wood/Ore yield',
    category: 'gear',
    costs: [
      { kind: 'wood', key: 'wood', label: 'Wood', amount: 4 },
      { kind: 'mineral', key: 'iron', label: 'Iron', amount: 3 },
    ],
    gearKey: 'sturdyBlade',
  },
  {
    id: 'snorkel',
    name: 'Coral Snorkel',
    summary: '45% slower oxygen drain underwater',
    category: 'gear',
    costs: [
      { kind: 'sea', key: 'kelp', label: 'Kelp', amount: 3 },
      { kind: 'sea', key: 'coral_shard', label: 'Coral', amount: 2 },
    ],
    gearKey: 'snorkel',
  },
  {
    id: 'wool_cloak',
    name: 'Alpine Wool Cloak',
    summary: '50% less cold grip drain on peaks',
    category: 'gear',
    costs: [
      { kind: 'wild', key: 'Wool', label: 'Wool', amount: 2 },
      { kind: 'wild', key: 'Hide', label: 'Hide', amount: 1 },
    ],
    gearKey: 'woolCloak',
  },
  {
    id: 'swift_boots',
    name: 'Feather Trail Boots',
    summary: '+25% faster travel speed on land',
    category: 'gear',
    costs: [
      { kind: 'wild', key: 'Feather', label: 'Feather', amount: 3 },
      { kind: 'wild', key: 'Spider Silk', label: 'Spider Silk', amount: 2 },
      { kind: 'wild', key: 'Hide', label: 'Hide', amount: 1 },
    ],
    gearKey: 'swiftBoots',
  },
  {
    id: 'shell_buckler',
    name: 'Turtle Shell Buckler',
    summary: 'Reduces wildlife attack damage by 35%',
    category: 'gear',
    costs: [
      { kind: 'wild', key: 'Turtle Shell', label: 'Turtle Shell', amount: 1 },
      { kind: 'wild', key: 'Crab Claw', label: 'Crab Claw', amount: 2 },
      { kind: 'mineral', key: 'iron', label: 'Iron', amount: 1 },
    ],
    gearKey: 'shellBuckler',
  },
  {
    id: 'compass',
    name: 'Golden Compass',
    summary: 'Reveals summits & ruins on World Map',
    category: 'gear',
    costs: [
      { kind: 'mineral', key: 'gold', label: 'Gold', amount: 2 },
      { kind: 'sea', key: 'pearl', label: 'Pearl', amount: 1 },
    ],
    gearKey: 'compass',
  },
];

export function countCostOwned(inv: InventoryState, cost: CraftCost): number {
  switch (cost.kind) {
    case 'wood':
      return inv.wood;
    case 'mineral':
      return inv.minerals[cost.key as ResourceType] ?? 0;
    case 'sea':
      return inv.seaResources[cost.key as SeaResourceType] ?? 0;
    case 'wild':
      return inv.wildLoot[cost.key] ?? 0;
  }
}

export function canCraft(inv: InventoryState, recipe: CraftRecipe): boolean {
  if (recipe.gearKey && inv.gear[recipe.gearKey]) return false;
  return recipe.costs.every((c) => countCostOwned(inv, c) >= c.amount);
}

export function spendRecipeCosts(inv: InventoryState, recipe: CraftRecipe): boolean {
  if (!canCraft(inv, recipe)) return false;
  for (const c of recipe.costs) {
    switch (c.kind) {
      case 'wood':
        inv.wood -= c.amount;
        break;
      case 'mineral':
        inv.minerals[c.key as ResourceType] -= c.amount;
        break;
      case 'sea':
        inv.seaResources[c.key as SeaResourceType] -= c.amount;
        break;
      case 'wild':
        inv.wildLoot[c.key] = (inv.wildLoot[c.key] ?? 0) - c.amount;
        break;
    }
  }
  if (recipe.gearKey) {
    inv.gear[recipe.gearKey] = true;
  }
  return true;
}
