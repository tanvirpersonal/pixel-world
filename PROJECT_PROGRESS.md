# Project Progress

Progress is measured by checked entries in `FILE_MANIFEST.md`.

**Current priority:** Android playability first. Do not move on to economy, buildings or other planned systems until Android controls and mobile rendering are validated on a real phone.

## Android playability upgrade (in progress)
- [x] Responsive viewport and full-screen canvas sizing.
- [x] Virtual joystick for movement.
- [x] Hold-to-run touch button.
- [x] E / HARVEST touch action.
- [x] Touch zoom in/out buttons.
- [x] Safe-area spacing and touch gesture suppression.
- [ ] GitHub Actions validation on this branch.
- [ ] Real Android Chrome playtest and control tuning.
- [ ] Verify landscape and portrait layouts on phone.
- [ ] Add PWA manifest/service worker only after browser playability is stable.

## Existing tree ecosystem
- Five deterministic macro-biomes and terrain-aware forest placement.
- Cached/camera-culled trees, depth sorting, wind sway and leaf motes.
- Facing-tree harvesting with size-based wood reward.

## Known limitations
- Android touch changes are committed to `android-touch-controls`; not yet merged to main.
- Tree collision and save/load are not implemented.
- Mobile performance has not yet been measured on a real Android device.
