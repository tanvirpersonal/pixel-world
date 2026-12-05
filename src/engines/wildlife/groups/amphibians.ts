import type { BioProfile } from '../types';
import { defineAnimal, drop, variant, type GroupTraits } from './define';

export const AMPHIBIAN_TRAITS: GroupTraits = {
  label: 'Amphibian',
  common: 'Cold-blooded, live on land and water, lay many eggs',
  parentalCare: false,
  coldBlooded: true,
  cohesion: 0.3,
};

type Bio = Omit<BioProfile, 'group' | 'eggs'>;
const amphibian = (b: Bio): BioProfile => ({ group: 'amphibian', eggs: true, ...b });

export const NEW_AMPHIBIANS = [
  defineAnimal({
    species: 'frog', label: 'Frog', disposition: 'friendly', hp: 12, walk: 14, run: 44, flee: 28, swim: true,
    variants: [variant('green', 'Green Frog', '#5cb83c', '#38802a', '#94e064', '#2a5c1e', '#e8f0a0'), variant('dart', 'Blue Dart Frog', '#2c78d8', '#1c4c94', '#5ca8f4', '#14161e', '#9cd0ff')],
    bio: amphibian({ latin: 'Pelophylax esculentus', diet: 'carnivore', plants: [], prey: ['grasshopper', 'butterfly', 'spider'], activity: 'twilight', social: 'colony', size: 1, gestation: 25, litter: [2, 4], maturity: 60, lifespan: 800, unique: 'leap', uniqueLabel: 'Long leaps', drops: [drop('Frog Leg', 1, 2), drop('Slime', 0, 1)] }),
    paint: (px, c, p) => {
      const y = p.moving && p.step ? -3 : 0;
      px(-3, -4 + y, 6, 3, c.body); px(-2, -2 + y, 4, 1, c.accent); px(-1, -4 + y, 1, 1, c.pattern);
      px(1, -6 + y, 2, 2, c.highlight); px(2, -6 + y, 1, 1, c.eye);
      px(-4, -2 + y, 2, 2, c.shade); px(2, -1 + y, 2, 1, c.shade);
    },
  }),
  defineAnimal({
    species: 'salamander', label: 'Salamander', hp: 16, walk: 11, run: 24, flee: 24, swim: true,
    variants: [variant('fire', 'Fire Salamander', '#24222a', '#141318', '#3c3a44', '#f8c820', '#f08c18', '#ffffff'), variant('axolotl', 'Axolotl', '#f4b0bc', '#c87c8c', '#ffd8de', '#e05c7c', '#ffe8ec')],
    bio: amphibian({ latin: 'Salamandra salamandra', diet: 'carnivore', plants: [], prey: ['spider', 'grasshopper'], activity: 'night', social: 'solitary', size: 1, gestation: 30, litter: [1, 3], maturity: 90, lifespan: 1200, unique: 'toxin', uniqueLabel: 'Toxic skin', drops: [drop('Toxin Gland'), drop('Slime', 1, 2)] }),
    paint: (px, c, p) => {
      px(-7, -2 + p.step, 4, 1, c.body); px(-4, -3, 7, 3, c.body); px(-3, -3, 2, 1, c.pattern); px(0, -2, 2, 1, c.pattern);
      px(3, -4, 3, 3, c.body); px(3, -4, 1, 1, c.accent); px(5, -3, 1, 1, c.eye);
      px(-3 + p.step, 0, 1, 1, c.shade); px(2 - p.step, 0, 1, 1, c.shade);
    },
  }),
];
