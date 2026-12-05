import type { MobDisposition, MobHabitat } from '../../../mobs/MobTypes';
import type { BioProfile, Drop, NewAnimal, NewSpecies, Painter, VariantSpec } from '../types';
import { pal } from '../types';

/** Behaviour shared by every member of one science group. */
export interface GroupTraits {
  readonly label: string;
  readonly common: string;
  /** Adults are followed by their young. */
  readonly parentalCare: boolean;
  /** Slower in winter and at night. */
  readonly coldBlooded: boolean;
  /** Pull toward same-species neighbours while wandering (0..1). */
  readonly cohesion: number;
}

export const drop = (item: string, min = 1, max = min): Drop => ({ item, min, max });

type Colors = Parameters<typeof pal>;
export const variant = (id: string, label: string, ...colors: Colors): VariantSpec => ({
  id,
  label,
  palette: pal(...colors),
});

export interface AnimalDef {
  species: NewSpecies;
  label: string;
  habitat?: MobHabitat;
  disposition?: MobDisposition;
  hp: number;
  walk: number;
  run: number;
  damage?: number;
  aggro?: number;
  flee?: number;
  swim?: boolean;
  variants: readonly VariantSpec[];
  bio: BioProfile;
  paint: Painter;
}

export function defineAnimal(d: AnimalDef): NewAnimal {
  return {
    spec: {
      species: d.species,
      label: d.label,
      habitat: d.habitat ?? 'land',
      baseDisposition: d.disposition ?? 'neutral',
      maxHp: d.hp,
      walkSpeed: d.walk,
      runSpeed: d.run,
      attackDamage: d.damage ?? 0,
      aggroRange: d.aggro ?? 0,
      fleeRange: d.flee ?? 30,
      canSwim: d.swim ?? d.habitat === 'water',
      isMegafauna: false,
      dropLabel: d.bio.drops[0].item,
    },
    variants: d.variants,
    bio: d.bio,
    paint: d.paint,
  };
}
