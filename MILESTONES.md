# Pixel World — Development Milestones

Roadmap for advancing `tanvirpersonal/pixel-world` step-by-step from the exploration/survival prototype into full city-building and conquest systems.

## Milestone 1: Cabin & Interior Polish
- [x] Enterable cabin interiors with furniture & shared chest storage (`src/engines/interior/`)
- [x] Cabin pixel-art graphics, lighting, and animated details (`Painter.ts`, `InteriorScene.ts`)
- [x] Interior movement & mock-canvas render regression tests (`tests/engines/interior/Interior.test.ts`)

## Milestone 2: Build Mode & Terrain Painting
- [ ] Terrain painting in Build Mode (grass / sand / water) with saved tile overrides
- [ ] Build Mode ghost placement preview & optional survival resource cost mode

## Milestone 3: Settlement & City-Building Foundation
- [ ] Settlement registry & territory radius around cabins/campfires (`src/engines/settlement/`)
- [ ] Additional building types in `src/engines/building/` (Watchtower, Granary, Workshop, Dock)
- [x] Settler/villager NPCs with basic daily routines (gather, rest, patrol)

## Milestone 4: Economy, Production & Conquest
- [ ] Passive resource production & settlement storage upkeep
- [ ] Outpost defense, raids, and world-map territory control
