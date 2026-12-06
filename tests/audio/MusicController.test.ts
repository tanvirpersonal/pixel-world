import { afterEach, describe, expect, it, vi } from 'vitest';
import { MusicController } from '../../src/audio/MusicController';

type Listener = () => void | Promise<void>;

class FakeAudio {
  preload = '';
  volume = 1;
  src = '';
  currentSrc = '';
  error: { code: number } | null = null;
  listeners = new Map<string, Listener[]>();
  play = vi.fn(async () => {});
  pause = vi.fn(() => {});
  load = vi.fn(() => {});

  addEventListener(type: string, fn: Listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  async emit(type: string) {
    for (const fn of this.listeners.get(type) ?? []) {
      await fn();
    }
  }
}

function makeButton() {
  const attrs = new Map<string, string>();
  const listeners: Listener[] = [];
  return {
    textContent: '',
    title: '',
    setAttribute: (k: string, v: string) => { attrs.set(k, v); },
    getAttribute: (k: string) => attrs.get(k) ?? null,
    addEventListener: (_type: string, fn: Listener) => { listeners.push(fn); },
    click: async () => { for (const fn of listeners) await fn(); },
  } as unknown as HTMLButtonElement & { click(): Promise<void> };
}

describe('MusicController', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('recovers via GET blob fetch without emitting console.error when direct stream errors', async () => {
    const audio = new FakeAudio();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('Audio', function () { return audio; });
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      blob: async () => new Blob(['mp3data'], { type: 'audio/mpeg' }),
    })));
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-track');
    URL.revokeObjectURL = vi.fn();

    try {
      const btn = makeButton();
      const controller = new MusicController(btn);
      await controller.start();

      audio.error = { code: 4 };
      await audio.emit('error');
      await Promise.resolve();

      expect(errorSpy).not.toHaveBeenCalled();
      expect(audio.src).toBe('blob:mock-track');
      expect(audio.load).toHaveBeenCalled();
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it('falls back cleanly to retry label without console.error when offline/unavailable', async () => {
    const audio = new FakeAudio();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('Audio', function () { return audio; });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503 })));

    const btn = makeButton();
    const controller = new MusicController(btn);
    await controller.start();

    audio.error = { code: 2 };
    await audio.emit('error');
    await audio.emit('error');

    expect(errorSpy).not.toHaveBeenCalled();
    expect(btn.textContent).toBe('♫ Tap to retry music');
  });
});
