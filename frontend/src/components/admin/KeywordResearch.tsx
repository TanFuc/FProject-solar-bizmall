'use client';

import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '@/lib/api/client';
import { object } from '@/lib/api/blocks';
import { listKeywordSources, readKeywordSource, sourceLabels, type KeywordSource } from '@/lib/seo/keywordSources';
import { SeoPagesAuditPanel } from './SeoPagesAuditPanel';
import type { ContentLocale } from '@/types/bmsolar-api';

type Suggestions = { keywords: string[]; hashtags: string[] };
type SavedSuggestions = Suggestions & { entityKind: string; entityId: string; title: string; updatedAt: string };
type IndexingLogEntry = {
  timestamp: string;
  channel: string;
  eventType: string;
  url: string;
  success: boolean;
  httpStatus?: number;
  message: string;
};
type IndexingStatusPayload = {
  status: {
    webPublicUrl: string;
    sitemapUrl: string;
    revalidateConfigured: boolean;
    googleGscConfigured: boolean;
    googleGscSiteUrl: string;
    googleServiceAccountHint?: string;
    googleIndexingApiEnabled: boolean;
    indexNowConfigured: boolean;
    recentEvents: IndexingLogEntry[];
  };
  counts: {
    products: number;
    articles: number;
    projects: number;
    solutions: number;
    pages: number;
    turnkeyPackages: number;
    staticCore: number;
  };
};

