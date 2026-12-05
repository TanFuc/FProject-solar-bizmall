'use client';

import React, { useEffect, useRef, useState } from 'react';

interface DraggableStripProps {
  children: React.ReactNode;
  className?: string;
  role?: string;
  'aria-label'?: string;
}

/**
 * Smooth horizontal drag-to-scroll container for chip bars (Categories, Applications)
 * and horizontal product rails. Uses window-level mousemove/mouseup for rock-solid
 * desktop mouse dragging while preserving native touch swiping on mobile.
 */
export function DraggableStrip({
  children,
  className = '',
  role,
  'aria-label': ariaLabel,
}: DraggableStripProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const drag = useRef({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!drag.current.active || !ref.current) return;
      const dx = e.clientX - drag.current.startX;
      if (Math.abs(dx) > 5) {
        drag.current.moved = true;
      }
      ref.current.scrollLeft = drag.current.startScrollLeft - dx;
    };

    const onMouseUp = () => {
      if (!drag.current.active) return;
      drag.current.active = false;
      setDragging(false);
      window.setTimeout(() => {
        drag.current.moved = false;
      }, 40);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !ref.current) return;
    // Prevent native anchor/image ghost-drag on desktop
    e.preventDefault();
    drag.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: ref.current.scrollLeft,
      moved: false,
    };
    setDragging(true);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div
      ref={ref}
      role={role}
      aria-label={ariaLabel}
      onMouseDown={handleMouseDown}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={handleClickCapture}
      className={`${className} solar-draggable-strip${dragging ? ' is-dragging' : ''}`.trim()}
    >
      {children}
    </div>
  );
}
