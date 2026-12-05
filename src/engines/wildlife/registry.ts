import { MOB_SPECIES_SPECS } from '../../mobs/MobSpawner';
import type { MobSpecies } from '../../mobs/MobTypes';
import { getMobVariant, MOB_VARIANTS } from '../../mobs/MobVariants';
import { AMPHIBIAN_TRAITS, NEW_AMPHIBIANS } from './groups/amphibians';
import { ARACHNID_TRAITS, BUTTERFLY_BIO, CRUSTACEAN_TRAITS, INSECT_TRAITS, NEW_ARTHROPODS } from './groups/arthropods';
import { BIRD_TRAITS, NEW_BIRDS, SONGBIRD_BIO } from './groups/birds';
import type { GroupTraits } from './groups/define';
import { CORE_FISH_BIO, FISH_TRAITS, NEW_FISH, SHARK_BIO } from './groups/fish';
import { CORE_MAMMALS, MAMMAL_TRAITS, NEW_MAMMALS } from './groups/mammals';
import { NEW_REPTILES, REPTILE_TRAITS, SNAKE_BIO } from './groups/reptiles';
import type { AnimalSpec, AnimalSpecies, BioProfile, NewAnimal, NewSpecies, ScienceGroup, VariantSpec } from './types';

export const GROUP_TRAITS: Record<ScienceGroup, GroupTraits> = {
  mammal: MAMMAL_TRAITS,
  bird: BIRD_TRAITS,
  reptile: REPTILE_TRAITS,
  amphibian: AMPHIBIAN_TRAITS,
  fish: FISH_TRAITS,
  insect: INSECT_TRAITS,
  arachnid: ARACHNID_TRAITS,
  crustacean: CRUSTACEAN_TRAITS,
};

export const NEW_ANIMALS = Object.fromEntries(
  [...NEW_MAMMALS, ...NEW_BIRDS, ...NEW_REPTILES, ...NEW_AMPHIBIANS, ...NEW_FISH, ...NEW_ARTHROPODS].map((a) => [a.spec.species, a]),
) as Record<NewSpecies, NewAnimal>;

const CORE_BIO = {
  ...CORE_MAMMALS,
  bird: SONGBIRD_BIO,
  snake: SNAKE_BIO,
  fish: CORE_FISH_BIO,
  shark: SHARK_BIO,
  butterfly: BUTTERFLY_BIO,
} as Record<MobSpecies, BioProfile>;

export function isCoreSpecies(species: AnimalSpecies): species is MobSpecies {
  return species in MOB_SPECIES_SPECS;
}

export function getBio(species: AnimalSpecies): BioProfile {
  return isCoreSpecies(species) ? CORE_BIO[species] : NEW_ANIMALS[species].bio;
}

export const ALL_SPECIES: readonly AnimalSpecies[] = [
  ...(Object.keys(MOB_SPECIES_SPECS) as MobSpecies[]),
  ...(Object.keys(NEW_ANIMALS) as NewSpecies[]),
];

export function speciesInGroup(group: ScienceGroup): AnimalSpecies[] {
  return ALL_SPECIES.filter((s) => getBio(s).group === group);
}

/** Food chain: does `hunter` eat `prey`? */
export function canEat(hunter: AnimalSpecies, prey: AnimalSpecies): boolean {
  return getBio(hunter).prey.includes(prey);
}

const eaten = new Set<AnimalSpecies>(ALL_SPECIES.flatMap((s) => getBio(s).prey));

export function getAnimalSpec(species: AnimalSpecies): AnimalSpec {
  if (isCoreSpecies(species)) return MOB_SPECIES_SPECS[species];
  return {
    ...NEW_ANIMALS[species].spec,
    isPrey: eaten.has(species),
    isPredator: NEW_ANIMALS[species].bio.diet === 'carnivore',
  };
}

export function getVariants(species: AnimalSpecies): readonly VariantSpec[] {
  return isCoreSpecies(species) ? MOB_VARIANTS[species] : NEW_ANIMALS[species].variants;
}

export function getAnimalVariant(species: AnimalSpecies, id: string): VariantSpec {
  if (isCoreSpecies(species)) return getMobVariant(species, id);
  const list = NEW_ANIMALS[species].variants;
  return list.find((v) => v.id === id) ?? list[0];
}
