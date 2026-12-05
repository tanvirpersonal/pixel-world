# Pixel World

A browser-based, 2D pixel-art exploration game built with **TypeScript, Vite and HTML Canvas**. Explore a procedurally generated world, move through distinct forest biomes, climb dangerous mountains, discover wildlife and mine resources.

> **Project status:** Active development — playable exploration prototype. Core exploration, mountain traversal, seasonal visuals and resource interactions are implemented. The larger city-building and territory-conquest systems are still planned.

[**Play Pixel World**](https://tanvirpersonal.github.io/pixel-world/) · [**Source code**](https://github.com/tanvirpersonal/pixel-world)

---

## At a glance

- Seeded procedural world generation.
- Five forest ecologies with deterministic tree placement.
- Animated pixel-art vegetation and seasonal terrain palettes.
- Walk, run and jump; climb steep mountain faces and manage grip.
- Explore mountain habitats, discover summits and encounter wildlife.
- Chop trees and mine mineral deposits.
- Desktop keyboard/mouse and mobile touch controls.
- Fullscreen mode and background music playlist.

## Gameplay features

### Procedural world and forests

- World terrain is generated from a seed, keeping generation deterministic.
- Five forest ecologies: temperate, conifer, birchwood, riverside and tropical.
- Trees are placed according to their terrain/biome, cached, culled to the camera view and depth-sorted with the player.
- Wind sway, drifting leaf motes, water highlights and seasonal tree variations add ambient motion.
- Face a nearby tree and press **E** (or use the touch action) to chop/harvest it. Larger trees provide more wood.

### Mountains and climbing

- Procedurally generated mountain ranges with foothills, forested slopes, rocky highlands and snowy summits.
- Pixel-art mountain terrain with layered cliff faces, ridge shading and directional shadows.
- Seasonal terrain palettes and changing snowlines.
- Climb steep faces in four directions. Climbing is slower than walking and uses a grip system; hazards and extreme cold can drain grip and cause a slip.
- Jump across the world and use a climb-jump to leave a wall.
- Summit discovery, altitude information and environmental hazard feedback.

### Mining and resources

- Discover mineral outcrops in mountain areas.
- Mine available deposits with the interaction action.
- Resource types currently include stone, coal, iron, gold and snow water.
- Deposits can be depleted; steep or otherwise blocked deposits cannot be mined.
- Mining produces resource particles and visual feedback.

### Mountain wildlife

Seven mountain wildlife species are implemented:

- Mountain goat
- Eagle
- Bear
- Deer
- Wolf
- Marmot
- Snow hare

Wildlife actors move within their habitat areas and respond to nearby player activity.

### Seasons, sound and interface

- Cycle seasons with **Q**; seasonal palettes affect terrain, snow cover and vegetation.
- Cycle tree animation modes with **T**.
- Background music chooses a track on startup and selects another track when playback ends. Browsers may require a tap before audio can start.
- Title screen with **New World**, Settings and Credits.
- Pause and resume with **Escape**.
- Fullscreen toggle.
- Responsive touch interface with virtual joystick, RUN, JUMP, HARVEST, and zoom controls.

## Controls

| Action | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD / Arrow keys | Virtual joystick |
| Run | Hold Shift | Hold RUN |
| Jump | Space | JUMP |
| Chop / mine / interact | E | HARVEST |
| Zoom | Mouse wheel | + / − |
| Change season | Q | On-screen season control, if available |
| Change tree animation | T | On-screen animation control, if available |
| Pause | Escape | Pause/menu control, if available |
| Fullscreen | Fullscreen button | Fullscreen button |

The game is currently most comfortable in landscape orientation on phones. Touch controls appear on touch/coarse-pointer devices.

## Getting started

### Requirements

- Node.js **20.19+** or a compatible newer LTS release
- npm

### Install

```bash
git clone https://github.com/tanvirpersonal/pixel-world.git
cd pixel-world
npm install
```

### Run locally

```bash
npm run dev
```

Vite prints the local development URL in the terminal (the configured port is **3000**).

### Validate and build

```bash
npm test
npm run typecheck
npm run build
```

Available npm scripts:

| Script | Purpose |
|---|---|
| `npm run dev` | Start the local Vite development server |
| `npm test` | Run the main Vitest suite and the pixel-tree engine tests |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run the TypeScript check (lint is currently an alias for typecheck) |
| `npm run build` | Type-check and create the production build |

## Android and mobile

1. Open the [Pixel World game](https://tanvirpersonal.github.io/pixel-world/) in Chrome on Android.
2. Rotate to landscape for the current control layout.
3. Use the left virtual joystick to move.
4. Hold **RUN** to sprint, **JUMP** to jump and **HARVEST** to chop or mine nearby targets.
5. Use **+ / −** to zoom.

A browser may block background music until the player taps the music control. A home-screen shortcut can be added from Chrome's menu. A complete offline/PWA experience is not yet guaranteed.

## Project structure

```text
pixel-world/
├── .github/                 # GitHub Actions workflows
├── music/tracks/            # Background music assets
├── pixel-trees/             # Reusable pixel-tree engine and tests
├── public/                  # Public static assets
├── src/
│   ├── audio/               # Music controller
│   ├── camera/              # Camera follow and zoom
│   ├── engines/mountain/    # Procedural mountain engine
│   ├── game/                # Game configuration and lifecycle
│   ├── player/               # Player movement, jumping and climbing
│   ├── systems/              # Input, collision and game systems
│   ├── ui/                   # UI integration
│   └── world/                # Terrain, generation, mountains, mining and wildlife
├── tests/                    # Automated tests
├── index.html
├── package.json
└── vite.config.ts
```

The architecture separates simulation and world logic from rendering, input, UI and audio. World generation and forest placement are seed-driven; rendering is camera-aware so off-screen content can be skipped.

For more implementation detail, see [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md), [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md), [FILE_MANIFEST.md](FILE_MANIFEST.md) and [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md).

## Current limitations

This is not yet a complete city-building or territory-conquest game. The following systems are not implemented or are not ready to be described as complete:

- Persistent save/load and a working Continue flow.
- Full player inventory persistence.
- Building placement, construction and road networks.
- Economy, citizens and NPC settlement simulation.
- Territory ownership, rival factions and military systems.
- Vehicles and full settlement progression.
- Tree collision and regrowth.
- Verified offline/PWA support.

Real-device Android performance, deployed-site behavior and complete audio playback should be tested on target browsers; a successful build or deployment does not by itself guarantee every runtime interaction works on every device.

## Deployment

The repository is configured for GitHub Pages through GitHub Actions.

1. Open **Settings → Pages** in the repository.
2. Set the deployment source to **GitHub Actions**.
3. Push changes to `main` (or open a pull request to run validation).
4. Check the Actions run. Confirm both validation and deployment jobs succeed before assuming the live site contains the latest changes.

Live site: https://tanvirpersonal.github.io/pixel-world/

## Roadmap

- [ ] Verify desktop and real Android gameplay, layouts and controls.
- [ ] Verify music loading, autoplay fallback and track transitions.
- [ ] Implement persistent saves and player inventory.
- [ ] Add tree collision and regrowth.
- [ ] Build placement, roads and construction tools.
- [ ] Economy, NPCs and settlement management.
- [ ] Territory, factions and military gameplay.
- [ ] Vehicles and expanded world simulation.
- [ ] Add and verify offline/PWA support.

---

*Pixel World is an evolving game project. This README describes the current implementation and deliberately separates implemented systems from future plans.*
