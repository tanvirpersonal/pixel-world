# Pixel World Music

This directory contains the background music assets and the soundtrack roadmap.

## Active tracks

| Track | File | Playback role |
| --- | --- | --- |
| Opening theme | `tracks/opening-theme.mp3` | Main-world exploration |
| Path Beyond the Canopy | `tracks/path-beyond-the-canopy.mp3` | Main-world exploration |

Both tracks are active in the startup playlist. On every page load, the controller chooses a random first track. When a track ends, it chooses the next track randomly without immediately repeating the previous one. The playlist reshuffles after each complete pass.

The browser is asked to start playback automatically. Browsers may block autoplay until the player taps the **♫ Tap to start music** button. Default volume is 35%; the button toggles music on and off.

## Directory structure

```text
music/
├── README.md
└── tracks/
    ├── opening-theme.mp3
    └── path-beyond-the-canopy.mp3
```

Keep audio files in `tracks/`. Use descriptive, lowercase, hyphen-separated names. Do not commit temporary exports, empty placeholder files, or duplicate names such as `(1)`.

## Future soundtrack plan

These are planned slots, not implemented or available tracks until an audio file is added and listed above.

| Planned track | Intended use | Status |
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
2. Provide play, pause, volume and mute controls.
3. Respect browser autoplay rules and always provide a visible user-gesture fallback.
4. Later select tracks from game state (biome, time of day, settlement, travel and combat).
5. Crossfade between tracks rather than abruptly cutting audio.
6. Keep environmental sound effects in a separate audio category from background music.
7. Support mobile browsers and persist user volume settings only after a settings system exists.
8. Avoid restarting a track during ordinary frame updates; music state changes should be event-driven.
9. Use properly licensed or original music and record source/licensing details for every added asset.

## Asset and performance guidelines

- Prefer compressed OGG/MP3 delivery formats and retain high-quality source masters outside the runtime bundle when practical.
- Keep filenames stable because the game imports tracks by path.
- Preload only the active or next likely track; do not eagerly load the entire future soundtrack.
- Verify track duration, loop seam, loudness and licensing before release.
- Do not claim a planned track is implemented until its audio file and playback behavior are present and tested.
