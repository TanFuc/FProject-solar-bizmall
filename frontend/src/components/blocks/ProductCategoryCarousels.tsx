'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Package, RotateCcw } from 'lucide-react';
import { mediaSource } from '@/lib/api/content-body';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import type { ProductCard, ProductCategoryItem } from '@/types/bmsolar-api';

interface CategorySectionProps {
  category: ProductCategoryItem;
  products: ProductCard[];
  english: boolean;
}

interface ParsedSpecs {
  power?: string;
  type?: string;
}

function parseProductMeta(product: ProductCard): ParsedSpecs {
  let power = '';
  let type = '';
  if (product.specificationJson) {
    try {
      const obj = JSON.parse(product.specificationJson) as Record<string, unknown>;
      const pick = (...keys: string[]) => {
        for (const k of keys) {
          const val = obj[k];
          if (typeof val === 'string' && val.trim()) return val.trim();
        }
        return '';
      };
      power = pick('power', 'capacity', 'Công suất', 'Dung lượng', 'section');
      type = pick('type', 'technology', 'mode', 'application', 'Loại', 'Công nghệ');
    } catch {
      // ignore non-JSON spec strings
    }
  }
  if (!power) {
    const match = product.name.match(/(\d+(?:[.,]\d+)?(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*(?:kWp|Wp|kWh|kW|VA|W)\b)/i);
    if (match?.[1]) power = match[1].trim();
  }
  if (!type) {
    const nameLower = product.name.toLowerCase();
    if (nameLower.includes('topcon')) type = 'N-Type TOPCon';
    else if (nameLower.includes('abc')) type = 'N-Type ABC';
    else if (nameLower.includes('hjt')) type = 'HJT';
    else if (nameLower.includes('hybrid')) type = 'Hybrid';
    else if (nameLower.includes('microinverter') || nameLower.includes('vi mô')) type = 'Microinverter';
    else if (nameLower.includes('all-in-one')) type = 'All-in-One';
    else if (nameLower.includes('bess')) type = 'BESS C&I';
    else if (nameLower.includes('3 pha')) type = '3 Pha';
    else if (nameLower.includes('1 pha')) type = '1 Pha';
  }
  return { power: power || undefined, type: type || undefined };
}

function CategoryCarouselRow({ category, products, english }: CategorySectionProps) {
  const [brandFilter, setBrandFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [powerFilter, setPowerFilter] = useState('');

  const railRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const [isDragging, setIsDragging] = useState(false);

  const enriched = useMemo(
    () =>
      products.map((product) => ({
        product,
        specs: parseProductMeta(product),
      })),
    [products]
  );

  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of enriched) {
      if (item.product.brandName?.trim()) set.add(item.product.brandName.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [enriched]);

  const typeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of enriched) {
      if (item.specs.type) set.add(item.specs.type);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [enriched]);

  const powerOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of enriched) {
      if (item.specs.power) set.add(item.specs.power);
    }
    return [...set];
  }, [enriched]);

  const filtered = useMemo(() => {
    return enriched
      .filter(({ product, specs }) => {
        if (brandFilter && (product.brandName || '').trim() !== brandFilter) return false;
        if (typeFilter && specs.type !== typeFilter) return false;
        if (powerFilter && specs.power !== powerFilter) return false;
        return true;
      })
      .slice(0, 10);
  }, [enriched, brandFilter, typeFilter, powerFilter]);

  const hasRowFilter = Boolean(brandFilter || typeFilter || powerFilter);

  const scrollByCards = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const distance = Math.max(320, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = railRef.current;
    if (!el) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    const el = railRef.current;
    if (!el) return;
    const delta = e.clientX - dragState.current.startX;
    if (Math.abs(delta) > 6) {
      dragState.current.moved = true;
    }
    el.scrollLeft = dragState.current.startScrollLeft - delta;
  };

  const finishDrag = () => {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    setIsDragging(false);
    // Clear moved flag on next tick so click handler can suppress accidental navigation after drag
    window.setTimeout(() => {
      dragState.current.moved = false;
    }, 0);
  };

  const viewAllHref = `/san-pham?category=${encodeURIComponent(category.slug)}${english ? '&lang=en' : ''}#danh-sach-san-pham`;

  return (
    <section
      aria-labelledby={`cat-row-${category.slug}`}
      className="space-y-4"
    >
      {/* Top Category Header Bar (Orange tag + Per-category filters + Blue "Xem tất cả >" button) */}
      <div className="flex flex-wrap items-stretch justify-between gap-2 rounded-xl bg-[#F4F6F9] border border-slate-200/80 overflow-hidden">
        {/* Left Orange Skew/Curved Category Badge */}
        <div className="flex items-center bg-[#F27B1D] text-white px-5 py-3 sm:py-0 sm:min-h-[48px] rounded-tr-[28px] shrink-0">
          <h2
            id={`cat-row-${category.slug}`}
            className="text-xs sm:text-sm font-extrabold uppercase tracking-wide whitespace-nowrap"
          >
            {category.name}
          </h2>
        </div>

        {/* Center Per-Category Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 px-3 py-2 flex-1 min-w-0">
          {brandOptions.length > 0 && (
            <select
              aria-label={`${english ? 'Filter brand for' : 'Lọc hãng cho'} ${category.name}`}
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="h-9 min-w-[116px] rounded-lg border border-transparent hover:border-slate-300 bg-transparent px-2.5 text-xs sm:text-[13px] font-semibold text-slate-700 focus:border-brand-primary focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="">{english ? 'Brand' : 'Hãng'}</option>
              {brandOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}

          {typeOptions.length > 0 && (
            <select
              aria-label={`${english ? 'Filter type for' : 'Lọc loại cho'} ${category.name}`}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 min-w-[116px] rounded-lg border border-transparent hover:border-slate-300 bg-transparent px-2.5 text-xs sm:text-[13px] font-semibold text-slate-700 focus:border-brand-primary focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="">{english ? 'Type' : 'Loại'}</option>
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}

          {powerOptions.length > 0 && (
            <select
              aria-label={`${english ? 'Filter power for' : 'Lọc công suất cho'} ${category.name}`}
              value={powerFilter}
              onChange={(e) => setPowerFilter(e.target.value)}
              className="h-9 min-w-[126px] rounded-lg border border-transparent hover:border-slate-300 bg-transparent px-2.5 text-xs sm:text-[13px] font-semibold text-slate-700 focus:border-brand-primary focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="">{english ? 'Power' : 'Công suất'}</option>
              {powerOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}

          {hasRowFilter && (
            <button
              type="button"
              onClick={() => {
                setBrandFilter('');
                setTypeFilter('');
                setPowerFilter('');
              }}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-600 hover:text-brand-primary hover:border-brand-primary/40"
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>{english ? 'Reset' : 'Xóa lọc'}</span>
            </button>
          )}
        </div>

        {/* Right Blue "Xem tất cả >" Button */}
        <div className="flex items-center p-1.5 shrink-0">
          <Link
            href={viewAllHref}
            className="inline-flex items-center gap-1 h-9 px-4 rounded-lg bg-[#027DC2] hover:bg-[#0D4EA6] text-white text-xs sm:text-[13px] font-bold transition-colors whitespace-nowrap"
          >
            <span>{english ? 'View all' : 'Xem tất cả'}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Horizontal Draggable Carousel Rail (Max 10 cards) */}
      <div className="relative group/rail">
        {filtered.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label={english ? `Scroll ${category.name} left` : `Trượt trái ${category.name}`}
              className="hidden sm:grid place-items-center absolute left-0 top-1/2 -translate-y-1/2 -translate-x-3 z-10 size-10 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-brand-primary hover:border-brand-primary/40 shadow-md transition-all"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label={english ? `Scroll ${category.name} right` : `Trượt phải ${category.name}`}
              className="hidden sm:grid place-items-center absolute right-0 top-1/2 -translate-y-1/2 translate-x-3 z-10 size-10 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-brand-primary hover:border-brand-primary/40 shadow-md transition-all"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </>
        )}

        {filtered.length > 0 ? (
          <div
            ref={railRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onPointerLeave={finishDrag}
            className={`flex gap-4 overflow-x-auto pb-2 pt-1 px-1 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab scroll-smooth'
            }`}
          >
            {filtered.map(({ product, specs }) => {
              const cover = mediaSource(product.coverMediaUrl);
              const href = `/san-pham/${encodeURIComponent(product.slug)}${english ? '?lang=en' : ''}`;
              return (
                <Link
                  key={product.id}
                  href={href}
                  draggable={false}
                  onClick={(e) => {
                    if (dragState.current.moved) {
                      e.preventDefault();
                    }
                  }}
                  className="shrink-0 w-[300px] sm:w-[360px] lg:w-[390px] rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 flex items-center gap-4 hover:border-brand-primary/45 hover:shadow-md transition-all group/card"
                >
                  {/* Left Product Photo */}
                  <div className="w-24 h-28 sm:w-28 sm:h-32 shrink-0 rounded-xl bg-slate-50/70 flex items-center justify-center p-2 overflow-hidden">
                    {cover ? (
                      <img
                        src={cover}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="max-w-full max-h-full object-contain transition-transform duration-300 group-hover/card:scale-105"
                      />
                    ) : (
                      <Package size={32} className="text-slate-300" aria-hidden="true" />
                    )}
                  </div>

                  {/* Right Product Info (Matches reference screenshot layout) */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <h3 className="text-xs sm:text-[13px] font-bold uppercase leading-snug text-slate-800 group-hover/card:text-brand-primary line-clamp-3 transition-colors">
                      {product.name}
                    </h3>

                    <div className="space-y-0.5 text-xs text-slate-600">
                      {specs.power && (
                        <p className="truncate">
                          <span>{english ? 'Power: ' : 'Công suất: '}</span>
                          <strong className="font-bold text-slate-900">{specs.power}</strong>
                        </p>
                      )}
                      {product.brandName && (
                        <p className="truncate">
                          <span>{english ? 'Brand: ' : 'Hãng: '}</span>
                          <strong className="font-bold text-slate-900">{product.brandName}</strong>
                        </p>
                      )}
                    </div>

                    {(product.priceMin || product.priceMax || product.salePrice || product.originalPrice) && (
                      <div className="pt-0.5">
                        <ProductPriceDisplay
                          priceMin={product.priceMin}
                          priceMax={product.priceMax}
                          originalPrice={product.originalPrice}
                          salePrice={product.salePrice}
                          discountPercent={product.discountPercent}
                          variant="card"
                          english={english}
                        />
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-8 px-4 text-center text-xs text-slate-500">
            {hasRowFilter
              ? english
                ? 'No products match the selected filter in this category.'
                : 'Không có sản phẩm phù hợp với bộ lọc trong danh mục này.'
              : english
                ? 'Products for this category are being updated.'
                : 'Sản phẩm thuộc danh mục này đang được cập nhật.'}
          </div>
        )}
      </div>
    </section>
  );
}

const PREFERRED_CATEGORY_ORDER = [
  'tam-pin-nang-luong-mat-troi',
  'bien-tan-inverter',
  'pin-luu-tru-lithium',
  'tram-sac-xe-dien',
  'phu-kien-he-thong-khung',
  'den-nang-luong',
];

export function ProductCategoryCarousels({
  categories,
  products,
  english,
}: {
  categories: ProductCategoryItem[];
  products: ProductCard[];
  english: boolean;
}) {
  const orderedSections = useMemo(() => {
    const bySlug = new Map<string, ProductCategoryItem>();
    for (const c of categories) {
      bySlug.set(c.slug, c);
    }

    const productsByCat = new Map<string, ProductCard[]>();
    for (const p of products) {
      const slug = p.category?.slug;
      if (!slug) continue;
      // Map legacy storage/accessory slugs cleanly into the 6 core categories if needed
      const normalizedSlug =
        slug === 'all-in-one-dong-bo' || slug === 'bess-luu-tru-lon'
          ? 'pin-luu-tru-lithium'
          : slug === 'phu-kien-solar'
            ? 'phu-kien-he-thong-khung'
            : slug;
      const list = productsByCat.get(normalizedSlug) ?? [];
      list.push(p);
      productsByCat.set(normalizedSlug, list);
    }

    const sections: Array<{ category: ProductCategoryItem; items: ProductCard[] }> = [];
    const seen = new Set<string>();

    for (const slug of PREFERRED_CATEGORY_ORDER) {
      const cat = bySlug.get(slug);
      if (cat) {
        seen.add(slug);
        sections.push({ category: cat, items: productsByCat.get(slug) ?? [] });
      }
    }

    // Include any additional admin-created categories that have published products
    for (const cat of categories) {
      if (seen.has(cat.slug)) continue;
      const items = productsByCat.get(cat.slug) ?? [];
      if (items.length > 0) {
        sections.push({ category: cat, items });
      }
    }

    return sections;
  }, [categories, products]);

  return (
    <div id="danh-muc-san-pham" className="space-y-8">
      {orderedSections.map(({ category, items }) => (
        <CategoryCarouselRow
          key={category.id}
          category={category}
          products={items}
          english={english}
        />
      ))}
    </div>
  );
}
