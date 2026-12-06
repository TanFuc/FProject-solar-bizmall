'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api/client';
import type { PageSeoAuditResult } from '@/app/api/admin/seo-audit/route';

interface QuickSeoActionsProps {
  path: string;
  getToken: () => Promise<string>;
}

/**
 * Compact per-item Check SEO + Index action bar for Products, Articles, Projects,
 * Solutions, and Branch About cards inside Admin lists.
 */
export function QuickSeoActions({ path, getToken }: QuickSeoActionsProps) {
  const [auditing, setAuditing] = useState(false);
  const [audit, setAudit] = useState<PageSeoAuditResult | null>(null);
  const [indexing, setIndexing] = useState(false);
  const [indexedOk, setIndexedOk] = useState<boolean | null>(null);

  const handleCheckSeo = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (auditing) return;
    setAuditing(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/admin/seo-audit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ path }),
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json?.data) && json.data[0]) {
        setAudit(json.data[0] as PageSeoAuditResult);
      }
    } finally {
      setAuditing(false);
    }
  };

  const handleIndex = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (indexing) return;
    setIndexing(true);
    setIndexedOk(null);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/admin/seo/ping-search-engines`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ canonicalPath: path }),
      });
      setIndexedOk(res.ok);
    } catch {
      setIndexedOk(false);
    } finally {
      setIndexing(false);
    }
  };

  const failedSummary = audit
    ? audit.checks
        .filter((c) => !c.passed)
        .map((c) => `${c.label}: ${c.detail}`)
        .join(' | ')
    : '';

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 pt-2 mt-2 border-t border-slate-100"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        disabled={auditing}
        onClick={handleCheckSeo}
        title={
          audit
            ? `Điểm SEO: ${audit.score}/100${failedSummary ? ` — Cần lưu ý: ${failedSummary}` : ' — Đạt chuẩn SEO'}`
            : `Kiểm tra trực tiếp SEO cho ${path}`
        }
        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
          audit
            ? audit.grade === 'good'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : audit.grade === 'warn'
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
            : 'border-blue-200 bg-blue-50/70 text-[#0d4ea6] hover:bg-blue-100'
        }`}
      >
        {auditing ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : audit ? (
          audit.grade === 'good' ? (
            <CheckCircle2 className="w-3 h-3" />
          ) : audit.grade === 'warn' ? (
            <AlertTriangle className="w-3 h-3" />
          ) : (
            <XCircle className="w-3 h-3" />
          )
        ) : (
          <ShieldCheck className="w-3 h-3" />
        )}
        <span>{auditing ? 'Đang quét…' : audit ? `SEO ${audit.score}/100` : 'Check SEO'}</span>
      </button>

      <button
        type="button"
        disabled={indexing}
        onClick={handleIndex}
        title={`Gửi yêu cầu Index Google / IndexNow cho ${path}`}
        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
          indexedOk === true
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : indexedOk === false
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-orange-200 bg-orange-50/70 text-[#d94e07] hover:bg-orange-100'
        }`}
      >
        {indexing ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : indexedOk === true ? (
          <CheckCircle2 className="w-3 h-3" />
        ) : (
          <Send className="w-3 h-3" />
        )}
        <span>
          {indexing ? 'Đang gửi…' : indexedOk === true ? 'Đã gửi Index' : indexedOk === false ? 'Thử lại Index' : 'Index'}
        </span>
      </button>
    </div>
  );
}
