'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ArrowRight, ChevronRight, HelpCircle, MessageSquareText, X } from 'lucide-react';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { SolarAiOrbIcon } from './SolarAiOrbIcon';
import type { AssistantFAQItem, PublicAssistantConfig } from '@/types/assistant';

const SESSION_DISMISS_KEY = 'bmsolar_assistant_intro_dismissed';
const SESSION_POS_KEY = 'bmsolar_assistant_pos_v1';
const DRAG_THRESHOLD_PX = 6;

interface OrbPosition {
  x: number;
  y: number;
}

function normalizeClientPath(raw: string): string {
  const clean = (raw || '/').split(/[?#]/)[0] || '/';
  if (clean.length > 1) return clean.replace(/\/+$/, '');
  return clean;
}

function clampPosition(x: number, y: number, vw: number, vh: number): OrbPosition {
  const isMobile = vw < 640;
  const orbSize = isMobile ? 46 : 54;
  const padX = isMobile ? 10 : 16;
  const topMin = isMobile ? 72 : 84;
  const bottomSafe = isMobile ? 76 : 20;
  const maxX = Math.max(padX, vw - orbSize - padX);
  const maxY = Math.max(topMin, vh - orbSize - bottomSafe);
  return {
    x: Math.min(maxX, Math.max(padX, Math.round(x))),
    y: Math.min(maxY, Math.max(topMin, Math.round(y))),
  };
}

export function SolarAssistantWidget() {
  const pathname = usePathname();
  const { isEnglish } = useTranslation();
  const { openConsultationModal } = useBranch();

  const normalizedPath = normalizeClientPath(pathname || '/');
  const locale = isEnglish ? 'en-US' : 'vi-VN';

  const [config, setConfig] = useState<PublicAssistantConfig | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFaqId, setSelectedFaqId] = useState<string | null>(null);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [typedLength, setTypedLength] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Draggable orb position (null = default CSS position ~3cm raised on bottom-left)
  const [pos, setPos] = useState<OrbPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });

  const launcherRef = useRef<HTMLButtonElement>(null);
  const seenPathsRef = useRef<Set<string>>(new Set());
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startPointerX: number;
    startPointerY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    moved: false,
    pointerId: -1,
    startPointerX: 0,
    startPointerY: 0,
    originX: 0,
    originY: 0,
  });

  // Restore saved custom position & track viewport resizes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ w: vw, h: vh });

    try {
      const saved = window.sessionStorage.getItem(SESSION_POS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<OrbPosition>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          setPos(clampPosition(parsed.x, parsed.y, vw, vh));
        }
      }
    } catch {
      // Ignore storage errors
    }

    const onResize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      setViewport({ w: nextW, h: nextH });
      setPos((prev) => (prev ? clampPosition(prev.x, prev.y, nextW, nextH) : null));
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Respect user's prefers-reduced-motion setting
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Fetch assistant config whenever normalizedPath or locale changes
  useEffect(() => {
    if (normalizedPath.startsWith('/admin') || normalizedPath.startsWith('/api')) {
      setConfig(null);
      setIsOpen(false);
      setBubbleVisible(false);
      return;
    }

    const controller = new AbortController();
    setConfig(null);
    setSelectedFaqId(null);
    setBubbleVisible(false);
    setTypedLength(0);

    async function load() {
      try {
        const query = new URLSearchParams({ path: normalizedPath, locale }).toString();
        const res = await fetch(`/api/v1/public/assistant?${query}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        const data = json?.data as PublicAssistantConfig | undefined;
        if (controller.signal.aborted) return;

        if (!data || !data.enabled) {
          setConfig(null);
          return;
        }

        setConfig(data);

        const visitKey = `${locale}::${normalizedPath}`;
        let sessionDismissed = false;
        try {
          sessionDismissed = window.sessionStorage.getItem(SESSION_DISMISS_KEY) === '1';
        } catch {
          // Ignore storage restrictions
        }

        if (data.intro && !sessionDismissed && !seenPathsRef.current.has(visitKey)) {
          seenPathsRef.current.add(visitKey);
          setBubbleVisible(true);
          if (reducedMotion || !data.typingEnabled) {
            setTypedLength(data.intro.length);
          } else {
            setTypedLength(0);
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          setConfig(null);
          setBubbleVisible(false);
        }
      }
    }

    load();
    return () => controller.abort();
  }, [normalizedPath, locale, reducedMotion]);

  // Typing animation for intro bubble
  useEffect(() => {
    const intro = config?.intro || '';
    if (!bubbleVisible || !intro) return;
    if (reducedMotion || !config?.typingEnabled || isOpen) {
      setTypedLength(intro.length);
      return;
    }
    if (typedLength >= intro.length) return;

    const timer = window.setTimeout(() => {
      setTypedLength((prev) => Math.min(intro.length, prev + 2));
    }, 24);
    return () => window.clearTimeout(timer);
  }, [bubbleVisible, config?.intro, config?.typingEnabled, typedLength, isOpen, reducedMotion]);

  // Start auto-dismiss countdown ONLY after typing completes
  useEffect(() => {
    const intro = config?.intro || '';
    if (!bubbleVisible || isOpen || !intro) return;
    if (typedLength < intro.length) return;

    const seconds = Math.min(30, Math.max(3, config?.autoDismissSeconds || 8));
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;
    const delayMs = (isSmall ? Math.min(seconds, 6) : seconds) * 1000;

    const timer = window.setTimeout(() => {
      setBubbleVisible(false);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [bubbleVisible, isOpen, typedLength, config?.intro, config?.autoDismissSeconds]);

  // Close panel on Escape and return focus to launcher button
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Pointer drag handlers for smooth mouse + touch dragging anywhere on screen
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startPointerX;
    const dy = e.clientY - state.startPointerY;
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

    if (!state.moved) {
      state.moved = true;
      setIsDragging(true);
    }
    const next = clampPosition(
      state.originX + dx,
      state.originY + dy,
      window.innerWidth,
      window.innerHeight
    );
    setPos(next);
  }, []);

  const finishDrag = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    state.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
    if (state.moved) {
      setIsDragging(false);
      setPos((latest) => {
        if (latest) {
          try {
            window.sessionStorage.setItem(SESSION_POS_KEY, JSON.stringify(latest));
          } catch {
            // Ignore storage errors
          }
        }
        return latest;
      });
    }
  }, []);

  if (!config || !config.enabled) {
    return null;
  }

  const introText = config.intro || '';
  const visibleIntro =
    isOpen || reducedMotion || !config.typingEnabled
      ? introText
      : introText.slice(0, typedLength);

  const selectedFaq: AssistantFAQItem | undefined = selectedFaqId
    ? config.faqs.find((f) => f.id === selectedFaqId)
    : undefined;

  const handleDismissBubble = (e: React.MouseEvent) => {
    e.stopPropagation();
    setBubbleVisible(false);
    try {
      window.sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleOpen = () => {
    // Ignore click immediately following a drag gesture
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setBubbleVisible(false);
        if (introText) setTypedLength(introText.length);
      }
      return next;
    });
  };

  const handleConsultationAction = (faq: AssistantFAQItem) => {
    const contextParts: string[] = [];
    if (config.productContext) {
      const skuPart = config.productContext.sku ? ` (${config.productContext.sku})` : '';
      contextParts.push(`Sản phẩm: ${config.productContext.name}${skuPart}`);
    }
    contextParts.push(`Quan tâm: ${faq.question}`);
    setIsOpen(false);
    openConsultationModal(contextParts.join(' · '));
  };

  const contextBadge = config.productContext
    ? config.productContext.name
    : config.scope === 'path' && config.resolvedPath !== '/'
      ? config.resolvedPath
      : isEnglish
        ? 'BM SOLAR Guide'
        : 'Hướng dẫn nhanh BM SOLAR';

  // Smart flip based on where user dragged the orb
  const isRightSide = pos !== null && pos.x > viewport.w / 2;
  const isTopHalf = pos !== null && pos.y < viewport.h * 0.46;

  const rootStyle: React.CSSProperties | undefined = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, bottom: 'auto', right: 'auto' }
    : undefined;

  return (
    <div
      className={`solar-assistant-root print:hidden${isRightSide ? ' is-right-side' : ''}${
        isTopHalf ? ' is-top-half' : ''
      }${isDragging ? ' is-dragging' : ''}`}
      style={rootStyle}
    >
      {/* Mobile Backdrop when panel is open */}
      {isOpen && (
        <div
          className="solar-assistant-backdrop sm:hidden"
          onClick={() => {
            setIsOpen(false);
            launcherRef.current?.focus();
          }}
          aria-hidden="true"
        />
      )}

      {/* FAQ Drawer (Desktop floating popover / Mobile native-style bottom sheet) */}
      {isOpen && (
        <section
          id="bmsolar-assistant-panel"
          role="dialog"
          aria-label={isEnglish ? 'BM SOLAR Assistant' : 'Trợ lý BM SOLAR'}
          className="solar-assistant-panel"
        >
          <div className="solar-assistant-sheet-bar sm:hidden" aria-hidden="true">
            <span />
          </div>

          <header className="solar-assistant-header">
            <div className="solar-assistant-brand">
              <span className="solar-assistant-avatar">
                <SolarAiOrbIcon size={28} animated={false} />
              </span>
              <div className="min-w-0">
                <h2>{isEnglish ? 'BM SOLAR Assistant' : 'Trợ lý BM SOLAR'}</h2>
                <p className="truncate">{contextBadge}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                launcherRef.current?.focus();
              }}
              aria-label={isEnglish ? 'Close assistant' : 'Đóng trợ lý'}
              className="solar-assistant-close"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="solar-assistant-body">
            {introText && !selectedFaq && (
              <div className="solar-assistant-intro-card">
                <p>{introText}</p>
              </div>
            )}

            {selectedFaq ? (
              <div className="solar-assistant-answer-view">
                <button
                  type="button"
                  onClick={() => setSelectedFaqId(null)}
                  className="solar-assistant-back-btn"
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>{isEnglish ? 'All questions' : 'Xem câu hỏi khác'}</span>
                </button>

                <div className="solar-assistant-q-bubble">
                  <HelpCircle size={15} aria-hidden="true" />
                  <span>{selectedFaq.question}</span>
                </div>

                <div className="solar-assistant-a-card">
                  {selectedFaq.answer.split('\n').map((line, idx) =>
                    line.trim() ? <p key={idx}>{line}</p> : <br key={idx} />
                  )}

                  {selectedFaq.action && (
                    <div className="solar-assistant-cta-wrap">
                      {selectedFaq.action.type === 'open_consultation' ? (
                        <button
                          type="button"
                          onClick={() => handleConsultationAction(selectedFaq)}
                          className="solar-assistant-cta-btn"
                        >
                          <span>{selectedFaq.action.label}</span>
                          <ArrowRight size={15} aria-hidden="true" />
                        </button>
                      ) : selectedFaq.action.url ? (
                        <Link
                          href={selectedFaq.action.url}
                          onClick={() => setIsOpen(false)}
                          className="solar-assistant-cta-btn"
                        >
                          <span>{selectedFaq.action.label}</span>
                          <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  )}
                </div>

                {config.faqs.length > 1 && (
                  <div className="solar-assistant-followups">
                    <span>{isEnglish ? 'Related questions' : 'Câu hỏi liên quan'}</span>
                    <div>
                      {config.faqs
                        .filter((f) => f.id !== selectedFaq.id)
                        .slice(0, 3)
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedFaqId(item.id)}
                          >
                            <span>{item.question}</span>
                            <ChevronRight size={14} aria-hidden="true" />
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="solar-assistant-faq-list" role="list">
                {config.faqs.map((faq) => (
                  <button
                    key={faq.id}
                    type="button"
                    role="listitem"
                    onClick={() => setSelectedFaqId(faq.id)}
                    className="solar-assistant-faq-item"
                  >
                    <MessageSquareText size={16} className="solar-assistant-faq-icon" aria-hidden="true" />
                    <span>{faq.question}</span>
                    <ChevronRight size={15} className="solar-assistant-faq-arrow" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Draggable Launcher Cluster */}
      <div className="solar-assistant-launcher-wrap">
        <button
          ref={launcherRef}
          type="button"
          onClick={handleToggleOpen}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          aria-expanded={isOpen}
          aria-controls="bmsolar-assistant-panel"
          aria-label={
            isEnglish
              ? 'Open BM SOLAR Assistant (drag to move)'
              : 'Mở Trợ lý BM SOLAR (kéo thả để di chuyển)'
          }
          title={isEnglish ? 'Click to open · Drag to move' : 'Bấm để mở · Kéo thả để di chuyển'}
          className={`solar-assistant-orb-btn${isOpen ? ' is-open' : ''}${isDragging ? ' is-dragging' : ''}`}
        >
          <span className="solar-assistant-orb-halo" aria-hidden="true" />
          <span className="solar-assistant-orb-core">
            {isOpen ? <X size={20} aria-hidden="true" /> : <SolarAiOrbIcon size={32} animated={!reducedMotion} />}
          </span>
          {!isOpen && config.faqs.length > 0 && (
            <span className="solar-assistant-badge" aria-hidden="true">
              {config.faqs.length}
            </span>
          )}
        </button>

        {bubbleVisible && !isOpen && !isDragging && introText && (
          <div className="solar-assistant-bubble" role="status" aria-live="polite">
            <span className="sr-only">{introText}</span>
            <button
              type="button"
              onClick={handleToggleOpen}
              className="solar-assistant-bubble-trigger"
            >
              <span aria-hidden="true">{visibleIntro}</span>
            </button>
            <button
              type="button"
              onClick={handleDismissBubble}
              aria-label={isEnglish ? 'Dismiss greeting' : 'Tắt lời giới thiệu'}
              className="solar-assistant-bubble-dismiss"
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
