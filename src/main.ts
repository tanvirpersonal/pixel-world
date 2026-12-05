import './styles/main.css';
import { Game } from './game/Game';
import { MusicController } from './audio/MusicController';
import {
  enterFullscreenLandscape,
  isFullscreen,
  isTouchDevice,
  toggleFullscreenLandscape,
} from './systems/DisplayMode';

const status = document.getElementById('status')!;
const musicButton = document.getElementById('music-toggle') as HTMLButtonElement;
const diveButton = document.getElementById('dive-toggle') as HTMLButtonElement | null;
const animButton = document.getElementById('anim-toggle') as HTMLButtonElement | null;
const seasonButton = document.getElementById('season-toggle') as HTMLButtonElement | null;
const fullscreenButton = document.getElementById('fullscreen-toggle') as HTMLButtonElement | null;
const titleScreen = document.getElementById('title-screen')!;
const pauseScreen = document.getElementById('pause-screen')!;
const settingsPanel = document.getElementById('settings-panel')!;
const creditsPanel = document.getElementById('credits-panel')!;
const gameCanvas = document.getElementById('game')!;

try {
  const worldSeed = Math.floor(Math.random() * 2_147_483_647);
  const game = new Game(
    gameCanvas as HTMLCanvasElement,
    status,
    worldSeed,
    (hud) => {
      if (animButton) animButton.textContent = `Anim: ${hud.animationLabel} [T]`;
      if (seasonButton) seasonButton.textContent = `Season: ${hud.seasonLabel} [Q]`;
      if (diveButton) diveButton.textContent = hud.underwater ? 'Surface [F]' : 'Dive [F]';
    },
  );
  diveButton?.addEventListener('click', () => game.requestDiveToggle());
  animButton?.addEventListener('click', () => game.cycleAnimationType());
  seasonButton?.addEventListener('click', () => game.cycleSeason());

  const syncFullscreenLabel = () => {
    if (!fullscreenButton) return;
    const active = isFullscreen();
    fullscreenButton.textContent = active ? '⛶ Exit FS' : '⛶ Fullscreen';
    fullscreenButton.setAttribute('aria-pressed', String(active));
  };
  syncFullscreenLabel();
  document.addEventListener('fullscreenchange', syncFullscreenLabel);
  fullscreenButton?.addEventListener('click', () => {
    void toggleFullscreenLandscape().then(syncFullscreenLabel);
  });

  const music = new MusicController(musicButton);
  void music.start();

  const hideTitleDialogs = () => {
    settingsPanel.hidden = true;
    creditsPanel.hidden = true;
  };

  document.getElementById('new-world')?.addEventListener('click', () => {
    hideTitleDialogs();
    titleScreen.hidden = true;
    gameCanvas.classList.add('playing');
    document.body.classList.add('in-game');
    if (isTouchDevice()) void enterFullscreenLandscape();
    game.start();
  });

  document.getElementById('continue-world')?.addEventListener('click', () => {
    // Intentionally disabled until a real SaveSystem exists.
  });

  document.getElementById('open-settings')?.addEventListener('click', () => {
    settingsPanel.hidden = false;
    creditsPanel.hidden = true;
  });
  document.getElementById('open-credits')?.addEventListener('click', () => {
    creditsPanel.hidden = false;
    settingsPanel.hidden = true;
  });
  document.getElementById('settings-music')?.addEventListener('click', () => musicButton.click());
  document.getElementById('pause-settings')?.addEventListener('click', () => musicButton.click());

  document.querySelectorAll<HTMLElement>('[data-close]').forEach((button) => {
    button.addEventListener('click', () => { settingsPanel.hidden = true; creditsPanel.hidden = true; });
  });

  const pause = () => {
    game.pause();
    pauseScreen.hidden = false;
    document.body.classList.add('paused');
  };
  const resume = () => {
    pauseScreen.hidden = true;
    document.body.classList.remove('paused');
    game.resume();
  };

  document.getElementById('resume-game')?.addEventListener('click', resume);
  document.getElementById('return-title')?.addEventListener('click', () => window.location.reload());
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || titleScreen.hidden === false) return;
    event.preventDefault();
    if (pauseScreen.hidden) pause();
    else resume();
  });
} catch (error) {
  console.error(error);
  status.textContent = `Could not start: ${error instanceof Error ? error.message : error}`;
}
