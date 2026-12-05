import type { BioProfile } from '../types';
import { defineAnimal, drop, variant, type GroupTraits } from './define';

export const BIRD_TRAITS: GroupTraits = {
  label: 'Bird',
  common: 'Lay eggs, feed their chicks, roost during off hours, flock together',
  parentalCare: true,
  coldBlooded: false,
  cohesion: 0.8,
};

type Bio = Omit<BioProfile, 'group' | 'eggs'>;
const bird = (b: Bio): BioProfile => ({ group: 'bird', eggs: true, ...b });

export const SONGBIRD_BIO = bird({ latin: 'Erithacus rubecula', diet: 'omnivore', plants: ['seeds', 'berries'], prey: ['butterfly', 'grasshopper', 'spider', 'bee'], activity: 'day', social: 'flock', size: 2, gestation: 30, litter: [1, 3], maturity: 70, lifespan: 900, unique: 'none', uniqueLabel: 'Flocking song', drops: [drop('Feather', 1, 3), drop('Poultry', 0, 1)] });

export const NEW_BIRDS = [
  defineAnimal({
    species: 'owl', label: 'Owl', habitat: 'air', hp: 24, walk: 20, run: 48, flee: 24,
    variants: [variant('tawny', 'Tawny Owl', '#9a7048', '#6a4a2c', '#c09a6a', '#e8d4ac', '#e8a83c', '#ffc72c'), variant('snowy', 'Snowy Owl', '#eef2f6', '#bcc6d0', '#ffffff', '#5c6672', '#2c3038', '#ffd83c')],
    bio: bird({ latin: 'Strix aluco', diet: 'carnivore', plants: [], prey: ['squirrel', 'lizard', 'frog', 'bat', 'meadow_rabbit'], activity: 'night', social: 'solitary', size: 3, gestation: 40, litter: [1, 2], maturity: 120, lifespan: 1600, unique: 'swoop', uniqueLabel: 'Silent night swoop', drops: [drop('Owl Feather', 1, 3), drop('Talon', 0, 2)] }),
    paint: (px, c, p) => {
      const y = p.resting ? -7 : -13 + Math.round(Math.sin(p.t * 4) * 2);
      const up = !p.resting && Math.sin(p.t * 8) > 0;
      px(-3, y, 6, 7, c.body); px(-2, y + 3, 4, 3, c.pattern);
      px(-3, y - 2, 1, 2, c.shade); px(2, y - 2, 1, 2, c.shade);
      px(-2, y + 1, 2, 2, c.eye); px(1, y + 1, 2, 2, c.eye); px(0, y + 3, 1, 1, c.accent);
      if (!p.resting) { px(-7, y + (up ? 0 : 3), 4, 2, c.shade); px(3, y + (up ? 0 : 3), 4, 2, c.shade); }
    },
  }),
  defineAnimal({
    species: 'eagle', label: 'Eagle', habitat: 'air', hp: 36, walk: 30, run: 66, damage: 8, flee: 0,
    variants: [variant('golden', 'Golden Eagle', '#6e4a26', '#47301a', '#a87c3c', '#d8a84c', '#f2c230'), variant('bald', 'Bald Eagle', '#4a342a', '#30221c', '#6e5040', '#f6f4ee', '#f2b820')],
    bio: bird({ latin: 'Aquila chrysaetos', diet: 'carnivore', plants: [], prey: ['meadow_rabbit', 'salmon', 'fish', 'snake', 'squirrel', 'duck'], activity: 'day', social: 'pair', size: 4, gestation: 45, litter: [1, 2], maturity: 160, lifespan: 2200, unique: 'swoop', uniqueLabel: 'Diving strike', drops: [drop('Eagle Feather', 1, 2), drop('Talon', 1, 2)] }),
    paint: (px, c, p) => {
      const y = p.resting ? -6 : -16 + Math.round(Math.sin(p.t * 2.4) * 2);
      const up = !p.resting && Math.sin(p.t * 5) > 0.2;
      px(-6, y + 2, 3, 2, c.shade); px(-3, y + 1, 7, 3, c.body);
      px(3, y - 1, 3, 3, c.pattern); px(6, y, 2, 1, c.accent); px(7, y + 1, 1, 1, c.accent); px(4, y, 1, 1, c.eye);
      if (!p.resting) {
        px(-3, y + (up ? -3 : 2), 4, 3, c.highlight); px(-5, y + (up ? -5 : 4), 3, 2, c.shade);
      } else { px(-1, -2, 1, 2, c.accent); px(1, -2, 1, 2, c.accent); }
    },
  }),
  defineAnimal({
    species: 'duck', label: 'Duck', disposition: 'friendly', hp: 18, walk: 16, run: 34, swim: true, flee: 28,
    variants: [variant('mallard', 'Mallard', '#8a6e58', '#5e4a3a', '#d8d2c8', '#1e8c58', '#f2b02c'), variant('white', 'White Duck', '#f4f2ea', '#c8c6bc', '#ffffff', '#f4f2ea', '#f28c24')],
    bio: bird({ latin: 'Anas platyrhynchos', diet: 'omnivore', plants: ['algae', 'seeds', 'grass'], prey: ['grasshopper', 'frog'], activity: 'day', social: 'flock', size: 2, gestation: 35, litter: [2, 4], maturity: 80, lifespan: 1100, unique: 'none', uniqueLabel: 'Walks and paddles', drops: [drop('Feather', 2, 4), drop('Poultry', 1, 2)] }),
    paint: (px, c, p) => {
      px(-5, -5, 2, 2, c.highlight); px(-4, -5, 7, 4, c.body); px(-2, -4, 4, 2, c.shade);
      px(1, -9, 4, 4, c.pattern); px(5, -7, 2, 1, c.accent); px(3, -8, 1, 1, c.eye);
      px(-2 + p.step, -1, 1, 1, c.accent); px(1 - p.step, -1, 1, 1, c.accent);
    },
  }),
];
