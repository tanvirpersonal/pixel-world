# Project Progress

Progress is measured by checked entries in `FILE_MANIFEST.md`.

**Current phase:** A - core gameplay (exploration playable; interaction system still missing)

**Latest completed task:** Integrated the pixel-trees engine into the live game renderer and connected its test suite to the root test command. Build/test verification for this latest integration remains pending.

## Completed rendering upgrade
- Deterministic seeded forest generation with mixed tree species/biomes.
- Tree placement filtered to generated forest terrain.
- Camera-visible tree culling and sprite caching.
- Tree/player depth sorting for correct foreground/background overlap.
- Small-budget sprite prewarming and subtle drifting leaf pixels for ambient motion.
- Root `npm test` now includes both the main project tests and `pixel-trees` tests.

## Milestones
- [ ] Phase A: core gameplay
- [ ] Phase B: world building
- [ ] Phase C: city simulation
- [ ] Phase D: territory
- [ ] Phase E: military
- [ ] Phase F: vehicles and exploration
- [ ] Phase G: polish and save/load

## Known issues
- The whole world is fixed to one seed; nothing is saved yet.
- No touch controls.
- No basic interaction system yet.
- The first post-merge CI run found a test discovery collision: Vitest was collecting the pixel-trees Node test file. Root Vitest is now restricted to tests/ and the tree package is tested separately. A fresh CI/build/deploy run is still required.
