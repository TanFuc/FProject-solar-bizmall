'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Layers, LayoutGrid, SlidersHorizontal, Sparkles } from 'lucide-react';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import {
  SOLUTION_PRICE_TIERS,
  filterProductsByPriceTier,
  getEffectiveProductPriceRange,
  type SolutionPriceTier,
} from '@/lib/utils/solution-price-tiers';
import type { ProductCard } from '@/types/bmsolar-api';

export interface PriceTierBrandRef {
  slug?: string;
  name: string;
  logoUrl?: string | null;
}

interface Props {
  products: ProductCard[];
  brands?: PriceTierBrandRef[];
  english?: boolean;
  defaultTierKey?: string;
  /** When updated externally (e.g. from BillSuggestionCatalog), syncs the active price tier automatically */
  externalTierKey?: string;
  /** Optional context label (e.g. "Hóa đơn 3 - 5 triệu / tháng") */
  syncContextLabel?: string;
  heading?: string;
  subtitle?: string;
  sectionId?: string;
  embedded?: boolean;
}

export function SolutionPriceTierProducts({
  products,
  brands = [],
  english = false,
  defaultTierKey = 'all',
  externalTierKey,
  syncContextLabel,
  heading,
  subtitle,
  sectionId = 'san-pham-theo-khung-gia',
  embedded = false,
}: Props) {
  const ui = (vi: string, en: string) => (english ? en : vi);

  const brandLookup = useMemo(() => {
    const map = new Map<string, PriceTierBrandRef>();
    for (const b of brands) {
      if (b.slug) map.set(b.slug.toLowerCase(), b);
      if (b.name) map.set(b.name.toLowerCase(), b);
    }
    return map;
  }, [brands]);

  const pricedProducts = useMemo(
    () => products.filter((p) => getEffectiveProductPriceRange(p) !== null),
    [products]
  );

  const tierCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tier of SOLUTION_PRICE_TIERS) {
      map.set(tier.key, filterProductsByPriceTier(pricedProducts, tier.key).length);
    }
    return map;
  }, [pricedProducts]);

  const resolveTier = (requested?: string) => {
    if (!requested || requested === 'all') return 'all';
    if ((tierCounts.get(requested) || 0) > 0) return requested;
    // Fallback to nearest non-empty tier so the user always sees real priced recommendations
    const idx = SOLUTION_PRICE_TIERS.findIndex((t) => t.key === requested);
    if (idx >= 0) {
      for (let delta = 1; delta < SOLUTION_PRICE_TIERS.length; delta++) {
        const lower = SOLUTION_PRICE_TIERS[idx - delta];
        if (lower && (tierCounts.get(lower.key) || 0) > 0) return lower.key;
        const higher = SOLUTION_PRICE_TIERS[idx + delta];
        if (higher && (tierCounts.get(higher.key) || 0) > 0) return higher.key;
      }
    }
    return 'all';
  };

  const initialTier = useMemo(
    () => resolveTier(externalTierKey || defaultTierKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [externalTierKey, defaultTierKey, tierCounts]
  );

  const [activeTierKey, setActiveTierKey] = useState<string>(initialTier);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>('all');
  const [selectedBrandSlug, setSelectedBrandSlug] = useState<string>('all');

  useEffect(() => {
    if (!externalTierKey) return;
    setActiveTierKey(resolveTier(externalTierKey));
    setSelectedCategorySlug('all');
    setSelectedBrandSlug('all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTierKey, tierCounts]);

  const activeTier: SolutionPriceTier | undefined = useMemo(
    () => SOLUTION_PRICE_TIERS.find((t) => t.key === activeTierKey),
    [activeTierKey]
  );

  const tierProducts = useMemo(
    () => filterProductsByPriceTier(pricedProducts, activeTierKey),
    [pricedProducts, activeTierKey]
  );

  const availableCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of tierProducts) {
      const slug = p.category?.slug?.trim();
      const name = p.category?.name?.trim();
      if (slug && name) map.set(slug, name);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  }, [tierProducts]);

  const categoryFilteredProducts = useMemo(() => {
    if (selectedCategorySlug === 'all') return tierProducts;
    return tierProducts.filter((p) => p.category?.slug === selectedCategorySlug);
  }, [tierProducts, selectedCategorySlug]);

  const availableBrands = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; logoUrl?: string | null }>();
    const addBrand = (slugRaw: string, nameRaw: string) => {
      const slug = slugRaw.trim();
      const name = nameRaw.trim();
      if (!slug || !name || map.has(slug)) return;
      const meta = brandLookup.get(slug.toLowerCase()) || brandLookup.get(name.toLowerCase());
      map.set(slug, { slug, name, logoUrl: meta?.logoUrl });
    };
    for (const p of categoryFilteredProducts) {
      if (p.brands && p.brands.length > 0) {
        for (const b of p.brands) {
          if (b.slug && b.name) addBrand(b.slug, b.name);
        }
      } else if (p.brand?.slug && p.brand?.name) {
        addBrand(p.brand.slug, p.brand.name);
      } else if (p.brandName) {
        addBrand(p.brandName.toLowerCase(), p.brandName);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [categoryFilteredProducts, brandLookup]);

  const visibleProducts = useMemo(() => {
    if (selectedBrandSlug === 'all') return categoryFilteredProducts;
    return categoryFilteredProducts.filter((p) => {
      if (p.brands?.some((b) => b.slug === selectedBrandSlug)) return true;
      if (p.brand?.slug === selectedBrandSlug) return true;
      if ((p.brandName || '').toLowerCase() === selectedBrandSlug) return true;
      return false;
    });
  }, [categoryFilteredProducts, selectedBrandSlug]);

  if (pricedProducts.length === 0) return null;

  const catalogUrl = activeTier
    ? `/san-pham?priceMin=${activeTier.minVnd}${activeTier.maxVnd ? `&priceMax=${activeTier.maxVnd}` : ''}${selectedCategorySlug !== 'all' ? `&category=${encodeURIComponent(selectedCategorySlug)}` : ''}${selectedBrandSlug !== 'all' ? `&brand=${encodeURIComponent(selectedBrandSlug)}` : ''}#danh-sach-san-pham`
    : '/san-pham#danh-sach-san-pham';

  return (
    <section
      id={sectionId}
      className={
        embedded
          ? 'mt-7 pt-6 border-t border-[#dce7f5] space-y-4 sm:space-y-5'
          : 'py-8 sm:py-10 lg:py-14 bg-[#F7FAFE] border-y border-[#DCE7F5]'
      }
      aria-labelledby={`${sectionId}-heading`}
    >
      <div className={embedded ? 'space-y-4 sm:space-y-5' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5'}>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1.5">
            {!embedded && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-[#d94e07] text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                {ui('Tự động đồng bộ theo khung giá', 'Auto-matched by budget tier')}
              </span>
            )}
            <h2
              id={`${sectionId}-heading`}
              className={
                embedded
                  ? 'text-lg sm:text-xl font-extrabold text-[#0d2e63] tracking-tight'
                  : 'text-xl sm:text-3xl font-extrabold text-[#0d2e63] tracking-tight'
              }
            >
              {heading || ui('Đề xuất thiết bị theo loại, hãng & tầm giá', 'Recommended Equipment by Type, Brand & Price')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              {syncContextLabel ? (
                <>
                  {ui('Đang gợi ý thiết bị phù hợp cho mức ', 'Suggested equipment matched for ')}
                  <strong className="text-[#0d2e63]">{syncContextLabel}</strong>.{' '}
                </>
              ) : null}
              {subtitle ||
                ui(
                  'Mọi thiết bị đã cấu hình giá trong quản trị tự động xuất hiện theo đúng khung ngân sách tương ứng.',
                  'All priced equipment automatically syncs into matching budget ranges.'
                )}
            </p>
          </div>
          <Link
            href={catalogUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#cdddf0] hover:border-[#0d4ea6] hover:text-[#0d4ea6] text-xs font-extrabold text-[#0d2e63] shadow-2xs shrink-0 self-start md:self-auto transition-colors"
          >
            <span>
              {activeTier
                ? ui(`Xem khung ${activeTier.labelVi} tại Thiết bị`, `View ${activeTier.labelEn} in catalog`)
                : ui('Xem toàn bộ Thiết bị', 'View full catalog')}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Price Tier Selector Strip (swipeable on mobile) */}
        <DraggableStrip
          className="gap-2 pb-1"
          role="tablist"
          aria-label={ui('Chọn khung giá thiết bị', 'Select equipment price range')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTierKey === 'all'}
            onClick={() => {
              setActiveTierKey('all');
              setSelectedCategorySlug('all');
              setSelectedBrandSlug('all');
            }}
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
              activeTierKey === 'all'
                ? 'bg-[#0d4ea6] border-[#0d4ea6] text-white shadow-sm'
                : 'bg-white border-slate-200 text-slate-700 hover:border-[#0d4ea6] hover:text-[#0d4ea6]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{ui('Tất cả mức giá', 'All prices')}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                activeTierKey === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {pricedProducts.length}
            </span>
          </button>

          {SOLUTION_PRICE_TIERS.map((tier) => {
            const count = tierCounts.get(tier.key) || 0;
            const isActive = activeTierKey === tier.key;
            return (
              <button
                key={tier.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveTierKey(tier.key);
                  setSelectedCategorySlug('all');
                  setSelectedBrandSlug('all');
                }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#ff6b19] border-[#ff6b19] text-white shadow-sm'
                    : count > 0
                      ? 'bg-white border-slate-200 text-[#0d2e63] hover:border-[#ff6b19] hover:text-[#ff6b19]'
                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300'
                }`}
              >
                <span>{english ? tier.labelEn : tier.labelVi}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : count > 0
                        ? 'bg-orange-50 text-[#d94e07]'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </DraggableStrip>

        {/* Active Tier Summary + Category ("Loại") & Brand ("Hãng") Quick Filters */}
        <div className="space-y-3 rounded-2xl bg-[#f8fbff] border border-slate-200/80 p-3.5 sm:p-4">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <Layers className="w-4 h-4 text-[#0d4ea6] shrink-0" />
            <span>
              {activeTier ? (
                <>
                  <strong className="text-[#0d2e63]">{english ? activeTier.labelEn : activeTier.labelVi}:</strong>{' '}
                  {english ? activeTier.hintEn : activeTier.hintVi} —{' '}
                  <strong className="text-[#ff6b19] tabular-nums">
                    {visibleProducts.length} {ui('sản phẩm phù hợp', 'matching products')}
                  </strong>
                </>
              ) : (
                <>
                  {ui('Đang hiển thị toàn bộ', 'Showing all')}{' '}
                  <strong className="text-[#ff6b19] tabular-nums">
                    {visibleProducts.length} {ui('sản phẩm đã niêm yết giá công khai', 'priced products')}
                  </strong>
                </>
              )}
            </span>
          </div>

          {/* Category ("Loại") Filter Strip — shown when categories exist in this range */}
          {availableCategories.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">
                {ui('Loại thiết bị:', 'Category:')}
              </span>
              <DraggableStrip className="gap-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategorySlug('all');
                    setSelectedBrandSlug('all');
                  }}
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedCategorySlug === 'all'
                      ? 'bg-[#0d2e63] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0d4ea6] hover:text-[#0d4ea6]'
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" aria-hidden="true" />
                  <span>{ui('Tất cả loại', 'All types')}</span>
                </button>
                {availableCategories.map(([slug, name]) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => {
                      setSelectedCategorySlug(slug);
                      setSelectedBrandSlug('all');
                    }}
                    className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      selectedCategorySlug === slug
                        ? 'bg-[#0d4ea6] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0d4ea6] hover:text-[#0d4ea6]'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </DraggableStrip>
            </div>
          )}

          {/* Brand ("Hãng") Filter Strip with Icons — shown when brands exist in this range */}
          {availableBrands.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">
                {ui('Hãng sản xuất:', 'Brand:')}
              </span>
              <DraggableStrip className="gap-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedBrandSlug('all')}
                  className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    selectedBrandSlug === 'all'
                      ? 'bg-[#0d2e63] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0d4ea6] hover:text-[#0d4ea6]'
                  }`}
                >
                  {ui('Mọi hãng', 'All brands')}
                </button>
                {availableBrands.map((b) => (
                  <button
                    key={b.slug}
                    type="button"
                    onClick={() => setSelectedBrandSlug(b.slug)}
                    className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      selectedBrandSlug === b.slug
                        ? 'bg-[#0d4ea6] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0d4ea6] hover:text-[#0d4ea6]'
                    }`}
                  >
                    <span className="inline-flex h-5 w-6 items-center justify-center rounded bg-white px-0.5 shrink-0 border border-slate-100">
                      <BrandLogoBadge
                        name={b.name}
                        slug={b.slug}
                        logoUrl={b.logoUrl}
                        size="xs"
                        imgClassName="max-h-3.5 max-w-[20px]"
                      />
                    </span>
                    <span>{b.name}</span>
                  </button>
                ))}
              </DraggableStrip>
            </div>
          )}
        </div>

        {/* Matching Products Grid (2 columns on mobile, 4 on desktop) */}
        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-700">
              {ui('Chưa có sản phẩm nào niêm yết trong bộ lọc này.', 'No products listed for this selection yet.')}
            </p>
            <p className="text-xs text-slate-500">
              {ui(
                'Hãy chọn loại, hãng hoặc khung giá khác, hoặc liên hệ kỹ sư BM SOLAR để nhận báo giá chi tiết.',
                'Try another type, brand, or price range, or contact BM SOLAR engineers for a tailored quote.'
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {visibleProducts.map((product) => {
              const brandBadges =
                product.brands && product.brands.length > 0
                  ? product.brands
                  : product.brandName || product.brand?.name
                    ? [
                        {
                          id: product.brand?.id || 'primary',
                          slug: product.brand?.slug || '',
                          name: product.brand?.name || product.brandName || '',
                        },
                      ]
                    : [];
              return (
                <Link
                  key={product.id}
                  href={`/san-pham/${product.slug}`}
                  className="group bg-white rounded-xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-lg hover:border-[#0d4ea6] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[4/3] bg-[#f8fbff] border-b border-slate-100 p-2 sm:p-3">
                      {product.coverMediaUrl && (
                        <Image
                          src={product.coverMediaUrl}
                          alt={product.name}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-contain p-1.5 sm:p-2 transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      {product.category?.name && (
                        <span className="absolute top-2 left-2 px-1.5 sm:px-2 py-0.5 rounded-md bg-[#0d2e63]/85 text-white text-[9px] sm:text-[10px] font-bold max-w-[85%] truncate">
                          {product.category.name}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 sm:p-4 space-y-1.5 sm:space-y-2">
                      {brandBadges.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          {brandBadges.map((b) => (
                            <span
                              key={b.id || b.name}
                              className="px-1.5 sm:px-2 py-0.5 rounded-md bg-orange-50 text-[#d94e07] text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wide"
                            >
                              {b.name}
                            </span>
                          ))}
                        </div>
                      )}
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#0d2e63] line-clamp-2 leading-snug group-hover:text-[#0d4ea6]">
                        {product.name}
                      </h3>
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
                      {product.summary && (
                        <p className="hidden sm:block text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {product.summary}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[11px] sm:text-xs font-extrabold text-[#0d4ea6] group-hover:text-[#ff6b19]">
                    <span>{ui('Xem chi tiết', 'View details')}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
