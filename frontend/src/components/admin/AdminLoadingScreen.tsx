import React from 'react';

export interface AdminLoadingScreenProps {
  /** Primary status heading shown below the BM SOLAR emblem */
  label?: string;
  /** Secondary helper line */
  sublabel?: string;
  /** Optional status hint chips (e.g. verifying session, loading workspace) */
  stageText?: string;
}

/**
 * Branded, SSR-first Loading Screen for the BM SOLAR Admin Portal.
 * Renders immediately from frame 0 without depending on I18nProvider or client hydration.
 * Uses GPU-only CSS animations defined in globals.css (.solar-loader-*).
 */
export function AdminLoadingScreen({
  label = 'Đang mở trang quản trị BM SOLAR…',
  sublabel = 'Đang xác thực phiên đăng nhập và đồng bộ không gian làm việc',
  stageText,
}: AdminLoadingScreenProps) {
  return (
    <div
      id="bm-admin-loading"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      className="fixed inset-0 z-[9999] flex min-h-screen w-full flex-col bg-[#F6F9FD] text-slate-900 select-none"
    >
      {/* Top Navy Brand Bar matching BM SOLAR Admin Header (#0B356E) */}
      <div className="flex h-12 w-full shrink-0 items-center justify-between bg-[#0B356E] px-5 text-white/90">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#FF6B0B]" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-wide text-white">
            BM SOLAR · Admin Portal
          </span>
        </div>
        <span className="text-[11px] font-medium text-blue-100 tabular-nums">
          {stageText || 'Đang khởi tạo…'}
        </span>
      </div>

      {/* Centered Loading Stage */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-10 text-center">
        <div className="relative flex h-36 w-36 items-center justify-center sm:h-40 sm:w-40 pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/BM_SOLAR_loading_icon.gif"
            alt="BM SOLAR"
            width={160}
            height={160}
            className="h-full w-full object-contain"
          />
        </div>

        <h1 className="mt-6 text-lg font-bold tracking-tight text-[#0D3264] sm:text-xl">
          {label}
        </h1>

        <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
          {sublabel}
        </p>

        {/* GPU-Accelerated Indeterminate Progress Bar */}
        <div
          className="solar-loader-track relative mt-5 h-[6px] w-60 overflow-hidden rounded-full bg-[#DCE5EF] sm:w-72"
          role="progressbar"
          aria-label="Tiến trình tải trang quản trị"
        >
          <div className="solar-loader-bar-primary" />
          <div className="solar-loader-bar-secondary" />
        </div>
      </div>
    </div>
  );
}

export interface AdminPanelSkeletonProps {
  /** Concise label describing which Admin panel is loading */
  label?: string;
}

/**
 * Lightweight inline loading skeleton used by next/dynamic lazy-loaded Admin modules
 * and tab content transitions so switching tabs feels immediate and structured.
 */
export function AdminPanelSkeleton({
  label = 'Đang tải phân hệ quản trị…',
}: AdminPanelSkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-2">
          <div className="h-5 w-48 animate-pulse rounded-md bg-slate-200/80" />
          <p className="text-xs font-medium text-slate-500">{label}</p>
        </div>
        <div className="h-9 w-28 animate-pulse rounded-lg bg-slate-100" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="h-20 animate-pulse rounded-xl bg-slate-100/90" />
        <div className="h-20 animate-pulse rounded-xl bg-slate-100/90" />
        <div className="h-20 animate-pulse rounded-xl bg-slate-100/90" />
      </div>

      <div className="mt-5 space-y-2.5">
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100/80" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100/70" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100/60" />
      </div>
    </div>
  );
}
