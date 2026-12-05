import type { BioProfile, ScienceGroup } from '../types';
import { defineAnimal, drop, variant, type GroupTraits } from './define';

export const INSECT_TRAITS: GroupTraits = { label: 'Insect', common: 'Short lives, many eggs, feed on plants and are food for many', parentalCare: false, coldBlooded: true, cohesion: 0.7 };
export const ARACHNID_TRAITS: GroupTraits = { label: 'Arachnid', common: 'Eight legs, wait for prey, lay egg sacs', parentalCare: false, coldBlooded: true, cohesion: 0 };
export const CRUSTACEAN_TRAITS: GroupTraits = { label: 'Crustacean', common: 'Hard shell, scavenge the shore, carry eggs', parentalCare: false, coldBlooded: true, cohesion: 0.4 };

type Bio = Omit<BioProfile, 'group' | 'eggs'>;
const of = (group: ScienceGroup) => (b: Bio): BioProfile => ({ group, eggs: true, ...b });
const insect = of('insect');

export const BUTTERFLY_BIO = insect({ latin: 'Danaus plexippus', diet: 'herbivore', plants: ['nectar'], prey: [], activity: 'day', social: 'flock', size: 1, gestation: 20, litter: [1, 3], maturity: 40, lifespan: 500, unique: 'none', uniqueLabel: 'Pollinator', drops: [drop('Silk Dust', 1, 2)] });

export const NEW_ARTHROPODS = [
  defineAnimal({
    species: 'bee', label: 'Bee', habitat: 'air', hp: 8, walk: 22, run: 52, damage: 4, aggro: 60, flee: 0,
    variants: [variant('honey', 'Honey Bee', '#f4bc24', '#b88410', '#ffe070', '#241c14', '#dceaf8'), variant('bumble', 'Bumblebee', '#f8d838', '#c0a018', '#fff090', '#181418', '#e8f0fc')],
    bio: insect({ latin: 'Apis mellifera', diet: 'herbivore', plants: ['nectar'], prey: [], activity: 'day', social: 'colony', size: 1, gestation: 20, litter: [1, 3], maturity: 40, lifespan: 500, unique: 'sting', uniqueLabel: 'Swarm sting', drops: [drop('Honey', 1, 2), drop('Beeswax', 0, 1)] }),
    paint: (px, c, p) => {
      const y = -10 + Math.round(Math.sin(p.t * 9) * 2);
      px(-2, y, 4, 3, c.body); px(-1, y, 1, 3, c.pattern); px(2, y, 2, 2, c.pattern); px(-3, y + 1, 1, 1, c.pattern);
      px(-1, y - (Math.sin(p.t * 30) > 0 ? 2 : 1), 2, 2, c.accent);
    },
  }),
  defineAnimal({
    species: 'grasshopper', label: 'Grasshopper', hp: 8, walk: 12, run: 52, flee: 22,
    variants: [variant('meadow', 'Meadow Grasshopper', '#8cc03c', '#5c8824', '#bce864', '#3c5c18', '#d8e890'), variant('locust', 'Brown Locust', '#b49050', '#80642c', '#d8bc7c', '#54401c', '#e8d8a0')],
    bio: insect({ latin: 'Chorthippus parallelus', diet: 'herbivore', plants: ['grass'], prey: [], activity: 'day', social: 'colony', size: 1, gestation: 20, litter: [2, 4], maturity: 40, lifespan: 500, unique: 'leap', uniqueLabel: 'Springing jumps', drops: [drop('Chitin')] }),
    paint: (px, c, p) => {
      const y = p.moving && p.step ? -3 : 0;
      px(-3, -3 + y, 5, 2, c.body); px(2, -4 + y, 2, 2, c.highlight); px(3, -4 + y, 1, 1, c.eye);
      px(-3, -5 + y, 1, 3, c.shade); px(-2, -5 + y, 1, 1, c.shade); px(0, -1 + y, 1, 1, c.pattern); px(4, -6 + y, 1, 2, c.pattern);
    },
  }),
  defineAnimal({
    species: 'spider', label: 'Spider', hp: 14, walk: 12, run: 40, damage: 4, flee: 0,
    variants: [variant('wolfspider', 'Wolf Spider', '#6c5440', '#46342a', '#94765c', '#2a1e18', '#c4a888', '#ff5040'), variant('widow', 'Black Widow', '#201c24', '#100e14', '#3c3644', '#100e14', '#e02c30', '#ff4048')],
    bio: of('arachnid')({ latin: 'Lycosa tarantula', diet: 'carnivore', plants: [], prey: ['butterfly', 'bee', 'grasshopper'], activity: 'night', social: 'solitary', size: 1, gestation: 25, litter: [1, 4], maturity: 60, lifespan: 800, unique: 'ambush', uniqueLabel: 'Lies in wait', drops: [drop('Spider Silk', 1, 3), drop('Venom Sac', 0, 1)] }),
    paint: (px, c, p) => {
      for (const [x, d] of [[-4, 0], [-3, 1], [2, 0], [3, 1]]) px(x, -3 + (p.moving && d === p.step ? -1 : 0), 1, 3, c.pattern);
      px(-3, -5, 4, 3, c.body); px(-2, -4, 1, 1, c.accent); px(1, -4, 2, 2, c.shade); px(2, -4, 1, 1, c.eye);
    },
  }),
  defineAnimal({
    species: 'crab', label: 'Crab', hp: 20, walk: 14, run: 30, damage: 4, flee: 24, swim: true,
    variants: [variant('red', 'Red Crab', '#e04c34', '#a42c1c', '#f88460', '#701c10', '#f8c8a8'), variant('blue', 'Blue Crab', '#3c80b8', '#24547c', '#6cb0e0', '#d86030', '#c0e0f4')],
    bio: of('crustacean')({ latin: 'Carcinus maenas', diet: 'omnivore', plants: ['algae'], prey: [], activity: 'always', social: 'colony', size: 2, gestation: 30, litter: [1, 3], maturity: 80, lifespan: 1100, unique: 'scavenger', uniqueLabel: 'Sideways scavenger', drops: [drop('Crab Meat', 1, 2), drop('Crab Claw', 0, 2)] }),
    paint: (px, c, p) => {
      px(-4, -5, 8, 4, c.body); px(-3, -5, 6, 1, c.highlight);
      px(-6, -7, 2, 3, c.pattern); px(4, -7, 2, 3, c.pattern); px(-2, -7, 1, 2, c.eye); px(1, -7, 1, 2, c.eye);
      for (const x of [-5, -3, 2, 4]) px(x + (x % 2 === 0 ? p.step : -p.step), -1, 1, 1, c.shade);
    },
  }),
];
