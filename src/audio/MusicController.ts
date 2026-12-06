/** Random, non-repeating-in-a-row background music playlist with proxy & offline resilience. */
export class MusicController {
  private readonly audio: HTMLAudioElement;
  private readonly tracks: string[];
  private queue: number[] = [];
  private currentTrack = -1;
  private playing = false;
  private failedTracks = 0;
  private retriedBlobForCurrent = false;
  private activeObjectUrl: string | null = null;

  constructor(private readonly button: HTMLButtonElement) {
    this.tracks = [
      new URL('../../music/tracks/opening-theme.mp3', import.meta.url).href,
      new URL('../../music/tracks/path-beyond-the-canopy.mp3', import.meta.url).href,
    ];

    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.audio.volume = 0.35;
    this.queue = this.createShuffledQueue();
    this.currentTrack = this.queue.shift() ?? 0;
    this.audio.src = this.tracks[this.currentTrack];

    this.button.addEventListener('click', () => {
      if (this.playing) {
        this.pause();
      } else {
        this.failedTracks = 0;
        void this.playCurrent(true);
      }
    });
    this.audio.addEventListener('play', () => {
      this.failedTracks = 0;
      this.setPlaying(true);
    });
    this.audio.addEventListener('pause', () => this.setPlaying(false));
    this.audio.addEventListener('ended', () => void this.playNext());
    this.audio.addEventListener('error', () => void this.handleLoadError());
  }

  /** Pick a random opening track on each page load. */
  async start(): Promise<void> {
    await this.playCurrent(false);
  }

  private revokeObjectUrl(): void {
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
  }

  private async handleLoadError(): Promise<void> {
    const url = this.tracks[this.currentTrack];

    // Some proxies/SWs abort 206 byte-range audio streams; retry once via standard GET blob fetch.
    if (!this.retriedBlobForCurrent && url && typeof fetch === 'function') {
      this.retriedBlobForCurrent = true;
      try {
        const res = await fetch(url, { credentials: 'same-origin' });
        if (res.ok) {
          const blob = await res.blob();
          this.revokeObjectUrl();
          this.activeObjectUrl = URL.createObjectURL(blob);
          this.audio.src = this.activeObjectUrl;
          this.audio.load();
          if (this.playing) await this.playCurrent(false);
          return;
        }
      } catch {
        // Fall through to next track or offline retry state.
      }
    }

    this.failedTracks += 1;
    if (this.failedTracks < this.tracks.length) {
      await this.playNext(false);
      return;
    }

    this.setPlaying(false);
    this.button.textContent = '♫ Tap to retry music';
    this.button.title = 'Background music could not load right now. Tap to retry.';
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

  private async playNext(autoplay = true): Promise<void> {
    if (this.queue.length === 0) this.queue = this.createShuffledQueue();
    this.currentTrack = this.queue.shift() ?? 0;
    this.retriedBlobForCurrent = false;
    this.revokeObjectUrl();
    this.audio.src = this.tracks[this.currentTrack];
    this.audio.load();
    if (autoplay) await this.playCurrent(false);
  }

  private async playCurrent(reloadOnEmpty: boolean): Promise<void> {
    if (reloadOnEmpty && this.audio.error) {
      this.retriedBlobForCurrent = false;
      this.revokeObjectUrl();
      this.audio.src = this.tracks[this.currentTrack];
      this.audio.load();
    }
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
