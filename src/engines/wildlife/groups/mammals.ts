import type { MobSpecies } from '../../../mobs/MobTypes';
import type { BioProfile } from '../types';
import { defineAnimal, drop, variant, type GroupTraits } from './define';

export const MAMMAL_TRAITS: GroupTraits = {
  label: 'Mammal',
  common: 'Live birth, mothers raise young, sleep through their off hours',
  parentalCare: true,
  coldBlooded: false,
  cohesion: 0.6,
};

type Bio = Omit<BioProfile, 'group' | 'eggs'>;
const mammal = (b: Bio): BioProfile => ({ group: 'mammal', eggs: false, ...b });

/** Life data for the mammals whose sprites already live in src/mobs. */
export const CORE_MAMMALS: Partial<Record<MobSpecies, BioProfile>> = {
  red_fox: mammal({ latin: 'Vulpes vulpes', diet: 'omnivore', plants: ['berries'], prey: ['meadow_rabbit', 'squirrel', 'grasshopper', 'frog', 'hedgehog'], activity: 'twilight', social: 'pair', size: 3, gestation: 40, litter: [1, 3], maturity: 120, lifespan: 1500, unique: 'ambush', uniqueLabel: 'Pounce', drops: [drop('Fox Fur'), drop('Raw Meat'), drop('Bushy Tail', 0, 1)] }),
  meadow_rabbit: mammal({ latin: 'Oryctolagus cuniculus', diet: 'herbivore', plants: ['grass'], prey: [], activity: 'twilight', social: 'colony', size: 2, gestation: 25, litter: [2, 4], maturity: 70, lifespan: 900, unique: 'zigzag', uniqueLabel: 'Zig-zag escape', drops: [drop('Raw Meat'), drop('Soft Fur'), drop('Lucky Foot', 0, 1)] }),
  otter: mammal({ latin: 'Lutra lutra', diet: 'carnivore', plants: [], prey: ['fish', 'salmon', 'crab', 'frog'], activity: 'day', social: 'pair', size: 3, gestation: 45, litter: [1, 2], maturity: 130, lifespan: 1600, unique: 'none', uniqueLabel: 'Fishing swimmer', drops: [drop('Sleek Pelt'), drop('Raw Meat'), drop('Shell', 0, 2)] }),
  sheep: mammal({ latin: 'Ovis aries', diet: 'herbivore', plants: ['grass'], prey: [], activity: 'day', social: 'herd', size: 3, gestation: 45, litter: [1, 2], maturity: 130, lifespan: 1700, unique: 'none', uniqueLabel: 'Tight flocking', drops: [drop('Wool', 1, 2), drop('Raw Meat', 1, 2)] }),
  deer: mammal({ latin: 'Cervus elaphus', diet: 'herbivore', plants: ['grass', 'leaves'], prey: [], activity: 'twilight', social: 'herd', size: 4, gestation: 55, litter: [1, 1], maturity: 140, lifespan: 1800, unique: 'zigzag', uniqueLabel: 'Bounding escape', drops: [drop('Hide'), drop('Venison', 1, 3), drop('Antler', 0, 1)] }),
  wild_boar: mammal({ latin: 'Sus scrofa', diet: 'omnivore', plants: ['berries', 'seeds'], prey: ['grasshopper', 'salamander'], activity: 'twilight', social: 'herd', size: 4, gestation: 45, litter: [2, 4], maturity: 120, lifespan: 1500, unique: 'scavenger', uniqueLabel: 'Charge and scavenge', drops: [drop('Hide'), drop('Pork', 2, 3), drop('Boar Tusk', 0, 2)] }),
  mountain_goat: mammal({ latin: 'Oreamnos americanus', diet: 'herbivore', plants: ['grass'], prey: [], activity: 'day', social: 'herd', size: 4, gestation: 55, litter: [1, 2], maturity: 140, lifespan: 1700, unique: 'defender', uniqueLabel: 'Head-butt, cliff walking', drops: [drop('Horn', 1, 2), drop('Raw Meat', 1, 2), drop('Wool', 0, 1)] }),
  marmot: mammal({ latin: 'Marmota marmota', diet: 'herbivore', plants: ['grass', 'berries'], prey: [], activity: 'day', social: 'colony', size: 2, gestation: 30, litter: [2, 3], maturity: 90, lifespan: 1200, unique: 'none', uniqueLabel: 'Alarm whistle', drops: [drop('Soft Fur'), drop('Raw Meat')] }),
  wolf: mammal({ latin: 'Canis lupus', diet: 'carnivore', plants: [], prey: ['deer', 'sheep', 'meadow_rabbit', 'mountain_goat', 'marmot', 'zebra'], activity: 'twilight', social: 'pack', size: 4, gestation: 55, litter: [1, 3], maturity: 150, lifespan: 1800, unique: 'pack', uniqueLabel: 'Pack hunting', drops: [drop('Wolf Pelt'), drop('Fang', 1, 2), drop('Raw Meat', 0, 2)] }),
  bear: mammal({ latin: 'Ursus arctos', diet: 'omnivore', plants: ['berries'], prey: ['fish', 'salmon', 'marmot', 'sheep', 'deer'], activity: 'day', social: 'solitary', size: 5, gestation: 70, litter: [1, 2], maturity: 200, lifespan: 2600, unique: 'scavenger', uniqueLabel: 'Apex scavenger', drops: [drop('Bear Pelt'), drop('Raw Meat', 2, 4), drop('Claw', 1, 2), drop('Fang', 0, 1)] }),
  lynx: mammal({ latin: 'Lynx lynx', diet: 'carnivore', plants: [], prey: ['meadow_rabbit', 'marmot', 'squirrel', 'deer'], activity: 'night', social: 'solitary', size: 3, gestation: 50, litter: [1, 3], maturity: 140, lifespan: 1700, unique: 'ambush', uniqueLabel: 'Silent ambush', drops: [drop('Spotted Pelt'), drop('Claw'), drop('Fang', 0, 1)] }),
  tiger: mammal({ latin: 'Panthera tigris', diet: 'carnivore', plants: [], prey: ['deer', 'sheep', 'wild_boar', 'mountain_goat', 'giraffe', 'zebra'], activity: 'twilight', social: 'solitary', size: 5, gestation: 65, litter: [1, 2], maturity: 200, lifespan: 2400, unique: 'ambush', uniqueLabel: 'Stalk and leap', drops: [drop('Tiger Pelt'), drop('Tiger Claw', 1, 2), drop('Raw Meat', 1, 3)] }),
  elephant: mammal({ latin: 'Loxodonta africana', diet: 'herbivore', plants: ['grass', 'leaves'], prey: [], activity: 'day', social: 'herd', size: 6, gestation: 110, litter: [1, 1], maturity: 300, lifespan: 3600, unique: 'defender', uniqueLabel: 'Guards the calves', drops: [drop('Ivory Charm'), drop('Thick Hide', 1, 2), drop('Raw Meat', 3, 5)] }),
  giraffe: mammal({ latin: 'Giraffa camelopardalis', diet: 'herbivore', plants: ['leaves'], prey: [], activity: 'day', social: 'herd', size: 6, gestation: 90, litter: [1, 1], maturity: 260, lifespan: 2800, unique: 'none', uniqueLabel: 'High lookout', drops: [drop('Patterned Hide'), drop('Raw Meat', 2, 4), drop('Acacia Leaf', 0, 2)] }),
  rhinoceros: mammal({ latin: 'Diceros bicornis', diet: 'herbivore', plants: ['grass', 'leaves'], prey: [], activity: 'twilight', social: 'solitary', size: 6, gestation: 100, litter: [1, 1], maturity: 280, lifespan: 3200, unique: 'defender', uniqueLabel: 'Armoured charge', drops: [drop('Rhino Horn'), drop('Thick Hide', 1, 2), drop('Raw Meat', 2, 4)] }),
};

