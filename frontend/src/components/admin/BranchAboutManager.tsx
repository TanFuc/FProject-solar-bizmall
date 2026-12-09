'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ExternalLink,
  Eye,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  createAdminBranch,
  deleteAdminBranch,
  fetchAdminBranches,
  updateAdminBranch,
} from '@/lib/api/client';
import { hasDocumentContent } from '@/lib/api/content-body';
import { removeVietnameseDiacritics } from '@/lib/seo/hashtagPipeline';
import { BranchAboutView, buildBranchPreview } from '@/components/blocks/BranchAboutView';
import { AdminLocaleTabs, type AdminEditLocale } from './AdminContentLanguages';
import { BranchHoursEditor } from './BranchHoursEditor';
import { ImageUploadField } from './ImageUploadField';
import { RichContentEditor } from './RichContentEditor';
import { VideoUploadField } from './VideoUploadField';
import { QuickSeoActions } from './QuickSeoActions';
import { AdminDataToolbar } from './AdminDataToolbar';
import { AdminPaginationBar, useAdminPagination } from './AdminPaginationBar';
import type { BranchEnglishContent, BranchItem } from '@/types/bmsolar-api';

function slugifyBranch(input: string): string {
  return removeVietnameseDiacritics(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function parseBranchEnglish(branch: BranchItem): BranchEnglishContent {
  if (branch.english && typeof branch.english === 'object') {
    return { ...branch.english };
  }
  if (branch.englishJson) {
    try {
      const parsed = JSON.parse(branch.englishJson);
      if (parsed && typeof parsed === 'object') {
        return parsed as BranchEnglishContent;
      }
    } catch {
      // ignore malformed json
    }
  }
  return {};
}

function formatHoursText(branch: BranchItem): string {
  if (branch.hours && typeof branch.hours === 'object') {
    return Object.entries(branch.hours)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');
  }
  if (branch.hoursJson) {
    try {
      const parsed = JSON.parse(branch.hoursJson);
      if (parsed && typeof parsed === 'object') {
        return Object.entries(parsed)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | ');
      }
    } catch {
      return branch.hoursJson;
    }
  }
  return 'T2 - T7: 07:30 - 18:00 | Chủ Nhật: Trực hotline 24/7';
}

function parseHoursMap(text: string): Record<string, string> {
  const map: Record<string, string> = {};
  text.split('|').forEach((part) => {
    const idx = part.indexOf(':');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k && v) map[k] = v;
    }
  });
  return map;
}

