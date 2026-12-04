import './styles/main.css';
import { Game } from './game/Game';
import { MusicController } from './audio/MusicController';

const status = document.getElementById('status')!;
const musicButton = document.getElementById('music-toggle') as HTMLButtonElement;

try {
  const game = new Game(document.getElementById('game') as HTMLCanvasElement, status);
  const music = new MusicController(musicButton);
  game.start();
  void music.start();
} catch (error) {
  console.error(error);
  status.textContent = `Could not start: ${error instanceof Error ? error.message : error}`;
}
