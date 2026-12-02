'use client';

import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '@/lib/api/client';
import { object } from '@/lib/api/blocks';
import { ImageUploadField } from './ImageUploadField';
import { resolveInternalRoute } from '@/lib/utils/routes';

type Item = { id: string; label: string; description: string; href: string; imageUrl: string; priceText: string; quoteVnd: number; sortOrder: number; parentId: string; depth: number };
const empty: Item = { id: '', label: '', description: '', href: '', imageUrl: '', priceText: '', quoteVnd: 0, sortOrder: 0, parentId: '', depth: 0 };
const text = (value: unknown) => typeof value === 'string' ? value : '';

function flatten(value: unknown, parentId = '', depth = 0): Item[] {
  if (!Array.isArray(value)) return [];
  return value.filter(object).flatMap(row => [{
    id: text(row.id), label: text(row.label), description: text(row.description),
    href: resolveInternalRoute(text(row.targetRef) || text(row.externalUrl)), imageUrl: text(row.imageUrl), priceText: text(row.priceText), quoteVnd: typeof row.quoteVnd === "number" ? row.quoteVnd : 0, parentId, depth,
    sortOrder: typeof row.sortOrder === 'number' ? row.sortOrder : 0,
  }, ...flatten(row.children, text(row.id), depth + 1)]);
}

export function NavigationEditor({ getToken }: { getToken: () => Promise<string> }) {
  const token = useRef(getToken);
  token.current = getToken;
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<{ name: string; slug: string }[]>([]);
  const [categoryName, setCategoryName] = useState('');
  const [form, setForm] = useState<Item>(empty);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function call(path: string, options: RequestInit = {}) {
    const response = await fetch(API_BASE_URL + path, {
      ...options, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + await token.current(), 'Content-Type': 'application/json' },
    });
    if (response.status === 204) return;
    const result: unknown = await response.json();
    if (!response.ok) throw new Error(object(result) && object(result.error) ? text(result.error.message) : 'Không xử lý được menu.');
    return object(result) ? result.data : undefined;
  }

  async function refresh() { setItems(flatten(await call('/admin/navigation'))); }
  useEffect(() => { void refresh().catch(cause => setError(cause.message)); }, []);
  async function loadCategories() {
    const rows = await call('/admin/product-categories');
    if (Array.isArray(rows)) {
      setCategories(rows.filter(object).flatMap(row => typeof row.name === 'string' && typeof row.slug === 'string' ? [{ name: row.name, slug: row.slug }] : []));
    }
  }
  const update = (values: Partial<Item>) => setForm(current => ({ ...current, ...values }));
  const run = async (work: () => Promise<unknown>, success: string) => {
    setBusy(true); setError(''); setMessage('');
    try { await work(); await refresh(); setForm(empty); setMessage(success); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không xử lý được menu.'); }
    finally { setBusy(false); }
  };
  return <section className="media-manager !m-0 !max-w-none !p-0">
    <h1 className="mb-4 text-2xl font-bold">Menu đầu trang</h1>
    {error && <p role="alert" className="media-error">{error}</p>}
    {message && <p role="status" className="media-success">{message}</p>}
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="media-panel">
        <h2>Mục đang hiển thị</h2>
        <ul className="mt-4 space-y-2">
          {items.map(item => <li key={item.id} className={item.parentId ? 'ml-5' : ''}>
            <button type="button" disabled={busy} onClick={() => setForm(item)} className="w-full !text-left">
              {item.label}
            </button>
          </li>)}
        </ul>
      </section>
      <form className="media-panel" onSubmit={event => {
        event.preventDefault();
        if (event.currentTarget.querySelector('[data-image-upload="pending"]')) return;
        void run(() => call('/admin/navigation/items' + (form.id ? '/' + form.id : ''), {
          method: form.id ? 'PUT' : 'POST',
          body: JSON.stringify({ label: form.label, description: form.description, href: form.href, imageUrl: form.imageUrl, priceText: form.priceText, quoteVnd: form.quoteVnd, parentId: form.parentId || null, sortOrder: form.sortOrder }),
        }), 'Đã lưu mục menu.');
      }}>
        <h2>{form.id ? 'Sửa mục menu' : 'Thêm mục menu'}</h2>
        <fieldset disabled={busy} className="min-w-0">
          <label>Tên mục<input required maxLength={100} value={form.label} onChange={e => update({ label: e.target.value })} /></label>
          <label>Đường dẫn<input required maxLength={500} placeholder="/san-pham" value={form.href} onChange={e => update({ href: e.target.value })} /></label>
          <details className="my-3" onToggle={event => {
            if (event.currentTarget.open) void loadCategories().catch(cause => setError(cause.message));
          }}>
            <summary className="cursor-pointer font-semibold">Liên kết với danh mục sản phẩm</summary>
            <label>Danh mục<select value={form.href} onChange={e => update({ href: e.target.value })}>
              <option value={form.href}>Chọn danh mục</option>
              {categories.filter(row => form.href !== '/san-pham?category=' + encodeURIComponent(row.slug)).map(row =>
                <option key={row.slug} value={'/san-pham?category=' + encodeURIComponent(row.slug)}>{row.name}</option>)}
            </select></label>
            <label>Tên danh mục mới<input maxLength={150} value={categoryName} onChange={e => setCategoryName(e.target.value)} /></label>
            <button type="button" disabled={!categoryName.trim()} onClick={async () => {
              setBusy(true); setError('');
              try {
                const row = await call('/admin/product-categories', { method: 'POST', body: JSON.stringify({ name: categoryName.trim() }) });
                if (!object(row) || typeof row.slug !== 'string') throw new Error('Không đọc được danh mục mới.');
                update({ href: '/san-pham?category=' + encodeURIComponent(row.slug) });
                setCategoryName('');
                await loadCategories();
              } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không tạo được danh mục.'); }
              finally { setBusy(false); }
            }}>Tạo danh mục và điền đường dẫn</button>
          </details>
          <label>Mô tả<textarea maxLength={255} value={form.description} onChange={e => update({ description: e.target.value })} /></label>
          <label>Báo giá lắp đặt tham khảo (VNĐ)<input type="number" min={0} max={100000000000000} step={1} value={form.quoteVnd || ""} onChange={e => update({ quoteVnd: Number(e.target.value) })} /></label>
          <label>Giá hiển thị<input maxLength={100} value={form.priceText} onChange={e => update({ priceText: e.target.value })} /></label>
          <label>Nhóm cha<select value={form.parentId} onChange={e => update({ parentId: e.target.value })}>
            <option value="">Menu chính</option>
            {items.filter(item => item.id !== form.id && item.depth < 3)
              .map(item => <option key={item.id} value={item.id}>{'↳ '.repeat(item.depth)}{item.label}</option>)}
          </select></label>
          <label>Thứ tự<input type="number" required value={form.sortOrder} onChange={e => update({ sortOrder: Number(e.target.value) })} /></label>
          <ImageUploadField label="Ảnh mục menu" getToken={getToken} value={form.imageUrl}
            onUpload={asset => update({ imageUrl: asset.url })} onUrlChange={imageUrl => update({ imageUrl })} />
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit">Lưu mục menu</button>
            {form.id && <>
              <button type="button" onClick={() => setForm(empty)}>Thêm mục mới</button>
              <button type="button" onClick={() => {
                if (window.confirm('Xóa mục này và các mục con?')) void run(() => call('/admin/navigation/items/' + form.id, { method: 'DELETE' }), 'Đã xóa mục menu.');
              }}>Xóa</button>
            </>}
          </div>
        </fieldset>
      </form>
    </div>
  </section>;
}
