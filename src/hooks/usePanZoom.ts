import { useCallback, useEffect, useRef, useState } from 'react';
import { DiagramLayout } from '../types/diagram';

export interface ViewTransform {
  x: number;
  y: number;
  scale: number;
}

const MIN_SCALE = 0.22;
const MAX_SCALE = 2.6;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function usePanZoom(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [transform, setTransform] = useState<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const transformRef = useRef<ViewTransform>(transform);
  transformRef.current = transform;
  const [isPanning, setIsPanning] = useState(false);
  const [smoothTransition, setSmoothTransition] = useState(false);
  const panStartRef = useRef<{ clientX: number; clientY: number; x: number; y: number } | null>(
    null
  );
  const transitionTimerRef = useRef<number | null>(null);

  const animateTo = useCallback((next: ViewTransform) => {
    setSmoothTransition(true);
    setTransform({
      x: next.x,
      y: next.y,
      scale: clamp(next.scale, MIN_SCALE, MAX_SCALE),
    });
    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      setSmoothTransition(false);
    }, 260);
  }, []);

  const fitToBounds = useCallback(
    (bounds: DiagramLayout['bounds'], animate = true) => {
      const el = containerRef.current;
      if (!el || bounds.width === 0 || bounds.height === 0) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const padding = 40;
      const availW = Math.max(120, rect.width - padding * 2);
      const availH = Math.max(120, rect.height - padding * 2);
      const scaleX = availW / bounds.width;
      const scaleY = availH / bounds.height;
      const nextScale = clamp(Math.min(scaleX, scaleY, 1.15), MIN_SCALE, MAX_SCALE);

      const centerX = bounds.minX + bounds.width / 2;
      const centerY = bounds.minY + bounds.height / 2;
      const next: ViewTransform = {
        x: rect.width / 2 - centerX * nextScale,
        y: rect.height / 2 - centerY * nextScale,
        scale: nextScale,
      };
      if (animate) animateTo(next);
      else setTransform(next);
    },
    [containerRef, animateTo]
  );

  const centerOnPoint = useCallback(
    (worldX: number, worldY: number, targetScale?: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const prev = transformRef.current;
      const s = clamp(targetScale ?? Math.max(prev.scale, 0.85), MIN_SCALE, MAX_SCALE);
      animateTo({
        x: rect.width / 2 - worldX * s,
        y: rect.height / 2 - worldY * s,
        scale: s,
      });
    },
    [containerRef, animateTo]
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      setTransform((prev) => {
        const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
        const ratio = nextScale / prev.scale;
        return {
          x: cx - (cx - prev.x) * ratio,
          y: cy - (cy - prev.y) * ratio,
          scale: nextScale,
        };
      });
    },
    [containerRef]
  );

  const resetZoom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const prev = transformRef.current;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const worldX = (cx - prev.x) / prev.scale;
    const worldY = (cy - prev.y) / prev.scale;
    animateTo({ x: cx - worldX, y: cy - worldY, scale: 1 });
  }, [containerRef, animateTo]);

  const panToWorldCenter = useCallback(
    (worldX: number, worldY: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setTransform((prev) => ({
        x: rect.width / 2 - worldX * prev.scale,
        y: rect.height / 2 - worldY * prev.scale,
        scale: prev.scale,
      }));
    },
    [containerRef]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Only start canvas pan on primary mouse button or touch on empty canvas surface
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement;
      if (target.closest('[data-node-interactive="true"]') || target.closest('[data-canvas-ui="true"]')) {
        return;
      }
      setSmoothTransition(false);
      setIsPanning(true);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        x: transform.x,
        y: transform.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [transform.x, transform.y]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const start = panStartRef.current;
    if (!start) return;
    setTransform((prev) => ({
      ...prev,
      x: start.x + (e.clientX - start.clientX),
      y: start.y + (e.clientY - start.clientY),
    }));
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!panStartRef.current) return;
    panStartRef.current = null;
    setIsPanning(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  }, []);

  // Attach native non-passive wheel listener for smooth cursor-anchored zoom & trackpad pan
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      // Allow scrolling inside overlays
      if ((e.target as HTMLElement)?.closest('[data-allow-scroll="true"]')) return;
      e.preventDefault();
      setSmoothTransition(false);

      const rect = el.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;

      // Trackpad pinch sets ctrlKey, mouse wheel uses deltaY
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) === 0) {
        const delta = -e.deltaY;
        const factor = Math.exp(delta * (e.ctrlKey ? 0.008 : 0.0014));
        setTransform((prev) => {
          const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
          const ratio = nextScale / prev.scale;
          return {
            x: pointerX - (pointerX - prev.x) * ratio,
            y: pointerY - (pointerY - prev.y) * ratio,
            scale: nextScale,
          };
        });
      } else {
        setTransform((prev) => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [containerRef]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    };
  }, []);

  return {
    transform,
    isPanning,
    smoothTransition,
    fitToBounds,
    centerOnPoint,
    panToWorldCenter,
    zoomBy,
    resetZoom,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
