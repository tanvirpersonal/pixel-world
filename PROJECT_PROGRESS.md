# Project Progress

Progress is measured by checked entries in `FILE_MANIFEST.md`.

**Current visual direction:** detailed pixel art, isometric camera and animated water.

## Isometric world visual engine
- [x] Visual direction approved.
- [x] Baseline renderer audited: square tiles, Cartesian world coordinates and Canvas 2D.
- [x] Implementation plan documented in `VISUAL_WORLD_ENGINE_PLAN.md`.
- [ ] Isometric projection helpers and tests.
- [ ] Expanded terrain material definitions.
- [ ] Cached procedural soil/grass/rock texture atlas.
- [ ] Isometric terrain and transition renderer.
- [ ] Shoreline, shallow-water and wet-bank blending.
- [ ] Animated water surface, reflections and foam.
- [ ] Tree/player depth integration.
- [ ] Android visual/performance validation.

## Android playability
- [x] Responsive viewport and full-screen canvas sizing.
- [x] Virtual joystick, run, harvest and touch zoom controls are present in the project.
- [ ] Verify current GitHub Actions deployment.
- [ ] Real Android Chrome playtest and control tuning.
- [ ] Verify landscape and portrait layouts on phone.
- [ ] Add PWA manifest/service worker only after browser playability is stable.

## Existing world systems
- Seeded procedural world and tile map.
- Five forest ecologies: temperate, conifer, birchwood, riverside and tropical.
- Cached, camera-culled tree sprites with wind sway and leaf motes.
- Facing-tree harvesting with size-based wood rewards.

## Known limitations
- Current renderer is orthographic square-tile Canvas rendering; it is not isometric yet.
- Terrain has only six coarse types and currently uses flat base/detail colors.
- No terrain material atlas, shoreline masks or animated water surface system.
- Player, camera and tree engine currently share Cartesian world-space assumptions; they need a coordinated projection/depth integration.
- Real Android visual/performance testing has not been performed.
