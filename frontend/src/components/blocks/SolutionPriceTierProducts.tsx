'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Layers, SlidersHorizontal, Sparkles } from 'lucide-react';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import {
  SOLUTION_PRICE_TIERS,
  filterProductsByPriceTier,
  getEffectiveProductPriceRange,
  type SolutionPriceTier,
} from '@/lib/utils/solution-price-tiers';
import type { ProductCard } from '@/types/bmsolar-api';

interface Props {
  products: ProductCard[];
  english?: boolean;
  defaultTierKey?: string;
  heading?: string;
  subtitle?: string;
  sectionId?: string;
}

export function SolutionPriceTierProducts({
  products,
  english = false,
  defaultTierKey = 'all',
  heading,
  subtitle,
  sectionId = 'san-pham-theo-khung-gia',
}: Props) {
  const ui = (vi: string, en: string) => (english ? en : vi);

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

  // If the suggested default tier has 0 products, gracefully fall back to 'all'
  const initialTier = useMemo(() => {
    if (defaultTierKey !== 'all' && (tierCounts.get(defaultTierKey) || 0) > 0) {
      return defaultTierKey;
    }
    return 'all';
  }, [defaultTierKey, tierCounts]);

  const [activeTierKey, setActiveTierKey] = useState<string>(initialTier);
  const [selectedBrandSlug, setSelectedBrandSlug] = useState<string>('all');

  const activeTier: SolutionPriceTier | undefined = useMemo(
    () => SOLUTION_PRICE_TIERS.find((t) => t.key === activeTierKey),
    [activeTierKey]
  );

  const tierProducts = useMemo(
    () => filterProductsByPriceTier(pricedProducts, activeTierKey),
    [pricedProducts, activeTierKey]
  );

  const availableBrands = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of tierProducts) {
      if (p.brands && p.brands.length > 0) {
        for (const b of p.brands) {
          if (b.slug && b.name) map.set(b.slug, b.name);
        }
      } else if (p.brand?.slug && p.brand?.name) {
        map.set(p.brand.slug, p.brand.name);
      } else if (p.brandName) {
        map.set(p.brandName.toLowerCase(), p.brandName);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  }, [tierProducts]);

  const visibleProducts = useMemo(() => {
    if (selectedBrandSlug === 'all') return tierProducts;
    return tierProducts.filter((p) => {
      if (p.brands?.some((b) => b.slug === selectedBrandSlug)) return true;
      if (p.brand?.slug === selectedBrandSlug) return true;
      if ((p.brandName || '').toLowerCase() === selectedBrandSlug) return true;
      return false;
    });
  }, [tierProducts, selectedBrandSlug]);

  if (pricedProducts.length === 0) return null;

  const catalogUrl = activeTier
    ? `/san-pham?priceMin=${activeTier.minVnd}${activeTier.maxVnd ? `&priceMax=${activeTier.maxVnd}` : ''}#danh-sach-san-pham`
    : '/san-pham#danh-sach-san-pham';

  return (
    <section
      id={sectionId}
      className="py-10 lg:py-14 bg-[#F7FAFE] border-y border-[#DCE7F5]"
      aria-labelledby={`${sectionId}-heading`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-[#d94e07] text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              {ui('Tự động đồng bộ theo khung giá', 'Auto-matched by budget tier')}
            </span>
            <h2
              id={`${sectionId}-heading`}
              className="text-2xl sm:text-3xl font-extrabold text-[#0d2e63] tracking-tight"
            >
              {heading || ui('Chọn Thiết Bị & Giải Pháp Theo Khoảng Giá', 'Explore Equipment by Budget Range')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              {subtitle ||
                ui(
                  'Mọi thiết bị đã niêm yết giá trong danh mục tự động phân bổ vào khung ngân sách tương ứng. Chọn mức giá mong muốn để xem ngay các thiết bị phù hợp.',
                  'All priced equipment automatically syncs into matching budget tiers. Select a price range below to compare eligible systems.'
                )}
            </p>
          </div>
          <Link
            href={catalogUrl}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#cdddf0] hover:border-[#0d4ea6] hover:text-[#0d4ea6] text-xs font-extrabold text-[#0d2e63] shadow-2xs shrink-0 transition-colors"
          >
            <span>
              {activeTier
                ? ui(`Xem khung ${activeTier.labelVi} tại Thiết bị`, `View ${activeTier.labelEn} in catalog`)
                : ui('Xem toàn bộ Thiết bị', 'View full catalog')}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Price Tier Selector Strip */}
        <DraggableStrip
          className="gap-2 pb-1"
          role="tablist"
          aria-label={ui('Chọn khung giá giải pháp', 'Select solution price range')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTierKey === 'all'}
            onClick={() => {
              setActiveTierKey('all');
              setSelectedBrandSlug('all');
            }}
            className={`shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
              activeTierKey === 'all'
                ? 'bg-[#0d4ea6] border-[#0d4ea6] text-white shadow-sm'
                : 'bg-white border-slate-200 text-slate-700 hover:border-[#0d4ea6] hover:text-[#0d4ea6]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{ui('Tất cả mức giá', 'All price ranges')}</span>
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
                  setSelectedBrandSlug('all');
                }}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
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

        {/* Active Tier Info + Brand Quick Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200/80 px-4 py-3">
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

          {availableBrands.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedBrandSlug('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  selectedBrandSlug === 'all'
                    ? 'bg-[#0d2e63] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {ui('Mọi hãng', 'All brands')}
              </button>
              {availableBrands.map(([slug, name]) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setSelectedBrandSlug(slug)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    selectedBrandSlug === slug
                      ? 'bg-[#0d4ea6] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-[#0d4ea6]'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Matching Products Grid */}
        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-700">
              {ui('Chưa có sản phẩm nào niêm yết trong khoảng giá này.', 'No products listed in this budget range yet.')}
            </p>
            <p className="text-xs text-slate-500">
              {ui(
                'Hãy chọn khung giá khác hoặc liên hệ kỹ sư BM SOLAR để được thiết kế cấu hình và báo giá riêng.',
                'Select another price tier or contact BM SOLAR engineers for a tailored quote.'
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                  className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-lg hover:border-[#0d4ea6] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[4/3] bg-[#f8fbff] border-b border-slate-100 p-3">
                      {product.coverMediaUrl && (
                        <Image
                          src={product.coverMediaUrl}
                          alt={product.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      {product.category?.name && (
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#0d2e63]/85 text-white text-[10px] font-bold">
                          {product.category.name}
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-2">
                      {brandBadges.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          {brandBadges.map((b) => (
                            <span
                              key={b.id || b.name}
                              className="px-2 py-0.5 rounded-md bg-orange-50 text-[#d94e07] text-[10px] font-extrabold uppercase tracking-wide"
                            >
                              {b.name}
                            </span>
                          ))}
                        </div>
                      )}
                      <h3 className="text-sm font-extrabold text-[#0d2e63] line-clamp-2 leading-snug group-hover:text-[#0d4ea6]">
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
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {product.summary}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-[#0d4ea6] group-hover:text-[#ff6b19]">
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
