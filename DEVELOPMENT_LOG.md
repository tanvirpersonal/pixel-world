# Development Log

- 2026-12-05: Audit - the GitHub repository was empty (no commits). Chose TypeScript + Vite + Canvas 2D.
- 2026-12-05: Initial playable exploration prototype, seeded terrain, collision, player movement and camera completed.
- 2026-12-05: Integrated local pixel-trees engine: deterministic forest placement on forest terrain, cached/camera-culled sprites, player/tree depth sorting and ambient leaf motes.
- 2026-12-05: Fixed root test discovery collision by limiting Vitest to `tests/` and running `pixel-trees` Node tests separately.
- 2026-12-05: Started `tree-ecosystem-upgrade` branch from main.
- 2026-12-05: Added five deterministic macro-biomes with separate forest generators and terrain/biome-aware placement.
- 2026-12-05: Added subtle deterministic wind sway around each tree's trunk base; sprites remain cached.
- 2026-12-05: Added one-shot E key handling and nearby facing-tree harvesting; wood yield scales with tree size and appears in the status panel.
- 2026-12-05: Updated architecture, progress, manifest, README and handover docs. Automated validation is pending.
