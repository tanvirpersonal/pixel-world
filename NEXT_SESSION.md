# NEXT SESSION HANDOVER

Start from branch `tree-ecosystem-upgrade` (not main): `git checkout tree-ecosystem-upgrade`. Run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build` before further feature work.

## Current Phase
Phase A - core gameplay.

## Latest Work
- Five deterministic macro-biomes with separate seeded tree generators.
- Wind sway in the tree canvas renderer.
- E-key harvesting of a nearby tree in the player's facing direction.
- Wood count displayed in the status panel; yield scales with tree size.
- Existing cache, culling, depth sorting, prewarm and ambient motes retained.

## Validation
This branch has not yet been validated by GitHub Actions. Do not merge until tests, typecheck and build pass.

## Next Actions
1. Fix any CI, TypeScript or production-build failures.
2. Add automated tests for wind drawing and harvesting behavior.
3. Move wood into a dedicated PlayerInventory module and persist felled tree IDs plus inventory.
4. Add tree collision and planted-tree regrowth.

## Known Limitations
- Harvested trees and wood are not saved yet.
- No touch controls.
- No tree-trunk collision.
- GitHub Pages deployment requires Pages source set to GitHub Actions.

## Technical Decisions
Canvas 2D without a game engine; procedural art; deterministic seeded world. `pixel-trees/` remains the source of truth for species, sprite generation and forest spacing.