export function BranchAboutManager({ token }: { token: string }) {
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [searchBranch, setSearchBranch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const provinceOptions = useMemo(() => {
    const set = new Set<string>();
    branches.forEach((b) => {
      if (b.provinceName?.trim()) set.add(b.provinceName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [branches]);

  const filteredBranches = useMemo(() => {
    const q = searchBranch.trim().toLowerCase();
    return branches.filter((b) => {
      const matchSearch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        (b.streetAddress || '').toLowerCase().includes(q) ||
        (b.provinceName || '').toLowerCase().includes(q);
      const matchProvince = provinceFilter === 'all' || (b.provinceName || '').trim() === provinceFilter;
      const matchActive =
        activeFilter === 'all' || (activeFilter === 'active' ? b.isActive : !b.isActive);
      return matchSearch && matchProvince && matchActive;
    });
  }, [branches, searchBranch, provinceFilter, activeFilter]);

  const branchPagination = useAdminPagination(filteredBranches, 10);

  const [editing, setEditing] = useState<BranchItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [editLocale, setEditLocale] = useState<AdminEditLocale>('vi');
  const [modalView, setModalView] = useState<'edit' | 'preview'>('edit');
  const [englishDraft, setEnglishDraft] = useState<BranchEnglishContent>({});
  const [hoursText, setHoursText] = useState('');
  const [saving, setSaving] = useState(false);

  const loadBranches = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminBranches(token);
      setBranches(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không tải được danh sách chi nhánh.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBranches();
  }, [loadBranches]);

  const openCreate = () => {
    setIsNew(true);
    setEditLocale('vi');
    setModalView('edit');
    setEnglishDraft({});
    setHoursText('T2 - T7: 07:30 - 18:00 | Chủ Nhật: Trực hotline 24/7');
    setEditing({
      id: `br_${Date.now()}`,
      code: `BR-${branches.length + 1}`,
      slug: '',
      name: '',
      isHeadquarters: false,
      provinceName: '',
      streetAddress: '',
      phone: '',
      email: '',
      zalo: '',
      mapEmbedUrl: '',
      imageUrl: '',
      videoUrl: '',
      aboutSummary: '',
      aboutContent: '',
      englishJson: '',
      isActive: true,
      sortOrder: branches.length + 1,
      channels: [],
    });
  };

  const openEdit = (branch: BranchItem) => {
    setIsNew(false);
    setEditLocale('vi');
    setModalView('edit');
    setEnglishDraft(parseBranchEnglish(branch));
    setHoursText(formatHoursText(branch));
    setEditing({ ...branch });
  };

  const handleDelete = async (branch: BranchItem) => {
    if (!window.confirm(`Xóa chi nhánh "${branch.name}" cùng bài giới thiệu và kênh liên hệ?`)) {
      return;
    }
    setErrorMsg('');
    setStatusMsg('');
    try {
      await deleteAdminBranch(branch.id, token);
      setBranches((prev) => prev.filter((item) => item.id !== branch.id));
      setStatusMsg(`Đã xóa chi nhánh "${branch.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa chi nhánh.');
    }
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing || e.currentTarget.querySelector('[data-image-upload="pending"]')) return;

    const finalSlug = editing.slug.trim() || slugifyBranch(editing.name || editing.code);
    if (!finalSlug) {
      setErrorMsg('Vui lòng nhập tên chi nhánh hoặc slug URL.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const hoursMap = parseHoursMap(hoursText);
      const hasEn = Object.values(englishDraft).some(
        (v) => typeof v === 'string' && v.trim().length > 0
      );
      const payload: BranchItem = {
        ...editing,
        slug: finalSlug,
        hours: Object.keys(hoursMap).length ? hoursMap : undefined,
        hoursJson: JSON.stringify(hoursMap),
        englishJson: hasEn ? JSON.stringify(englishDraft) : '',
      };

      if (isNew) {
        const res = await createAdminBranch(payload, token);
        const created = (res?.data || payload) as BranchItem;
        setBranches((prev) => [...prev.filter((b) => b.id !== created.id), created]);
        setStatusMsg(`Đã tạo chi nhánh "${created.name}" và trang /gioi-thieu/${created.slug}.`);
      } else {
        const res = await updateAdminBranch(payload.id, payload, token);
        const updated = (res?.data || payload) as BranchItem;
        setBranches((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setStatusMsg(`Đã cập nhật bài giới thiệu chi nhánh "${updated.name}".`);
      }
      setEditing(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu chi nhánh.');
    } finally {
      setSaving(false);
    }
  };

  const hasEnValues = Object.values(englishDraft).some(
    (v) => typeof v === 'string' && v.trim().length > 0
  );

  return (
    <section className="media-panel mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-brand-primary" />
            <h2 className="!m-0 text-base font-extrabold text-slate-900">
              Bài giới thiệu các chi nhánh (/gioi-thieu/[slug])
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Mỗi chi nhánh có 1 trang giới thiệu độc lập (hỗ trợ song ngữ VI/EN) và tự động hiển thị cuối trang Giới thiệu chính.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0b3f87] transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm chi nhánh</span>
        </button>
      </div>

      {errorMsg && <p role="alert" className="media-error mt-3">{errorMsg}</p>}
      {statusMsg && <p role="status" className="media-success mt-3">{statusMsg}</p>}

      {/* Search, Filter & Bulk Toolbar */}
      <div className="mt-4 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchBranch}
              onChange={(e) => setSearchBranch(e.target.value)}
              placeholder="Tìm chi nhánh theo tên, slug, địa chỉ, tỉnh thành..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={provinceFilter}
              onChange={(e) => setProvinceFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="all">Tất cả tỉnh thành</option>
              {provinceOptions.map((prov) => (
                <option key={prov} value={prov}>{prov}</option>
              ))}
            </select>
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value as 'all' | 'active' | 'hidden')}
              className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="all">Mọi trạng thái ({branches.length})</option>
              <option value="active">Đang hiển thị ({branches.filter((b) => b.isActive).length})</option>
              <option value="hidden">Đang ẩn ({branches.filter((b) => !b.isActive).length})</option>
            </select>
          </div>
        </div>

        <AdminDataToolbar
          entity="branches"
          entityLabel="Chi nhánh"
          getToken={async () => token}
          allIds={filteredBranches.map((b) => b.id)}
          pageIds={branchPagination.paginatedItems.map((b) => b.id)}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          bulkActions={[
            { action: 'activate', label: 'Hiển thị', tone: 'success' },
            { action: 'deactivate', label: 'Ẩn chi nhánh', tone: 'warning' },
            {
              action: 'delete',
              label: 'Xóa đã chọn',
              tone: 'danger',
              confirmMessage: 'Bạn có chắc muốn xóa {count} chi nhánh đã chọn?',
            },
          ]}
          onCompleted={async (msg) => {
            if (msg) setStatusMsg(msg);
            await loadBranches();
          }}
        />
      </div>

      {loading ? (
        <p className="py-6 text-center text-xs text-slate-500">Đang tải danh sách chi nhánh…</p>
      ) : filteredBranches.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">Không tìm thấy chi nhánh phù hợp bộ lọc.</p>
      ) : (
        <div className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {branchPagination.paginatedItems.map((branch) => {
            const en = parseBranchEnglish(branch);
            const hasViDoc = Boolean(branch.aboutContent?.trim());
            const hasEnDoc = Boolean(en.aboutContent?.trim() || en.name?.trim());
            return (
              <div
                key={branch.id}
                onClick={(e) => {
                  const target = e.target;
                  if (
                    target instanceof HTMLElement &&
                    target.closest('button, a, input, select, textarea, label, [role="button"]')
                  ) {
                    return;
                  }
                  const sel = typeof window !== 'undefined' ? window.getSelection()?.toString() : '';
                  if (sel && sel.trim().length > 0) return;
                  openEdit(branch);
                }}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 cursor-pointer transition-all hover:border-brand-primary/50 hover:shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <input
                      type="checkbox"
                      aria-label={`Chọn chi nhánh ${branch.name}`}
                      checked={selectedIds.includes(branch.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...new Set([...prev, branch.id])] : prev.filter((id) => id !== branch.id)
                        )
                      }
                      className="w-4 h-4 accent-[#0D4EA6] rounded shrink-0"
                    />
                    {branch.provinceName && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-brand-primary">
                        <MapPin className="w-3 h-3" />
                        {branch.provinceName}
                      </span>
                    )}
                    {branch.isHeadquarters && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                        <Star className="w-3 h-3" />
                        Trụ sở chính
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        branch.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {branch.isActive ? 'Đang hiển thị' : 'Đang ẩn'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        hasViDoc ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      VI {hasViDoc ? '✓' : '—'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        hasEnDoc ? 'bg-orange-50 text-orange-700' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      EN {hasEnDoc ? '✓' : '—'}
                    </span>
                  </div>

                  <h3 className="mt-2 text-sm font-extrabold text-slate-900">{branch.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{branch.streetAddress}</p>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    /gioi-thieu/{branch.slug}
                  </p>
                  <QuickSeoActions path={`/gioi-thieu/${branch.slug}`} getToken={async () => token} />
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(branch)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0b3f87]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Sửa bài giới thiệu</span>
                  </button>
                  <a
                    href={`/gioi-thieu/${encodeURIComponent(branch.slug)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-primary hover:text-brand-primary"
                  >
                    <span>Xem trang</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDelete(branch)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <AdminPaginationBar
          page={branchPagination.page}
          totalPages={branchPagination.totalPages}
          totalItems={branchPagination.totalItems}
          pageSize={branchPagination.pageSize}
          startIndex={branchPagination.startIndex}
          endIndex={branchPagination.endIndex}
          itemLabel="chi nhánh"
          onPageChange={branchPagination.setPage}
          onPageSizeChange={branchPagination.setPageSize}
        />
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNew
                    ? 'Thêm chi nhánh & bài giới thiệu mới'
                    : `Chỉnh sửa bài giới thiệu: ${editing.name}`}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl bg-slate-200/80 p-0.5" role="tablist" aria-label="Chế độ soạn thảo hoặc xem trước">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modalView === 'edit'}
                    onClick={() => setModalView('edit')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      modalView === 'edit'
                        ? 'bg-white text-brand-primary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Soạn thảo</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modalView === 'preview'}
                    onClick={() => setModalView('preview')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      modalView === 'preview'
                        ? 'bg-white text-[#FF6B19] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Xem trước trang web</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
                  aria-label="Đóng"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form
              onSubmit={handleSave}
              className="flex-1 space-y-4 overflow-y-auto p-5"
            >
              {modalView === 'preview' ? (
                <div className="space-y-4">
                  <AdminLocaleTabs
                    locale={editLocale}
                    onChange={setEditLocale}
                    hasVi={Boolean(editing.name.trim() || editing.aboutContent?.trim())}
                    hasEn={hasEnValues}
                  />
                  <div className="solar-branch-preview-frame">
                    <BranchAboutView
                      branch={buildBranchPreview(editing, englishDraft, hoursText, editLocale)}
                      english={editLocale === 'en'}
                      preview
                    />
                  </div>
                </div>
              ) : (
              <>
              {/* Shared Branch Configuration */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-3">
                <label className="block text-xs font-bold text-slate-700">
                  Mã chi nhánh (Code)
                  <input
                    type="text"
                    required
                    value={editing.code}
                    onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                    placeholder="HCM-GV"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Slug URL (/gioi-thieu/…)
                  <input
                    type="text"
                    required
                    value={editing.slug}
                    onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                    placeholder="go-vap, quy-nhon..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                </label>
                <div className="flex items-end gap-3">
                  <label className="flex-1 block text-xs font-bold text-slate-700">
                    Trạng thái
                    <select
                      value={editing.isActive ? 'true' : 'false'}
                      onChange={(e) =>
                        setEditing({ ...editing, isActive: e.target.value === 'true' })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="true">Hoạt động</option>
                      <option value="false">Tạm ẩn</option>
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-1.5 pb-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.isHeadquarters)}
                      onChange={(e) =>
                        setEditing({ ...editing, isHeadquarters: e.target.checked })
                      }
                    />
                    <span>Trụ sở</span>
                  </label>
                </div>
              </div>

              {/* Compact VI / EN Locale Tabs */}
              <AdminLocaleTabs
                locale={editLocale}
                onChange={setEditLocale}
                hasVi={Boolean(editing.name.trim() || editing.aboutContent?.trim())}
                hasEn={hasEnValues}
              />

              {editLocale === 'vi' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="block text-xs font-bold text-slate-700">
                      Tên chi nhánh (Tiếng Việt)
                      <input
                        type="text"
                        required
                        value={editing.name}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setEditing((cur) =>
                            cur
                              ? {
                                  ...cur,
                                  name: nextName,
                                  slug: isNew && !cur.slug ? slugifyBranch(nextName) : cur.slug,
                                }
                              : cur
                          );
                        }}
                        placeholder="Trụ Sở Chính — Gò Vấp, TP.HCM"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-normal"
                      />
                    </label>
                    <label className="block text-xs font-bold text-slate-700">
                      Tỉnh / Thành phố (Tiếng Việt)
                      <input
                        type="text"
                        value={editing.provinceName || ''}
                        onChange={(e) => setEditing({ ...editing, provinceName: e.target.value })}
                        placeholder="TP. Hồ Chí Minh, Gia Lai, Đà Nẵng, Hà Nội..."
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-normal"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-bold text-slate-700">
                    Địa chỉ chi tiết (Tiếng Việt)
                    <input
                      type="text"
                      required
                      value={editing.streetAddress}
                      onChange={(e) => setEditing({ ...editing, streetAddress: e.target.value })}
                      placeholder="568 Quang Trung, Phường 11, Quận Gò Vấp, TP. Hồ Chí Minh"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-normal"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Mô tả ngắn chi nhánh (Hiển thị trên thẻ & SEO Meta Description)
                    <textarea
                      rows={2}
                      value={editing.aboutSummary || ''}
                      onChange={(e) => setEditing({ ...editing, aboutSummary: e.target.value })}
                      placeholder="Tóm tắt năng lực kỹ thuật, khu vực phục vụ và dịch vụ trọng tâm của chi nhánh..."
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-normal"
                    />
                  </label>

                  <RichContentEditor
                    key={`branch-about-vi-${editing.id}`}
                    label="Bài giới thiệu chi nhánh (Tiếng Việt — Trình soạn thảo Word)"
                    value={editing.aboutContent}
                    getToken={async () => token}
                    documentLayout
                    onChange={(doc) =>
                      setEditing((cur) =>
                        cur
                          ? {
                              ...cur,
                              aboutContent: hasDocumentContent(doc) ? JSON.stringify(doc) : '',
                            }
                          : cur
                      )
                    }
                  />
                </div>
              ) : (
                <div
                  lang="en"
                  className="space-y-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 p-4"
                >
                  <p className="text-xs text-slate-600">
                    <strong>English Edition:</strong> Shared fields (code, slug, phone, images, map) are reused automatically. Leave any field blank to fall back to Vietnamese.
                  </p>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="block text-xs font-bold text-slate-700">
                      Branch Name (English)
                      <input
                        type="text"
                        value={englishDraft.name || ''}
                        onChange={(e) =>
                          setEnglishDraft({ ...englishDraft, name: e.target.value })
                        }
                        placeholder={editing.name || 'Headquarters — Ho Chi Minh City'}
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                      />
                    </label>
                    <label className="block text-xs font-bold text-slate-700">
                      Province / City (English)
                      <input
                        type="text"
                        value={englishDraft.provinceName || ''}
                        onChange={(e) =>
                          setEnglishDraft({ ...englishDraft, provinceName: e.target.value })
                        }
                        placeholder={editing.provinceName || 'Ho Chi Minh City'}
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-bold text-slate-700">
                    Street Address (English)
                    <input
                      type="text"
                      value={englishDraft.streetAddress || ''}
                      onChange={(e) =>
                        setEnglishDraft({ ...englishDraft, streetAddress: e.target.value })
                      }
                      placeholder={editing.streetAddress}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Short Summary (English — Card & SEO Description)
                    <textarea
                      rows={2}
                      value={englishDraft.aboutSummary || ''}
                      onChange={(e) =>
                        setEnglishDraft({ ...englishDraft, aboutSummary: e.target.value })
                      }
                      placeholder={editing.aboutSummary || 'Concise summary of this branch...'}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>

                  <RichContentEditor
                    key={`branch-about-en-${editing.id}`}
                    label="Branch Introduction Article (English — Word Editor)"
                    value={englishDraft.aboutContent}
                    getToken={async () => token}
                    documentLayout
                    onChange={(doc) =>
                      setEnglishDraft((cur) => ({
                        ...cur,
                        aboutContent: hasDocumentContent(doc) ? JSON.stringify(doc) : '',
                      }))
                    }
                  />
                </div>
              )}

              {/* Shared Contact & Media Details */}
              <details className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                <summary className="cursor-pointer text-xs font-bold text-slate-700">
                  Thông tin liên hệ, ảnh showroom & bản đồ (dùng chung VI/EN)
                </summary>
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block text-xs font-bold text-slate-700">
                      Hotline / SĐT
                      <input
                        type="text"
                        value={editing.phone || ''}
                        onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </label>
                    <label className="block text-xs font-bold text-slate-700">
                      Email
                      <input
                        type="email"
                        value={editing.email || ''}
                        onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </label>
                    <label className="block text-xs font-bold text-slate-700">
                      Zalo
                      <input
                        type="text"
                        value={editing.zalo || ''}
                        onChange={(e) => setEditing({ ...editing, zalo: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-start">
                    <ImageUploadField
                      label="Ảnh showroom / văn phòng"
                      value={editing.imageUrl}
                      getToken={async () => token}
                      onUpload={({ url }) =>
                        setEditing((cur) => (cur ? { ...cur, imageUrl: url } : cur))
                      }
                      onUrlChange={(url) =>
                        setEditing((cur) => (cur ? { ...cur, imageUrl: url } : cur))
                      }
                    />
                    <VideoUploadField
                      label="Video trung tâm / cửa hàng"
                      value={editing.videoUrl || ''}
                      getToken={async () => token}
                      onChange={(url) =>
                        setEditing((cur) => (cur ? { ...cur, videoUrl: url } : cur))
                      }
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="sm:col-span-2 block text-xs font-bold text-slate-700">
                      Link Google Maps Embed
                      <input
                        type="text"
                        value={editing.mapEmbedUrl || ''}
                        onChange={(e) => setEditing({ ...editing, mapEmbedUrl: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </label>
                    <label className="block text-xs font-bold text-slate-700">
                      Thứ tự hiển thị
                      <input
                        type="number"
                        value={editing.sortOrder || 1}
                        onChange={(e) =>
                          setEditing({ ...editing, sortOrder: Number(e.target.value) })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </label>
                  </div>

                  <BranchHoursEditor value={hoursText} onChange={setHoursText} />
                </div>
              </details>
              </>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0b3f87] disabled:opacity-50"
                >
                  {saving ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Lưu chi nhánh & bài giới thiệu</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
