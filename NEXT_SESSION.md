# NEXT SESSION HANDOVER

Start from branch `tree-ecosystem-upgrade` (not main): `git checkout tree-ecosystem-upgrade`. Run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build` before further feature work.

## Current Phase
Phase A - core gameplay.

## Overall Progress
Exploration prototype is playable. The tree system now has deterministic biome forests, wind sway and basic wood harvesting. See README, PROJECT_PROGRESS and FILE_MANIFEST.

## Last Completed Task
- Five deterministic macro-biomes with separate seeded forest generators.
- Tree placement filtered by both forest terrain and macro-biome region.
- Gentle deterministic wind sway, while keeping sprites cached.
- E-key one-shot input and facing-tree harvesting.
- Size-based wood yield shown in the status panel.
- Existing tree cache, camera culling, depth sorting, prewarming and ambient leaf motes retained.

## Validation Status
The first feature-branch Actions run failed, but the available job summary did not expose step details or logs. The workflow is being separated into PR validation and main-only deployment. Confirm a fresh green run before merging.

## Next Development Action
1. Fix any CI, TypeScript or production-build failures.
2. Add automated tests for wind rendering and harvesting.
3. Extract wood into `src/player/PlayerInventory.ts` and persist harvested tree IDs plus inventory.
4. Add tree-trunk collision and planted-tree regrowth.

## Known Limitations
- Harvested tree IDs and wood inventory are not saved yet.
- No touch controls.
- No tree-trunk collision.
- GitHub Pages deploy requires repository Pages source to be set to GitHub Actions.

## Important Technical Decisions
Canvas 2D without a game engine; procedural art; deterministic seeded world. The `pixel-trees/` module remains the source of truth for tree species, sprite generation and forest spacing.
