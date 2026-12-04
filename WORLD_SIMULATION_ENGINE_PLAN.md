# Pixel World — Long-Term World Simulation Engine Plan

## Vision
Pixel World is intended to become a persistent, detailed isometric living-world simulation. The world should continue to function through interacting systems: people are born, grow, work, farm, trade, form settlements and territories, travel, cooperate, fight, and die. The environment, economy, transport and conflicts should influence one another.

This is a long-term architecture and roadmap document. It does **not** mean every system should be implemented at once.

## Development workflow — mandatory for every contributor and AI agent
1. Build one independent engine/module at a time. Do not combine several unrelated engines into one large implementation.
2. Before coding, read `README.md`, `PROJECT_ARCHITECTURE.md`, `PROJECT_PROGRESS.md`, `FILE_MANIFEST.md`, `NEXT_SESSION.md`, this document and the active engine's own README/specification.
3. The current active task is explicitly stated in `NEXT_SESSION.md`. Work only on that task. Do not start future engines or integrate unfinished modules without approval.
4. Prefer a standalone TypeScript module with a documented public API, strict types, deterministic behavior where appropriate, unit tests and a small demo/example.
5. Keep engine logic separate from rendering. A visual engine creates/renders visual assets; a simulation engine changes world state. Do not mix the two responsibilities.
6. Every engine must document its purpose, scope, API, dependencies, events, data model, tests, performance considerations and integration instructions.
7. Avoid hidden coupling. Communicate between engines through stable interfaces and typed events/commands, not direct manipulation of another engine's private internals.
8. Do not duplicate shared systems such as entity identity, world coordinates, time, random seeds, event dispatch, save/load or resource accounting.
9. After adding or changing files, update `README.md`, `PROJECT_ARCHITECTURE.md`, `PROJECT_PROGRESS.md`, `FILE_MANIFEST.md`, `DEVELOPMENT_LOG.md` and `NEXT_SESSION.md` where relevant. Record what was actually completed; never mark untested work as validated.
10. Run the relevant tests, typecheck and build. Report exact commands and outcomes. Never claim a test, Android playtest or deployment succeeded unless it was actually verified.
11. Keep mobile performance in mind: cache generated visuals, avoid expensive work in per-frame loops, cull off-screen entities and provide configurable quality settings.
12. Do not rewrite working systems or change the game's visual direction without a clear requirement and documented reason.

## Shared platform contracts
All engines should align with these shared concepts as they are introduced:
- **World coordinates:** logical grid/world coordinates are authoritative; rendering projection is a separate layer. All renderable entities must use the same isometric projection and depth-ordering contract.
- **Entity identity:** persistent entities (player, NPC, animal, ship, building, army) need stable IDs.
- **World state:** engines read/write clearly owned state through typed interfaces. Avoid multiple engines owning conflicting copies of the same data.
- **World time:** simulation systems use a shared simulation clock and explicit time-step/update contract. Avoid independent incompatible clocks.
- **Events:** use typed events for cross-engine interactions (birth, death, harvest, trade, ownership change, attack, arrival, construction, etc.).
- **Determinism:** seeded generation and simulation randomness should be reproducible when feasible, supporting tests and saves.
- **Persistence:** long-lived world changes must eventually be serializable. Define versioned save data before persistent systems become large.
- **Performance:** separate simulation tick rates from rendering frame rate; use spatial queries/culling for large populations and worlds.

## Planned engines and responsibilities

### A. Environment and resources
- **Soil Texture Engine** — standalone procedural pixel-art soil materials: dry, normal, wet, mud, fertile and rocky soil. Seamless textures, isometric diamond support, seeded variations, atlas/cache, tests and demo. This is the immediate next engine to build.
- **Water / Terrain Visual Engine** — water and terrain surface visuals, material transitions, shorelines and animated surface effects. Keep visual rendering separate from physical simulation.
- **Sea Engine** — ocean regions, waves, currents, tides and sea conditions as world simulation; visual water rendering remains in the visual layer.
- **Underwater Engine** — underwater zones, depth bands, visibility, aquatic habitat and interactions with marine life.
- **Resource Engine** — discoverable and harvestable resources such as wood, stone, ore, soil fertility and fish stocks; depletion and regeneration rules.

