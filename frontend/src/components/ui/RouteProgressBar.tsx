'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  useFullPageNavigationPending,
  finishNavigation,
  setupNavigationClickListener,
} from './navigationState';
import { useTranslation } from '@/lib/i18n';
export function RouteProgressBar() {
  const { isEnglish } = useTranslation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isPending = useFullPageNavigationPending();
  const [show, setShow] = useState(false);
  const isInitialMount = useRef(true);

  // Initialize global click capture for same-origin internal navigations
  useEffect(() => {
    const cleanup = setupNavigationClickListener();
    return cleanup;
  }, []);

  // When pathname or searchParams commit in Next.js, finish navigation state truthfully
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    finishNavigation();
  }, [pathname, searchParams]);

  useEffect(() => {
    if (!isPending) {
      setShow(false);
      return;
    }
    const timer = window.setTimeout(() => setShow(true), 160);
    return () => window.clearTimeout(timer);
  }, [isPending]);

  if (!isPending || !show) return null;
  return <div className="solar-route-progress" role="progressbar"
    aria-label={isEnglish ? 'Loading page' : 'Đang tải trang'} />;
}
