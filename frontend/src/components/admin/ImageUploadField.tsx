'use client';

import { useEffect, useRef, useState } from 'react';
import { Sparkles, Upload } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api/client';

async function optimizeImageFile(file: File, maxDim = 1400): Promise<{ optimized: File; width: number; height: number; savedBytes: number }> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
    return { optimized: file, width: 0, height: 0, savedBytes: 0 };
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    const origW = img.naturalWidth;
    const origH = img.naturalHeight;
    if (!origW || !origH) {
      return { optimized: file, width: 0, height: 0, savedBytes: 0 };
    }

    const scale = Math.min(1, maxDim / Math.max(origW, origH));
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    // Only re-encode when oversized in pixels or > 450KB
    if (scale === 1 && file.size <= 450 * 1024) {
      return { optimized: file, width: origW, height: origH, savedBytes: 0 };
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { optimized: file, width: origW, height: origH, savedBytes: 0 };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outType = file.type === 'image/png' ? 'image/webp' : 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outType, 0.86));
    if (!blob || blob.size >= file.size) {
      return { optimized: file, width: origW, height: origH, savedBytes: 0 };
    }
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const optimized = new File([blob], `${baseName}.webp`, { type: outType });
    return { optimized, width: targetW, height: targetH, savedBytes: file.size - blob.size };
  } catch {
    return { optimized: file, width: 0, height: 0, savedBytes: 0 };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ImageUploadField({
  label,
  value,
  assetId,
  getToken,
  onUpload,
  onUrlChange,
  storefrontPreview = false,
  recommendedHint,
}: {
  label: string;
  value?: string;
  assetId?: string | null;
  getToken: () => Promise<string>;
  onUpload: (asset: { id: string; url: string }) => void;
  onUrlChange?: (url: string) => void;
  storefrontPreview?: boolean;
  recommendedHint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [optNote, setOptNote] = useState('');
  const [savedImage, setSavedImage] = useState<{ id: string; url: string }>();
  const getAccessToken = useRef(getToken);
  getAccessToken.current = getToken;

  useEffect(() => {
    if (value || !assetId) return;
    const request = new AbortController();
    void getAccessToken
      .current()
      .then(async (token) => {
        const response = await fetch(API_BASE_URL + '/admin/media/' + encodeURIComponent(assetId), {
          headers: { Authorization: 'Bearer ' + token },
          signal: request.signal,
        });
        if (!response.ok) return;
        const { data } = await response.json();
        if (!request.signal.aborted && typeof data?.url === 'string') setSavedImage({ id: assetId, url: data.url });
      })
      .catch(() => {});
    return () => request.abort();
  }, [assetId, value]);

  const previewUrl = value || (savedImage && savedImage.id === assetId ? savedImage.url : undefined);

  async function upload(file: File) {
    setError('');
    setOptNote('');
    if (file.size > 25 * 1024 * 1024) {
      setError('Ảnh cần nhỏ hơn 25 MB.');
      return;
    }
    setBusy(true);
    try {
      const { optimized, width, height, savedBytes } = await optimizeImageFile(file);
      const token = await getToken();
      const body = new FormData();
      body.append('file', optimized);
      const response = await fetch(API_BASE_URL + '/admin/media/upload', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
        body,
      });
      const result = await response.json();
      if (!response.ok || typeof result.data?.id !== 'string' || typeof result.data?.url !== 'string') {
        throw new Error(result.error?.message || 'Không tải được ảnh.');
      }
      if (width > 0 && height > 0) {
        const kbSaved = savedBytes > 0 ? ` · đã tối ưu nhẹ hơn ${Math.round(savedBytes / 1024)} KB` : '';
        setOptNote(`Kích thước chuẩn hóa: ${width}×${height}px${kbSaved}`);
      }
      if (field.current) onUpload(result.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được ảnh.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={field} className="space-y-2" aria-busy={busy} data-image-upload={busy ? 'pending' : 'idle'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase text-slate-700">{label}</p>
        {recommendedHint && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Sparkles size={12} className="text-[#ff6b19]" aria-hidden="true" />
            {recommendedHint}
          </span>
        )}
      </div>

      {previewUrl &&
        (storefrontPreview ? (
          <div className="rounded-xl border border-slate-200 bg-[#f8fafd] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Mô phỏng hiển thị thực tế (Tỷ lệ 4:3 chuẩn giao diện)
            </p>
            <div className="relative mx-auto w-full max-w-[340px] aspect-[4/3] rounded-lg border border-slate-200 bg-white flex items-center justify-center p-3 overflow-hidden">
              <img src={previewUrl} alt={label} className="max-h-full max-w-full object-contain" />
            </div>
          </div>
        ) : (
          <div className="inline-flex rounded-lg border border-slate-200 bg-[#f8fafd] p-1.5">
            <img src={previewUrl} alt={label} className="h-24 w-32 rounded object-contain bg-white" />
          </div>
        ))}

      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void upload(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50"
        >
          <Upload size={15} /> {busy ? 'Đang tối ưu & tải ảnh…' : 'Tải ảnh từ máy (tự tối ưu)'}
        </button>
        {optNote && <span className="text-[11px] font-semibold text-emerald-700">{optNote}</span>}
      </div>

      {onUrlChange && (
        <label className="block text-xs text-slate-600">
          Hoặc nhập URL ảnh
          <input
            type="text"
            value={value || ''}
            disabled={busy}
            onChange={(event) => onUrlChange(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
