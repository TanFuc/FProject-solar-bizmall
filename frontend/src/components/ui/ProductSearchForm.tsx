'use client';

import { ArrowRight, Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getProducts } from '@/lib/api/client';
import type { ProductCard } from '@/types/bmsolar-api';

export function ProductSearchForm({ english, query = '', id, suggestions = false, preserveScroll = false, onNavigate }: {
  english: boolean;
  query?: string;
  id: string;
  suggestions?: boolean;
  preserveScroll?: boolean;
  onNavigate?: () => void;
}) {
  const [text, setText] = useState(query);
  const term = text.trim();
  const [result, setResult] = useState<{ term: string; english: boolean; products: ProductCard[] }>();
  const t = (vi: string, en: string) => english ? en : vi;
  useEffect(() => { setText(query); }, [query]);
  useEffect(() => {
    if (!suggestions || term.length === 1) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const { data } = await getProducts({ search: term, pageSize: 6, locale: english ? 'en-US' : 'vi-VN' });
      if (active) setResult({ term, english, products: data });
    }, term ? 300 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [english, suggestions, term]);
  const products = result?.term === term && result.english === english ? result.products : undefined;
  return <>
  <Form action="/san-pham" prefetch={false} scroll={!preserveScroll} role="search" className="product-search-form" onSubmit={onNavigate}>
    {english && <input type="hidden" name="lang" value="en" />}
    <label htmlFor={id} className="sr-only">{t('Tên sản phẩm hoặc mã thiết bị', 'Product name or SKU')}</label>
    <div className="product-search-field">
      <Search size={20} aria-hidden="true" />
      <input id={id} type="search" name="q" value={text} maxLength={120} autoComplete="off"
        onChange={event => setText(event.currentTarget.value)}
        placeholder={t('Tên sản phẩm hoặc mã model', 'Product name or SKU')} />
    </div>
    <button type="submit">{t('Tìm kiếm', 'Search')}<ArrowRight size={16} aria-hidden="true" /></button>
  </Form>
  {suggestions && <section className="product-search-suggestions" aria-labelledby={id + '-suggestions'}>
    <h3 id={id + '-suggestions'}>{term ? t('Sản phẩm phù hợp', 'Matching products') : t('Sản phẩm gợi ý', 'Suggested products')}</h3>
    <p role="status" className={products?.length ? 'sr-only' : 'product-search-status'}>
      {term.length === 1 ? t('Nhập thêm một ký tự để xem gợi ý.', 'Enter one more character to see suggestions.')
        : !products ? t('Đang tải gợi ý…', 'Loading suggestions…')
        : products.length ? t(`${products.length} sản phẩm.`, `${products.length} products.`)
        : t('Chưa có sản phẩm gợi ý.', 'No product suggestions available.')}
    </p>
    {!!products?.length && <ul>
      {products.map(product => <li key={product.id}>
        <Link href={`/san-pham/${encodeURIComponent(product.slug)}${english ? '?lang=en' : ''}`}
          prefetch={false} onClick={onNavigate}>
          <span><strong>{product.name}</strong>{product.sku && <small>{product.sku}</small>}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </li>)}
    </ul>}
  </section>}
  </>;
}
