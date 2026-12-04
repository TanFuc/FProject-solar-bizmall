'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface PaginationProps {
  path: string;
  page: number;
  totalPages: number;
  params?: Record<string, string | undefined>;
  hash?: string;
}

export function Pagination({
  path,
  page,
  totalPages,
  params = {},
  hash,
}: PaginationProps) {
  const { isEnglish } = useTranslation();
  if (totalPages < 2) return null;

  const buildHref = (targetPage: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value && key !== 'page') {
        query.set(key, value);
      }
    }
    query.set('page', String(targetPage));
    return `${path}?${query.toString()}${hash ? `#${hash}` : ''}`;
  };

  const handleJump = () => {
    if (!hash || typeof document === 'undefined') return;
    const target = document.getElementById(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <nav className="solar-pagination" aria-label={isEnglish ? 'Pagination' : 'Phân trang'}>
      {page > 1 ? (
        <Link
          href={buildHref(page - 1)}
          scroll={!hash}
          onClick={handleJump}
          aria-label={isEnglish ? 'Previous page' : 'Trang trước'}
          className="solar-page-nav-btn"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span>{isEnglish ? 'Prev' : 'Trước'}</span>
        </Link>
      ) : (
        <span className="solar-page-nav-btn is-disabled" aria-disabled="true">
          <ChevronLeft size={16} aria-hidden="true" />
          <span>{isEnglish ? 'Prev' : 'Trước'}</span>
        </span>
      )}

      <div className="solar-page-numbers">
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => {
          const isCurrent = number === page;
          return (
            <Link
              key={number}
              href={buildHref(number)}
              scroll={!hash}
              onClick={handleJump}
              aria-current={isCurrent ? 'page' : undefined}
              aria-label={`${isEnglish ? 'Page' : 'Trang'} ${number}`}
              className={`solar-page-num tabular-nums${isCurrent ? ' is-current' : ''}`}
            >
              {number}
            </Link>
          );
        })}
      </div>

      {page < totalPages ? (
        <Link
          href={buildHref(page + 1)}
          scroll={!hash}
          onClick={handleJump}
          aria-label={isEnglish ? 'Next page' : 'Trang sau'}
          className="solar-page-nav-btn"
        >
          <span>{isEnglish ? 'Next' : 'Sau'}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        <span className="solar-page-nav-btn is-disabled" aria-disabled="true">
          <span>{isEnglish ? 'Next' : 'Sau'}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
