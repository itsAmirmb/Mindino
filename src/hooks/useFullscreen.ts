import { useCallback, useEffect, useState } from 'react';

interface WebkitDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getNativeFullscreenElement(): Element | null {
  const doc = document as WebkitDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function isNativeFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitDocument;
  const el = document.documentElement as WebkitElement;
  const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled;
  const hasRequest =
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function';
  return Boolean(enabled && hasRequest);
}

/**
 * Manages fullscreen state using the standard Fullscreen API (with WebKit prefix
 * support) and falls back cleanly to an in-app immersive fullscreen state when the
 * browser or hosting iframe disallows native fullscreen (e.g., iOS Safari).
 */
export function useFullscreen(onStateChange?: (active: boolean) => void) {
  const [nativeActive, setNativeActive] = useState(false);
  const [pseudoActive, setPseudoActive] = useState(false);

  const isFullscreen = nativeActive || pseudoActive;

  useEffect(() => {
    const sync = () => {
      const next = Boolean(getNativeFullscreenElement());
      setNativeActive(next);
      if (next) setPseudoActive(false);
      onStateChange?.(next);
    };

    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, [onStateChange]);

  const exitFullscreen = useCallback(async () => {
    if (getNativeFullscreenElement()) {
      const doc = document as WebkitDocument;
      try {
        if (typeof doc.exitFullscreen === 'function') {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ensure pseudo state is cleared even if native exit throws
      }
    }
    if (pseudoActive) {
      setPseudoActive(false);
      onStateChange?.(false);
    }
  }, [pseudoActive, onStateChange]);

  const enterFullscreen = useCallback(async () => {
    if (isNativeFullscreenSupported()) {
      const el = document.documentElement as WebkitElement;
      try {
        if (typeof el.requestFullscreen === 'function') {
          await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } else if (typeof el.webkitRequestFullscreen === 'function') {
          await el.webkitRequestFullscreen();
        }
        return;
      } catch {
        // Fall through to in-app immersive mode (e.g., sandboxed iframe or browser restriction)
      }
    }
    setPseudoActive(true);
    onStateChange?.(true);
  }, [onStateChange]);

  const toggleFullscreen = useCallback(async () => {
    if (isFullscreen) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  return {
    isFullscreen,
    isPseudoFullscreen: pseudoActive,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
