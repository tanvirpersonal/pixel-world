import type { BioProfile } from '../types';
import { defineAnimal, drop, variant, type GroupTraits } from './define';

export const REPTILE_TRAITS: GroupTraits = {
  label: 'Reptile',
  common: 'Cold-blooded: slow at night and in winter, bask by day, lay eggs',
  parentalCare: false,
  coldBlooded: true,
  cohesion: 0.1,
};

type Bio = Omit<BioProfile, 'group' | 'eggs'>;
const reptile = (b: Bio): BioProfile => ({ group: 'reptile', eggs: true, ...b });

export const SNAKE_BIO = reptile({ latin: 'Naja naja', diet: 'carnivore', plants: [], prey: ['frog', 'meadow_rabbit', 'lizard', 'salamander', 'squirrel'], activity: 'day', social: 'solitary', size: 2, gestation: 40, litter: [1, 3], maturity: 110, lifespan: 1400, unique: 'ambush', uniqueLabel: 'Coiled ambush', drops: [drop('Scale', 1, 3), drop('Venom Sac', 0, 1)] });

export const NEW_REPTILES = [
  defineAnimal({
    species: 'crocodile', label: 'Crocodile', disposition: 'hostile', hp: 96, walk: 12, run: 40, damage: 18, aggro: 40, flee: 0, swim: true,
    variants: [variant('nile', 'Nile Crocodile', '#5c7a3c', '#3c5428', '#84a050', '#c8c486', '#f0ecd0', '#ffd23c'), variant('salt', 'Saltwater Crocodile', '#6a6a48', '#46462e', '#8e8c60', '#d4cc9c', '#f6f0d8', '#ffb82c')],
    bio: reptile({ latin: 'Crocodylus niloticus', diet: 'carnivore', plants: [], prey: ['deer', 'zebra', 'duck', 'turtle', 'salmon', 'fish', 'wild_boar'], activity: 'always', social: 'solitary', size: 5, gestation: 60, litter: [1, 3], maturity: 220, lifespan: 3000, unique: 'ambush', uniqueLabel: 'Water-edge ambush', drops: [drop('Croc Leather', 1, 2), drop('Croc Tooth', 1, 3), drop('Raw Meat', 1, 3)] }),
    paint: (px, c, p) => {
      px(-12, -3, 5, 2, c.shade); px(-8, -5, 12, 4, c.body); px(-6, -2, 9, 1, c.pattern);
      for (const x of [-7, -4, -1, 2]) px(x, -6, 2, 1, c.highlight);
      px(4, -5, 4, 3, c.body); px(8, -4, 4, 2, c.shade); px(8, -2, 4, 1, c.accent); px(5, -6, 2, 1, c.eye);
      px(-6 + p.step, -1, 2, 1, c.shade); px(2 - p.step, -1, 2, 1, c.shade);
    },
  }),
  defineAnimal({
    species: 'turtle', label: 'Turtle', disposition: 'friendly', hp: 40, walk: 7, run: 12, flee: 24, swim: true,
    variants: [variant('pond', 'Pond Turtle', '#6c8c3a', '#465c26', '#98b456', '#d0b858', '#8cb06c'), variant('box', 'Box Turtle', '#8a5c30', '#5c3c20', '#b88444', '#f0b440', '#b8a468')],
    bio: reptile({ latin: 'Emys orbicularis', diet: 'herbivore', plants: ['algae', 'grass'], prey: [], activity: 'day', social: 'solitary', size: 3, gestation: 50, litter: [1, 3], maturity: 200, lifespan: 3600, unique: 'shell', uniqueLabel: 'Hides in its shell', drops: [drop('Turtle Shell'), drop('Raw Meat', 0, 1)] }),
    paint: (px, c, p) => {
      px(-4, -6, 8, 4, c.body); px(-3, -7, 6, 1, c.highlight); px(-4, -3, 9, 1, c.shade);
      px(-2, -6, 2, 2, c.pattern); px(1, -5, 2, 2, c.pattern);
      if (p.guarding || p.resting) return;
      px(4, -5, 3, 3, c.accent); px(6, -4, 1, 1, c.eye);
      px(-3 + p.step, -2, 2, 2, c.accent); px(2 - p.step, -2, 2, 2, c.accent); px(-5, -3, 1, 1, c.accent);
    },
  }),
  defineAnimal({
    species: 'lizard', label: 'Lizard', hp: 14, walk: 18, run: 46, flee: 30,
    variants: [variant('sand', 'Sand Lizard', '#b89c5c', '#86703c', '#dcc484', '#5c4a26', '#e8dcb0'), variant('green', 'Green Lizard', '#56a840', '#34742a', '#86d064', '#28501e', '#d8f0a0')],
    bio: reptile({ latin: 'Lacerta agilis', diet: 'carnivore', plants: [], prey: ['grasshopper', 'spider', 'butterfly'], activity: 'day', social: 'solitary', size: 2, gestation: 30, litter: [1, 3], maturity: 80, lifespan: 1000, unique: 'camouflage', uniqueLabel: 'Freezes into camouflage', drops: [drop('Scale', 1, 2), drop('Lizard Tail')] }),
    paint: (px, c, p) => {
      const wig = p.moving ? p.step : 0;
      px(-7, -2 + wig, 4, 1, c.shade); px(-4, -3, 7, 2, c.body); px(-2, -3, 1, 2, c.pattern); px(1, -3, 1, 2, c.pattern);
      px(3, -4, 3, 2, c.highlight); px(5, -4, 1, 1, c.eye);
      px(-3 + wig, -4, 1, 1, c.shade); px(1 - wig, -4, 1, 1, c.shade); px(-3 + wig, -1, 1, 1, c.shade); px(1 - wig, -1, 1, 1, c.shade);
    },
  }),
];