### B. Living world
- **NPC Engine** — NPC entities, needs, schedules, navigation requests, jobs, decision-making and social behavior. AI decisions should be bounded and testable.
- **Birth & Life-Cycle Engine** — birth, age, growth stages, family relationships, reproduction rules and natural death. Use configurable simulation rules; avoid hard-coding population assumptions.
- **Animal & Wildlife Engine** — animal populations, movement, feeding, reproduction and habitat relationships.
- **Farm Engine** — fields, soil suitability, seeds, planting, growth stages, harvests, livestock and food production. Depends on soil/resource interfaces and interacts with NPC work.

### C. Settlements and political geography
- **Building Engine** — construction, placement, ownership, condition, upgrades and destruction.
- **Castle Engine** — castles, walls, gates, defensive structures, garrisons and siege-related structures. Use the shared building and ownership contracts.
- **Territory Engine** — land claims, borders, ownership, control, expansion and contested areas. Territory ownership must be represented consistently and emit ownership-change events.
- **Population Engine** — settlement population, migration, capacity, births/deaths summaries and demographic statistics. Do not duplicate individual NPC life-cycle state.

### D. Economy and logistics
- **Inventory Engine** — item stacks, storage, equipment, capacity and transfers.
- **Trade Engine** — markets, offers, demand, prices, currency, merchants, trade routes and transactions. Transactions must be auditable and update inventories through defined interfaces.
- **Road & Transport Engine** — roads, paths, land travel and logistics.
- **Ship & Boat Engine** — watercraft entities, movement, capacity, navigation, docking and cargo transport. Distinguish small boats from large ships through configuration/capabilities rather than duplicated logic.
- **Fishing Engine** — fishing activity, catch, fish stocks, equipment and trade/food integration.

### E. Conflict and diplomacy
- **Combat & Death Engine** (the requested “Killing Engine”) — health, damage, weapons, armor, combat resolution, injury and death events. Death is communicated to the life-cycle/population systems; avoid duplicating death state.
- **War Engine** — armies, units, command, battles, sieges, strategic objectives, mobilization and war outcomes.
- **Diplomacy Engine** — relations, alliances, treaties, hostility, negotiation and peace. War should consume diplomatic state rather than inventing a separate relationship model.

### F. Shared supporting systems (required as the project grows)
- **Weather & Climate Engine** — rain, storms, temperature, seasons and environmental effects.
- **Navigation & Pathfinding Engine** — shared path queries for player, NPCs, animals, armies and vehicles.
- **Save & Load Engine** — versioned world persistence, migrations and recovery.
- **Event / Simulation Scheduler** — typed event dispatch and scalable simulation updates.
- **Player & UI Systems** — player interaction, controls, inspection panels, management UI and accessibility.

## Important dependencies and integration examples
- Soil materials inform Farm Engine soil suitability; the Soil Texture Engine itself remains visual-only.
- Farm harvest emits resource/food events; Inventory and Trade handle storage and exchange.
- NPC Engine assigns work; Farm, Building, Trade and Transport expose jobs/actions through interfaces.
- Birth & Life-Cycle owns individual age/family/life-stage rules; Population aggregates settlement-level counts.
- Territory owns land control; Castle and Building use ownership references.
- Combat & Death resolves damage and emits death events; Life-Cycle and Population react to those events.
- War coordinates armies and battles; Combat resolves individual encounters; Diplomacy provides political relations.
- Sea simulation provides navigable sea conditions; Ship & Boat consumes those conditions; Underwater and Fishing use marine environment/resource data.

## Suggested implementation order
This is a dependency-aware roadmap, not permission to work ahead:
1. Visual foundation: Soil Texture Engine (current immediate task), then other terrain/water visual modules and shared isometric rendering.
2. Shared simulation foundation: entity IDs, world clock, typed event contract, navigation/pathfinding and versioned save/load design.
3. Environment/resources: resource simulation, sea simulation and underwater habitats.
4. Living world: NPC, animal/wildlife, birth/life-cycle and farm.
5. Settlements: building, castle, territory and population.
6. Economy/logistics: inventory, trade, roads/transport, ships/boats and fishing.
7. Conflict: combat/death, war and diplomacy.
8. Integration, balancing, save compatibility and Android performance testing.

Reorder only when a documented dependency or user decision requires it.

## Definition of done for each engine
- Clear scope and explicit non-goals.
- Standalone module boundary and documented TypeScript API.
- Typed configuration and data contracts.
- Deterministic tests for core logic where practical.
- Unit tests for important edge cases and invalid input.
- Demo/example that proves the module works independently.
- README with installation, usage, API and integration steps.
- No unrelated engine work or unapproved changes to the main game.
- Relevant root documentation and progress trackers updated.
- Typecheck, tests and build results recorded accurately.
