'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { SolarAiOrbIcon } from '@/components/layout/SolarAiOrbIcon';
import { AdminDataToolbar } from './AdminDataToolbar';
import type {
  AdminAssistantConfig,
  AssistantActionType,
  AssistantFAQItem,
  AssistantPayload,
  AssistantTargetKind,
} from '@/types/assistant';

interface Props {
  getToken: () => Promise<string | null>;
}

interface AdminProductOption {
  id: string;
  name: string;
  sku: string;
  slug: string;
  status: string;
}

const PRESET_PATHS = [
  { path: '/', label: 'Trang chủ (/)' },
  { path: '/gia-lap-tron-goi', label: 'Giá lắp trọn gói (/gia-lap-tron-goi)' },
  { path: '/gia-lap-tron-goi/ho-gia-dinh', label: 'Gói Hộ gia đình' },
  { path: '/gia-lap-tron-goi/doanh-nghiep', label: 'Gói Doanh nghiệp' },
  { path: '/gia-lap-tron-goi/nha-xuong', label: 'Gói Nhà xưởng' },
  { path: '/san-pham', label: 'Thiết bị (/san-pham)' },
  { path: '/dia-diem', label: 'Hệ thống chi nhánh (/dia-diem)' },
  { path: '/gioi-thieu', label: 'Giới thiệu (/gioi-thieu)' },
  { path: '/tin-tuc', label: 'Tin tức sự kiện (/tin-tuc)' },
  { path: '/lien-he', label: 'Liên hệ (/lien-he)' },
];

const EMPTY_PAYLOAD: AssistantPayload = {
  enabled: true,
  intro: '',
  typingEnabled: true,
  autoDismissSeconds: 8,
  faqs: [
    {
      id: 'faq-1',
      question: '',
      answer: '',
      action: null,
    },
  ],
};

function previewNormalizedPath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '/';
  try {
    const parsed = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? new URL(trimmed)
      : new URL(trimmed.startsWith('/') ? trimmed : `/${trimmed}`, 'https://bmsolar.vn');
    let p = parsed.pathname.replace(/\/+/g, '/');
    if (p.length > 1) p = p.replace(/\/+$/, '');
    return p || '/';
  } catch {
    return trimmed;
  }
}

