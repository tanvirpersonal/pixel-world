# Project Progress

## Mountain Engine activated (2026-12-05)
- Engine copied to `src/engines/mountain/`, tests to `tests/engines/mountain/`.
- `src/world/MountainLayer.ts` activates it: engine zones set mountain terrain and walkability; engine renders ground and vegetation.
- Removed the unused `src/world/MountainSystem.ts` and the duplicate upload folder.
- Verified: typecheck, tests, build, one headless desktop screenshot. Not verified on Android or the live site.
- Lower mountain zones use the game's own soil and trees; the engine draws only rock and snow.
- Climbing happens directly on the engine mountain: steep tiles and the soil rim are climbed slowly with a four-direction pose, with a random chance to slip and fall. Owner preference: keep the engine's mountain look, no added borders or rocks.
- Ground transitions (`src/world/EdgeBlend.ts`): grass creeps over dirt, dirt over sand, soil over mountain rock, as ragged texture spills.
- Pending: season support on mountains, mining/wildlife/cave gameplay.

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
