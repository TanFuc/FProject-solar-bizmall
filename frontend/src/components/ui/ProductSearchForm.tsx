'use client';

import { ArrowRight, Package, Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getProducts } from '@/lib/api/client';
import type { ProductCard } from '@/types/bmsolar-api';
import { SearchBrandSuggestions, type SearchBrand } from './SearchBrandSuggestions';

type Category = { slug: string; label: string; image?: string | null };
export type SearchPreview = { products: ProductCard[]; total: number; english: boolean };

function SearchThumbnail({ cover, fallback }: { cover?: string; fallback?: string | null }) {
  const [failed, setFailed] = useState<string[]>([]);
  const image = [cover, fallback].find(url => url && !failed.includes(url));
  return <span className="product-search-thumbnail">
    {image ? <img src={image} alt="" width={64} height={64}
      onError={() => setFailed(current => [...current, image])} /> : <Package size={24} aria-hidden="true" />}
  </span>;
}

export function ProductSearchForm({ english, query = '', id, suggestions = false, categories = [], brands = [], initialPreview, preserveScroll = false, onNavigate, compact = false }: {
  english: boolean;
  query?: string;
  id: string;
  suggestions?: boolean;
  categories?: Category[];
  brands?: SearchBrand[];
  initialPreview?: SearchPreview;
  compact?: boolean;
  preserveScroll?: boolean;
  onNavigate?: () => void;
}) {
  const [text, setText] = useState(query);
  const [category, setCategory] = useState('');
  const term = text.trim();
  const preview = !term && !category && initialPreview?.english === english ? initialPreview : undefined;
  const [result, setResult] = useState<{ term: string; category: string; english: boolean; products: ProductCard[]; total: number }>();
  const t = (vi: string, en: string) => english ? en : vi;
  useEffect(() => { setText(query); }, [query]);
  useEffect(() => {
    if (!suggestions || preview) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const { data, meta } = await getProducts({ search: term, category: category || undefined, pageSize: 6, locale: english ? 'en-US' : 'vi-VN' });
      if (active) setResult({ term, category, english, products: data, total: meta.total });
    }, term ? 180 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [category, english, preview, suggestions, term]);
  const current = preview ?? (result?.term === term && result.category === category && result.english === english ? result : undefined);
  const products = current?.products;
  const queryParams = new URLSearchParams();
  if (term) queryParams.set('q', term);
  if (category) queryParams.set('category', category);
  if (english) queryParams.set('lang', 'en');
  const resultsHref = '/san-pham' + (queryParams.size ? '?' + queryParams.toString() : '');
  return <>
  <Form action="/san-pham" prefetch={false} scroll={!preserveScroll} role="search" className="product-search-form" onSubmit={onNavigate}>
    {english && <input type="hidden" name="lang" value="en" />}
    {category && <input type="hidden" name="category" value={category} />}
    <label htmlFor={id} className="sr-only">{t('Tên sản phẩm, mã thiết bị hoặc thương hiệu', 'Product name, SKU or brand')}</label>
    <div className="product-search-field">
      <Search size={20} aria-hidden="true" />
      <input id={id} type="search" name="q" value={text} maxLength={120} autoComplete="off"
        aria-keyshortcuts={compact ? 'Control+K Meta+K' : undefined}
        onChange={event => setText(event.currentTarget.value)}
        placeholder={compact ? t('Sản phẩm, model, hãng', 'Product, model, brand') : t('Tên sản phẩm, mã model hoặc thương hiệu', 'Product name, SKU or brand')} />
      {compact && <kbd aria-hidden="true">Ctrl K</kbd>}
    </div>
    <button type="submit"><span>{t('Tìm kiếm', 'Search')}</span><ArrowRight size={16} aria-hidden="true" /></button>
  </Form>
  {suggestions && !compact && categories.length > 0 && <div className="product-search-filters" role="group" aria-label={t('Lọc theo danh mục', 'Filter by category')}>
    <button type="button" aria-pressed={!category} onClick={() => setCategory('')}>{t('Tất cả', 'All')}</button>
    {categories.map(option => <button type="button" key={option.slug} aria-pressed={category === option.slug}
      onClick={() => setCategory(option.slug)}>{option.label}</button>)}
  </div>}
  {suggestions && <section className="product-search-suggestions" aria-labelledby={id + '-suggestions'}>
    <div className="product-search-result-heading">
      <h3 id={id + '-suggestions'}>{term ? t('Sản phẩm phù hợp', 'Matching products') : t('Sản phẩm trong danh mục', 'Catalog products')}</h3>
      <p role="status" className="product-search-status">{current ? t(`${current.total} sản phẩm`, `${current.total} products`) : t('Đang tìm…', 'Searching…')}</p>
    </div>
    {current && !products?.length && <div className="product-search-empty">
      <Package size={24} aria-hidden="true" />
      <p>{t('Chưa có sản phẩm phù hợp.', 'No matching products.')}</p>
      {(category || term) && <button type="button" onClick={() => { setCategory(''); setText(''); }}>{t('Xóa bộ lọc', 'Clear filters')}</button>}
    </div>}
    {!!products?.length && <ul>
      {products.map(product => {
        const categoryImage = categories.find(option => option.slug === product.category?.slug)?.image;
        return <li key={product.id}>
        <Link href={`/san-pham/${encodeURIComponent(product.slug)}${english ? '?lang=en' : ''}`}
          prefetch={false} onClick={onNavigate}>
          <SearchThumbnail cover={product.coverMediaUrl} fallback={categoryImage} />
          <div className="product-search-result-copy">
            <small>{[product.brandName, product.category?.name].filter(Boolean).join(' · ')}</small>
            <strong>{product.name}</strong>
            {product.sku && <small className="product-search-model">{product.sku}</small>}
            {!product.coverMediaUrl && categoryImage && <small>{t('Ảnh minh họa danh mục', 'Category illustration')}</small>}
            {product.summary && <p>{product.summary}</p>}
          </div>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </li>;
      })}
    </ul>}
    <SearchBrandSuggestions brands={brands} products={products} term={term} english={english}
      id={id + '-brands'} onNavigate={onNavigate} />
    <Link href={resultsHref} className="product-search-all" onClick={onNavigate}>
      {t('Xem kết quả trong danh mục', 'View results in catalog')}<ArrowRight size={17} aria-hidden="true" />
    </Link>
  </section>}
  </>;
}
