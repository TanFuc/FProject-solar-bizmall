'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const REVEAL_SELECTORS = [
  '.solar-home > section',
  '.solar-page-section',
  '.solar-related-section',
  '.solar-contact-faq',
  '.solar-cms-journey',
  '.solar-suggestions-section',
  '.solar-audience-card',
  '.solar-listing-product',
  '.solar-project-tile',
  '.solar-news-list article',
  '.solar-process-grid article',
  '.solar-service-card',
  '.solar-brand-matrix-col',
  '.solar-contact-actions > a',
  '.solar-about-gallery > div',
  '.solar-category-strip a',
].join(', ');

export function SiteMotionOrchestrator() {
  const pathname = usePathname();
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);

  // Enforce scroll-to-top on every route change & browser Back/Forward navigation across all pages
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevRestoration = window.history.scrollRestoration;
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    const forceTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    const onPopState = () => {
      forceTop();
      window.requestAnimationFrame(forceTop);
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = prevRestoration;
      }
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    // Always jump to top of page synchronously before paint when changing routes (unless navigating to an explicit in-page hash)
    if (window.location.hash) return;
    const forceTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    forceTop();
    const rafId = window.requestAnimationFrame(forceTop);
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);

  // Scroll progress bar & Back-to-Top visibility (rAF throttled)
  useEffect(() => {
    let rafId = 0;

    const updateScroll = () => {
      rafId = 0;
      const scrollTop = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setProgress(Math.min(1, Math.max(0, scrollTop / maxScroll)));
      setShowTop(scrollTop > 460);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pathname]);

  // Progressive Scroll-Reveal across all public pages
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') return;

    const nodes = Array.from(document.querySelectorAll<HTMLElement>(REVEAL_SELECTORS));
    if (!nodes.length) return;

    const vh = window.innerHeight;
    const toObserve: HTMLElement[] = [];

    nodes.forEach((el, index) => {
      if (el.dataset.revealed === 'true') return;
      const rect = el.getBoundingClientRect();
      // Never hide elements already in or above the initial viewport
      if (rect.top < vh * 0.96) {
        el.dataset.revealed = 'true';
        return;
      }
      el.dataset.reveal = 'ready';
      el.style.setProperty('--solar-reveal-delay', `${(index % 4) * 55}ms`);
      toObserve.push(el);
    });

    if (!toObserve.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            target.dataset.revealed = 'true';
            observer.unobserve(target);
          }
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );

    toObserve.forEach((el) => observer.observe(el));

    // Safety net: ensure nothing stays hidden after rapid scroll/anchor jumps
    const fallbackTimer = window.setTimeout(() => {
      toObserve.forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight * 1.15) {
          el.dataset.revealed = 'true';
        }
      });
    }, 900);

    return () => {
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [pathname]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <div className="solar-scroll-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Lên đầu trang"
        className={`solar-back-to-top${showTop ? ' is-visible' : ''}`}
      >
        <ArrowUp size={18} aria-hidden="true" />
      </button>
    </>
  );
}
