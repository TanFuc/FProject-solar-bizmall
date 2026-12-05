'use client';

import React from 'react';
import { useSmoothDragScroll } from '@/lib/hooks/useSmoothDragScroll';

interface DraggableStripProps {
  children: React.ReactNode;
  className?: string;
  role?: string;
  'aria-label'?: string;
}

/**
 * Silky-smooth horizontal drag-to-scroll container with kinetic inertia
 * for chip bars (Categories, Applications) and horizontal card rails.
 */
export function DraggableStrip({
  children,
  className = '',
  role,
  'aria-label': ariaLabel,
}: DraggableStripProps) {
  const { railRef, isDragging, dragHandlers } = useSmoothDragScroll();

  return (
    <div
      ref={railRef}
      role={role}
      aria-label={ariaLabel}
      {...dragHandlers}
      className={`${className} solar-draggable-strip${isDragging ? ' is-dragging' : ''}`.trim()}
    >
      {children}
    </div>
  );
}
