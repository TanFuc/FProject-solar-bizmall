'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface DragPhysicsState {
  active: boolean;
  startX: number;
  startScrollLeft: number;
  targetScrollLeft: number;
  currentScrollLeft: number;
  lastClientX: number;
  lastMoveTime: number;
  velocity: number; // px per ms
  moved: boolean;
  rafId: number | null;
  lastFrameTime: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * High-craft kinetic drag-to-scroll hook for horizontal rails and chip strips.
 * Features frame-rate-independent exponential smoothing during drag, iOS-like
 * momentum glide on release, easeOutQuint arrow navigation, and zero conflict
 * with native mobile touch swiping or trackpad wheel scrolling.
 */
export function useSmoothDragScroll() {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const stateRef = useRef<DragPhysicsState>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    targetScrollLeft: 0,
    currentScrollLeft: 0,
    lastClientX: 0,
    lastMoveTime: 0,
    velocity: 0,
    moved: false,
    rafId: null,
    lastFrameTime: 0,
  });

  const stopAnimation = useCallback(() => {
    const s = stateRef.current;
    if (s.rafId !== null) {
      window.cancelAnimationFrame(s.rafId);
      s.rafId = null;
    }
  }, []);

  const startTrackingLoop = useCallback(() => {
    const s = stateRef.current;
    stopAnimation();
    s.lastFrameTime = performance.now();

    const step = (now: number) => {
      const el = railRef.current;
      if (!el || !s.active) {
        s.rafId = null;
        return;
      }

      const dtSec = clamp((now - s.lastFrameTime) / 1000, 0.004, 0.05);
      s.lastFrameTime = now;

      // Frame-rate independent exponential smoothing (ultra responsive, removes mouse jitter)
      const alpha = prefersReducedMotion() ? 1 : 1 - Math.exp(-28 * dtSec);
      const next = s.currentScrollLeft + (s.targetScrollLeft - s.currentScrollLeft) * alpha;
      s.currentScrollLeft = next;
      el.scrollLeft = next;

      s.rafId = window.requestAnimationFrame(step);
    };

    s.rafId = window.requestAnimationFrame(step);
  }, [stopAnimation]);

  const startMomentumLoop = useCallback(() => {
    const s = stateRef.current;
    const el = railRef.current;
    if (!el || prefersReducedMotion()) {
      stopAnimation();
      return;
    }

    // If pointer rested before release, skip flick glide
    if (performance.now() - s.lastMoveTime > 90 || Math.abs(s.velocity) < 0.06) {
      stopAnimation();
      return;
    }

    stopAnimation();
    s.currentScrollLeft = el.scrollLeft;
    s.lastFrameTime = performance.now();

    const step = (now: number) => {
      const container = railRef.current;
      if (!container || s.active) {
        s.rafId = null;
        return;
      }

      const dt = clamp(now - s.lastFrameTime, 4, 34);
      s.lastFrameTime = now;

      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      const next = s.currentScrollLeft + s.velocity * dt;

      if (next <= 0 || next >= maxScroll) {
        s.currentScrollLeft = clamp(next, 0, maxScroll);
        container.scrollLeft = s.currentScrollLeft;
        s.velocity = 0;
        s.rafId = null;
        return;
      }

      s.currentScrollLeft = next;
      container.scrollLeft = next;

      // Natural iOS-style exponential deceleration (frame-rate independent)
      s.velocity *= Math.pow(0.935, dt / 16.667);

      if (Math.abs(s.velocity) < 0.02) {
        s.velocity = 0;
        s.rafId = null;
        return;
      }

      s.rafId = window.requestAnimationFrame(step);
    };

    s.rafId = window.requestAnimationFrame(step);
  }, [stopAnimation]);

  const scrollBySmooth = useCallback(
    (delta: number, durationMs = 460) => {
      const el = railRef.current;
      if (!el) return;
      stopAnimation();

      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const from = el.scrollLeft;
      const to = clamp(from + delta, 0, maxScroll);
      if (Math.abs(to - from) < 1) return;

      if (prefersReducedMotion()) {
        el.scrollLeft = to;
        return;
      }

      const startTime = performance.now();
      const s = stateRef.current;

      const step = (now: number) => {
        const container = railRef.current;
        if (!container || s.active) {
          s.rafId = null;
          return;
        }
        const progress = clamp((now - startTime) / durationMs, 0, 1);
        // easeOutQuint: crisp initial launch, silky deceleration into rest
        const eased = 1 - Math.pow(1 - progress, 5);
        const pos = from + (to - from) * eased;
        s.currentScrollLeft = pos;
        container.scrollLeft = pos;

        if (progress < 1) {
          s.rafId = window.requestAnimationFrame(step);
        } else {
          s.rafId = null;
        }
      };

      s.rafId = window.requestAnimationFrame(step);
    },
    [stopAnimation]
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const s = stateRef.current;
      const el = railRef.current;
      if (!s.active || !el) return;

      const now = performance.now();
      const dxTotal = e.clientX - s.startX;
      if (Math.abs(dxTotal) > 4) {
        s.moved = true;
      }

      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      s.targetScrollLeft = clamp(s.startScrollLeft - dxTotal, 0, maxScroll);

      const dt = Math.max(4, now - s.lastMoveTime);
      const instantVelocity = clamp(-(e.clientX - s.lastClientX) / dt, -4.2, 4.2);
      s.velocity = s.velocity * 0.42 + instantVelocity * 0.58;
      s.lastClientX = e.clientX;
      s.lastMoveTime = now;
    };

    const onMouseUp = () => {
      const s = stateRef.current;
      if (!s.active) return;
      s.active = false;
      setIsDragging(false);

      // Glide smoothly with remaining momentum
      startMomentumLoop();

      window.setTimeout(() => {
        s.moved = false;
      }, 60);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onMouseUp);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onMouseUp);
      stopAnimation();
    };
  }, [startMomentumLoop, stopAnimation]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0 || !railRef.current) return;
      e.preventDefault();
      stopAnimation();

      const el = railRef.current;
      const now = performance.now();
      stateRef.current = {
        ...stateRef.current,
        active: true,
        startX: e.clientX,
        startScrollLeft: el.scrollLeft,
        targetScrollLeft: el.scrollLeft,
        currentScrollLeft: el.scrollLeft,
        lastClientX: e.clientX,
        lastMoveTime: now,
        velocity: 0,
        moved: false,
      };
      setIsDragging(true);
      startTrackingLoop();
    },
    [startTrackingLoop, stopAnimation]
  );

  const handleClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (stateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  const handleDragStart = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  const handleInterrupt = useCallback(() => {
    if (!stateRef.current.active) {
      stopAnimation();
    }
  }, [stopAnimation]);

  const didMove = useCallback(() => stateRef.current.moved, []);

  return {
    railRef,
    isDragging,
    didMove,
    scrollBySmooth,
    dragHandlers: {
      onMouseDown: handleMouseDown,
      onDragStart: handleDragStart,
      onClickCapture: handleClickCapture,
      onWheel: handleInterrupt,
      onTouchStart: handleInterrupt,
    },
  };
}
