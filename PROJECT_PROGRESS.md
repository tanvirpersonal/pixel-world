# Project Progress

Progress is measured by checked entries in `FILE_MANIFEST.md`.

**Current phase:** A - core gameplay (exploration and basic tree harvesting implemented; full inventory/save systems remain).

**Latest task:** Tree ecosystem upgrade implemented on branch `tree-ecosystem-upgrade`. CI/typecheck/build verification is pending.

## Tree ecosystem upgrade
- Five deterministic macro-biomes: temperate, conifer, birchwood, riverside and tropical.
- Separate seeded forest generators filtered by both biome region and forest terrain.
- Deterministic wind sway in the canvas renderer, without regenerating cached sprites.
- One-shot E-key input handling.
- Face a nearby tree and press E to remove it and collect wood; large trees yield 4, medium 3, small/saplings 1.
- Wood count is displayed in the status panel.
- Existing tree sprite caching, camera culling, depth sorting, prewarming and leaf motes retained.

## Validation
The previous Actions test-discovery collision was fixed by restricting Vitest to `tests/` and running the tree package suite separately. This new branch still needs a fresh Actions run, typecheck and production build before merging.

## Milestones
- [ ] Phase A: core gameplay
- [ ] Phase B: world building
- [ ] Phase C: city simulation
- [ ] Phase D: territory
- [ ] Phase E: military
- [ ] Phase F: vehicles and exploration
- [ ] Phase G: polish and save/load

## Known issues
- Harvested tree IDs and wood inventory are not yet persisted; save/load is still pending.
- No touch controls.
- Tree collision is not yet connected to player movement.
