type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type OrientationLock = {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'landscape-secondary' | 'portrait' | 'any') => Promise<void>;
};

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement);
}

/**
 * Request fullscreen (hiding Android navigation chrome) and lock orientation to landscape.
 * Must be called from a user-gesture handler; silently ignores browser/iframe restrictions.
 */
export async function enterFullscreenLandscape(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement as FullscreenElement;
  let entered = isFullscreen();

  if (!entered) {
    try {
      if (root.requestFullscreen) {
        await root.requestFullscreen({ navigationUI: 'hide' });
        entered = true;
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
        entered = true;
      }
    } catch {
      // Blocked or unsupported (e.g. desktop iframe / iOS Safari)
    }
  }

  try {
    const orientation = screen.orientation as unknown as OrientationLock | undefined;
    await orientation?.lock?.('landscape');
  } catch {
    // Orientation lock unsupported or requires fullscreen
  }

  return entered;
}

export async function toggleFullscreenLandscape(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (isFullscreen()) {
    try {
      await document.exitFullscreen?.();
    } catch {
      // Ignore exit failure
    }
    return false;
  }
  return enterFullscreenLandscape();
}
