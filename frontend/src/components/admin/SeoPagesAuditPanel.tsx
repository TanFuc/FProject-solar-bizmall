'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api/client';
import type { PageSeoAuditResult } from '@/app/api/admin/seo-audit/route';

interface CatalogPageItem {
  path: string;
  label: string;
  category: 'core' | 'turnkey' | 'branch' | 'solution' | 'product' | 'article' | 'project' | string;
  entityKind: string;
  entityId?: string;
  updatedAt?: string;
  hasEnglish: boolean;
}

interface IndexState {
  status: 'idle' | 'pending' | 'done' | 'error';
  at?: string;
  message?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  core: 'Trang chính',
  turnkey: 'Giá trọn gói',
  branch: 'Giới thiệu chi nhánh',
  solution: 'Giải pháp',
  product: 'Sản phẩm',
  article: 'Bài viết',
  project: 'Dự án',
};

const CATEGORY_COLORS: Record<string, string> = {
  core: 'bg-blue-50 text-[#0d4ea6] border-blue-200',
  turnkey: 'bg-orange-50 text-[#d94e07] border-orange-200',
  branch: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  solution: 'bg-teal-50 text-teal-700 border-teal-200',
  product: 'bg-sky-50 text-sky-700 border-sky-200',
  article: 'bg-purple-50 text-purple-700 border-purple-200',
  project: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function SeoPagesAuditPanel({
  getToken,
  onIndexed,
}: {
  getToken: () => Promise<string>;
  onIndexed?: () => void;
}) {
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  const [pages, setPages] = useState<CatalogPageItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  const [audits, setAudits] = useState<Record<string, PageSeoAuditResult>>({});
  const [auditingPaths, setAuditingPaths] = useState<Record<string, boolean>>({});
  const [indexStates, setIndexStates] = useState<Record<string, IndexState>>({});
  const [expandedPaths, setExpandedPaths] = useState<Record<string, boolean>>({});

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'good' | 'warn' | 'error' | 'unchecked'>('all');
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);

  const [bulkProgress, setBulkProgress] = useState<{
    mode: 'audit' | 'index';
    done: number;
    total: number;
  } | null>(null);
  const cancelBulkRef = useRef(false);
  const [notice, setNotice] = useState('');

  const loadCatalog = useCallback(async () => {
    setLoadingList(true);
    setListError('');
    try {
      const auth = await tokenRef.current();
      const res = await fetch(`${API_BASE_URL}/admin/seo/pages-catalog`, {
        headers: { Authorization: `Bearer ${auth}` },
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !Array.isArray(json?.data?.items)) {
        throw new Error(json?.error?.message || 'Không tải được danh sách các trang SEO.');
      }
      setPages(json.data.items as CatalogPageItem[]);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Lỗi tải danh sách trang.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const auditBatch = useCallback(async (paths: string[]) => {
    if (!paths.length) return;
    setAuditingPaths((prev) => {
      const next = { ...prev };
      paths.forEach((p) => {
        next[p] = true;
      });
      return next;
    });
    try {
      const auth = await tokenRef.current();
      const res = await fetch('/api/admin/seo-audit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth}`,
        },
        body: JSON.stringify({ paths }),
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json?.data)) {
        setAudits((prev) => {
          const next = { ...prev };
          for (const item of json.data as PageSeoAuditResult[]) {
            next[item.path] = item;
          }
          return next;
        });
      } else {
        setNotice(json?.error?.message || 'Không thể kiểm tra SEO lúc này.');
      }
    } catch {
      setNotice('Lỗi kết nối khi kiểm tra SEO.');
    } finally {
      setAuditingPaths((prev) => {
        const next = { ...prev };
        paths.forEach((p) => {
          delete next[p];
        });
        return next;
      });
    }
  }, []);

  const indexPaths = useCallback(
    async (paths: string[]) => {
      if (!paths.length) return;
      setIndexStates((prev) => {
        const next = { ...prev };
        paths.forEach((p) => {
          next[p] = { status: 'pending' };
        });
        return next;
      });
      try {
        const auth = await tokenRef.current();
        const res = await fetch(`${API_BASE_URL}/admin/seo/ping-search-engines`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth}`,
          },
          body: JSON.stringify({ canonicalPaths: paths }),
        });
        const json = await res.json();
        const now = new Date().toLocaleTimeString('vi-VN');
        if (res.ok) {
          setIndexStates((prev) => {
            const next = { ...prev };
            paths.forEach((p) => {
              next[p] = { status: 'done', at: now, message: 'Đã gửi tín hiệu Index' };
            });
            return next;
          });
          setNotice(`Đã gửi yêu cầu Index cho ${paths.length} trang lên Google / Search Engines.`);
          onIndexed?.();
        } else {
          setIndexStates((prev) => {
            const next = { ...prev };
            paths.forEach((p) => {
              next[p] = { status: 'error', message: json?.error?.message || 'Lỗi gửi Index' };
            });
            return next;
          });
        }
      } catch {
        setIndexStates((prev) => {
          const next = { ...prev };
          paths.forEach((p) => {
            next[p] = { status: 'error', message: 'Lỗi mạng' };
          });
          return next;
        });
      }
    },
    [onIndexed]
  );

  const runBulkAudit = async (targetPaths: string[]) => {
    if (!targetPaths.length || bulkProgress) return;
    cancelBulkRef.current = false;
    setNotice('');
    setBulkProgress({ mode: 'audit', done: 0, total: targetPaths.length });
    const chunkSize = 5;
    let done = 0;
    for (let i = 0; i < targetPaths.length; i += chunkSize) {
      if (cancelBulkRef.current) break;
      const chunk = targetPaths.slice(i, i + chunkSize);
      await auditBatch(chunk);
      done += chunk.length;
      setBulkProgress({ mode: 'audit', done, total: targetPaths.length });
    }
    setBulkProgress(null);
    setNotice(
      cancelBulkRef.current
        ? `Đã dừng quét SEO (hoàn tất ${done}/${targetPaths.length} trang).`
        : `Đã hoàn tất kiểm tra SEO trực tiếp cho ${done} trang.`
    );
  };

  const runBulkIndex = async (targetPaths: string[]) => {
    if (!targetPaths.length || bulkProgress) return;
    cancelBulkRef.current = false;
    setNotice('');
    setBulkProgress({ mode: 'index', done: 0, total: targetPaths.length });
    const chunkSize = 8;
    let done = 0;
    for (let i = 0; i < targetPaths.length; i += chunkSize) {
      if (cancelBulkRef.current) break;
      const chunk = targetPaths.slice(i, i + chunkSize);
      await indexPaths(chunk);
      done += chunk.length;
      setBulkProgress({ mode: 'index', done, total: targetPaths.length });
    }
    setBulkProgress(null);
  };

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pages.filter((item) => {
      const matchSearch =
        !q ||
        item.path.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        (audits[item.path]?.title || '').toLowerCase().includes(q);
      const matchCat = categoryFilter === 'all' || item.category === categoryFilter;
      const audit = audits[item.path];
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'unchecked' && !audit) ||
        (audit && audit.grade === statusFilter);
      return matchSearch && matchCat && matchStatus;
    });
  }, [pages, search, categoryFilter, statusFilter, audits]);

  const stats = useMemo(() => {
    let checked = 0;
    let good = 0;
    let warn = 0;
    let error = 0;
    let indexed = 0;
    for (const p of pages) {
      const a = audits[p.path];
      if (a) {
        checked++;
        if (a.grade === 'good') good++;
        else if (a.grade === 'warn') warn++;
        else error++;
      }
      if (indexStates[p.path]?.status === 'done') indexed++;
    }
    return { total: pages.length, checked, good, warn, error, indexed };
  }, [pages, audits, indexStates]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of pages) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [pages]);

  const allVisibleSelected =
    filteredPages.length > 0 && filteredPages.every((p) => selectedPaths.includes(p.path));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredPages.map((p) => p.path));
      setSelectedPaths((prev) => prev.filter((p) => !visibleSet.has(p)));
    } else {
      setSelectedPaths((prev) => [...new Set([...prev, ...filteredPages.map((p) => p.path)])]);
    }
  };

  return (
    <section className="media-panel mb-6 space-y-4">
      {/* Header & Global Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#0d4ea6]" />
            <h2 className="!m-0">Kiểm Tra Tình Trạng SEO &amp; Index Toàn Bộ Trang Website</h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Quét trực tiếp HTML thực tế của từng trang (HTTP 200, Title, Meta Description, Canonical, OG Image, H1, JSON-LD, Hreflang VI/EN, Robots) và gửi yêu cầu Index tức thì lên Google / IndexNow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loadingList || Boolean(bulkProgress)}
            onClick={() => void loadCatalog()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span>Tải lại ({pages.length})</span>
          </button>
          <button
            type="button"
            disabled={loadingList || Boolean(bulkProgress) || pages.length === 0}
            onClick={() => void runBulkAudit(filteredPages.map((p) => p.path))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d4ea6] hover:bg-[#0a3c82] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Check SEO tất cả ({filteredPages.length})</span>
          </button>
          <button
            type="button"
            disabled={loadingList || Boolean(bulkProgress) || pages.length === 0}
            onClick={() => void runBulkIndex(filteredPages.map((p) => p.path))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff6b19] hover:bg-[#e5590c] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Index tất cả ({filteredPages.length})</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-[11px] font-semibold text-slate-500">Tổng số trang</p>
          <p className="mt-1 text-lg font-black text-[#0d2e63] tabular-nums">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-[11px] font-semibold text-slate-500">Đã quét SEO</p>
          <p className="mt-1 text-lg font-black text-slate-800 tabular-nums">
            {stats.checked}/{stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <p className="text-[11px] font-semibold text-emerald-700">Chuẩn SEO (≥85)</p>
          <p className="mt-1 text-lg font-black text-emerald-800 tabular-nums">{stats.good}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
          <p className="text-[11px] font-semibold text-amber-700">Cần tối ưu (60–84)</p>
          <p className="mt-1 text-lg font-black text-amber-800 tabular-nums">{stats.warn}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
          <p className="text-[11px] font-semibold text-rose-700">Lỗi SEO (&lt;60)</p>
          <p className="mt-1 text-lg font-black text-rose-800 tabular-nums">{stats.error}</p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
          <p className="text-[11px] font-semibold text-[#0d4ea6]">Đã gửi Index</p>
          <p className="mt-1 text-lg font-black text-[#0d4ea6] tabular-nums">{stats.indexed}</p>
        </div>
      </div>

      {/* Live Bulk Progress Bar */}
      {bulkProgress && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#0d2e63]">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#0d4ea6]" />
              {bulkProgress.mode === 'audit'
                ? `Đang quét SEO trực tiếp: ${bulkProgress.done} / ${bulkProgress.total} trang…`
                : `Đang gửi tín hiệu Index: ${bulkProgress.done} / ${bulkProgress.total} trang…`}
            </span>
            <button
              type="button"
              onClick={() => {
                cancelBulkRef.current = true;
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
            >
              Dừng lại
            </button>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-[#0d4ea6] transition-all duration-200"
              style={{ width: `${Math.round((bulkProgress.done / Math.max(1, bulkProgress.total)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {listError && <p role="alert" className="media-error">{listError}</p>}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
          {notice}
        </p>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo đường dẫn (/san-pham/...) hoặc tiêu đề trang..."
            className="w-full h-9 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#0d4ea6]/30"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
        >
          <option value="all">Tất cả nhóm trang ({pages.length})</option>
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label} ({categoryCounts[key] || 0})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
        >
          <option value="all">Mọi trạng thái SEO</option>
          <option value="good">Chuẩn SEO (≥85)</option>
          <option value="warn">Cần tối ưu (60–84)</option>
          <option value="error">Lỗi SEO (&lt;60)</option>
          <option value="unchecked">Chưa quét</option>
        </select>
      </div>

      {/* Selected Bulk Actions Bar */}
      {selectedPaths.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50/70 px-3.5 py-2 text-xs">
          <span className="font-bold text-[#0d2e63]">
            Đã chọn <strong>{selectedPaths.length}</strong> trang
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={Boolean(bulkProgress)}
              onClick={() => void runBulkAudit(selectedPaths)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0d4ea6] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0a3c82]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Check SEO đã chọn</span>
            </button>
            <button
              type="button"
              disabled={Boolean(bulkProgress)}
              onClick={() => void runBulkIndex(selectedPaths)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#ff6b19] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e5590c]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Index đã chọn</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedPaths([])}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Pages Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="w-9 px-3 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả trang đang hiển thị"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAllVisible}
                  className="w-4 h-4 accent-[#0d4ea6]"
                />
              </th>
              <th className="px-3 py-2.5">Trang &amp; Đường dẫn</th>
              <th className="px-3 py-2.5">Nhóm</th>
              <th className="px-3 py-2.5">Tình trạng SEO</th>
              <th className="px-3 py-2.5">Trạng thái Index</th>
              <th className="px-3 py-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loadingList ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Đang tải toàn bộ danh sách trang website…
                </td>
              </tr>
            ) : filteredPages.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Không có trang nào khớp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredPages.map((item) => {
                const audit = audits[item.path];
                const isAuditing = Boolean(auditingPaths[item.path]);
                const idxState = indexStates[item.path];
                const isExpanded = Boolean(expandedPaths[item.path]);
                const isSelected = selectedPaths.includes(item.path);

                return (
                  <React.Fragment key={item.path}>
                    <tr
                      className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                        isExpanded ? 'bg-blue-50/30' : ''
                      }`}
                      onClick={(e) => {
                        const target = e.target;
                        if (
                          target instanceof HTMLElement &&
                          target.closest('button, a, input, select, label')
                        ) {
                          return;
                        }
                        setExpandedPaths((prev) => ({ ...prev, [item.path]: !prev[item.path] }));
                        if (!audit && !isAuditing) {
                          void auditBatch([item.path]);
                        }
                      }}
                    >
                      <td className="px-3 py-2.5 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Chọn trang ${item.path}`}
                          checked={isSelected}
                          onChange={(e) =>
                            setSelectedPaths((prev) =>
                              e.target.checked
                                ? [...new Set([...prev, item.path])]
                                : prev.filter((p) => p !== item.path)
                            )
                          }
                          className="w-4 h-4 accent-[#0d4ea6]"
                        />
                      </td>

                      <td className="px-3 py-2.5 align-middle min-w-[240px]">
                        <div className="flex items-start gap-1.5">
                          <button
                            type="button"
                            aria-label="Mở chi tiết SEO"
                            onClick={() =>
                              setExpandedPaths((prev) => ({ ...prev, [item.path]: !prev[item.path] }))
                            }
                            className="mt-0.5 text-slate-400 hover:text-slate-700"
                          >
                            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          </button>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 line-clamp-1">{item.label}</p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <code className="text-[11px] font-mono text-[#0d4ea6]">{item.path}</code>
                              {item.hasEnglish && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-bold text-slate-600">
                                  VI + EN
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            CATEGORY_COLORS[item.category] || 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {CATEGORY_LABELS[item.category] || item.category}
                        </span>
                      </td>

                      <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                        {isAuditing ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0d4ea6]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Đang kiểm tra…</span>
                          </span>
                        ) : audit ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                              audit.grade === 'good'
                                ? 'bg-emerald-100 text-emerald-800'
                                : audit.grade === 'warn'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {audit.grade === 'good' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : audit.grade === 'warn' ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {audit.score}/100 ·{' '}
                              {audit.grade === 'good'
                                ? 'Chuẩn SEO'
                                : audit.grade === 'warn'
                                  ? 'Cần tối ưu'
                                  : 'Lỗi SEO'}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                            Chưa quét
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                        {idxState?.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#ff6b19]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Đang gửi…</span>
                          </span>
                        ) : idxState?.status === 'done' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-[#0d4ea6]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Đã gửi ({idxState.at})</span>
                          </span>
                        ) : idxState?.status === 'error' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Lỗi gửi</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">Trong sitemap.xml</span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isAuditing}
                            onClick={() => {
                              setExpandedPaths((prev) => ({ ...prev, [item.path]: true }));
                              void auditBatch([item.path]);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#0d4ea6]/30 bg-blue-50/60 px-2.5 py-1 text-[11px] font-bold text-[#0d4ea6] hover:bg-blue-100 disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Check SEO</span>
                          </button>
                          <button
                            type="button"
                            disabled={idxState?.status === 'pending'}
                            onClick={() => void indexPaths([item.path])}
                            className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50/70 px-2.5 py-1 text-[11px] font-bold text-[#d94e07] hover:bg-orange-100 disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Index</span>
                          </button>
                          <a
                            href={item.path}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-[#0d4ea6] hover:text-[#0d4ea6]"
                            title={`Mở trang ${item.path}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>

                    {/* Expandable 10-Point Detailed SEO Diagnostic Panel */}
                    {isExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={6} className="px-5 py-4">
                          {isAuditing && !audit ? (
                            <div className="flex items-center gap-2 text-xs font-semibold text-[#0d4ea6]">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Đang phân tích HTML &amp; thẻ SEO trực tiếp cho {item.path}…</span>
                            </div>
                          ) : audit ? (
                            <div className="space-y-3">
                              {/* Extracted Preview Card (Google SERP snippet) */}
                              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Xem trước hiển thị Google Search ({audit.httpStatus} · {audit.loadMs} ms)
                                </p>
                                <p className="mt-1 text-sm font-bold text-[#1a0dab] line-clamp-1">
                                  {audit.title || '(Thiếu thẻ <title>)'}
                                </p>
                                <p className="text-[11px] font-mono text-emerald-700 truncate">
                                  {audit.canonical || item.path}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                                  {audit.description || '(Thiếu thẻ meta description)'}
                                </p>
                              </div>

                              {/* 10 SEO Criteria Grid */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {audit.checks.map((chk) => (
                                  <div
                                    key={chk.key}
                                    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                                      chk.passed
                                        ? 'border-emerald-200/80 bg-emerald-50/40'
                                        : 'border-rose-200/80 bg-rose-50/50'
                                    }`}
                                  >
                                    {chk.passed ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    ) : (
                                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-slate-800">{chk.label}</span>
                                        <span className="text-[10px] font-extrabold text-slate-500 tabular-nums">
                                          {chk.passed ? `+${chk.weight}` : `0/${chk.weight}`}
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-slate-600 break-all mt-0.5">{chk.detail}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Bấm <strong>Check SEO</strong> để quét chi tiết 10 tiêu chí SEO của trang này.
                            </p>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
