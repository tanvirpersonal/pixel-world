/** Controls the opening soundtrack and provides a tap-to-start fallback for autoplay restrictions. */
export class MusicController {
  private readonly audio: HTMLAudioElement;
  private playing = false;

  constructor(private readonly button: HTMLButtonElement) {
    this.audio = new Audio(new URL('../../music/tracks/opening-theme.mp3', import.meta.url).href);
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = 0.35;
    this.button.addEventListener('click', () => {
      if (this.playing) this.pause();
      else void this.play();
    });
    this.audio.addEventListener('play', () => this.setPlaying(true));
    this.audio.addEventListener('pause', () => this.setPlaying(false));
  }

  /** Attempt playback immediately; browsers may require a user gesture first. */
  async start(): Promise<void> {
    await this.play();
  }

  private async play(): Promise<void> {
    try {
      await this.audio.play();
      this.setPlaying(true);
    } catch (error) {
      this.setPlaying(false);
      this.button.textContent = '♫ Tap to start music';
      this.button.title = 'Your browser requires a tap before music can play.';
      if (!(error instanceof DOMException) || error.name !== 'NotAllowedError') {
        console.warn('Opening soundtrack could not be started:', error);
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
