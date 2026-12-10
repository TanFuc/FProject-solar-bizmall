'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Check, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, Package, RotateCcw } from 'lucide-react';
import { mediaSource } from '@/lib/api/content-body';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { useSmoothDragScroll } from '@/lib/hooks/useSmoothDragScroll';
import { CORE_CATEGORY_ORDER, LEGACY_CATEGORY_ALIAS } from '@/lib/utils/product-categories';
import type { ProductCard, ProductCategoryItem } from '@/types/bmsolar-api';

export interface BrandLogoRef {
  id?: string;
  slug?: string;
  name: string;
  logoUrl?: string | null;
}

interface BrandOptionItem {
  name: string;
  slug?: string;
  logoUrl?: string | null;
  count: number;
}

interface CategorySectionProps {
  category: ProductCategoryItem;
  products: ProductCard[];
  brandsByKey: Map<string, BrandLogoRef>;
  english: boolean;
}

function BrandFilterDropdown({
  categoryName,
  options,
  value,
  onChange,
  english,
}: {
  categoryName: string;
  options: BrandOptionItem[];
  value: string;
  onChange: (next: string) => void;
  english: boolean;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const selectedOption = useMemo(
    () => (value ? options.find((opt) => opt.name === value) || null : null),
    [options, value]
  );

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = Math.max(220, Math.min(280, Math.round(rect.width + 64)));
      const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12);
      const left = Math.min(Math.max(12, rect.left), maxLeft);
      const spaceBelow = window.innerHeight - rect.bottom;
      const estimatedHeight = Math.min(310, (options.length + 1) * 42 + 16);
      const top =
        spaceBelow < estimatedHeight && rect.top > estimatedHeight
          ? rect.top - estimatedHeight - 6
          : rect.bottom + 6;
      setMenuPos({ top, left, width: menuWidth });
    };

    updatePosition();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, options.length]);

  const menu =
    open && menuPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={`${english ? 'Filter brand for' : 'Lọc hãng cho'} ${categoryName}`}
            className="solar-brand-dropdown-menu"
            style={{
              position: 'fixed',
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
            }}
          >
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className={`solar-brand-dropdown-item${!value ? ' is-selected' : ''}`}
            >
              <span className="solar-brand-dropdown-icon is-all" aria-hidden="true">
                <LayoutGrid size={14} />
              </span>
              <span className="solar-brand-dropdown-label">
                {english ? 'All brands' : 'Tất cả hãng'}
              </span>
              {!value && <Check size={14} className="solar-brand-dropdown-check" aria-hidden="true" />}
            </button>

            <div className="solar-brand-dropdown-divider" role="separator" />

            {options.map((opt) => {
              const isSelected = value === opt.name;
              return (
                <button
                  key={opt.name}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.name);
                    setOpen(false);
                  }}
                  className={`solar-brand-dropdown-item${isSelected ? ' is-selected' : ''}`}
                >
                  <span className="solar-brand-dropdown-icon" aria-hidden="true">
                    <BrandLogoBadge
                      name={opt.name}
                      slug={opt.slug}
                      logoUrl={opt.logoUrl}
                      size="xs"
                      imgClassName="max-h-4 max-w-[30px]"
                    />
                  </span>
                  <span className="solar-brand-dropdown-label">{opt.name}</span>
                  <span className="solar-brand-dropdown-count">{opt.count}</span>
                  {isSelected && (
                    <Check size={14} className="solar-brand-dropdown-check" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )
      : null;

  return (
    <div className="solar-brand-dropdown">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${english ? 'Filter brand for' : 'Lọc hãng cho'} ${categoryName}`}
        onClick={() => setOpen((prev) => !prev)}
        className={`solar-cat-brand-trigger${open ? ' is-open' : ''}${selectedOption ? ' has-value' : ''}`}
      >
        {selectedOption ? (
          <span className="solar-cat-brand-trigger-badge" aria-hidden="true">
            <BrandLogoBadge
              name={selectedOption.name}
              slug={selectedOption.slug}
              logoUrl={selectedOption.logoUrl}
              size="xs"
              imgClassName="max-h-4 max-w-[26px]"
            />
          </span>
        ) : null}
        <span className="solar-cat-brand-trigger-text">
          {selectedOption ? selectedOption.name : english ? 'Brand' : 'Hãng'}
        </span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`solar-cat-brand-trigger-caret${open ? ' is-open' : ''}`}
        />
      </button>
      {menu}
    </div>
  );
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

function CategoryCarouselRow({ category, products, brandsByKey, english }: CategorySectionProps) {
  const [brandFilter, setBrandFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [powerFilter, setPowerFilter] = useState('');

  const { railRef, isDragging, didMove, scrollBySmooth, dragHandlers } = useSmoothDragScroll();

  const enriched = useMemo(
    () =>
      products.map((product) => ({
        product,
        specs: parseProductMeta(product),
      })),
    [products]
  );

  const brandOptions = useMemo<BrandOptionItem[]>(() => {
    const map = new Map<string, BrandOptionItem>();
    const register = (rawName?: string, rawSlug?: string) => {
      const name = (rawName || '').trim();
      if (!name) return;
      const existing = map.get(name);
      if (existing) {
        existing.count += 1;
        return;
      }
      const lookup =
        (rawSlug ? brandsByKey.get(rawSlug.toLowerCase()) : undefined) ||
        brandsByKey.get(name.toLowerCase());
      map.set(name, {
        name,
        slug: rawSlug || lookup?.slug,
        logoUrl: lookup?.logoUrl,
        count: 1,
      });
    };

    for (const item of enriched) {
      const seenForProduct = new Set<string>();
      const addOnce = (n?: string, s?: string) => {
        const clean = (n || '').trim();
        if (!clean || seenForProduct.has(clean)) return;
        seenForProduct.add(clean);
        register(clean, s);
      };
      addOnce(item.product.brandName || item.product.brand?.name, item.product.brand?.slug);
      if (Array.isArray(item.product.brands)) {
        for (const b of item.product.brands) {
          addOnce(b.name, b.slug);
        }
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [enriched, brandsByKey]);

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
        if (brandFilter) {
          const matchesPrimary = (product.brandName || '').trim() === brandFilter;
          const matchesExtra =
            Array.isArray(product.brands) &&
            product.brands.some((b) => (b.name || '').trim() === brandFilter);
          if (!matchesPrimary && !matchesExtra) return false;
        }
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
    const distance = Math.max(320, Math.round(el.clientWidth * 0.74));
    scrollBySmooth(direction * distance, 480);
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
            <BrandFilterDropdown
              categoryName={category.name}
              options={brandOptions}
              value={brandFilter}
              onChange={setBrandFilter}
              english={english}
            />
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
            {...dragHandlers}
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
                    if (didMove()) {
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
  brands = [],
  english,
}: {
  categories: ProductCategoryItem[];
  products: ProductCard[];
  brands?: BrandLogoRef[];
  english: boolean;
}) {
  const brandsByKey = useMemo(() => {
    const map = new Map<string, BrandLogoRef>();
    for (const b of brands) {
      if (b.slug) map.set(b.slug.toLowerCase(), b);
      if (b.name) map.set(b.name.toLowerCase(), b);
    }
    return map;
  }, [brands]);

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
          brandsByKey={brandsByKey}
          english={english}
        />
      ))}
    </div>
  );
}
