'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Package, RotateCcw } from 'lucide-react';
import { mediaSource } from '@/lib/api/content-body';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { CORE_CATEGORY_ORDER, LEGACY_CATEGORY_ALIAS } from '@/lib/utils/product-categories';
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
    const distance = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragState.current.active || !railRef.current) return;
      const delta = e.clientX - dragState.current.startX;
      if (Math.abs(delta) > 5) {
        dragState.current.moved = true;
      }
      railRef.current.scrollLeft = dragState.current.startScrollLeft - delta;
    };

    const onMouseUp = () => {
      if (!dragState.current.active) return;
      dragState.current.active = false;
      setIsDragging(false);
      window.setTimeout(() => {
        dragState.current.moved = false;
      }, 40);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !railRef.current) return;
    e.preventDefault();
    dragState.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: railRef.current.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const viewAllHref = `/san-pham?category=${encodeURIComponent(category.slug)}${english ? '&lang=en' : ''}#danh-sach-san-pham`;

  return (
    <section
      aria-labelledby={`cat-row-${category.slug}`}
      className="solar-cat-section"
    >
      {/* Unified BM SOLAR Category Header Bar */}
      <div className="solar-cat-bar">
        <div className="solar-cat-title-wrap">
          <span className="solar-cat-title-accent" aria-hidden="true" />
          <h2 id={`cat-row-${category.slug}`} className="solar-cat-title">
            {category.name}
          </h2>
        </div>

        {/* Per-Category Filters */}
        <div className="solar-cat-filters">
          {brandOptions.length > 0 && (
            <select
              aria-label={`${english ? 'Filter brand for' : 'Lọc hãng cho'} ${category.name}`}
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="solar-cat-select"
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
              className="solar-cat-select"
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
              className="solar-cat-select"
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
              className="solar-cat-reset"
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>{english ? 'Reset' : 'Xóa lọc'}</span>
            </button>
          )}
        </div>

        {/* Carousel Navigation Arrows + View All CTA (never overlaps cards) */}
        <div className="solar-cat-actions">
          {filtered.length > 1 && (
            <div className="solar-rail-nav-group">
              <button
                type="button"
                onClick={() => scrollByCards(-1)}
                aria-label={english ? `Scroll ${category.name} left` : `Trượt trái ${category.name}`}
                className="solar-rail-arrow"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollByCards(1)}
                aria-label={english ? `Scroll ${category.name} right` : `Trượt phải ${category.name}`}
                className="solar-rail-arrow"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
          )}
          <Link href={viewAllHref} className="solar-cat-more">
            <span>{english ? 'View all' : 'Xem tất cả'}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Smooth Draggable Horizontal Product Rail (Max 10 items) */}
      <div className="solar-cat-rail-wrap">
        {filtered.length > 0 ? (
          <div
            ref={railRef}
            onMouseDown={handleMouseDown}
            onDragStart={(e) => e.preventDefault()}
            onClickCapture={handleClickCapture}
            className={`solar-cat-rail${isDragging ? ' is-dragging' : ''}`}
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
                  className="solar-cat-card"
                >
                  <div className="solar-cat-card-photo">
                    {cover ? (
                      <img
                        src={cover}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                      />
                    ) : (
                      <Package size={30} className="text-slate-300" aria-hidden="true" />
                    )}
                  </div>

                  <div className="solar-cat-card-body">
                    <h3 className="solar-cat-card-title">{product.name}</h3>
                    <div className="solar-cat-card-meta">
                      {specs.power && (
                        <p>
                          <span>{english ? 'Power: ' : 'Công suất: '}</span>
                          <strong>{specs.power}</strong>
                        </p>
                      )}
                      {product.brandName && (
                        <p>
                          <span>{english ? 'Brand: ' : 'Hãng: '}</span>
                          <strong>{product.brandName}</strong>
                        </p>
                      )}
                    </div>
                    <ProductPriceDisplay
                      priceMin={product.priceMin}
                      priceMax={product.priceMax}
                      originalPrice={product.originalPrice}
                      salePrice={product.salePrice}
                      discountPercent={product.discountPercent}
                      fallbackText={product.priceEstimate}
                      variant="card"
                      english={english}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="solar-cat-empty">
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
      const normalizedSlug = LEGACY_CATEGORY_ALIAS[slug] || slug;
      const list = productsByCat.get(normalizedSlug) ?? [];
      list.push(p);
      productsByCat.set(normalizedSlug, list);
    }

    const sections: Array<{ category: ProductCategoryItem; items: ProductCard[] }> = [];
    const seen = new Set<string>();

    for (const slug of CORE_CATEGORY_ORDER) {
      const cat = bySlug.get(slug);
      if (cat) {
        seen.add(slug);
        sections.push({ category: cat, items: productsByCat.get(slug) ?? [] });
      }
    }

    // Include any newly created custom categories that have published products (excluding merged legacy aliases)
    for (const cat of categories) {
      if (seen.has(cat.slug) || LEGACY_CATEGORY_ALIAS[cat.slug]) continue;
      const items = productsByCat.get(cat.slug) ?? [];
      if (items.length > 0) {
        sections.push({ category: cat, items });
      }
    }

    return sections;
  }, [categories, products]);

  return (
    <div id="danh-muc-san-pham" className="solar-cat-stack">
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
