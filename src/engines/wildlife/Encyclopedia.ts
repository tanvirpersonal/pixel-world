import { createAnimal } from './ecology';
import { ALL_SPECIES, getAnimalSpec, getBio, getVariants, GROUP_TRAITS, speciesInGroup } from './registry';
import { drawAnimal } from './render';
import type { AnimalSpecies, ScienceGroup } from './types';

export const SCIENCE_GROUPS: readonly ScienceGroup[] = [
  'mammal',
  'bird',
  'reptile',
  'amphibian',
  'fish',
  'insect',
  'arachnid',
  'crustacean',
];

export interface EncyclopediaEntry {
  readonly species: AnimalSpecies;
  readonly label: string;
  readonly latin: string;
  readonly group: ScienceGroup;
  readonly groupLabel: string;
  readonly diet: string;
  readonly habitat: string;
  readonly activity: string;
  readonly social: string;
  readonly uniqueLabel: string;
  readonly drops: readonly string[];
  readonly discovered: boolean;
}

export function getEncyclopediaSummary(discovered: ReadonlySet<string>) {
  const total = ALL_SPECIES.length;
  let found = 0;
  for (const s of ALL_SPECIES) if (discovered.has(s)) found++;
  return { found, total };
}

export function getEncyclopediaByGroup(
  group: ScienceGroup,
  discovered: ReadonlySet<string>,
): EncyclopediaEntry[] {
  const groupLabel = GROUP_TRAITS[group].label;
  return speciesInGroup(group).map((species) => {
    const spec = getAnimalSpec(species);
    const bio = getBio(species);
    return {
      species,
      label: spec.label,
      latin: bio.latin,
      group,
      groupLabel,
      diet: bio.diet,
      habitat: spec.habitat,
      activity: bio.activity,
      social: bio.social,
      uniqueLabel: bio.uniqueLabel,
      drops: bio.drops.map((d) => d.item),
      discovered: discovered.has(species),
    };
  });
}

/** Paints a pixel-art portrait of a species onto a small canvas element. */
export function renderSpeciesPortrait(canvas: HTMLCanvasElement, species: AnimalSpecies): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const variant = getVariants(species)[0];
  const sample = createAnimal(species, `pedia-${species}`, 0, 0, 1, { variantId: variant.id });
  ctx.save();
  ctx.translate(Math.round(w / 2), Math.round(h * 0.78));
  ctx.scale(2, 2);
  drawAnimal(ctx, sample, 'summer', 0.4, false, false);
  ctx.restore();
}
