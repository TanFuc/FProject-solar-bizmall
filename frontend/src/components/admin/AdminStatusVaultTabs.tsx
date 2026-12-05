'use client';

import React from 'react';
import { Archive, CheckCircle2, EyeOff } from 'lucide-react';

export type AdminPublishVaultMode = 'published' | 'draft';

interface AdminStatusVaultTabsProps {
  mode: AdminPublishVaultMode;
  onChange: (next: AdminPublishVaultMode) => void;
  publishedCount: number;
  draftCount: number;
  publishedLabel?: string;
  draftLabel?: string;
  itemLabel?: string;
}

export function AdminStatusVaultTabs({
  mode,
  onChange,
  publishedCount,
  draftCount,
  publishedLabel = 'Đang hiển thị (Published)',
  draftLabel = 'Kho bản nháp (Draft)',
  itemLabel = 'mục',
}: AdminStatusVaultTabsProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2.5 rounded-2xl border border-slate-200 shadow-xs">
        <div
          role="tablist"
          aria-label="Phân khu xuất bản và bản nháp"
          className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'published'}
            onClick={() => onChange('published')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all ${
              mode === 'published'
                ? 'bg-white text-emerald-700 shadow-xs ring-1 ring-emerald-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{publishedLabel}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                mode === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {publishedCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'draft'}
            onClick={() => onChange('draft')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all ${
              mode === 'draft'
                ? 'bg-white text-amber-800 shadow-xs ring-1 ring-amber-300'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Archive className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{draftLabel}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                mode === 'draft'
                  ? 'bg-amber-100 text-amber-900'
                  : draftCount > 0
                    ? 'bg-amber-100/80 text-amber-800'
                    : 'bg-slate-200 text-slate-600'
              }`}
            >
              {draftCount}
            </span>
          </button>
        </div>

        <span className="text-[11px] font-medium text-slate-500 px-1">
          {mode === 'published'
            ? `Đang ưu tiên hiển thị ${publishedCount} ${itemLabel} công khai (bản nháp được cất riêng)`
            : `Đang xem ${draftCount} ${itemLabel} lưu riêng trong kho bản nháp`}
        </span>
      </div>

      {mode === 'draft' && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <EyeOff className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Khu lưu trữ Bản nháp (Draft):</strong> Các {itemLabel} ở đây đang bị ẩn khỏi website công khai và tách biệt hoàn toàn với danh sách chính. Bấm <strong>Bán / Xuất bản</strong> để đưa ra khu hiển thị chính.
          </span>
        </div>
      )}
    </div>
  );
}
