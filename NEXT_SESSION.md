# NEXT SESSION HANDOVER

Start from the merged `main` branch: `git pull --ff-only origin main`. Then run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build`. Read README, PROJECT_ARCHITECTURE, PROJECT_PROGRESS, FILE_MANIFEST, DEVELOPMENT_LOG, and this file before making changes.

## Current Phase
Phase A - core gameplay

## Overall Progress
Exploration prototype is playable. A procedural pixel-tree engine is now integrated into the game renderer. See FILE_MANIFEST.md and PROJECT_PROGRESS.md.

## Last Completed Task
Integrated `pixel-trees/` with deterministic forest placement, terrain filtering, cached/camera-culled sprites, player/tree depth sorting, sprite prewarming, and ambient leaf motes. Root `npm test` now invokes the tree package tests too.

## Validation Status
The tree-engine integration and updated test command were not executed in this session. Do not assume the latest build or tests pass until the commands above complete and GitHub Actions is green.

## Next Development Action
Run and fix the validation commands first. Then implement `src/player/PlayerInventory.ts` and an E-key interaction in Game.ts: harvest the facing forest or mountain tile into inventory and show counts in the status panel. This completes Phase A and provides building costs for Phase B.

## Known Limitations
- Fixed world seed; no save/load yet.
- No touch controls.
- No basic interaction system yet.
- GitHub Pages deploy requires repository Pages source to be set to GitHub Actions.

## Important Technical Decisions
Canvas 2D without a game engine; procedural art; deterministic seeded world; Game.ts currently owns rendering and the loop (split into GameLoop/GameState when it grows). The `pixel-trees/` module remains the source of truth for tree species and forest sprite rendering.
