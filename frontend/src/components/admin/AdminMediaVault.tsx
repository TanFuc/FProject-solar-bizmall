'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { API_BASE_URL } from '@/lib/api/client';
import { AdminPaginationBar, useAdminPagination } from './AdminPaginationBar';

export interface MediaVaultItem {
  id: string;
  storageKey: string;
  url: string;
  originalName: string;
  mimeType: string;
  bytes: number;
  width?: number | null;
  height?: number | null;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminMediaVault({ getToken }: { getToken: () => Promise<string | null> }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<MediaVaultItem[]>([]);
  const [recentUploads, setRecentUploads] = useState<MediaVaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [dragActive, setDragActive] = useState(false);
  const [search, setSearch] = useState('');
  const [mimeFilter, setMimeFilter] = useState<'all' | 'image' | 'video' | 'other'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const allRows: MediaVaultItem[] = [];
      for (let page = 1; page <= 20; page++) {
        const res = await fetch(`${API_BASE_URL}/admin/media?page=${page}&pageSize=200`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const rows = Array.isArray(json?.data) ? (json.data as MediaVaultItem[]) : [];
        allRows.push(...rows);
        const totalPages = typeof json?.meta?.totalPages === 'number' ? json.meta.totalPages : 1;
        if (page >= totalPages || rows.length === 0) break;
      }
      setItems(allRows);
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? `Không thể tải kho ảnh: ${err.message}` : 'Không thể tải kho ảnh.',
      });
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.originalName.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        item.storageKey.toLowerCase().includes(q) ||
        item.mimeType.toLowerCase().includes(q);
      const matchMime =
        mimeFilter === 'all' ||
        (mimeFilter === 'image' && item.mimeType.startsWith('image/')) ||
        (mimeFilter === 'video' && item.mimeType.startsWith('video/')) ||
        (mimeFilter === 'other' && !item.mimeType.startsWith('image/') && !item.mimeType.startsWith('video/'));
      return matchSearch && matchMime;
    });
  }, [items, search, mimeFilter]);

  const mediaPagination = useAdminPagination(filtered, 24);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds]
  );

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((item) => selectedIds.includes(item.id));

  const copyText = async (text: string, key: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setNotice({ type: 'ok', text: successMsg });
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
    } catch {
      setNotice({ type: 'err', text: 'Trình duyệt không cho phép copy tự động, hãy chọn và nhấn Ctrl+C.' });
    }
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.size > 0);
    if (!files.length) return;
    setUploading(true);
    setNotice(null);
    setUploadProgress({ done: 0, total: files.length });

    const uploaded: MediaVaultItem[] = [];
    const failed: string[] = [];

    try {
      const token = await getToken();
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;
        if (file.size > 25 * 1024 * 1024) {
          failed.push(`${file.name} (vượt quá 25MB)`);
          setUploadProgress({ done: i + 1, total: files.length });
          continue;
        }
        const form = new FormData();
        form.append('file', file);
        try {
          const res = await fetch(`${API_BASE_URL}/admin/media/upload`, {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: form,
          });
          const json = await res.json().catch(() => null);
          if (!res.ok || !json?.data?.id) {
            failed.push(`${file.name} (${json?.error?.message || `HTTP ${res.status}`})`);
          } else {
            uploaded.push(json.data as MediaVaultItem);
          }
        } catch {
          failed.push(`${file.name} (lỗi mạng)`);
        }
        setUploadProgress({ done: i + 1, total: files.length });
      }

      if (uploaded.length > 0) {
        setRecentUploads((prev) => [...uploaded, ...prev]);
        setSelectedIds((prev) => [...new Set([...uploaded.map((u) => u.id), ...prev])]);
        await loadMedia();
      }
      if (failed.length > 0) {
        setNotice({
          type: 'err',
          text: `Đã upload ${uploaded.length}/${files.length} file. Lỗi: ${failed.join(', ')}`,
        });
      } else {
        setNotice({
          type: 'ok',
          text: `Đã upload thành công ${uploaded.length} file lên Cloudflare R2! Bạn có thể bấm Copy Link hàng loạt ngay bên dưới.`,
        });
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filtered.some((f) => f.id === id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...filtered.map((f) => f.id)])]);
    }
  };

  const handleBulkCopyLinks = () => {
    if (!selectedItems.length) return;
    const text = selectedItems.map((i) => i.url).join('\n');
    void copyText(
      text,
      'bulk-links',
      `Đã copy ${selectedItems.length} đường link ảnh (mỗi dòng 1 link — sẵn sàng dán thẳng vào cột coverUrl trong Excel).`
    );
  };

  const handleBulkCopyNameAndLink = () => {
    if (!selectedItems.length) return;
    const text = selectedItems.map((i) => `${i.originalName}\t${i.url}`).join('\n');
    void copyText(
      text,
      'bulk-tsv',
      `Đã copy ${selectedItems.length} dòng dạng "Tên file [Tab] Link ảnh" để dán 2 cột vào Excel.`
    );
  };

  const handleBulkCopyJSON = () => {
    if (!selectedItems.length) return;
    const payload = selectedItems.map((i) => ({
      id: i.id,
      name: i.originalName,
      url: i.url,
      mimeType: i.mimeType,
      bytes: i.bytes,
      width: i.width ?? null,
      height: i.height ?? null,
    }));
    void copyText(
      JSON.stringify(payload, null, 2),
      'bulk-json',
      `Đã copy JSON thông tin ${selectedItems.length} hình ảnh.`
    );
  };

  const handleDeleteOne = async (item: MediaVaultItem) => {
    if (!window.confirm(`Xóa ảnh "${item.originalName}" khỏi kho?`)) return;
    const token = await getToken();
    const res = await fetch(`${API_BASE_URL}/admin/media/${item.id}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setNotice({ type: 'err', text: json?.error?.message || 'Không thể xóa ảnh đang được sử dụng.' });
      return;
    }
    setSelectedIds((prev) => prev.filter((id) => id !== item.id));
    setRecentUploads((prev) => prev.filter((u) => u.id !== item.id));
    setNotice({ type: 'ok', text: `Đã xóa "${item.originalName}".` });
    await loadMedia();
  };

  const handleBulkDelete = async () => {
    if (!selectedItems.length) return;
    if (!window.confirm(`Xóa ${selectedItems.length} ảnh đã chọn? (Các ảnh đang gắn vào sản phẩm sẽ được giữ lại)`)) {
      return;
    }
    const token = await getToken();
    let deleted = 0;
    let skipped = 0;
    for (const item of selectedItems) {
      const res = await fetch(`${API_BASE_URL}/admin/media/${item.id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) deleted++;
      else skipped++;
    }
    setSelectedIds([]);
    await loadMedia();
    setNotice({
      type: deleted > 0 ? 'ok' : 'err',
      text: `Đã xóa ${deleted} ảnh${skipped > 0 ? `, giữ lại ${skipped} ảnh đang được sử dụng.` : '.'}`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-brand-primary" />
            <span>Kho Ảnh Cloudflare R2 &amp; Lấy Link Hàng Loạt</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload 1 hoặc nhiều ảnh cùng lúc lên Cloudflare R2, xem đầy đủ tên/kích thước/link và copy hàng loạt để dán vào file Excel nhập dữ liệu.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadMedia()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới ({items.length})</span>
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-white text-xs font-bold shadow-sm disabled:opacity-60"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{uploading ? `Đang tải ${uploadProgress.done}/${uploadProgress.total}...` : 'Upload Nhiều Ảnh / File'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.svg"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void handleUploadFiles(e.target.files);
            }}
          />
        </div>
      </div>

      {/* Drag & Drop Multi-Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files?.length) void handleUploadFiles(e.dataTransfer.files);
        }}
        onClick={() => !uploading && fileInputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
          dragActive
            ? 'border-brand-primary bg-blue-50/70'
            : 'border-slate-300 bg-white hover:border-brand-primary/60 hover:bg-slate-50/60'
        }`}
      >
        <Upload className="w-7 h-7 text-brand-primary mx-auto mb-2" />
        <p className="text-sm font-extrabold text-slate-800">
          Kéo thả nhiều ảnh vào đây hoặc bấm để chọn từ máy tính
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Hỗ trợ PNG, JPG, WebP, SVG, PDF (tối đa 25MB/file) · Tự động đẩy thẳng lên Cloudflare R2 CDN và trả link ngay lập tức
        </p>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 p-3.5 rounded-xl border text-xs font-bold ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-500 hover:text-slate-800 px-1">
            ✕
          </button>
        </div>
      )}

      {/* Just Uploaded Summary Box */}
      {recentUploads.length > 0 && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold text-emerald-900 uppercase">
                Ảnh vừa tải lên ({recentUploads.length} file) — Thông tin &amp; Link Cloudflare R2
              </h3>
              <p className="text-[11px] text-emerald-700">
                Bấm copy từng link hoặc copy toàn bộ danh sách để dán thẳng vào cột coverUrl trong file Excel.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    recentUploads.map((u) => u.url).join('\n'),
                    'recent-links',
                    `Đã copy ${recentUploads.length} link vừa upload!`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
              >
                {copiedKey === 'recent-links' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy tất cả {recentUploads.length} link</span>
              </button>
              <button
                type="button"
                onClick={() => setRecentUploads([])}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white text-emerald-800 text-xs font-bold hover:bg-emerald-100"
              >
                Ẩn danh sách mới
              </button>
            </div>
          </div>

          <div className="overflow-x-auto bg-white rounded-xl border border-emerald-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-emerald-50/80 text-emerald-900 border-b border-emerald-200">
                  <th className="p-2.5 font-bold">Ảnh</th>
                  <th className="p-2.5 font-bold">Tên file</th>
                  <th className="p-2.5 font-bold">Kích thước / Dung lượng</th>
                  <th className="p-2.5 font-bold">Đường dẫn (Link R2)</th>
                  <th className="p-2.5 font-bold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentUploads.map((u) => (
                  <tr key={u.id}>
                    <td className="p-2 w-14">
                      {u.mimeType.startsWith('image/') ? (
                        <img src={u.url} alt={u.originalName} className="w-11 h-9 object-contain rounded border border-slate-200 bg-slate-50" />
                      ) : (
                        <span className="inline-flex items-center justify-center w-11 h-9 rounded bg-slate-100 text-[10px] font-bold text-slate-600">FILE</span>
                      )}
                    </td>
                    <td className="p-2 font-bold text-slate-800">{u.originalName}</td>
                    <td className="p-2 text-slate-600 tabular-nums whitespace-nowrap">
                      {u.width && u.height ? `${u.width}×${u.height}px · ` : ''}
                      {formatBytes(u.bytes)} · {u.mimeType}
                    </td>
                    <td className="p-2 font-mono text-[11px] text-brand-primary max-w-xs truncate" title={u.url}>
                      {u.url}
                    </td>
                    <td className="p-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void copyText(u.url, u.id, `Đã copy link của "${u.originalName}"`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-brand-primary font-bold"
                      >
                        {copiedKey === u.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === u.id ? 'Đã copy' : 'Copy Link'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Search + Bulk Actions Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm ảnh theo tên file, link R2, định dạng..."
              className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mimeFilter}
              onChange={(e) => setMimeFilter(e.target.value as 'all' | 'image' | 'video' | 'other')}
              aria-label="Lọc định dạng tệp"
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
            >
              <option value="all">Tất cả loại tệp</option>
              <option value="image">Hình ảnh</option>
              <option value="video">Video</option>
              <option value="other">Tài liệu / Khác</option>
            </select>
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              {allVisibleSelected ? (
                <CheckSquare className="w-4 h-4 text-brand-primary" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>{allVisibleSelected ? 'Bỏ chọn tất cả' : `Chọn tất cả (${filtered.length})`}</span>
            </button>

            <div className="inline-flex p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-white text-brand-primary shadow-xs' : 'text-slate-500'}`}
                title="Xem dạng lưới"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg ${viewMode === 'table' ? 'bg-white text-brand-primary shadow-xs' : 'text-slate-500'}`}
                title="Xem dạng bảng chi tiết"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Bulk Copy Links Bar */}
        {selectedItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-xs font-extrabold text-brand-primary">
              Đã chọn {selectedItems.length} hình ảnh
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleBulkCopyLinks}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold"
              >
                {copiedKey === 'bulk-links' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Bulk Copy Link (dán Excel)</span>
              </button>
              <button
                type="button"
                onClick={handleBulkCopyNameAndLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                {copiedKey === 'bulk-tsv' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy Tên + Link (2 cột)</span>
              </button>
              <button
                type="button"
                onClick={handleBulkCopyJSON}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
              >
                {copiedKey === 'bulk-json' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy JSON</span>
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa ({selectedItems.length})</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Media Items Display */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-brand-primary mx-auto mb-2" />
          Đang tải kho ảnh...
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {mediaPagination.paginatedItems.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const isImage = item.mimeType.startsWith('image/');
            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border overflow-hidden shadow-xs transition-all flex flex-col justify-between ${
                  isSelected ? 'border-brand-primary ring-2 ring-brand-primary/20' : 'border-slate-200 hover:shadow-md'
                }`}
              >
                <div>
                  <div className="relative h-40 bg-slate-50 flex items-center justify-center p-2 border-b border-slate-100">
                    <input
                      type="checkbox"
                      aria-label={`Chọn ảnh ${item.originalName}`}
                      checked={isSelected}
                      onChange={() => toggleSelect(item.id)}
                      className="absolute top-2.5 left-2.5 w-4 h-4 accent-[#0D4EA6] rounded bg-white shadow-xs cursor-pointer"
                    />
                    {isImage ? (
                      <img
                        src={item.url}
                        alt={item.originalName}
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-extrabold">
                        {item.mimeType}
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 space-y-1.5">
                    <h4 className="text-xs font-extrabold text-slate-900 truncate" title={item.originalName}>
                      {item.originalName}
                    </h4>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {item.width && item.height ? `${item.width}×${item.height}px · ` : ''}
                      {formatBytes(item.bytes)} · {item.mimeType}
                    </p>
                    <input
                      type="text"
                      readOnly
                      value={item.url}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono text-[10px] text-slate-700"
                    />
                  </div>
                </div>

                <div className="px-3.5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(item.url, item.id, `Đã copy link "${item.originalName}"`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-primary hover:bg-brand-navy text-white text-[11px] font-bold"
                  >
                    {copiedKey === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === item.id ? 'Đã copy' : 'Copy Link'}</span>
                  </button>
                  <div className="flex items-center gap-1">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                      title="Mở link ở tab mới"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleDeleteOne(item)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 accent-[#0D4EA6]"
                  />
                </th>
                <th className="p-3 font-bold">Ảnh</th>
                <th className="p-3 font-bold">Tên file</th>
                <th className="p-3 font-bold">Kích thước / Dung lượng</th>
                <th className="p-3 font-bold">Link ảnh (Cloudflare R2)</th>
                <th className="p-3 font-bold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mediaPagination.paginatedItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      className="w-4 h-4 accent-[#0D4EA6]"
                    />
                  </td>
                  <td className="p-3 w-16">
                    {item.mimeType.startsWith('image/') ? (
                      <img src={item.url} alt={item.originalName} className="w-12 h-10 object-contain rounded border border-slate-200 bg-white" />
                    ) : (
                      <span className="px-2 py-1 rounded bg-slate-100 text-[10px] font-bold">FILE</span>
                    )}
                  </td>
                  <td className="p-3 font-bold text-slate-900">{item.originalName}</td>
                  <td className="p-3 text-slate-600 tabular-nums whitespace-nowrap">
                    {item.width && item.height ? `${item.width}×${item.height}px · ` : ''}
                    {formatBytes(item.bytes)}
                  </td>
                  <td className="p-3 font-mono text-[11px] text-brand-primary max-w-sm truncate" title={item.url}>
                    {item.url}
                  </td>
                  <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => void copyText(item.url, item.id, `Đã copy link "${item.originalName}"`)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-brand-primary font-bold"
                    >
                      {copiedKey === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteOne(item)}
                      className="inline-flex items-center p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      title="Xóa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <AdminPaginationBar
          page={mediaPagination.page}
          totalPages={mediaPagination.totalPages}
          totalItems={mediaPagination.totalItems}
          pageSize={mediaPagination.pageSize}
          startIndex={mediaPagination.startIndex}
          endIndex={mediaPagination.endIndex}
          itemLabel="tệp media"
          pageSizeOptions={[12, 24, 48, 100]}
          onPageChange={mediaPagination.setPage}
          onPageSizeChange={mediaPagination.setPageSize}
        />
      )}

      {!loading && filtered.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Chưa có ảnh nào phù hợp trong kho. Hãy kéo thả ảnh vào khung phía trên để tải lên Cloudflare R2.
        </div>
      )}
    </div>
  );
}
