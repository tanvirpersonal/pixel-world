import type { MobEntity, MobSpecies, MobSpeciesSpec, MobVariantSpec } from '../../mobs/MobTypes';

export type NewSpecies =
  | 'lion' | 'zebra' | 'squirrel' | 'hedgehog' | 'bat'
  | 'owl' | 'eagle' | 'duck'
  | 'crocodile' | 'turtle' | 'lizard'
  | 'frog' | 'salamander'
  | 'salmon' | 'pufferfish'
  | 'bee' | 'grasshopper' | 'spider' | 'crab';

export type AnimalSpecies = MobSpecies | NewSpecies;

export type ScienceGroup =
  | 'mammal' | 'bird' | 'reptile' | 'amphibian' | 'fish' | 'insect' | 'arachnid' | 'crustacean';

export type Diet = 'herbivore' | 'carnivore' | 'omnivore';
export type PlantFood = 'grass' | 'leaves' | 'berries' | 'nectar' | 'seeds' | 'algae';
export type Activity = 'day' | 'night' | 'twilight' | 'always';
export type Social = 'solitary' | 'pair' | 'herd' | 'pack' | 'flock' | 'school' | 'colony';

/** Species-specific abilities, implemented in brain.ts / ecology.ts. */
export type UniqueTrait =
  | 'none' | 'pack' | 'zigzag' | 'leap' | 'spines' | 'shell' | 'puff' | 'toxin'
  | 'camouflage' | 'ambush' | 'defender' | 'sting' | 'scavenger' | 'cache' | 'swoop' | 'dazzle';

export interface Drop {
  readonly item: string;
  readonly min: number;
  readonly max: number;
}

export interface BioProfile {
  readonly group: ScienceGroup;
  readonly latin: string;
  readonly diet: Diet;
  readonly plants: readonly PlantFood[];
  /** Food chain: animals this species hunts. */
  readonly prey: readonly AnimalSpecies[];
  readonly activity: Activity;
  readonly social: Social;
  /** 1 (insect) to 6 (megafauna). */
  readonly size: number;
  readonly eggs: boolean;
  /** Seconds of pregnancy or egg incubation. */
  readonly gestation: number;
  readonly litter: readonly [number, number];
  /** Seconds from birth to adulthood. */
  readonly maturity: number;
  /** Seconds of natural life. */
  readonly lifespan: number;
  readonly unique: UniqueTrait;
  readonly uniqueLabel: string;
  /** First entry is the signature item. */
  readonly drops: readonly Drop[];
}

export type AnimalSpec = Omit<MobSpeciesSpec, 'species'> & { readonly species: AnimalSpecies };

/** Draws one rectangle relative to the animal's feet; mirrored by facing. */
export type Paint = (ox: number, oy: number, w: number, h: number, color: string) => void;

export interface PaintPose {
  readonly moving: boolean;
  /** 0 or 1, alternates while walking. */
  readonly step: number;
  /** Seconds, offset per animal. */
  readonly t: number;
  readonly resting: boolean;
  /** Unique defence active (curled, in shell, puffed). */
  readonly guarding: boolean;
}

export type Painter = (px: Paint, pal: MobVariantSpec['palette'], pose: PaintPose) => void;

export interface NewAnimal {
  readonly spec: Omit<AnimalSpec, 'isPrey' | 'isPredator'>;
  readonly variants: readonly MobVariantSpec[];
  readonly bio: BioProfile;
  readonly paint: Painter;
}

export interface LifeState {
  sex: 'f' | 'm';
  age: number;
  lifespan: number;
  /** 0 = full, 100 = starving. */
  hunger: number;
  breedCooldown: number;
  /** Seconds until birth/hatch, 0 when not expecting. */
  pregnant: number;
  motherId: string | null;
  asleep: boolean;
  /** Seconds the defensive ability stays active. */
  guard: number;
  /** Squirrel food stores. */
  cache: number;
}

export type AnimalEntity = Omit<MobEntity, 'species'> & { species: AnimalSpecies; life?: LifeState };

export type VariantSpec = MobVariantSpec;

export const pal = (
  body: string, shade: string, highlight: string, pattern: string, accent: string, eye = '#16141a',
): MobVariantSpec['palette'] => ({ body, shade, highlight, pattern, accent, eye });
