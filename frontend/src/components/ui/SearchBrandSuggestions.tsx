'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { removeVietnameseDiacritics } from '@/lib/seo/hashtagPipeline';
import type { equipmentBrandSuggestions } from '@/lib/utils/equipment-directory';
import type { ProductCard } from '@/types/bmsolar-api';

export type SearchBrand = ReturnType<typeof equipmentBrandSuggestions>[number];

function brandKey(name: string) {
  return removeVietnameseDiacritics(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function BrandImage({ brand, cover, english }: { brand: SearchBrand; cover?: string; english: boolean }) {
  const [failed, setFailed] = useState<string[]>([]);
  const image = [brand.logo, cover, brand.illustration].find(url => url && !failed.includes(url));
  const illustrative = image && image !== brand.logo;
  return <div className="product-search-brand-image">
    {image ? <img src={image} alt="" width={148} height={80} loading="lazy"
      onError={() => setFailed(current => [...current, image])} /> : <span aria-hidden="true">{brand.name.slice(0, 2).toUpperCase()}</span>}
    {illustrative && <small>{english ? 'Illustrative image' : 'Ảnh minh họa'}</small>}
  </div>;
}

export function SearchBrandSuggestions({ brands, products, term = '', english, id, onNavigate }: {
  brands: SearchBrand[];
  products?: ProductCard[];
  term?: string;
  english: boolean;
  id: string;
  onNavigate?: () => void;
}) {
  const query = brandKey(term);
  const matchingProducts = new Map<string, ProductCard>();
  for (const product of products ?? []) {
    if (!product.brandName) continue;
    const key = brandKey(product.brandName);
    if (!matchingProducts.has(key) || !matchingProducts.get(key)?.coverMediaUrl) matchingProducts.set(key, product);
  }
  const ranked = brands.map(brand => {
    const key = brandKey(brand.name);
    const matchesName = Boolean(query) && key.includes(query);
    return { brand, key, score: matchesName ? 2 : matchingProducts.has(key) ? 1 : 0 };
  }).sort((a, b) => b.score - a.score);
  const unique = new Map<string, SearchBrand>();
  for (const { brand, key, score } of ranked) {
    if ((!query || score > 0) && !unique.has(key)) unique.set(key, brand);
    if (unique.size === 6) break;
  }
  const visible = [...unique];
  if (!visible.length) return null;

  return <section className="product-search-brands" aria-labelledby={id}>
    <h3 id={id}>{english ? 'Suggested brands' : 'Thương hiệu gợi ý'}</h3>
    <ul className="product-search-brands-grid">{visible.map(([key, brand]) => <li key={key}>
      <Link className="product-search-brand-card"
        href={brand.href + (english ? (brand.href.includes('?') ? '&lang=en' : '?lang=en') : '')}
        prefetch={false} onClick={onNavigate}>
        <BrandImage brand={brand} cover={matchingProducts.get(key)?.coverMediaUrl} english={english} />
        <span className="product-search-brand-name">{brand.name}<ArrowRight size={14} aria-hidden="true" /></span>
      </Link>
    </li>)}</ul>
  </section>;
}
