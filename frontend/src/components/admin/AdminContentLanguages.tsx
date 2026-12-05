'use client';

import { ReactNode, useState } from 'react';
import { RichContentEditor } from './RichContentEditor';
import { hasDocumentContent } from '@/lib/api/content-body';
import type { EnglishContent } from '@/types/bmsolar-api';

export type AdminEditLocale = 'vi' | 'en';

const labels: Record<keyof EnglishContent, string> = {
  title: 'Title (English)',
  summary: 'Summary (English)',
  body: 'Detailed Content (English)',
  subtitle: 'Subtitle (English)',
  benefitsText: 'Benefits (title | description, one per line)',
  equipmentText: 'Equipment (name | brand | warranty, one per line)',
  processText: 'Process (title | description, one step per line)',
  capacity: 'Capacity range (English)',
  savings: 'Monthly savings (English)',
  roi: 'Payback period (English)',
  warranty: 'Warranty (English)',
  origin: 'Origin (English)',
  revenue: 'Revenue (English)',
  markets: 'Markets (English)',
  dailyYield: 'Daily yield (English)',
  lifespan: 'Lifespan (English)',
  legalNote: 'Legal note (English)',
  certNote: 'Certification note (English)',
  badgeLabel: 'Badge label (English)',
  configDetails: 'Configuration details (one per line)',
};

export function AdminLocaleTabs({
  locale,
  onChange,
  hasVi = true,
  hasEn = false,
}: {
  locale: AdminEditLocale;
  onChange: (next: AdminEditLocale) => void;
  hasVi?: boolean;
  hasEn?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2">
      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70" role="tablist" aria-label="Chuyển giao diện ngôn ngữ nội dung">
        <button
          type="button"
          role="tab"
          aria-selected={locale === 'vi'}
          aria-pressed={locale === 'vi'}
          onClick={() => onChange('vi')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold transition-all ${
            locale === 'vi'
              ? 'bg-white text-brand-primary shadow-xs ring-1 ring-brand-primary/20'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${hasVi ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          <span>Tiếng Việt (VI)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={locale === 'en'}
          aria-pressed={locale === 'en'}
          onClick={() => onChange('en')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold transition-all ${
            locale === 'en'
              ? 'bg-white text-[#FF6B19] shadow-xs ring-1 ring-orange-300'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${hasEn ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          <span>English (EN)</span>
        </button>
      </div>
      <span className="text-[11px] text-slate-500">
        Ảnh, slug, giá dùng chung · Bỏ trống 1 ngôn ngữ sẽ tự hiển thị ngôn ngữ còn lại
      </span>
    </div>
  );
}

export function AdminContentLanguages({
  children,
  value,
  onChange,
  fields,
  hasVi = true,
  getToken,
}: {
  children: ReactNode;
  value?: EnglishContent | null;
  onChange: (value: EnglishContent) => void;
  fields: (keyof EnglishContent)[];
  allowEnglish?: boolean;
  hasVi?: boolean;
  getToken: () => Promise<string>;
}) {
  const [editLocale, setEditLocale] = useState<AdminEditLocale>('vi');
  const hasEn = Boolean(
    value &&
      Object.values(value).some((v) => typeof v === 'string' && v.trim().length > 0)
  );

  return (
    <div className="space-y-4">
      <AdminLocaleTabs locale={editLocale} onChange={setEditLocale} hasVi={hasVi} hasEn={hasEn} />

      <fieldset disabled={editLocale === 'en'} className={editLocale === 'en' ? 'hidden' : 'min-w-0 space-y-4'}>
        {children}
      </fieldset>

      {editLocale === 'en' && (
        <div lang="en" className="space-y-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 p-4">
          <p className="text-xs text-slate-600">
            <strong>English Edition:</strong> Shared fields (images, slug, SKU, pricing, category/brand) are reused automatically. Leave any English field blank to fall back to Vietnamese (and vice versa).
          </p>
          {fields.map((field) =>
            field === 'body' ? (
              <RichContentEditor
                key={field}
                label="Detailed Content (English — Word Editor)"
                value={value?.body}
                getToken={getToken}
                documentLayout
                onChange={(document) =>
                  onChange({ ...value, body: hasDocumentContent(document) ? JSON.stringify(document) : '' })
                }
              />
            ) : (
              <label key={field} className="block text-xs font-bold text-slate-700">
                {labels[field]}
                {field.endsWith('Text') || field === 'summary' || field === 'configDetails' ? (
                  <textarea
                    rows={field.endsWith('Text') || field === 'configDetails' ? 5 : 3}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    value={value?.[field] || ''}
                    onChange={(event) => onChange({ ...value, [field]: event.target.value })}
                  />
                ) : (
                  <input
                    type="text"
                    className="mt-1 w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    value={value?.[field] || ''}
                    onChange={(event) => onChange({ ...value, [field]: event.target.value })}
                  />
                )}
              </label>
            )
          )}
        </div>
      )}
    </div>
  );
}
