'use client';

import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  FileJson,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Square,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  type AdminEntityKey,
  type BulkActionOption,
  type ImportSummary,
  type ParsedImportPreview,
  downloadAdminFile,
  parseImportFileText,
  runAdminBulkAction,
  uploadAdminImportFile,
} from '@/lib/admin/data-io';

interface AdminDataToolbarProps {
  entity: AdminEntityKey;
  entityLabel: string;
  getToken: () => Promise<string>;
  allIds: string[];
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  bulkActions: BulkActionOption[];
  onCompleted: (message?: string) => void | Promise<void>;
}

const TONE_CLASSES: Record<NonNullable<BulkActionOption['tone']>, string> = {
  primary: 'bg-[#0D4EA6] hover:bg-[#0a3c82] text-white border-[#0D4EA6]',
  success: 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600',
  warning: 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500',
  danger: 'bg-red-600 hover:bg-red-700 text-white border-red-600',
  neutral: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300',
};

export function AdminDataToolbar({
  entity,
  entityLabel,
  getToken,
  allIds,
  selectedIds,
  onSelectionChange,
  bulkActions,
  onCompleted,
}: AdminDataToolbarProps) {
  const [busyBulk, setBusyBulk] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Import modal state
  const [importOpen, setImportOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParsedImportPreview | null>(null);
  const [parseError, setParseError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<ImportSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allSelected = allIds.length > 0 && selectedIds.length >= allIds.length;

  const toggleSelectAll = () => {
    if (allSelected) onSelectionChange([]);
    else onSelectionChange([...allIds]);
  };

  const handleDownload = async (kind: 'template' | 'export', format: 'csv' | 'json') => {
    const key = `${kind}-${format}`;
    setDownloading(key);
    setFeedback(null);
    try {
      const tok = await getToken();
      await downloadAdminFile(entity, kind, format, tok);
      setFeedback({
        kind: 'ok',
        text:
          kind === 'template'
            ? `Đã tải file mẫu ${format.toUpperCase()} cho ${entityLabel}.`
            : `Đã xuất dữ liệu ${entityLabel} (${format.toUpperCase()}).`,
      });
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Không thể tải file.' });
    } finally {
      setDownloading(null);
    }
  };

  const handleBulk = async (opt: BulkActionOption) => {
    if (selectedIds.length === 0) return;
    if (opt.confirmMessage && !window.confirm(opt.confirmMessage.replace('{count}', String(selectedIds.length)))) {
      return;
    }
    setBusyBulk(opt.action + (opt.status || ''));
    setFeedback(null);
    try {
      const tok = await getToken();
      const res = await runAdminBulkAction(entity, opt.action, selectedIds, tok, opt.status);
      onSelectionChange([]);
      const msg = `Đã thực hiện "${opt.label}" trên ${res.affected} ${entityLabel.toLowerCase()}.`;
      setFeedback({ kind: 'ok', text: msg });
      await onCompleted(msg);
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Thao tác hàng loạt thất bại.' });
    } finally {
      setBusyBulk(null);
    }
  };

  const handleFilePicked = async (file: File | null) => {
    setSelectedFile(file);
    setPreview(null);
    setParseError('');
    setImportResult(null);
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportFileText(file.name, text);
      setPreview(parsed);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Không thể đọc file.');
    }
  };

  const handlePushImport = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setParseError('');
    try {
      const tok = await getToken();
      const summary = await uploadAdminImportFile(entity, selectedFile, tok);
      setImportResult(summary);
      const msg = `Import ${entityLabel}: +${summary.created} tạo mới, ${summary.updated} cập nhật${
        summary.failed > 0 ? `, ${summary.failed} lỗi` : ''
      }.`;
      setFeedback({ kind: summary.failed > 0 ? 'err' : 'ok', text: msg });
      await onCompleted(msg);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Không thể đẩy dữ liệu lên máy chủ.');
    } finally {
      setUploading(false);
    }
  };

  const resetModal = () => {
    setImportOpen(false);
    setSelectedFile(null);
    setPreview(null);
    setParseError('');
    setImportResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
        {/* Left: Select All + Bulk Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleSelectAll}
            disabled={allIds.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            {allSelected ? (
              <CheckSquare className="w-3.5 h-3.5 text-[#0D4EA6]" />
            ) : (
              <Square className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>
              {allSelected ? 'Bỏ chọn tất cả' : `Chọn tất cả (${allIds.length})`}
            </span>
          </button>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pl-1 border-l border-slate-200">
              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#0D4EA6] text-[11px] font-extrabold tabular-nums">
                Đã chọn {selectedIds.length}
              </span>
              {bulkActions.map((opt) => {
                const key = opt.action + (opt.status || '');
                const isBusy = busyBulk === key;
                const cls = TONE_CLASSES[opt.tone || 'neutral'];
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={busyBulk !== null}
                    onClick={() => handleBulk(opt)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${cls}`}
                  >
                    {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Template, Export & Upload File */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleDownload('template', 'csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            title="Tải file mẫu CSV (mở được trực tiếp bằng Excel)"
          >
            {downloading === 'template-csv' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>Mẫu CSV</span>
          </button>

          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleDownload('template', 'json')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            title="Tải file mẫu định dạng JSON"
          >
            {downloading === 'template-json' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileJson className="w-3.5 h-3.5 text-[#0D4EA6]" />
            )}
            <span>Mẫu JSON</span>
          </button>

          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleDownload('export', 'csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            title="Xuất toàn bộ dữ liệu hiện tại ra file CSV"
          >
            {downloading === 'export-csv' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-slate-600" />
            )}
            <span>Xuất CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B19] hover:bg-[#e55a0c] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-colors"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Tải file lên</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {feedback.kind === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-current opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Upload & Preview & Push Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Tải file dữ liệu ${entityLabel}`}
        >
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Nhập dữ liệu hàng loạt — {entityLabel}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hỗ trợ file CSV (Excel UTF-8) hoặc JSON. Tải file lên để xem trước dữ liệu trước khi đẩy vào hệ thống.
                </p>
              </div>
              <button
                type="button"
                onClick={resetModal}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Quick Template Download Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#0D2E63]">
                  Chưa có file chuẩn? Tải ngay file mẫu có sẵn cột và dòng dữ liệu ví dụ:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownload('template', 'csv')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-blue-200 px-2.5 py-1 text-xs font-bold text-[#0D4EA6] hover:bg-blue-50"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Tải mẫu CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload('template', 'json')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-blue-200 px-2.5 py-1 text-xs font-bold text-[#0D4EA6] hover:bg-blue-50"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    Tải mẫu JSON
                  </button>
                </div>
              </div>

              {/* File Picker Dropzone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0] || null;
                  void handleFilePicked(dropped);
                }}
                className="rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0D4EA6] bg-slate-50/70 p-6 text-center transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={(e) => void handleFilePicked(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <Upload className="w-7 h-7 mx-auto text-[#0D4EA6] mb-2" />
                <p className="text-xs font-bold text-slate-800">
                  {selectedFile ? `Đã chọn: ${selectedFile.name}` : 'Kéo thả file CSV / JSON vào đây hoặc chọn từ máy tính'}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Hệ thống tự động nhận diện trùng lặp (theo slug / sku / mã) để cập nhật, không tạo bản ghi thừa.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0D4EA6] hover:bg-[#0a3c82] px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{selectedFile ? 'Chọn file khác' : 'Chọn file từ máy'}</span>
                </button>
              </div>

              {parseError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Live Loaded File Preview Table */}
              {preview && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-800">
                      Xem trước dữ liệu ({preview.rows.length} dòng · {preview.headers.length} cột · {preview.format.toUpperCase()})
                    </span>
                    {preview.rows.length > 8 && (
                      <span className="text-[11px] text-slate-500">Hiển thị 8 dòng đầu tiên</span>
                    )}
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-2.5 py-2 text-left font-bold text-slate-500">#</th>
                          {preview.headers.map((h) => (
                            <th key={h} className="px-2.5 py-2 text-left font-bold text-slate-700 whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {preview.rows.slice(0, 8).map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/70">
                            <td className="px-2.5 py-1.5 text-slate-400 tabular-nums">{idx + 1}</td>
                            {preview.headers.map((h) => (
                              <td key={h} className="px-2.5 py-1.5 text-slate-700 max-w-[200px] truncate" title={row[h]}>
                                {row[h] || '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Import Summary Result */}
              {importResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs font-extrabold text-emerald-900">
                    <span>Tổng xử lý: {importResult.total}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white">Tạo mới: {importResult.created}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#0D4EA6] text-white">Cập nhật: {importResult.updated}</span>
                    {importResult.failed > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-red-600 text-white">Lỗi: {importResult.failed}</span>
                    )}
                  </div>
                  {importResult.errors && importResult.errors.length > 0 && (
                    <ul className="list-disc pl-5 text-xs text-red-700 space-y-0.5 max-h-28 overflow-y-auto">
                      {importResult.errors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 bg-slate-50/70">
              <button
                type="button"
                onClick={resetModal}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={!selectedFile || !preview || uploading}
                onClick={handlePushImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6B19] hover:bg-[#e55a0c] text-white text-xs font-bold disabled:opacity-50"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>
                  {uploading
                    ? 'Đang đẩy dữ liệu...'
                    : preview
                      ? `Đẩy ${preview.rows.length} dòng lên máy chủ`
                      : 'Đẩy dữ liệu lên'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