export function KeywordResearch({ getToken }: { getToken: () => Promise<string> }) {
  const worker = useRef<Worker | null>(null);
  const [result, setResult] = useState<Suggestions>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const token = useRef(getToken);
  token.current = getToken;
  const [indexingData, setIndexingData] = useState<IndexingStatusPayload | null>(null);
  const [pingBusy, setPingBusy] = useState(false);
  const [pingNotice, setPingNotice] = useState('');
  const [source, setSource] = useState<KeywordSource | ''>('');
  const [locale, setLocale] = useState<ContentLocale>('vi-VN');
  const [page, setPage] = useState(1);
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [listing, setListing] = useState<Awaited<ReturnType<typeof listKeywordSources>>>();
  const [automatic, setAutomatic] = useState<SavedSuggestions[]>([]);
  const [autoPage, setAutoPage] = useState(1);
  const [autoTotal, setAutoTotal] = useState(1);
  const [autoError, setAutoError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/admin/seo/indexing-status`, {
          headers: { Authorization: 'Bearer ' + await token.current() },
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!controller.signal.aborted && json?.data?.status) {
          setIndexingData(json.data as IndexingStatusPayload);
        }
      } catch {}
    })();
    return () => controller.abort();
  }, []);

  const handlePingNow = async () => {
    setPingBusy(true);
    setPingNotice('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/seo/ping-search-engines`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + await token.current(),
        },
        body: JSON.stringify({ canonicalPath: '/' }),
      });
      const json = await res.json();
      if (res.ok && json?.data?.status) {
        setIndexingData((prev) =>
          prev ? { ...prev, status: json.data.status } : prev
        );
        setPingNotice('Đã gửi yêu cầu làm mới Sitemap & báo Google / Search Engines thành công.');
      } else {
        setPingNotice('Không thể gửi tín hiệu index lúc này.');
      }
    } catch {
      setPingNotice('Lỗi kết nối khi gửi tín hiệu index.');
    } finally {
      setPingBusy(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    setAutoError('');
    void (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/seo/automatic-keywords?page=${autoPage}&pageSize=20`, {
          headers: { Authorization: 'Bearer ' + await token.current() }, signal: controller.signal, cache: 'no-store',
        });
        const payload: unknown = await response.json();
        if (!response.ok || !object(payload) || !Array.isArray(payload.data)) throw new Error();
        const rows = payload.data.filter(object).flatMap(row =>
          typeof row.entityKind === 'string' && typeof row.entityId === 'string' && typeof row.title === 'string' && typeof row.updatedAt === 'string' &&
          Array.isArray(row.keywords) && row.keywords.every((word): word is string => typeof word === 'string') &&
          Array.isArray(row.hashtags) && row.hashtags.every((word): word is string => typeof word === 'string') ?
            [{ entityKind: row.entityKind, entityId: row.entityId, title: row.title, updatedAt: row.updatedAt, keywords: row.keywords, hashtags: row.hashtags }] : []);
        if (!controller.signal.aborted) {
          setAutomatic(rows);
          setAutoTotal(object(payload.meta) && typeof payload.meta.totalPages === 'number' ? payload.meta.totalPages : 1);
        }
      } catch {
        if (!controller.signal.aborted) setAutoError('Không tải được từ khóa tự động.');
      }
    })();
    return () => controller.abort();
  }, [autoPage]);
  useEffect(() => () => { worker.current?.terminate(); worker.current = null; }, []);
  useEffect(() => {
    setListing(undefined);
    setListError('');
    setSlug('');
    if (!source) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    void (async () => {
      try {
        const cmsPages: { slug: string; title: string }[] = [];
        if (source === 'page') {
          const auth = await token.current();
          for (let current = 1; ; current++) {
            const response = await fetch(`${API_BASE_URL}/admin/pages?pageSize=100&page=${current}`, {
              headers: { Authorization: 'Bearer ' + auth }, signal: controller.signal, cache: 'no-store',
            });
            const payload: unknown = await response.json();
            if (!response.ok || !object(payload) || !Array.isArray(payload.data)) throw new Error('Không tải được danh sách trang CMS.');
            for (const row of payload.data.filter(object)) {
              if (row.locale === locale && row.publicationState === 'published' && typeof row.pageKey === 'string' && typeof row.title === 'string') {
                cmsPages.push({ slug: row.pageKey, title: row.title });
              }
            }
            if (!object(payload.meta) || typeof payload.meta.totalPages !== 'number' || current >= payload.meta.totalPages || !payload.data.length) break;
          }
        }
        const data = await listKeywordSources(source, locale, page, cmsPages);
        if (!controller.signal.aborted) setListing(data);
      } catch {
        if (!controller.signal.aborted) setListError('Không tải được danh sách nội dung.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [source, locale, page]);

  return <section className="media-manager !m-0 !max-w-none !p-0">
    <h1 className="mb-4 text-xl font-bold">SEO, Kiểm Tra Toàn Trang &amp; Tự Động Index Google</h1>

    <SeoPagesAuditPanel
      getToken={getToken}
      onIndexed={() => {
        void (async () => {
          try {
            const res = await fetch(`${API_BASE_URL}/admin/seo/indexing-status`, {
              headers: { Authorization: 'Bearer ' + (await token.current()) },
              cache: 'no-store',
            });
            if (!res.ok) return;
            const json = await res.json();
            if (json?.data?.status) setIndexingData(json.data as IndexingStatusPayload);
          } catch {}
        })();
      }}
    />

    {indexingData && (
      <section className="media-panel mb-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2>Tự động Index Google &amp; Sitemap Toàn Site</h2>
            <p className="mt-1 text-xs text-slate-600">
              Mỗi khi tạo/xuất bản/import sản phẩm, bài viết, dự án, giải pháp hoặc trang CMS mới, hệ thống tự động cập nhật{' '}
              <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="font-mono text-brand-primary underline">/sitemap.xml</a>,
              làm mới cache Next.js và gửi tín hiệu lên Google Search Console &amp; IndexNow.
            </p>
          </div>
          <button
            type="button"
            disabled={pingBusy}
            onClick={handlePingNow}
            className="shrink-0 rounded-xl bg-[#0d4ea6] hover:bg-[#0a3c82] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {pingBusy ? 'Đang gửi...' : 'Gửi Sitemap & Index Ngay'}
          </button>
        </div>

        {pingNotice && (
          <p className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900">
            {pingNotice}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500 font-semibold">Sitemap.xml động</p>
            <p className="mt-1 font-extrabold text-emerald-700">
              Đang bật ({indexingData.counts.staticCore + indexingData.counts.products + indexingData.counts.articles + indexingData.counts.projects + indexingData.counts.solutions} URL)
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500 font-semibold">Next.js Revalidate</p>
            <p className={`mt-1 font-extrabold ${indexingData.status.revalidateConfigured ? 'text-emerald-700' : 'text-amber-700'}`}>
              {indexingData.status.revalidateConfigured ? 'Đã kết nối HMAC' : 'Chưa đặt CMS_REVALIDATE_SECRET'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500 font-semibold">Google Search Console API</p>
            <p className={`mt-1 font-extrabold ${indexingData.status.googleGscConfigured ? 'text-emerald-700' : 'text-amber-700'}`}>
              {indexingData.status.googleGscConfigured ? 'Tự động gửi Google' : 'Cần GOOGLE_SERVICE_ACCOUNT_JSON'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500 font-semibold">IndexNow (Bing/Yandex)</p>
            <p className={`mt-1 font-extrabold ${indexingData.status.indexNowConfigured ? 'text-emerald-700' : 'text-amber-700'}`}>
              {indexingData.status.indexNowConfigured ? 'Tự động gửi URL mới' : 'Chưa đặt INDEXNOW_KEY'}
            </p>
          </div>
        </div>

        {indexingData.status.recentEvents.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Thời gian</th>
                  <th className="px-3 py-2">Kênh</th>
                  <th className="px-3 py-2">URL</th>
                  <th className="px-3 py-2">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {indexingData.status.recentEvents.slice(0, 8).map((ev, idx) => (
                  <tr key={`${ev.timestamp}-${idx}`}>
                    <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px] text-slate-500">
                      {new Date(ev.timestamp).toLocaleTimeString('vi-VN')}
                    </td>
                    <td className="px-3 py-2 font-bold text-slate-700">{ev.channel}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600 max-w-xs truncate">{ev.url}</td>
                    <td className={`px-3 py-2 font-semibold ${ev.success ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {ev.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )}

    <section className="media-panel mb-5">
      <h2>Từ khóa tự động theo nội dung</h2>
      <p className="mb-4 text-sm text-slate-600">Hệ thống lưu gợi ý khi tạo hoặc cập nhật sản phẩm, dự án, bài viết, giải pháp, trang CMS, danh mục và thương hiệu.</p>
      {autoError && <p role="alert" className="media-error">{autoError}</p>}
      {!automatic.length && !autoError && <p className="text-sm text-slate-600">Chưa có từ khóa đã lưu. Các nội dung cũ sẽ có gợi ý sau lần lưu tiếp theo.</p>}
      <ul className="divide-y divide-slate-200">
        {automatic.map(row => <li key={row.entityKind + row.entityId} className="py-4">
          <h3 className="font-semibold">{row.title}</h3>
          <p className="mt-1 text-sm text-slate-700">{row.keywords.join(' · ')}</p>
          <p className="mt-2 break-words text-sm text-blue-800">{row.hashtags.join(' ')}</p>
        </li>)}
      </ul>
      {autoTotal > 1 && <div className="mt-4 flex items-center gap-3">
        <button type="button" disabled={autoPage === 1} onClick={() => setAutoPage(autoPage - 1)}>Trang trước</button>
        <span>{autoPage} / {autoTotal}</span>
        <button type="button" disabled={autoPage >= autoTotal} onClick={() => setAutoPage(autoPage + 1)}>Trang sau</button>
      </div>}
    </section>
    <form className="media-panel max-w-2xl" onSubmit={async event => {
      event.preventDefault();
      const input = new FormData(event.currentTarget);
      setError('');
      setResult(undefined);
      setBusy(true);
      try {
        const option = listing?.options.find(item => item.slug === slug);
        if (source && !option) throw new Error('Hãy chọn nội dung cần phân tích.');
        const data = source && option ? await readKeywordSource(source, option, locale) : {
          topic: String(input.get('topic') ?? '').trim(),
          context: String(input.get('context') ?? ''),
          seeds: String(input.get('seeds') ?? ''),
        };
        if (!data.topic) throw new Error('Hãy nhập chủ đề cần phân tích.');
        if (!worker.current) {
          const next = new Worker(new URL('../../lib/seo/keyword.worker.ts', import.meta.url));
          next.onmessage = (response: MessageEvent<Suggestions>) => {
            setResult(response.data);
            setBusy(false);
          };
          next.onerror = () => {
            next.terminate();
            worker.current = null;
            setBusy(false);
            setError('Không tạo được gợi ý. Hãy thử lại.');
          };
          worker.current = next;
        }
        worker.current.postMessage(data);
      } catch (cause) {
        setBusy(false);
        setError(cause instanceof Error ? cause.message : 'Không tạo được gợi ý.');
      }
    }}>
      <label>Nguồn nội dung<select value={source} disabled={busy} onChange={event => {
        const value = event.target.value;
        setSource(Object.keys(sourceLabels).find((key): key is KeywordSource => key === value) ?? '');
        setPage(1); setResult(undefined);
      }}>
        <option value="">Nhập chủ đề thủ công</option>
        {Object.entries(sourceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {source ? <>
        <label>Ngôn ngữ<select value={locale} disabled={busy} onChange={event => { setLocale(event.target.value === 'en-US' ? 'en-US' : 'vi-VN'); setPage(1); setResult(undefined); }}>
          <option value="vi-VN">Tiếng Việt</option><option value="en-US">English</option>
        </select></label>
        <label>Nội dung<select required value={slug} disabled={loading || busy || !listing?.options.length} onChange={event => { setSlug(event.target.value); setResult(undefined); }}>
          <option value="">{loading ? 'Đang tải…' : 'Chọn nội dung'}</option>
          {listing?.options.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </select></label>
        {listError && <p role="alert" className="media-error">{listError}</p>}
        {listing && !listing.options.length && <p role="status" className="mb-3 text-sm text-slate-600">Chưa có nội dung đã xuất bản cho nguồn này.</p>}
        {listing && listing.totalPages > 1 && <div className="mb-4 flex items-center gap-3">
          <button type="button" disabled={busy || page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
          <span>{page} / {listing.totalPages}</span>
          <button type="button" disabled={busy || page >= listing.totalPages} onClick={() => setPage(page + 1)}>Trang sau</button>
        </div>}
      </> : <>
      <label>Chủ đề hoặc tên sản phẩm<input name="topic" required maxLength={120} /></label>
      <label>Mô tả nội dung<textarea name="context" rows={4} maxLength={2500} /></label>
      <label>Từ khóa tham khảo<textarea name="seeds" rows={3} maxLength={1000} placeholder="Mỗi cụm từ một dòng" /></label>
      </>}
      <button type="submit" disabled={busy || (!!source && (loading || !slug))}>{busy ? 'Đang tạo…' : 'Tạo gợi ý'}</button>
    </form>
    {error && <p role="alert" className="media-error">{error}</p>}
    {result && <div className="mt-4 grid gap-4 md:grid-cols-2">
      <section className="media-panel min-w-0"><h2>Từ khóa đề xuất</h2><textarea aria-label="Từ khóa đề xuất" rows={8} readOnly value={result.keywords.join('\n')} /></section>
      <section className="media-panel min-w-0"><h2>Hashtag mạng xã hội</h2><textarea aria-label="Hashtag mạng xã hội" rows={8} readOnly value={result.hashtags.join(' ')} /></section>
    </div>}
  </section>;
}
