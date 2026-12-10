'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Package, Sparkles } from 'lucide-react';
import { mediaSource } from '@/lib/api/content-body';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { useSmoothDragScroll } from '@/lib/hooks/useSmoothDragScroll';
import type { ProductCard } from '@/types/bmsolar-api';

export interface SuggestionBrandRef {
  slug?: string;
  name: string;
  logoUrl?: string | null;
}

export function ProductSuggestionsCarousel({
  products,
  brands = [],
  english,
}: {
  products: ProductCard[];
  brands?: SuggestionBrandRef[];
  english: boolean;
}) {
  const { railRef, isDragging, didMove, scrollBySmooth, dragHandlers } = useSmoothDragScroll();

  const brandLookup = useMemo(() => {
    const map = new Map<string, SuggestionBrandRef>();
    for (const b of brands) {
      if (b.slug) map.set(b.slug.toLowerCase(), b);
      if (b.name) map.set(b.name.toLowerCase(), b);
    }
    return map;
  }, [brands]);

  const scrollByCards = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const distance = Math.max(300, Math.round(el.clientWidth * 0.74));
    scrollBySmooth(direction * distance, 480);
  };

  return (
    <section
      aria-labelledby="global-product-suggestions-heading"
      className="solar-global-product-suggestions"
    >
      <div className="solar-container">
        <div className="solar-gps-head">
          <div className="solar-gps-title-wrap">
            <span className="solar-gps-icon" aria-hidden="true">
              <Sparkles size={18} />
            </span>
            <div>
              <h2 id="global-product-suggestions-heading">
                {english ? 'Recommended solar equipment' : 'Gợi ý sản phẩm dành cho bạn'}
              </h2>
              <p>
                {english
                  ? 'Genuine Tier-1 panels, hybrid inverters, and LFP storage systems curated by BM SOLAR engineers.'
                  : 'Tấm pin Tier-1, biến tần Hybrid và pin lưu trữ LFP chính hãng được kỹ sư BM SOLAR chọn lọc.'}
              </p>
            </div>
          </div>

          <div className="solar-gps-actions">
            {products.length > 1 && (
              <div className="solar-rail-nav-group">
                <button
                  type="button"
                  onClick={() => scrollByCards(-1)}
                  aria-label={english ? 'Scroll recommendations left' : 'Trượt trái gợi ý sản phẩm'}
                  className="solar-rail-arrow"
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByCards(1)}
                  aria-label={english ? 'Scroll recommendations right' : 'Trượt phải gợi ý sản phẩm'}
                  className="solar-rail-arrow"
                >
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </div>
            )}
            <Link
              href={english ? '/san-pham?lang=en' : '/san-pham'}
              className="solar-gps-all"
            >
              <span>{english ? 'View all products' : 'Xem tất cả sản phẩm'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div
          ref={railRef}
          {...dragHandlers}
          className={`solar-gps-rail${isDragging ? ' is-dragging' : ''}`}
        >
          {products.map((product) => {
            const cover = mediaSource(product.coverMediaUrl);
            const href = `/san-pham/${encodeURIComponent(product.slug)}${english ? '?lang=en' : ''}`;
            const primaryBrandName =
              product.brand?.name || product.brandName || product.brands?.[0]?.name || '';
            const primaryBrandSlug =
              product.brand?.slug || product.brands?.[0]?.slug || undefined;
            const brandMeta =
              (primaryBrandSlug ? brandLookup.get(primaryBrandSlug.toLowerCase()) : undefined) ||
              (primaryBrandName ? brandLookup.get(primaryBrandName.toLowerCase()) : undefined);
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
                className="solar-gps-card group"
              >
                <div className="solar-gps-photo">
                  {cover ? (
                    <img
                      src={cover}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  ) : (
                    <span className="solar-gps-placeholder" aria-hidden="true">
                      <Package size={28} />
                    </span>
                  )}
                  {primaryBrandName && (
                    <span className="solar-gps-brand-pill">
                      <span className="solar-gps-brand-logo" aria-hidden="true">
                        <BrandLogoBadge
                          name={primaryBrandName}
                          slug={primaryBrandSlug || brandMeta?.slug}
                          logoUrl={brandMeta?.logoUrl}
                          size="xs"
                          imgClassName="max-h-3.5 max-w-[26px]"
                        />
                      </span>
                      <span className="solar-gps-brand-name">{primaryBrandName}</span>
                    </span>
                  )}
                </div>

                <div className="solar-gps-body">
                  {product.category?.name && (
                    <span className="solar-gps-cat">{product.category.name}</span>
                  )}
                  <h3>{product.name}</h3>
                  {product.sku && <small className="solar-gps-sku">{product.sku}</small>}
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
                  {product.summary && <p>{product.summary}</p>}
                  <span className="solar-gps-cta">
                    {english ? 'View details' : 'Xem chi tiết'}
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
