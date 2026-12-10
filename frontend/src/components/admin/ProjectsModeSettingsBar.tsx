'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Layers, RefreshCw, Save } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api/client';
import { isExternalHref } from '@/lib/utils/routes';

interface NavItemDTO {
  id: string;
  label: string;
  description?: string;
  href: string;
  imageUrl?: string;
  priceText?: string;
  quoteVnd?: number | null;
  parentId?: string | null;
  sortOrder: number;
  visibility?: string;
}

interface Props {
  getToken: () => Promise<string | null>;
  onChanged?: (message: string) => void;
}

/**
 * Top-level mode switch inside Admin -> Projects tab:
 * lets operators choose whether `/du-an` & the Header "Dự án" menu
 * displays internal projects on this website OR jumps directly to another website URL.
 */
export function ProjectsModeSettingsBar({ getToken, onChanged }: Props) {
  const [navItem, setNavItem] = useState<NavItemDTO | null>(null);
  const [mode, setMode] = useState<'internal' | 'external'>('internal');
  const [externalUrl, setExternalUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const token = await getToken();
        if (!token || !active) return;
        const res = await fetch(`${API_BASE_URL}/admin/navigation/items`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        const items: NavItemDTO[] = Array.isArray(json?.data) ? json.data : [];
        const projNav =
          items.find((it) => !it.parentId && /dự\s*án|projects?/i.test(it.label || '')) ||
          items.find((it) => it.href === '/du-an');
        if (active && projNav) {
          setNavItem(projNav);
          if (isExternalHref(projNav.href)) {
            setMode('external');
            setExternalUrl(projNav.href);
          } else {
            setMode('internal');
            setExternalUrl('');
          }
        }
      } catch {
        // non-blocking
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [getToken]);

  const handleSave = async () => {
    if (!navItem) return;
    const trimmed = externalUrl.trim();
    if (mode === 'external' && !isExternalHref(trimmed)) {
      setFeedback({
        tone: 'err',
        text: 'URL website ngoài phải bắt đầu bằng https:// hoặc http://',
      });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Phiên đăng nhập đã hết hạn');
      const targetHref = mode === 'external' ? trimmed : '/du-an';
      const res = await fetch(`${API_BASE_URL}/admin/navigation/items/${navItem.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          label: navItem.label,
          description: navItem.description || '',
          href: targetHref,
          imageUrl: navItem.imageUrl || '',
          priceText: navItem.priceText || '',
          quoteVnd: navItem.quoteVnd ?? null,
          parentId: navItem.parentId || null,
          sortOrder: navItem.sortOrder,
          visibility: 'all',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      setNavItem({ ...navItem, href: targetHref, visibility: 'all' });
      const msg =
        mode === 'external'
          ? `✅ Đã cấu hình mục Dự án nhảy thẳng sang ${targetHref}`
          : '✅ Đã bật hiển thị trang Dự án nội bộ (/du-an) trên website hiện tại';
      setFeedback({ tone: 'ok', text: msg });
      onChanged?.(msg);
    } catch (err: any) {
      setFeedback({ tone: 'err', text: err?.message || 'Không thể lưu cấu hình Dự án' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !navItem) return null;

  const currentExternal = isExternalHref(navItem.href);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#0d4ea6] shrink-0">
            <Globe className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Chế độ hiển thị mục Dự án (Trang /du-an &amp; Menu Header)
            </h3>
            <p className="text-[11px] text-slate-500">
              Chọn lấy danh sách dự án ngay trên website này (mỗi dự án có thể viết bài hoặc gắn link riêng) hoặc nhảy toàn bộ mục Dự án sang website khác.
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 self-start sm:self-center rounded-full px-2.5 py-1 text-[11px] font-bold border ${
            currentExternal
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
          }`}
        >
          {currentExternal ? (
            <>
              <ExternalLink className="w-3 h-3" />
              Đang nhảy website khác
            </>
          ) : (
            <>
              <Layers className="w-3 h-3" />
              Đang hiển thị trên website hiện tại (/du-an)
            </>
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <label
          className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
            mode === 'internal'
              ? 'border-[#0d4ea6] bg-blue-50/50'
              : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
          }`}
        >
          <input
            type="radio"
            name="projects-section-mode"
            checked={mode === 'internal'}
            onChange={() => {
              setMode('internal');
              setFeedback(null);
            }}
            className="mt-0.5 h-4 w-4 accent-[#0d4ea6]"
          />
          <span className="text-xs">
            <strong className="block text-slate-900">Hiển thị tại website hiện tại (/du-an)</strong>
            <span className="text-slate-600">
              Mở trang danh sách dự án bên dưới; từng dự án có thể viết bài chi tiết hoặc cài đặt URL chuyển hướng riêng.
            </span>
          </span>
        </label>

        <label
          className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
            mode === 'external'
              ? 'border-[#ff6b19] bg-orange-50/50'
              : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
          }`}
        >
          <input
            type="radio"
            name="projects-section-mode"
            checked={mode === 'external'}
            onChange={() => {
              setMode('external');
              setFeedback(null);
            }}
            className="mt-0.5 h-4 w-4 accent-[#ff6b19]"
          />
          <span className="text-xs">
            <strong className="block text-slate-900">Nhảy toàn bộ mục Dự án sang website khác</strong>
            <span className="text-slate-600">
              Khi khách bấm Dự án trên Header hoặc vào /du-an sẽ chuyển hướng thẳng tới URL bạn nhập.
            </span>
          </span>
        </label>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        {mode === 'external' && (
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="https://bizmallgroup.com/du-an"
            className="flex-1 h-9 px-3 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#ff6b19]"
          />
        )}
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#0d4ea6] hover:bg-[#093c82] text-white text-xs font-bold transition-colors disabled:opacity-60 shrink-0"
        >
          {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Đang lưu…' : 'Lưu chế độ Dự án'}</span>
        </button>
      </div>

      {feedback && (
        <p className={`text-xs font-semibold ${feedback.tone === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>
          {feedback.text}
        </p>
      )}
    </div>
  );
}
