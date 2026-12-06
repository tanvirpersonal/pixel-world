# Wildlife engine

Animals sorted by science group (`groups/`): mammal, bird, reptile, amphibian, fish, insect, arachnid, crustacean.
39 species: 20 sprites in `src/mobs/` plus 19 added here.

- `registry.ts` - one lookup for specs, biology, group traits and the food chain (`canEat`).
- `ecology.ts` - hunger, growth, breeding, eggs, old age, starvation, remains and drops.
- `brain.ts` - danger, unique defences, sleep, hunting, scavenging, mating, parenting, grazing, wandering.
- `spawn.ts`, `render.ts` - placement and outlined drawing.

`src/mobs/MobManager.ts` drives the engine in game. Add a species: define it in its group file,
add it to `NewSpecies`, give it a `spawn.ts` entry and list it as someone's prey if it is eaten.

Controls: E pets, soothes or fends. Hold Run + E to hunt a calm animal. E on remains collects one item.

Saving: groups changed by births, deaths or hunts, plus remains and eggs, are saved under `pixel-world-wildlife-v1` (every 20 s and on page hide). This is separate from the manual save record. Untouched groups regenerate from the seed.
