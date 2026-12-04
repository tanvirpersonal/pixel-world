# Pixel World Music

This directory contains the game's music assets and the soundtrack roadmap.

## Current track

| Role | File | Status |
| --- | --- | --- |
| Opening / main-world background theme | `tracks/opening-theme.mp3` | Active at game startup |

The opening theme starts automatically when the browser permits autoplay. Browsers commonly block unrequested audio; in that case, use the **♫ Tap to start music** control in the top-right corner. Playback loops continuously at a restrained default volume (35%).

## Directory structure

```text
music/
├── README.md
└── tracks/
    └── opening-theme.mp3
```

Keep audio files in `tracks/`. Use descriptive, lowercase, hyphen-separated names. Do not commit temporary exports, empty placeholder files, or duplicate names such as `(1)`.

## Future soundtrack plan

These are planned slots, not implemented or available tracks yet. Add them one at a time and update this README when an actual file is committed.

| Planned track | Intended use | Priority |
| --- | --- | --- |
| Main world / opening | Default exploration and peaceful world | Active |
| Forest | Dense woodland and wildlife | Future |
| Grassland | Open fields and travel | Future |
| Mountain | High-altitude exploration | Future |
| River & water | Rivers, lakes and waterfalls | Future |
| Ocean & sea | Sailing and coastal exploration | Future |
| Underwater | Submerged exploration | Future |
| Village & castle | Settlements and civilization | Future |
| Farming | Calm rural work and harvest | Future |
| Trade & exploration | Markets, caravans and discovery | Future |
| Night & mystery | Nighttime, caves and mysterious areas | Future |
| War & combat | Conflict; adaptive intensity layers | Future |
| Victory / major event | Short celebratory cues | Future |

## Planned music system

1. Keep music playback separate from the world simulation and rendering loop.
2. Provide a small music controller with play, pause, volume and mute controls.
3. Respect browser autoplay rules and always provide a visible user-gesture fallback.
4. Later select tracks from game state (biome, time of day, settlement, travel and combat).
5. Crossfade between tracks rather than abruptly cutting audio.
6. Keep environmental sound effects in a separate audio category from background music.
7. Support mobile browsers, reduced-motion/accessibility preferences where applicable, and persisted user volume settings only after a settings system exists.
8. Avoid restarting a track during ordinary frame updates; music state changes should be event-driven.
9. Use properly licensed or original music and record source/licensing details for every added asset.

## Asset and performance guidelines

- Prefer compressed OGG/MP3 delivery formats and retain high-quality source masters outside the runtime bundle when practical.
- Keep filenames stable because the game imports the opening track by path.
- Preload only the active or next likely track; do not eagerly load the entire future soundtrack.
- Verify track duration, loop seam, loudness and licensing before release.
- Do not claim a planned track is implemented until its audio file and playback behavior are present and tested.
