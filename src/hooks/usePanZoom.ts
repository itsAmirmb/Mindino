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

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function usePanZoom(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [transform, setTransform] = useState<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const transformRef = useRef<ViewTransform>(transform);
  transformRef.current = transform;
  const [isPanning, setIsPanning] = useState(false);
  const [smoothTransition, setSmoothTransition] = useState(false);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    scale: number;
    tx: number;
    ty: number;
  } | null>(null);
  const didDragRef = useRef(false);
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

      const padding = rect.width < 640 ? 20 : 40;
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
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement;
      if (target.closest('[data-canvas-ui="true"]')) return;

      // Track pointer for pinch-zoom on touch screens even when touching over a node
      if (e.pointerType === 'touch') {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointersRef.current.size === 2) {
          const pts = Array.from(activePointersRef.current.values());
          const rect = e.currentTarget.getBoundingClientRect();
          const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
          const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
          pinchStartRef.current = {
            dist: Math.max(10, distance(pts[0], pts[1])),
            midX,
            midY,
            scale: transformRef.current.scale,
            tx: transformRef.current.x,
            ty: transformRef.current.y,
          };
          panStartRef.current = null;
          setSmoothTransition(false);
          setIsPanning(true);
          didDragRef.current = true;
          return;
        }
      }

      if (target.closest('[data-node-interactive="true"]')) {
        return;
      }

      setSmoothTransition(false);
      setIsPanning(true);
      didDragRef.current = false;
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        x: transformRef.current.x,
        y: transformRef.current.y,
        moved: false,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    },
    []
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' && activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom & pan
    if (pinchStartRef.current && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const rect = e.currentTarget.getBoundingClientRect();
      const curDist = Math.max(10, distance(pts[0], pts[1]));
      const curMidX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const curMidY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const start = pinchStartRef.current;

      const nextScale = clamp(start.scale * (curDist / start.dist), MIN_SCALE, MAX_SCALE);
      const ratio = nextScale / start.scale;
      const nextX = curMidX - (start.midX - start.tx) * ratio;
      const nextY = curMidY - (start.midY - start.ty) * ratio;

      setTransform({ x: nextX, y: nextY, scale: nextScale });
      return;
    }

    const start = panStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.clientX;
    const dy = e.clientY - start.clientY;
    if (Math.hypot(dx, dy) > 4) {
      start.moved = true;
      didDragRef.current = true;
    }
    setTransform((prev) => ({
      ...prev,
      x: start.x + dx,
      y: start.y + dy,
    }));
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (panStartRef.current) {
      panStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      setIsPanning(false);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  }, []);

  const consumeDidDrag = useCallback(() => {
    const val = didDragRef.current;
    didDragRef.current = false;
    return val;
  }, []);

  // Attach native non-passive wheel listener for smooth cursor-anchored zoom & trackpad pan
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement)?.closest('[data-allow-scroll="true"]')) return;
      e.preventDefault();
      setSmoothTransition(false);

      const rect = el.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;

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
    consumeDidDrag,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
