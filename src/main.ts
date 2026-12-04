import './styles/main.css';
import { Game } from './game/Game';

const status = document.getElementById('status')!;
try {
  new Game(document.getElementById('game') as HTMLCanvasElement, status).start();
} catch (error) {
  console.error(error);
  status.textContent = `Could not start: ${error instanceof Error ? error.message : error}`;
}
