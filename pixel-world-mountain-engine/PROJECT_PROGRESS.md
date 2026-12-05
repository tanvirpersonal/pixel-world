# Project Progress

Progress is measured by checked entries in `FILE_MANIFEST.md`.

**Current priority:** Verify the title/menu flow, GitHub Pages deployment and Android playability.

## Opening and menu system (implemented; runtime verification pending)
- [x] Landing on the site opens the title screen, not live gameplay.
- [x] New World creates a fresh random seed and enters the exploration game.
- [x] Settings and Credits panels.
- [x] Escape pauses gameplay; Resume returns to play.
- [x] Main Menu returns to the title screen by reloading the app.
- [ ] Continue and Save remain disabled until persistent world saving exists.
- [ ] Verify menu layout and controls on desktop and Android.

## Background music (implemented; runtime verification pending)
- [x] Opening theme and Path Beyond the Canopy are included in the local soundtrack playlist.
- [x] Random first track selected on each page load.
- [x] Random next track selected after the current track ends.
- [x] Avoid immediate repeats between tracks and when reshuffling.
- [x] Visible play/pause control and autoplay-blocked tap fallback.
- [ ] Verify both tracks load and play on the deployed web app.
- [ ] Verify next-track behavior after a track ends.
- [ ] Verify autoplay fallback on Android Chrome.

## Android playability upgrade
- [x] Responsive viewport and full-screen canvas sizing.
- [x] Virtual joystick for movement.
- [x] Hold-to-run touch button.
- [x] E / HARVEST touch action.
- [x] Touch zoom in/out buttons.
- [x] Safe-area spacing and touch gesture suppression.
- [ ] Fresh GitHub Actions validation and deployment after music update.
- [ ] Real Android Chrome playtest and control tuning.
- [ ] Verify landscape and portrait layouts on phone.
- [ ] Add PWA manifest/service worker only after browser playability is stable.

## Existing tree ecosystem
- Five deterministic macro-biomes and terrain-aware forest placement.
- Cached/camera-culled trees, depth sorting, wind sway and leaf motes.
- Facing-tree harvesting with size-based wood reward.

## Known limitations
- Browser autoplay can be blocked until the user taps the music control.
- Real Android device performance and music playback have not yet been verified.
- Tree collision and save/load are not implemented.

## Mountain Engine (independent module; not integrated; validated locally)
- [x] Deterministic seeded generation: ranges, peaks, ridges, cliffs, valleys, passes, terraces, caves, snow patches, trails.
- [x] Five elevation zones with jittered borders and elevation-based snow cover.
- [x] Resource data (stone, iron, gold, coal, snow water), water sources and streams, wildlife spawn data, vegetation data.
- [x] Chunked, LRU-cached generation; canvas renderer with culling, budgeted painting, depth-sorted vegetation; low/medium/high quality.
- [x] Standalone demo with seed regeneration, zoom, quality and marker toggles.
- [x] 58 unit tests; typecheck, production build and demo build pass locally.
- [ ] GitHub Actions confirmation for the engine commit.
- [ ] Android device verification of performance and layout (not done).
- [ ] Integration into the game (intentionally not started).
