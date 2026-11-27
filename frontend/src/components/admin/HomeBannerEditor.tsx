'use client';

import { useState } from 'react';
import { ImageUploadField } from './ImageUploadField';
import { API_BASE_URL } from '@/lib/api/client';
import { object } from '@/lib/api/blocks';

const records = (value: unknown) => Array.isArray(value) ? value.filter(object) : [];
const text = (value: unknown) => typeof value === 'string' ? value : '';
const json = (body: unknown) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function HomeBannerEditor({ getToken }: { getToken: () => Promise<string> }) {
  const [draft, setDraft] = useState<{ id: string; revision: string; blocks: Record<string, unknown>[]; seo: string | null }>();
  const [locale, setLocale] = useState('vi-VN');
  const [slides, setSlides] = useState<{ key: string; data: Record<string, unknown> }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const call = async (path: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers);
    headers.set('Authorization', 'Bearer ' + await getToken());
    const response = await fetch(API_BASE_URL + path, { ...options, headers, cache: 'no-store' });
    const payload: unknown = await response.json();
    if (!response.ok) throw new Error(object(payload) && object(payload.error) ? text(payload.error.message) || `HTTP ${response.status}` : `HTTP ${response.status}`);
    return object(payload) ? payload.data : undefined;
  };
  async function run(work: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('');
    try { await work(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thực hiện được yêu cầu.'); }
    finally { setBusy(false); }
  }
  async function load() {
    setDraft(undefined);
    setSlides([]);
    const pages = records(await call('/admin/pages?pageSize=100'));
    const home = pages.find(page => page.pageKey === 'home' && page.locale === locale);
    if (!home || !text(home.id)) throw new Error('Chưa có trang chủ cho ngôn ngữ này. Tạo trang trong Ảnh & nội dung trước.');
    const id = text(home.id);
    const page = await call('/admin/pages/' + id);
    if (!object(page)) throw new Error('Không đọc được trang chủ.');
    const revision = records(page.revisions).find(row => row.id === (page.currentDraftRevisionId || page.publishedRevisionId));
    if (!revision || !text(revision.id)) throw new Error('Trang chủ chưa có bản nội dung.');
    const blocks = records(JSON.parse(text(revision.blocksJson)));
    const hero = blocks.find(block => block.type === 'heroCarousel');
    setSlides(records(object(hero?.data) ? hero.data.slides : undefined).map(data => ({ key: crypto.randomUUID(), data })));
    setDraft({ id, revision: text(revision.id), blocks, seo: text(revision.seoJson) || null });
  }
  async function publish() {
    if (!draft) return;
    const path = '/admin/pages/' + draft.id;
    const latest = await call(path);
    if (!object(latest) || (latest.currentDraftRevisionId || latest.publishedRevisionId) !== draft.revision) {
      throw new Error('Trang đã được chỉnh sửa ở phiên khác. Hãy tải lại banner.');
    }
    const blocks = structuredClone(draft.blocks);
    const hero = blocks.find(block => block.type === 'heroCarousel');
    const data = { ...(object(hero?.data) ? hero.data : {}), slides: slides.map(slide => slide.data) };
    if (hero) hero.data = data;
    else if (slides.length) blocks.unshift({ id: 'home-banner', type: 'heroCarousel', version: 1, enabled: true, sortOrder: 0, visibility: 'all', data });
    await call(path + '/revisions', json({ blocksJson: JSON.stringify(blocks), seoJson: draft.seo }));
    await call(path + '/publish', json({}));
    await load();
    setMessage('Đã xuất bản banner trang chủ.');
  }
  const update = (key: string, patch: Record<string, unknown>) => setSlides(current => current.map(slide =>
    slide.key === key ? { ...slide, data: { ...slide.data, ...patch } } : slide));
  function move(index: number, offset: number) {
    setSlides(current => {
      const source = current[index];
      const target = current[index + offset];
      if (!source || !target) return current;
      const next = [...current];
      next[index] = target;
      next[index + offset] = source;
      return next;
    });
  }
  return <section className="media-manager !m-0 !max-w-none !p-0">
    <h1 className="mb-4 text-xl font-bold">Banner trang chủ</h1>
    <div className="media-panel">
      <label>Ngôn ngữ<select value={locale} disabled={busy} onChange={event => { setLocale(event.target.value); setDraft(undefined); setSlides([]); setError(''); setMessage(''); }}>
        <option value="vi-VN">Tiếng Việt</option><option value="en-US">English</option>
      </select></label>
      <button type="button" disabled={busy} onClick={() => void run(load)}>Tải banner</button>
    </div>
    {error && <p role="alert" className="media-error">{error}</p>}
    {message && <p role="status" className="media-success">{message}</p>}
    {draft && <form onSubmit={event => {
      event.preventDefault();
      if (!event.currentTarget.querySelector('[data-image-upload="pending"]')) void run(publish);
    }}>
      <fieldset disabled={busy} className="min-w-0">
        {slides.map(({ key, data }, index) => <section key={key} className="media-panel my-4">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto">Banner {index + 1}</h2>
            <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>Lên</button>
            <button type="button" disabled={index === slides.length - 1} onClick={() => move(index, 1)}>Xuống</button>
            <button type="button" onClick={() => setSlides(current => current.filter(slide => slide.key !== key))}>Xóa</button>
          </div>
          {([['title', 'Tiêu đề'], ['accentPhrase', 'Dòng nhấn mạnh'], ['subtitle', 'Mô tả']] as const).map(([field, label]) =>
            <label key={field}>{label}<input required={field === 'title'} value={text(data[field])} onChange={event => update(key, { [field]: event.target.value })} /></label>)}
          <div className="grid gap-4 sm:grid-cols-2">
            {(['desktop', 'mobile'] as const).map(device => <div key={device}>
              <ImageUploadField label={device === 'desktop' ? 'Ảnh desktop' : 'Ảnh mobile'} getToken={getToken}
                assetId={text(data[device + 'MediaId'])} value={text(data[device + 'MediaUrl'])}
                onUpload={asset => update(key, { [device + 'MediaId']: asset.id, [device + 'MediaUrl']: asset.url })} />
              {!!(data[device + 'MediaId'] || data[device + 'MediaUrl']) && <button type="button" className="mt-2" onClick={() => update(key, { [device + 'MediaId']: '', [device + 'MediaUrl']: '' })}>Gỡ ảnh</button>}
            </div>)}
          </div>
          <p className="mt-3 text-sm text-slate-600">Ảnh tải lên được tạo bản theo kích thước. Nếu để trống ảnh mobile, website dùng bản nhỏ hơn của ảnh desktop khi có.</p>
        </section>)}
        <div className="media-panel flex flex-wrap gap-3">
          <button type="button" onClick={() => setSlides(current => [...current, { key: crypto.randomUUID(), data: { title: '', desktopMediaId: '' } }])}>Thêm banner</button>
          <button type="submit">{busy ? 'Đang lưu…' : 'Lưu & xuất bản'}</button>
        </div>
      </fieldset>
    </form>}
  </section>;
}
