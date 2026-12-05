import type { BioProfile } from '../types';
import { defineAnimal, drop, variant, type GroupTraits } from './define';

export const FISH_TRAITS: GroupTraits = {
  label: 'Fish',
  common: 'Live only in water, swim in schools, spawn eggs',
  parentalCare: false,
  coldBlooded: true,
  cohesion: 0.9,
};

type Bio = Omit<BioProfile, 'group'>;
const fishBio = (b: Bio): BioProfile => ({ group: 'fish', ...b });

export const CORE_FISH_BIO = fishBio({ latin: 'Amphiprion ocellaris', diet: 'herbivore', plants: ['algae'], prey: [], activity: 'day', social: 'school', size: 1, eggs: true, gestation: 25, litter: [2, 3], maturity: 60, lifespan: 800, unique: 'none', uniqueLabel: 'Schooling', drops: [drop('Raw Fish'), drop('Scale', 0, 2)] });
export const SHARK_BIO = fishBio({ latin: 'Carcharodon carcharias', diet: 'carnivore', plants: [], prey: ['fish', 'salmon', 'pufferfish', 'turtle'], activity: 'always', social: 'solitary', size: 5, eggs: false, gestation: 80, litter: [1, 2], maturity: 220, lifespan: 2600, unique: 'ambush', uniqueLabel: 'Burst attack', drops: [drop('Shark Fin'), drop('Shark Tooth', 1, 3), drop('Raw Fish', 2, 4)] });

export const NEW_FISH = [
  defineAnimal({
    species: 'salmon', label: 'Salmon', habitat: 'water', disposition: 'friendly', hp: 20, walk: 24, run: 48, flee: 30,
    variants: [variant('silver', 'Silver Salmon', '#a8b8c8', '#6c8096', '#dce6ee', '#f08074', '#4c6078'), variant('sockeye', 'Sockeye Salmon', '#d84c3c', '#9c2c24', '#f88070', '#3c7c54', '#2c5c40')],
    bio: fishBio({ latin: 'Salmo salar', diet: 'omnivore', plants: ['algae'], prey: [], activity: 'day', social: 'school', size: 2, eggs: true, gestation: 30, litter: [2, 4], maturity: 80, lifespan: 900, unique: 'leap', uniqueLabel: 'Leaping runs', drops: [drop('Salmon Fillet', 1, 2), drop('Roe', 0, 1)] }),
    paint: (px, c, p) => {
      px(-4, -4, 8, 3, c.body); px(-3, -5, 5, 1, c.shade); px(-2, -2, 5, 1, c.pattern);
      px(-6, -5 + p.step, 2, 4, c.accent); px(4, -3, 2, 2, c.highlight); px(3, -4, 1, 1, c.eye);
    },
  }),
  defineAnimal({
    species: 'pufferfish', label: 'Pufferfish', habitat: 'water', hp: 22, walk: 12, run: 24, flee: 30,
    variants: [variant('yellow', 'Golden Puffer', '#f2cc40', '#b89420', '#fff0a0', '#5c4a18', '#ffffff'), variant('spotted', 'Spotted Puffer', '#8cb4a0', '#547c6c', '#c4e0d0', '#26382e', '#f0f8f0')],
    bio: fishBio({ latin: 'Takifugu rubripes', diet: 'omnivore', plants: ['algae'], prey: ['crab'], activity: 'day', social: 'solitary', size: 2, eggs: true, gestation: 35, litter: [1, 3], maturity: 90, lifespan: 1000, unique: 'puff', uniqueLabel: 'Inflates with spikes', drops: [drop('Puffer Spine', 1, 3), drop('Toxin Gland', 0, 1)] }),
    paint: (px, c, p) => {
      if (p.guarding) {
        px(-4, -9, 8, 8, c.body); px(-3, -3, 6, 2, c.accent);
        for (const [x, y] of [[-5, -7], [4, -7], [-2, -10], [1, -10], [-5, -3], [4, -3]]) px(x, y, 1, 1, c.pattern);
        px(2, -7, 1, 1, c.eye); return;
      }
      px(-3, -5, 6, 4, c.body); px(-2, -2, 4, 1, c.accent); px(-1, -5, 1, 1, c.pattern); px(-5, -4 + p.step, 2, 2, c.shade);
      px(2, -4, 1, 1, c.eye);
    },
  }),
];