export const NEW_MAMMALS = [
  defineAnimal({
    species: 'lion', label: 'Lion', disposition: 'hostile', hp: 84, walk: 20, run: 48, damage: 16, aggro: 70, flee: 0,
    variants: [variant('savanna', 'Savanna Lion', '#d9a752', '#a97a32', '#f0c87a', '#7a4a1e', '#f7e2b0'), variant('white', 'White Lion', '#e8e0cc', '#bcb29a', '#fbf6e8', '#a89466', '#ffffff')],
    bio: mammal({ latin: 'Panthera leo', diet: 'carnivore', plants: [], prey: ['zebra', 'giraffe', 'deer', 'wild_boar'], activity: 'twilight', social: 'pack', size: 5, gestation: 65, litter: [1, 3], maturity: 190, lifespan: 2300, unique: 'pack', uniqueLabel: 'Pride hunting', drops: [drop('Lion Mane'), drop('Claw', 1, 2), drop('Raw Meat', 1, 3)] }),
    paint: (px, c, p) => {
      px(-4 + p.step, -3, 2, 3, c.shade); px(2 - p.step, -3, 2, 3, c.shade);
      px(-8, -7, 4, 1, c.shade); px(-9, -8, 2, 2, c.pattern);
      px(-5, -8, 9, 5, c.body); px(-4, -8, 7, 1, c.highlight);
      px(2, -13, 7, 8, c.pattern); px(4, -11, 4, 5, c.body);
      px(6, -8, 3, 2, c.accent); px(6, -10, 1, 1, c.eye); px(8, -8, 1, 1, c.eye);
    },
  }),
  defineAnimal({
    species: 'zebra', label: 'Zebra', hp: 48, walk: 19, run: 50, flee: 40,
    variants: [variant('plains', 'Plains Zebra', '#f1eee6', '#c4c0b6', '#ffffff', '#26232a', '#4a454c'), variant('grevy', "Grevy's Zebra", '#e9dfc8', '#bfb398', '#fbf4e2', '#3a2c22', '#6a5444')],
    bio: mammal({ latin: 'Equus quagga', diet: 'herbivore', plants: ['grass'], prey: [], activity: 'day', social: 'herd', size: 4, gestation: 60, litter: [1, 1], maturity: 140, lifespan: 1900, unique: 'dazzle', uniqueLabel: 'Dazzle stripes', drops: [drop('Striped Hide'), drop('Raw Meat', 1, 3)] }),
    paint: (px, c, p) => {
      px(-4 + p.step, -4, 1, 4, c.shade); px(2 - p.step, -4, 1, 4, c.shade);
      px(-5, -9, 9, 5, c.body); px(-6, -8, 1, 4, c.pattern);
      for (const x of [-4, -2, 0, 2]) px(x, -9, 1, 4, c.pattern);
      px(2, -13, 3, 6, c.body); px(2, -14, 1, 6, c.pattern); px(3, -14, 4, 4, c.body);
      px(6, -12, 2, 2, c.accent); px(3, -15, 1, 1, c.shade); px(5, -13, 1, 1, c.eye); px(3, -12, 2, 1, c.pattern);
    },
  }),
  defineAnimal({
    species: 'squirrel', label: 'Squirrel', disposition: 'friendly', hp: 14, walk: 24, run: 46, flee: 28,
    variants: [variant('red', 'Red Squirrel', '#c4662c', '#8f4419', '#e08a4a', '#f4e2c8', '#7a3510'), variant('grey', 'Grey Squirrel', '#9aa0a8', '#6c727c', '#bcc2c8', '#eeeef0', '#50555e')],
    bio: mammal({ latin: 'Sciurus vulgaris', diet: 'herbivore', plants: ['seeds', 'berries'], prey: [], activity: 'day', social: 'solitary', size: 2, gestation: 25, litter: [2, 3], maturity: 70, lifespan: 900, unique: 'cache', uniqueLabel: 'Buries food stores', drops: [drop('Acorn', 1, 3), drop('Soft Fur')] }),
    paint: (px, c, p) => {
      px(-5, -8, 3, 6, c.accent); px(-4, -9, 3, 3, c.body);
      px(-2, -4, 5, 3, c.body); px(-1, -2, 3, 1, c.pattern);
      px(1, -7, 3, 3, c.body); px(1, -8, 1, 1, c.shade); px(3, -6, 1, 1, c.eye);
      px(-2 + p.step, -1, 1, 1, c.shade); px(2 - p.step, -1, 1, 1, c.shade);
    },
  }),
  defineAnimal({
    species: 'hedgehog', label: 'Hedgehog', disposition: 'friendly', hp: 20, walk: 10, run: 20, flee: 24,
    variants: [variant('european', 'European Hedgehog', '#8a6a4a', '#5c4430', '#c0a074', '#e8d2ac', '#2e2018'), variant('blonde', 'Blonde Hedgehog', '#d8c49a', '#a89068', '#f2e4c0', '#f8ecd4', '#6a5030')],
    bio: mammal({ latin: 'Erinaceus europaeus', diet: 'omnivore', plants: ['berries'], prey: ['grasshopper', 'spider'], activity: 'night', social: 'solitary', size: 2, gestation: 30, litter: [2, 3], maturity: 90, lifespan: 1100, unique: 'spines', uniqueLabel: 'Curls into a spiny ball', drops: [drop('Quill', 2, 4), drop('Raw Meat', 0, 1)] }),
    paint: (px, c, p) => {
      if (p.guarding) { px(-3, -6, 6, 6, c.shade); px(-2, -5, 4, 4, c.body); for (const x of [-3, -1, 1]) px(x, -7, 1, 1, c.highlight); return; }
      px(-4, -5, 7, 4, c.shade); px(-3, -6, 5, 2, c.body);
      for (const x of [-4, -2, 0]) px(x, -6, 1, 1, c.highlight);
      px(2, -4, 3, 3, c.accent); px(5, -3, 1, 1, c.pattern); px(3, -3, 1, 1, c.eye);
      px(-2 + p.step, -1, 1, 1, c.pattern); px(2 - p.step, -1, 1, 1, c.pattern);
    },
  }),
  defineAnimal({
    species: 'bat', label: 'Bat', habitat: 'air', hp: 10, walk: 28, run: 50, flee: 20,
    variants: [variant('brown', 'Brown Bat', '#6a4c3e', '#432e26', '#8c6a58', '#2c1e1a', '#c09080', '#ffd860'), variant('fruit', 'Fruit Bat', '#4a3a4e', '#2c2230', '#6c5672', '#b8702e', '#9a7a9e', '#ffe9a0')],
    bio: mammal({ latin: 'Myotis lucifugus', diet: 'carnivore', plants: [], prey: ['butterfly', 'grasshopper'], activity: 'night', social: 'colony', size: 1, gestation: 30, litter: [1, 1], maturity: 90, lifespan: 1300, unique: 'swoop', uniqueLabel: 'Echolocation swoops', drops: [drop('Bat Wing', 1, 2)] }),
    paint: (px, c, p) => {
      const y = p.resting ? -6 : -12 + Math.round(Math.sin(p.t * 7) * 2);
      const up = !p.resting && Math.sin(p.t * 15) > 0;
      px(-1, y, 3, 4, c.body); px(-1, y - 1, 1, 1, c.shade); px(1, y - 1, 1, 1, c.shade); px(1, y + 1, 1, 1, c.eye);
      if (p.resting) { px(-2, y + 1, 1, 3, c.pattern); px(2, y + 1, 1, 3, c.pattern); return; }
      px(-5, y + (up ? -1 : 2), 4, 2, c.pattern); px(2, y + (up ? -1 : 2), 4, 2, c.pattern);
    },
  }),
];
