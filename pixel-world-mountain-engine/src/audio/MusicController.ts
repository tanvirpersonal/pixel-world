/** Random, non-repeating-in-a-row background music playlist. */
export class MusicController {
  private readonly audio: HTMLAudioElement;
  private readonly tracks: string[];
  private queue: number[] = [];
  private currentTrack = -1;
  private playing = false;

  constructor(private readonly button: HTMLButtonElement) {
    this.tracks = [
      new URL('../../music/tracks/opening-theme.mp3', import.meta.url).href,
      new URL('../../music/tracks/path-beyond-the-canopy.mp3', import.meta.url).href,
    ];

    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.volume = 0.35;
    this.queue = this.createShuffledQueue();
    this.currentTrack = this.queue.shift() ?? 0;
    this.audio.src = this.tracks[this.currentTrack];

    this.button.addEventListener('click', () => {
      if (this.playing) this.pause();
      else void this.playCurrent();
    });
    this.audio.addEventListener('play', () => this.setPlaying(true));
    this.audio.addEventListener('pause', () => this.setPlaying(false));
    this.audio.addEventListener('ended', () => void this.playNext());
    this.audio.addEventListener('error', () => {
      this.setPlaying(false);
      this.button.textContent = '♫ Music unavailable';
      console.error('A Pixel World soundtrack file could not be loaded:', this.audio.currentSrc);
    });
  }

  /** Pick a random opening track on each page load. */
  async start(): Promise<void> {
    await this.playCurrent();
  }

  private createShuffledQueue(): number[] {
    const queue = this.tracks.map((_, index) => index);
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }

    // Avoid repeating the previous track when a shuffled cycle restarts.
    if (queue.length > 1 && queue[0] === this.currentTrack) {
      [queue[0], queue[1]] = [queue[1], queue[0]];
    }
    return queue;
  }

  private async playNext(): Promise<void> {
    if (this.queue.length === 0) this.queue = this.createShuffledQueue();
    this.currentTrack = this.queue.shift() ?? 0;
    this.audio.src = this.tracks[this.currentTrack];
    this.audio.load();
    await this.playCurrent();
  }

  private async playCurrent(): Promise<void> {
    try {
      await this.audio.play();
      this.setPlaying(true);
    } catch (error) {
      this.setPlaying(false);
      this.button.textContent = '♫ Tap to start music';
      this.button.title = 'Tap to allow background music in your browser.';
      if (!(error instanceof DOMException) || error.name !== 'NotAllowedError') {
        console.warn('Pixel World music could not be started:', error);
      }
    }
  }

  private pause(): void {
    this.audio.pause();
    this.setPlaying(false);
  }

  private setPlaying(playing: boolean): void {
    this.playing = playing;
    this.button.textContent = playing ? '♫ Music: On' : '♫ Music: Off';
    this.button.setAttribute('aria-pressed', String(playing));
    this.button.title = playing ? 'Pause background music' : 'Play background music';
  }
}