export function AssistantConfigManager({ getToken }: Props) {
  const [configs, setConfigs] = useState<AdminAssistantConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedConfigIds, setSelectedConfigIds] = useState<string[]>([]);
  const requireToken = useCallback(async () => (await getToken()) || '', [getToken]);

  // Editor state
  const [selectedId, setSelectedId] = useState<string | 'new' | null>(null);
  const [locale, setLocale] = useState<'vi-VN' | 'en-US'>('vi-VN');
  const [targetKind, setTargetKind] = useState<AssistantTargetKind>('path');
  const [targetKey, setTargetKey] = useState('/');
  const [draft, setDraft] = useState<AssistantPayload>(EMPTY_PAYLOAD);
  const [revision, setRevision] = useState(1);
  const [currentConfig, setCurrentConfig] = useState<AdminAssistantConfig | null>(null);

  // Product picker for targetKind === 'product'
  const [productQuery, setProductQuery] = useState('');
  const [productOptions, setProductOptions] = useState<AdminProductOption[]>([]);

  // Feedback & Conflict state
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string; existingId?: string } | null>(null);
  const [conflictLatest, setConflictLatest] = useState<AdminAssistantConfig | null>(null);

  // Live Preview controls
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewFaqId, setPreviewFaqId] = useState<string | null>(null);

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const token = await getToken();
      return fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init?.headers ?? {}),
        },
        cache: 'no-store',
      });
    },
    [getToken]
  );

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (kindFilter) params.set('targetKind', kindFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await authFetch(`/api/v1/admin/assistant-configs?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setConfigs(Array.isArray(json.data) ? json.data : []);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch, search, kindFilter, statusFilter]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  // Search products when picking a specific product target
  useEffect(() => {
    if (selectedId !== 'new' || targetKind !== 'product') return;
    const timer = window.setTimeout(async () => {
      try {
        const q = new URLSearchParams({ pageSize: '15' });
        if (productQuery.trim()) q.set('search', productQuery.trim());
        const res = await authFetch(`/api/v1/admin/products?${q.toString()}`);
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json.data) ? json.data : [];
          setProductOptions(
            list.map((p: Record<string, unknown>) => ({
              id: String(p.id || ''),
              name: String(p.name || ''),
              sku: String(p.sku || ''),
              slug: String(p.slug || ''),
              status: String(p.status || ''),
            }))
          );
        }
      } catch {
        // Ignore transient search errors
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [authFetch, selectedId, targetKind, productQuery]);

  const openConfig = useCallback(
    async (id: string) => {
      setNotice(null);
      setConflictLatest(null);
      setPreviewFaqId(null);
      const res = await authFetch(`/api/v1/admin/assistant-configs/${id}`);
      if (!res.ok) {
        setNotice({ type: 'err', text: 'Không thể tải cấu hình đã chọn.' });
        return;
      }
      const json = await res.json();
      const cfg = json.data as AdminAssistantConfig;
      setSelectedId(cfg.id);
      setCurrentConfig(cfg);
      setLocale(cfg.locale);
      setTargetKind(cfg.targetKind);
      setTargetKey(cfg.targetKey);
      setDraft({
        enabled: cfg.draft.enabled,
        intro: cfg.draft.intro || '',
        typingEnabled: cfg.draft.typingEnabled,
        autoDismissSeconds: cfg.draft.autoDismissSeconds || 8,
        faqs: cfg.draft.faqs?.length ? cfg.draft.faqs : [],
      });
      setRevision(cfg.revision);
    },
    [authFetch]
  );

  const startNew = () => {
    setSelectedId('new');
    setCurrentConfig(null);
    setLocale('vi-VN');
    setTargetKind('path');
    setTargetKey('/lien-he');
    setDraft({
      ...EMPTY_PAYLOAD,
      faqs: [{ id: `faq-${Date.now()}`, question: '', answer: '', action: null }],
    });
    setRevision(1);
    setNotice(null);
    setConflictLatest(null);
    setPreviewFaqId(null);
  };

  const handleSaveDraft = async (): Promise<AdminAssistantConfig | null> => {
    setBusy(true);
    setNotice(null);
    setConflictLatest(null);
    try {
      const cleanKey =
        targetKind === 'site' || targetKind === 'product_detail' ? '' : targetKey.trim();

      if (selectedId === 'new') {
        const res = await authFetch('/api/v1/admin/assistant-configs', {
          method: 'POST',
          body: JSON.stringify({
            locale,
            targetKind,
            targetKey: cleanKey,
            draft,
          }),
        });
        const json = await res.json();
        if (res.status === 409 && json?.error?.existingId) {
          setNotice({
            type: 'err',
            text: json.error.message || 'Đã tồn tại cấu hình cho đích này.',
            existingId: json.error.existingId,
          });
          return null;
        }
        if (!res.ok) {
          setNotice({ type: 'err', text: json?.error?.message || 'Không thể tạo cấu hình.' });
          return null;
        }
        const created = json.data as AdminAssistantConfig;
        setSelectedId(created.id);
        setCurrentConfig(created);
        setRevision(created.revision);
        setNotice({ type: 'ok', text: 'Đã tạo bản nháp mới thành công.' });
        loadList();
        return created;
      }

      if (!selectedId) return null;
      const res = await authFetch(`/api/v1/admin/assistant-configs/${selectedId}`, {
        method: 'PUT',
        body: JSON.stringify({ revision, draft }),
      });
      const json = await res.json();
      if (res.status === 409 && json?.error?.latest) {
        setConflictLatest(json.error.latest as AdminAssistantConfig);
        setNotice({
          type: 'err',
          text: 'Xung đột phiên bản: cấu hình vừa được cập nhật ở phiên khác. Nội dung bạn đang nhập vẫn được giữ nguyên.',
        });
        return null;
      }
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể lưu bản nháp.' });
        return null;
      }
      const updated = json.data as AdminAssistantConfig;
      setCurrentConfig(updated);
      setRevision(updated.revision);
      setNotice({ type: 'ok', text: 'Đã lưu bản nháp.' });
      loadList();
      return updated;
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    const saved = await handleSaveDraft();
    if (!saved) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/v1/admin/assistant-configs/${saved.id}/publish`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Chưa đủ điều kiện xuất bản.' });
        return;
      }
      const pub = json.data as AdminAssistantConfig;
      setCurrentConfig(pub);
      setRevision(pub.revision);
      setNotice({
        type: 'ok',
        text: pub.draft.enabled
          ? 'Đã xuất bản Trợ lý BM SOLAR lên website công khai.'
          : 'Đã xuất bản trạng thái Tắt trợ lý tại đích này.',
      });
      loadList();
    } finally {
      setBusy(false);
    }
  };

  const handleUnpublish = async () => {
    if (!currentConfig) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await authFetch(`/api/v1/admin/assistant-configs/${currentConfig.id}/unpublish`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể gỡ xuất bản.' });
        return;
      }
      const updated = json.data as AdminAssistantConfig;
      setCurrentConfig(updated);
      setRevision(updated.revision);
      setNotice({ type: 'ok', text: 'Đã tạm ẩn bản công khai (bản nháp vẫn được giữ lại).' });
      loadList();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!currentConfig) return;
    if (!window.confirm(`Xóa vĩnh viễn cấu hình "${currentConfig.targetLabel}"?`)) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/v1/admin/assistant-configs/${currentConfig.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSelectedId(null);
        setCurrentConfig(null);
        setNotice({ type: 'ok', text: 'Đã xóa cấu hình.' });
        loadList();
      }
    } finally {
      setBusy(false);
    }
  };

  // FAQ list helpers
  const addFaq = () => {
    if (draft.faqs.length >= 12) return;
    setDraft((prev) => ({
      ...prev,
      faqs: [
        ...prev.faqs,
        { id: `faq-${Date.now()}-${prev.faqs.length + 1}`, question: '', answer: '', action: null },
      ],
    }));
  };

  const updateFaq = (index: number, patch: Partial<AssistantFAQItem>) => {
    setDraft((prev) => ({
      ...prev,
      faqs: prev.faqs.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeFaq = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== index),
    }));
  };

  const moveFaq = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= draft.faqs.length) return;
    setDraft((prev) => {
      const arr = [...prev.faqs];
      const [moved] = arr.splice(index, 1);
      if (moved) arr.splice(nextIdx, 0, moved);
      return { ...prev, faqs: arr };
    });
  };

  const selectedPreviewFaq = useMemo(
    () => draft.faqs.find((f) => f.id === previewFaqId) ?? null,
    [draft.faqs, previewFaqId]
  );

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[#0d2e63] flex items-center justify-center shadow-sm">
            <SolarAiOrbIcon size={30} animated={false} />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-[#0d2e63]">Trợ lý BM SOLAR</h1>
            <p className="text-xs text-slate-500">
              Quản lý lời giới thiệu, FAQ cố định và nút hành động theo từng trang hoặc sản phẩm (ưu tiên: Sản phẩm → Đường dẫn → Chi tiết SP → Toàn website).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadList}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d4ea6] hover:bg-[#0a3c82] text-white text-xs font-bold shadow-xs"
          >
            <Plus size={15} />
            Thêm cấu hình đích
          </button>
        </div>
      </div>

      {/* Bulk, Template, Export & File Import Toolbar */}
      <AdminDataToolbar
        entity="assistant_configs"
        entityLabel="Cấu hình Trợ lý AI"
        getToken={requireToken}
        allIds={configs.map((c) => c.id)}
        selectedIds={selectedConfigIds}
        onSelectionChange={setSelectedConfigIds}
        bulkActions={[
          { action: 'publish', label: 'Xuất bản', tone: 'success' },
          { action: 'unpublish', label: 'Gỡ xuất bản', tone: 'warning' },
          {
            action: 'delete',
            label: 'Xóa đã chọn',
            tone: 'danger',
            confirmMessage: 'Bạn có chắc muốn xóa {count} cấu hình Trợ lý đã chọn?',
          },
        ]}
        onCompleted={async (msg) => {
          if (msg) setNotice({ type: 'ok', text: msg });
          await loadList();
        }}
      />

      {/* Main Split: Config List (left) + Editor & Live Preview (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: List & Filters */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo đường dẫn, sản phẩm, lời chào..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0d4ea6]/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">Tất cả phạm vi</option>
              <option value="site">Toàn website</option>
              <option value="path">Trang cụ thể</option>
              <option value="product_detail">Chi tiết sản phẩm</option>
              <option value="product">Sản phẩm cụ thể</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="published">Đã xuất bản</option>
              <option value="draft">Bản nháp</option>
              <option value="disabled">Đang tắt</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {loading ? (
              <p className="py-8 text-center text-xs text-slate-400">Đang tải cấu hình...</p>
            ) : configs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">Chưa có cấu hình phù hợp.</p>
            ) : (
              configs.map((cfg) => {
                const isSelected = selectedId === cfg.id;
                return (
                  <div
                    key={cfg.id}
                    onClick={() => openConfig(cfg.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') openConfig(cfg.id);
                    }}
                    className={`w-full text-left p-3 rounded-xl transition-colors cursor-pointer flex items-start gap-2.5 ${
                      isSelected ? 'bg-[#edf4ff] border border-[#bfd4f2]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Chọn cấu hình ${cfg.targetLabel}`}
                      checked={selectedConfigIds.includes(cfg.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSelectedConfigIds((prev) =>
                          checked ? [...new Set([...prev, cfg.id])] : prev.filter((id) => id !== cfg.id)
                        );
                      }}
                      className="w-4 h-4 mt-0.5 accent-[#0d4ea6] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0d2e63] truncate">
                        {cfg.targetLabel}
                      </span>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          cfg.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : cfg.status === 'disabled'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {cfg.status === 'published'
                          ? 'Đang chạy'
                          : cfg.status === 'disabled'
                            ? 'Đã tắt'
                            : 'Nháp'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500">
                      <span className="font-mono truncate">{cfg.resolvedPath}</span>
                      <span className="shrink-0">{cfg.locale}</span>
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400">
                      <span>{cfg.updatedByEmail || 'Hệ thống'}</span>
                      <span>{new Date(cfg.updatedAt).toLocaleDateString('vi-VN')}</span>
                    </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Editor & Split Preview */}
        <div className="xl:col-span-8 space-y-4">
          {!selectedId ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#edf4ff] flex items-center justify-center">
                <SolarAiOrbIcon size={34} animated={false} />
              </div>
              <h2 className="text-base font-bold text-[#0d2e63]">Chọn cấu hình để chỉnh sửa hoặc tạo mới</h2>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Mỗi đích và ngôn ngữ có bản nháp và bản xuất bản tách biệt. Bản nháp không hiển thị ngoài website cho đến khi bạn bấm Xuất bản.
              </p>
              <button
                type="button"
                onClick={startNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ff6b19] hover:bg-[#e85a0c] text-white text-xs font-bold"
              >
                <Plus size={15} />
                Tạo cấu hình Trợ lý mới
              </button>
            </div>
          ) : (
            <>
              {/* Feedback Banner */}
              {notice && (
                <div
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-xs font-semibold ${
                    notice.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {notice.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                    <span>{notice.text}</span>
                  </div>
                  {notice.existingId && (
                    <button
                      type="button"
                      onClick={() => openConfig(notice.existingId!)}
                      className="px-3 py-1 rounded-lg bg-rose-700 text-white text-[11px] font-bold shrink-0"
                    >
                      Mở cấu hình hiện có
                    </button>
                  )}
                </div>
              )}

              {/* Revision Conflict Comparison Helper */}
              {conflictLatest && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
                  <p className="font-bold text-amber-900">
                    Phiên bản mới nhất trên máy chủ: Rev #{conflictLatest.revision} (cập nhật lúc{' '}
                    {new Date(conflictLatest.updatedAt).toLocaleString('vi-VN')})
                  </p>
                  <p className="text-amber-800">
                    Lời chào trên máy chủ: &ldquo;{conflictLatest.draft.intro}&rdquo; ({conflictLatest.draft.faqs.length} FAQ)
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRevision(conflictLatest.revision);
                        setConflictLatest(null);
                        setNotice({ type: 'ok', text: 'Đã đồng bộ số phiên bản mới — bạn có thể bấm Lưu nháp lại để ghi đè bằng nội dung hiện tại.' });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-700 text-white font-bold"
                    >
                      Giữ nội dung đang nhập & đồng bộ Rev #{conflictLatest.revision}
                    </button>
                    <button
                      type="button"
                      onClick={() => openConfig(conflictLatest.id)}
                      className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 font-bold"
                    >
                      Tải lại bản trên máy chủ
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Form Column (7 cols) */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
                  {/* Target & Locale */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Phạm vi áp dụng</label>
                      <select
                        disabled={selectedId !== 'new'}
                        value={targetKind}
                        onChange={(e) => {
                          const next = e.target.value as AssistantTargetKind;
                          setTargetKind(next);
                          if (next === 'site' || next === 'product_detail') setTargetKey('');
                          else if (next === 'path') setTargetKey('/');
                          else setTargetKey('');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white disabled:bg-slate-50"
                      >
                        <option value="site">Toàn website (mặc định)</option>
                        <option value="path">Trang cụ thể (URL / đường dẫn)</option>
                        <option value="product_detail">Tất cả trang chi tiết sản phẩm</option>
                        <option value="product">Sản phẩm cụ thể (theo ID ổn định)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        <Globe size={12} className="inline mr-1" />
                        Ngôn ngữ
                      </label>
                      <select
                        disabled={selectedId !== 'new'}
                        value={locale}
                        onChange={(e) => setLocale(e.target.value as 'vi-VN' | 'en-US')}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white disabled:bg-slate-50"
                      >
                        <option value="vi-VN">Tiếng Việt (vi-VN)</option>
                        <option value="en-US">English (en-US)</option>
                      </select>
                    </div>

                    {targetKind === 'path' && (
                      <div className="sm:col-span-2 space-y-2">
                        <label className="block text-[11px] font-bold text-slate-600">
                          Đường dẫn hoặc URL BM SOLAR
                        </label>
                        <input
                          type="text"
                          disabled={selectedId !== 'new'}
                          value={targetKey}
                          onChange={(e) => setTargetKey(e.target.value)}
                          placeholder="Ví dụ: /gia-lap-tron-goi hoặc https://bmsolar.vn/dia-diem"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono disabled:bg-slate-50"
                        />
                        {selectedId === 'new' && (
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_PATHS.map((p) => (
                              <button
                                key={p.path}
                                type="button"
                                onClick={() => setTargetKey(p.path)}
                                className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-[#edf4ff] text-[10px] font-semibold text-slate-700"
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        )}
                        <p className="text-[11px] text-slate-500">
                          Đường dẫn chuẩn hóa: <code className="font-mono font-bold text-[#0d4ea6]">{previewNormalizedPath(targetKey)}</code>
                        </p>
                      </div>
                    )}

                    {targetKind === 'product' && selectedId === 'new' && (
                      <div className="sm:col-span-2 space-y-2">
                        <label className="block text-[11px] font-bold text-slate-600">
                          Tìm và chọn sản phẩm theo tên hoặc model (lưu ID ổn định)
                        </label>
                        <input
                          type="search"
                          value={productQuery}
                          onChange={(e) => setProductQuery(e.target.value)}
                          placeholder="Gõ tên sản phẩm hoặc mã model (Deye, Huawei, AIKO...)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                        <select
                          value={targetKey}
                          onChange={(e) => setTargetKey(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          <option value="">-- Chọn sản phẩm --</option>
                          {productOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} {p.sku ? `(${p.sku})` : ''} — /{p.slug}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Intro & Behavior Settings */}
                  <div className="space-y-3">
                    <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                      <div>
                        <span className="text-xs font-bold text-[#0d2e63] block">
                          Bật Trợ lý BM SOLAR tại đích này
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Nếu tắt và xuất bản, trợ lý sẽ ẩn hoàn toàn tại đích này (không rơi về cấu hình mặc định).
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={draft.enabled}
                        onChange={(e) => setDraft((p) => ({ ...p, enabled: e.target.checked }))}
                        className="w-4 h-4 accent-[#0d4ea6]"
                      />
                    </label>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-700">Lời giới thiệu trong bong bóng</label>
                        <span
                          className={`text-[11px] font-semibold ${
                            draft.intro.length > 250 ? 'text-rose-600' : 'text-slate-400'
                          }`}
                        >
                          {draft.intro.length} / 250
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={250}
                        value={draft.intro}
                        onChange={(e) => setDraft((p) => ({ ...p, intro: e.target.value }))}
                        placeholder="Ví dụ: Bạn đang cân nhắc lắp điện mặt trời? Chọn một câu hỏi để xem hướng dẫn."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.typingEnabled}
                          onChange={(e) => setDraft((p) => ({ ...p, typingEnabled: e.target.checked }))}
                          className="accent-[#0d4ea6]"
                        />
                        Bật hiệu ứng chạy chữ lời giới thiệu
                      </label>

                      <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 text-xs">
                        <span className="font-semibold text-slate-700">Tự thu gọn sau (giây)</span>
                        <input
                          type="number"
                          min={3}
                          max={30}
                          value={draft.autoDismissSeconds}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              autoDismissSeconds: Math.min(30, Math.max(3, Number(e.target.value) || 8)),
                            }))
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-center font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* FAQ List Editor */}
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#0d2e63]">
                        Danh sách FAQ ({draft.faqs.length} / 12)
                      </h3>
                      <button
                        type="button"
                        disabled={draft.faqs.length >= 12}
                        onClick={addFaq}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#edf4ff] text-[#0d4ea6] hover:bg-[#dce9fc] text-xs font-bold disabled:opacity-40"
                      >
                        <Plus size={13} />
                        Thêm FAQ
                      </button>
                    </div>

                    <div className="space-y-3">
                      {draft.faqs.map((faq, idx) => (
                        <div key={faq.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-[#0d4ea6]">FAQ #{idx + 1}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveFaq(idx, -1)}
                                title="Đưa lên"
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === draft.faqs.length - 1}
                                onClick={() => moveFaq(idx, 1)}
                                title="Đưa xuống"
                                className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFaq(idx)}
                                title="Xóa FAQ"
                                className="p-1 rounded text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
                              <span>Câu hỏi</span>
                              <span>{faq.question.length}/160</span>
                            </div>
                            <input
                              type="text"
                              maxLength={160}
                              value={faq.question}
                              onChange={(e) => updateFaq(idx, { question: e.target.value })}
                              placeholder="Nhập câu hỏi khách thường quan tâm..."
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
                              <span>Câu trả lời (văn bản thuần, hỗ trợ xuống dòng)</span>
                              <span>{faq.answer.length}/2000</span>
                            </div>
                            <textarea
                              rows={3}
                              maxLength={2000}
                              value={faq.answer}
                              onChange={(e) => updateFaq(idx, { answer: e.target.value })}
                              placeholder="Nhập câu trả lời chi tiết..."
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <select
                              value={faq.action?.type || ''}
                              onChange={(e) => {
                                const val = e.target.value as AssistantActionType | '';
                                if (!val) updateFaq(idx, { action: null });
                                else
                                  updateFaq(idx, {
                                    action: {
                                      type: val,
                                      label: faq.action?.label || (val === 'open_consultation' ? 'Yêu cầu báo giá' : 'Xem chi tiết'),
                                      url: val === 'internal_link' ? faq.action?.url || '/gia-lap-tron-goi' : undefined,
                                    },
                                  });
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                            >
                              <option value="">Không có nút CTA</option>
                              <option value="open_consultation">Mở form tư vấn</option>
                              <option value="internal_link">Link nội bộ</option>
                            </select>

                            {faq.action && (
                              <input
                                type="text"
                                maxLength={60}
                                value={faq.action.label}
                                onChange={(e) =>
                                  updateFaq(idx, { action: { ...faq.action!, label: e.target.value } })
                                }
                                placeholder="Nhãn nút CTA"
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                              />
                            )}

                            {faq.action?.type === 'internal_link' && (
                              <input
                                type="text"
                                value={faq.action.url || ''}
                                onChange={(e) =>
                                  updateFaq(idx, { action: { ...faq.action!, url: e.target.value } })
                                }
                                placeholder="/gia-lap-tron-goi"
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono"
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleSaveDraft}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 disabled:opacity-50"
                      >
                        <Save size={14} />
                        Lưu nháp
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handlePublish}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ff6b19] hover:bg-[#e85a0c] text-white text-xs font-bold shadow-xs disabled:opacity-50"
                      >
                        <Send size={14} />
                        Xuất bản
                      </button>
                      {currentConfig?.published && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleUnpublish}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold disabled:opacity-50"
                        >
                          <EyeOff size={14} />
                          Tạm ẩn
                        </button>
                      )}
                    </div>

                    {currentConfig && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleDelete}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold"
                      >
                        <Trash2 size={14} />
                        Xóa
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Interactive Preview Column (5 cols) */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 lg:sticky lg:top-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0d2e63]">
                      <Eye size={14} className="text-[#ff6b19]" />
                      Xem trước bản nháp
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('desktop')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold ${
                          previewDevice === 'desktop' ? 'bg-white text-[#0d4ea6] shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        <Monitor size={12} />
                        Desktop
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('mobile')}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold ${
                          previewDevice === 'mobile' ? 'bg-white text-[#0d4ea6] shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        <Smartphone size={12} />
                        Mobile
                      </button>
                    </div>
                  </div>

                  <div
                    className={`mx-auto rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-100 to-slate-200/70 p-3 transition-all ${
                      previewDevice === 'mobile' ? 'max-w-[330px]' : 'w-full'
                    }`}
                  >
                    {!draft.enabled ? (
                      <div className="py-12 text-center text-xs font-semibold text-slate-500">
                        Trợ lý đang ở trạng thái <strong>Tắt tại đích này</strong>.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {/* Simulated Panel */}
                        <div className="rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-md">
                          <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#0d2e63] to-[#0d4ea6] text-white flex items-center gap-2.5">
                            <SolarAiOrbIcon size={24} animated={false} />
                            <div>
                              <p className="text-xs font-extrabold leading-tight">Trợ lý BM SOLAR</p>
                              <p className="text-[10px] text-blue-200">
                                Hướng dẫn nhanh BM SOLAR
                              </p>
                            </div>
                          </div>
                          <div className="p-3 bg-[#f8fbff] space-y-2.5 max-h-[300px] overflow-y-auto">
                            {draft.intro && !selectedPreviewFaq && (
                              <div className="p-2.5 rounded-xl bg-[#edf4ff] border border-[#d5e4f8] text-[11px] text-[#163a6b] font-medium">
                                {draft.intro}
                              </div>
                            )}

                            {selectedPreviewFaq ? (
                              <div className="space-y-2">
                                <button
                                  type="button"
                                  onClick={() => setPreviewFaqId(null)}
                                  className="text-[11px] font-bold text-[#0d4ea6]"
                                >
                                  ← Xem câu hỏi khác
                                </button>
                                <div className="p-2.5 rounded-xl bg-[#0d4ea6] text-white text-xs font-bold">
                                  {selectedPreviewFaq.question}
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 whitespace-pre-line">
                                  {selectedPreviewFaq.answer}
                                  {selectedPreviewFaq.action && (
                                    <div className="mt-2.5 pt-2 border-t border-slate-100">
                                      <span className="inline-flex w-full justify-center items-center py-1.5 px-3 rounded-lg bg-[#ff6b19] text-white text-[11px] font-bold">
                                        {selectedPreviewFaq.action.label}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                {draft.faqs.map((faq) => (
                                  <button
                                    key={faq.id}
                                    type="button"
                                    onClick={() => setPreviewFaqId(faq.id)}
                                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0d4ea6] text-left text-[11px] font-semibold text-[#0d2e63]"
                                  >
                                    <span className="truncate">{faq.question || '(Chưa nhập câu hỏi)'}</span>
                                    <ChevronRight size={13} className="text-[#ff6b19] shrink-0" />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Simulated Launcher + Bubble */}
                        <div className="flex items-center gap-2 pt-1">
                          <div className="w-11 h-11 rounded-full bg-[#0d2e63] border-2 border-white shadow-md flex items-center justify-center shrink-0">
                            <SolarAiOrbIcon size={26} animated={false} />
                          </div>
                          {draft.intro && (
                            <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-[11px] font-semibold text-[#0d2e63] line-clamp-2">
                              {draft.intro}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
