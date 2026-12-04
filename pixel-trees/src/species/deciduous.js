// Proportions are fractions of tree height.

import { broadleaf } from './broadleaf.js';

export const oak = broadleaf({
  label: 'Oak', widthRatio: 1.05,
  trunkH: 0.28, trunkR: 0.07, lean: 0.02, gnarl: 1.3, leader: 0.45, leaderR: 0.62, attach: 0.55, arch: 0.4,
  crownY: 0.64, crownW: 1.0, crownH: 0.7, taper: 0.02, ring: 8, lobeSize: 0.44, lobeStretch: 1.12, lobeSquash: 0.92,
  backLobes: 3, spacing: 3.6, fringe: 0.5, stamps: 'oak', bark: 'oak',
  litter: { spring: null, summer: null, autumn: ['oakGold', 'oakBrown'], winter: ['oakBrown'] },
  seasons: {
    spring: { ramps: ['oakSpring'], cover: 0.92 },
    summer: { ramps: ['oakSummer'] },
    autumn: { ramps: ['oakGold', 'oakGold', 'oakBrown'] },
    winter: { bare: true, deadLeaves: 0.1 },
  },
});

export const maple = broadleaf({
  label: 'Maple', widthRatio: 0.85,
  trunkH: 0.27, trunkR: 0.052, lean: 0.015, gnarl: 0.7, leader: 0.78, leaderR: 0.72, attach: 0.75, arch: 0.15,
  crownY: 0.62, crownW: 0.84, crownH: 0.8, taper: 0, ring: 9, lobeSize: 0.43, spikes: 1.4,
  // [across, down, size, nearness]: a pointed apex over broad lower shoulders.
  layout: [
    [0, -0.84, 0.22, 1], [0, -0.6, 0.32, 3], [-0.27, -0.4, 0.34, 2], [0.28, -0.38, 0.33, 0], [0.02, -0.2, 0.5, 7],
    [-0.68, 0.02, 0.34, 1], [0.68, 0.04, 0.33, -1], [-0.28, 0.24, 0.43, 5], [0.3, 0.27, 0.42, 4],
    [-0.62, 0.48, 0.27, -2], [0.6, 0.5, 0.27, -2], [0.02, 0.56, 0.31, 2],
  ], lobeStretch: 1.1, lobeSquash: 0.9,
  backLobes: 3, spacing: 3.6, fringe: 0.8, stamps: 'maple', bark: 'maple',
  litter: { spring: null, summer: null, autumn: ['mapleRed', 'mapleOrange'], winter: null },
  seasons: {
    spring: { ramps: ['mapleSpring'], cover: 0.9 },
    summer: { ramps: ['mapleSummer'] },
    autumn: { ramps: ['mapleRed', 'mapleRed', 'mapleOrange'] },
    winter: { bare: true },
  },
});

export const birch = broadleaf({
  label: 'Birch', widthRatio: 0.62,
  trunkH: 0.36, trunkR: 0.037, lean: 0.05, gnarl: 0.6, leader: 0.88, leaderR: 0.9, attach: 0.85, arch: 0.35,
  crownY: 0.66, crownW: 0.62, crownH: 0.7, taper: 0, ring: 9, lobeSize: 0.4, lobeStretch: 1.05, lobeSquash: 1.0,
  layout: [
    [0.02, -0.8, 0.34, 3], [-0.36, -0.52, 0.38, 4], [0.34, -0.38, 0.4, 2], [-0.1, -0.22, 0.36, -3],
    [-0.56, -0.02, 0.37, 3], [0.5, 0.1, 0.38, 5], [0.0, 0.2, 0.31, -4], [-0.38, 0.44, 0.33, 4],
    [0.4, 0.55, 0.28, 1],
  ],
  backLobes: 0, spacing: 3.0, fringe: 1.2, stamps: 'birch', bark: 'birch', droop: 0.25, twinChance: 0.4,
  litter: { spring: null, summer: null, autumn: ['birchGold'], winter: null },
  seasons: {
    spring: { ramps: ['birchSpring'], cover: 0.62 },
    summer: { ramps: ['birchSummer'], cover: 0.78 },
    autumn: { ramps: ['birchGold'], cover: 0.75 },
    winter: { bare: true },
  },
});

export const cherry = broadleaf({
  label: 'Cherry Blossom', widthRatio: 1.15,
  trunkH: 0.25, trunkR: 0.058, lean: 0.07, gnarl: 1.8, leader: 0.2, leaderR: 0.66, attach: 0.4, arch: 0.9,
  crownY: 0.66, crownW: 1.14, crownH: 0.6, taper: 0.1, ring: 8, lobeSize: 0.45, lobeStretch: 1.28, lobeSquash: 0.8,
  backLobes: 2, spacing: 3.3, fringe: 0.7, stamps: 'cherryLeaf', bark: 'cherry', droop: 0.2,
  litter: { spring: ['cherryPink', 'cherryPale'], summer: null, autumn: ['cherryAutumn'], winter: null },
  seasons: {
    spring: { ramps: ['cherryPink', 'cherryPink', 'cherryPale'], stamps: 'blossom' },
    summer: { ramps: ['cherryLeaf'] },
    autumn: { ramps: ['cherryAutumn', 'cherryAutumn', 'oakGold'], cover: 0.85 },
    winter: { bare: true },
  },
});

export const apple = broadleaf({
  label: 'Apple', widthRatio: 0.98,
  trunkH: 0.28, trunkR: 0.066, lean: 0.04, gnarl: 2.0, leader: 0.35, leaderR: 0.65, attach: 0.5, arch: 0.55,
  crownY: 0.63, crownW: 0.92, crownH: 0.68, taper: 0, ring: 7, lobeSize: 0.47, lobeStretch: 1.05, lobeSquash: 0.95,
  backLobes: 2, spacing: 3.4, fringe: 0.4, stamps: 'apple', bark: 'apple',
  litter: { spring: ['blossomWhite'], summer: null, autumn: ['fruitRed', 'appleAutumn'], winter: null },
  seasons: {
    spring: { ramps: ['appleSpring'], flowers: { ramp: 'blossomWhite', density: 3.2 } },
    summer: { ramps: ['appleSummer'], fruit: { ramps: ['fruitRed', 'fruitRed', 'fruitGreen'], density: 1.1, big: true } },
    autumn: { ramps: ['appleSummer', 'appleAutumn'], fruit: { ramps: ['fruitRed'], density: 1.6, big: true } },
    winter: { bare: true },
  },
});
