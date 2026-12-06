'use client';

import React, { useRef, useState } from 'react';
import { Film, Link2, Loader2, Trash2, Upload } from 'lucide-react';
import { uploadAdminVideo } from '@/lib/api/admin-image';
import { mediaSource, videoEmbedUrl } from '@/lib/api/content-body';

interface VideoUploadFieldProps {
  label: string;
  value?: string;
  getToken: () => Promise<string>;
  onChange: (url: string) => void;
}

export function VideoUploadField({
  label,
  value = '',
  getToken,
  onChange,
}: VideoUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const validUrl = mediaSource(value);
  const embedSrc = validUrl ? videoEmbedUrl(validUrl) : undefined;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const uploaded = await uploadAdminVideo(file, getToken);
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được video lên máy chủ.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5"
      data-image-upload={busy ? 'pending' : 'idle'}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
          <Film className="w-3.5 h-3.5 text-brand-primary" />
          <span>{label}</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0b3f87] disabled:opacity-50 transition-colors"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{busy ? 'Đang tải video…' : 'Tải video lên'}</span>
          </button>
          {value.trim() && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
              title="Gỡ video"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Gỡ</span>
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogg,.mov,.m4v"
          hidden
          onChange={handleFileChange}
        />
      </div>

      <div className="relative">
        <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="url"
          value={value}
          onChange={(e) => {
            setError('');
            onChange(e.target.value);
          }}
          placeholder="Dán link video MP4, YouTube, Vimeo hoặc bấm Tải video lên (tối đa 100 MB)..."
          className="w-full h-9 rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
        />
      </div>

      {error && (
        <p role="alert" className="text-[11px] font-semibold text-rose-600">
          {error}
        </p>
      )}

      {validUrl && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-900 aspect-video max-h-48">
          {embedSrc ? (
            <iframe
              src={embedSrc}
              title={label}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              src={validUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full h-full object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}
