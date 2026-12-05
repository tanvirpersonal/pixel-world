import type { Biome, Season } from '../../pixel-trees/src/index.js';
import { Terrain } from './Terrain';

export type RGB = readonly [number, number, number];

export interface GroundPalette {
  turfLit: RGB;
  turfBase: RGB;
  turfMid: RGB;
  turfShadow: RGB;
  turfRim: RGB;
  soilLit: RGB;
  soilBase: RGB;
  soilMid: RGB;
  soilDark: RGB;
  pebbleLit: RGB;
  pebbleDark: RGB;
  accentA: RGB;
  accentB: RGB;
}

export function getPalette(terrain: Terrain, season: Season, biome: Biome): GroundPalette {
  const isForest = terrain === Terrain.Forest;

  if (season === 'winter') {
    if (isForest) {
      return {
        turfLit: [194, 210, 218],
        turfBase: [160, 179, 190],
        turfMid: [132, 152, 166],
        turfShadow: [102, 122, 138],
        turfRim: [78, 94, 108],
        soilLit: [128, 114, 104],
        soilBase: [101, 88, 79],
        soilMid: [79, 68, 61],
        soilDark: [56, 48, 43],
        pebbleLit: [176, 184, 190],
        pebbleDark: [108, 116, 124],
        accentA: [232, 240, 246],
        accentB: [136, 156, 172],
      };
    }
    return {
      turfLit: [224, 234, 240],
      turfBase: [198, 213, 222],
      turfMid: [168, 188, 200],
      turfShadow: [136, 158, 173],
      turfRim: [98, 118, 134],
      soilLit: [138, 122, 110],
      soilBase: [110, 95, 84],
      soilMid: [86, 73, 64],
      soilDark: [62, 52, 46],
      pebbleLit: [182, 188, 194],
      pebbleDark: [114, 122, 130],
      accentA: [244, 248, 252],
      accentB: [152, 172, 186],
    };
  }

  if (season === 'autumn') {
    if (isForest) {
      return {
        turfLit: [114, 134, 62],
        turfBase: [86, 108, 48],
        turfMid: [68, 88, 38],
        turfShadow: [50, 68, 28],
        turfRim: [38, 50, 21],
        soilLit: [148, 102, 62],
        soilBase: [116, 77, 46],
        soilMid: [89, 57, 34],
        soilDark: [61, 38, 23],
        pebbleLit: [168, 152, 134],
        pebbleDark: [108, 94, 80],
        accentA: [216, 122, 46],
        accentB: [232, 176, 62],
      };
    }
    return {
      turfLit: [142, 168, 78],
      turfBase: [110, 142, 64],
      turfMid: [88, 118, 50],
      turfShadow: [68, 94, 38],
      turfRim: [48, 68, 28],
      soilLit: [164, 116, 74],
      soilBase: [132, 90, 56],
      soilMid: [104, 69, 42],
      soilDark: [72, 47, 29],
      pebbleLit: [176, 164, 146],
      pebbleDark: [116, 104, 90],
      accentA: [222, 142, 54],
      accentB: [236, 192, 82],
    };
  }

  // Spring & Summer lush natural soil and turf palettes
  if (isForest) {
    if (biome === 'conifer') {
      return {
        turfLit: [78, 134, 58],
        turfBase: [58, 110, 46],
        turfMid: [44, 88, 36],
        turfShadow: [32, 68, 27],
        turfRim: [24, 48, 20],
        soilLit: [132, 90, 56],
        soilBase: [104, 68, 41],
        soilMid: [80, 51, 30],
        soilDark: [56, 35, 21],
        pebbleLit: [158, 146, 132],
        pebbleDark: [102, 92, 82],
        accentA: [148, 102, 58],
        accentB: [96, 124, 54],
      };
    }
    if (biome === 'autumnwood') {
      return {
        turfLit: [108, 138, 60],
        turfBase: [82, 112, 46],
        turfMid: [64, 90, 36],
        turfShadow: [46, 68, 26],
        turfRim: [34, 50, 20],
        soilLit: [146, 99, 60],
        soilBase: [114, 74, 44],
        soilMid: [88, 55, 32],
        soilDark: [60, 37, 22],
        pebbleLit: [164, 152, 134],
        pebbleDark: [106, 94, 82],
        accentA: [212, 116, 42],
        accentB: [232, 174, 58],
      };
    }
    if (biome === 'riverside' || biome === 'tropical') {
      return {
        turfLit: [84, 154, 68],
        turfBase: [60, 126, 52],
        turfMid: [45, 102, 41],
        turfShadow: [33, 78, 31],
        turfRim: [23, 56, 22],
        soilLit: [118, 86, 58],
        soilBase: [90, 64, 43],
        soilMid: [68, 48, 32],
        soilDark: [46, 32, 22],
        pebbleLit: [146, 144, 132],
        pebbleDark: [94, 92, 82],
        accentA: [72, 168, 76],
        accentB: [134, 188, 82],
      };
    }
    return {
      turfLit: [92, 148, 62],
      turfBase: [66, 122, 50],
      turfMid: [50, 98, 40],
      turfShadow: [36, 76, 30],
      turfRim: [26, 54, 22],
      soilLit: [138, 96, 60],
      soilBase: [108, 73, 44],
      soilMid: [84, 55, 33],
      soilDark: [58, 37, 22],
      pebbleLit: [162, 150, 136],
      pebbleDark: [106, 96, 86],
      accentA: biome === 'blossom' && season === 'spring' ? [242, 182, 200] : [132, 178, 74],
      accentB: biome === 'blossom' && season === 'spring' ? [224, 142, 168] : [172, 126, 76],
    };
  }

  // Meadow grass & warm earthy soil
  return {
    turfLit: season === 'spring' ? [126, 198, 84] : [118, 188, 78],
    turfBase: [92, 163, 66],
    turfMid: [76, 142, 54],
    turfShadow: [60, 118, 44],
    turfRim: [42, 88, 32],
    soilLit: [172, 126, 82],
    soilBase: [140, 99, 63],
    soilMid: [112, 77, 48],
    soilDark: [78, 52, 32],
    pebbleLit: [184, 172, 154],
    pebbleDark: [122, 110, 96],
    accentA: season === 'spring' ? [246, 232, 126] : [240, 240, 222],
    accentB: season === 'spring' ? [146, 198, 246] : [234, 202, 92],
  };
}
