'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ArrowRight, ChevronRight, HelpCircle, MessageSquareText, X } from 'lucide-react';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { SolarAiOrbIcon } from './SolarAiOrbIcon';
import type { AssistantFAQItem, PublicAssistantConfig } from '@/types/assistant';

const SESSION_DISMISS_KEY = 'bmsolar_assistant_intro_dismissed';

function normalizeClientPath(raw: string): string {
  const clean = (raw || '/').split(/[?#]/)[0] || '/';
  if (clean.length > 1) return clean.replace(/\/+$/, '');
  return clean;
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

  const launcherRef = useRef<HTMLButtonElement>(null);
  const seenPathsRef = useRef<Set<string>>(new Set());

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
    // Never fetch on admin or api paths
    if (normalizedPath.startsWith('/admin') || normalizedPath.startsWith('/api')) {
      setConfig(null);
      setIsOpen(false);
      setBubbleVisible(false);
      return;
    }

    const controller = new AbortController();
    // Immediately clear stale page state on route change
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

        // Show intro bubble at most once per visited path and only if not dismissed in this session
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
        // Silent fail: hide widget and preserve website's standard support channels
        if (!controller.signal.aborted) {
          setConfig(null);
          setBubbleVisible(false);
        }
      }
    }

    load();
    return () => controller.abort();
  }, [normalizedPath, locale, reducedMotion]);

  // Typing animation for intro bubble (stops immediately if drawer opens or reduced motion is enabled)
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
    // On small screens, auto-dismiss slightly faster so it never feels intrusive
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

  return (
    <div className="solar-assistant-root print:hidden">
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
          {/* Mobile drag bar indicator */}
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
            {/* Full static intro banner inside drawer */}
            {introText && !selectedFaq && (
              <div className="solar-assistant-intro-card">
                <p>{introText}</p>
              </div>
            )}

            {/* Selected FAQ Answer View */}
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

                {/* Quick follow-up suggestions */}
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
              /* FAQ List View */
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

      {/* Launcher Cluster: Bespoke AI Orb Button + Non-intrusive Auto-Dismiss Intro Bubble */}
      <div className="solar-assistant-launcher-wrap">
        <button
          ref={launcherRef}
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={isOpen}
          aria-controls="bmsolar-assistant-panel"
          aria-label={isEnglish ? 'Open BM SOLAR Assistant' : 'Mở Trợ lý BM SOLAR'}
          className={`solar-assistant-orb-btn${isOpen ? ' is-open' : ''}`}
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

        {/* Separate Intro Speech Bubble (compact on mobile, dismissible cleanly) */}
        {bubbleVisible && !isOpen && introText && (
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
