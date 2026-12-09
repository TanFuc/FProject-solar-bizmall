'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { findVerifiedBrand, resolveBrandLogo } from '@/lib/utils/brand-logos';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import type { ProductCard } from '@/types/bmsolar-api';

export interface RichBrandDTO {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string;
  origin?: string;
  foundedYear?: string;
  revenue?: string;
  markets?: string;
  isEuropean?: boolean;
  description?: string;
  productCount?: number;
}

export interface CategoryTabDTO {
  id: string;
  slug: string;
  name: string;
}

interface Props {
  categories: CategoryTabDTO[];
  brands: RichBrandDTO[];
  products: ProductCard[];
  english?: boolean;
}

export function BrandEquipmentShowcase({
  categories,
  brands,
  products,
  english = false,
}: Props) {
  const ui = (vi: string, en: string) => (english ? en : vi);

  // Filter categories that actually have published products
  const activeCategories = useMemo(() => {
    const slugsWithProducts = new Set(products.map((p) => p.category?.slug).filter(Boolean));
    const filtered = categories.filter((c) => slugsWithProducts.has(c.slug));
    return filtered.length ? filtered : categories.slice(0, 6);
  }, [categories, products]);

  const [activeSlug, setActiveSlug] = useState<string>(activeCategories[0]?.slug || '');

  const currentCat = activeCategories.find((c) => c.slug === activeSlug) || activeCategories[0];

  // Group products in active category by Brand with rich authority metadata
  const brandFrames = useMemo(() => {
    if (!currentCat) return [];
    const catProducts = products.filter((p) => p.category?.slug === currentCat.slug);
    const byBrand = new Map<string, ProductCard[]>();
    for (const prod of catProducts) {
      const key = (prod.brandName || '').trim().toLowerCase();
      if (!key) continue;
      const list = byBrand.get(key) || [];
      list.push(prod);
      byBrand.set(key, list);
    }

    return brands
      .flatMap((brand) => {
        const logo =
          resolveBrandLogo(brand.name, brand.logoUrl) ||
          resolveBrandLogo(brand.slug, brand.logoUrl) ||
          '';

        const lowerName = brand.name.trim().toLowerCase();
        const firstToken = lowerName.split(/\s+/)[0] || lowerName;
        const matched =
          byBrand.get(lowerName) ||
          catProducts.filter((p) => {
            const bn = (p.brandName || '').toLowerCase();
            return bn.includes(firstToken) || p.name.toLowerCase().includes(firstToken);
          });

        if (!matched.length) return [];
        const fallbackMeta = findVerifiedBrand(brand.name) ?? findVerifiedBrand(brand.slug);
        return [
          {
            brand,
            logo,
            origin: brand.origin || fallbackMeta?.origin || '',
            foundedYear: brand.foundedYear || fallbackMeta?.founded || '—',
            revenue: brand.revenue || fallbackMeta?.revenue || 'Tier-1',
            markets: brand.markets || fallbackMeta?.markets || 'Toàn cầu',
            showOriginRibbon: Boolean(
              brand.isEuropean ||
                fallbackMeta?.european ||
                (brand.origin || fallbackMeta?.origin || '').toLowerCase().includes('nhật')
            ),
            products: matched.slice(0, 6),
            total: matched.length,
          },
        ];
      })
      .sort((a, b) => b.total - a.total);
  }, [brands, products, currentCat]);

  if (!activeCategories.length) return null;

  return (
    <section className="solar-brand-showcase" aria-label={ui('Khung thiết bị theo thương hiệu', 'Equipment by brand')}>
      {/* Top Category Tabs matching Reference Image 2 */}
      <div className="solar-brand-showcase-tabs" role="tablist">
        {activeCategories.map((cat) => {
          const isSelected = cat.slug === currentCat?.slug;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveSlug(cat.slug)}
              className={`solar-brand-showcase-tab${isSelected ? ' is-active' : ''}`}
            >
              {cat.name}
            </button>
          );
        })}
        {currentCat && (
          <Link
            href={`/san-pham?category=${encodeURIComponent(currentCat.slug)}#danh-sach-san-pham`}
            className="solar-brand-showcase-all"
          >
            <span>{ui('Xem tất cả', 'View all')}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>

      {/* Category Label Pill */}
      {currentCat && (
        <div className="solar-brand-showcase-banner">
          <span>{currentCat.name}</span>
        </div>
      )}

      {/* Brand Frames Grid (2 columns on desktop like Image 2) */}
      {brandFrames.length > 0 ? (
        <div className="solar-brand-frames-grid">
          {brandFrames.map((frame) => {
            const brandHref = `/san-pham?brand=${encodeURIComponent(frame.brand.slug)}&category=${encodeURIComponent(
              currentCat?.slug || ''
            )}#danh-sach-san-pham`;
            return (
              <div key={frame.brand.id} className="solar-brand-frame">
                <div className="solar-brand-frame-logo-wrap">
                  <Link href={brandHref} className={`solar-brand-frame-logo${frame.showOriginRibbon ? ' has-ribbon' : ''}`}>
                    <BrandLogoBadge
                      name={frame.brand.name}
                      slug={frame.brand.slug}
                      logoUrl={frame.logo || frame.brand.logoUrl}
                      size="lg"
                      imgClassName="max-h-11"
                    />
                    {frame.showOriginRibbon && frame.origin && (
                      <span className="solar-brand-frame-ribbon">{frame.origin.toLocaleUpperCase()}</span>
                    )}
                  </Link>
                </div>

                {/* 3-column Authority Bar (Thành lập | Doanh thu 2025 | Thị trường) */}
                <dl className="solar-brand-frame-stats">
                  <div>
                    <dt>{ui('Thành lập', 'Founded')}</dt>
                    <dd>{frame.foundedYear}</dd>
                  </div>
                  <div>
                    <dt>{ui('Doanh thu 2025', '2025 Revenue')}</dt>
                    <dd>{frame.revenue}</dd>
                  </div>
                  <div>
                    <dt>{ui('Thị trường', 'Markets')}</dt>
                    <dd>{frame.markets}</dd>
                  </div>
                </dl>

                <div className="solar-brand-frame-link-row">
                  <Link href={brandHref}>
                    <span>{ui(`XEM TẤT CẢ ${frame.brand.name.toUpperCase()}`, `ALL ${frame.brand.name.toUpperCase()}`)}</span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                </div>

                <DraggableStrip
                  className="solar-brand-frame-products"
                  aria-label={ui(`Sản phẩm ${frame.brand.name}`, `${frame.brand.name} products`)}
                >
                  {frame.products.map((prod) => (
                    <Link
                      key={prod.id}
                      href={`/san-pham/${prod.slug}`}
                      draggable={false}
                      className="solar-brand-frame-product group"
                    >
                      <div className="solar-brand-frame-photo">
                        {prod.coverMediaUrl && (
                          <Image
                            src={prod.coverMediaUrl}
                            alt={prod.name}
                            fill
                            draggable={false}
                            sizes="(max-width:767px) 58vw, 190px"
                            className="object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                      </div>
                      <h4>{prod.name}</h4>
                      {prod.sku && <span className="solar-brand-frame-sku">{prod.sku}</span>}
                      <ProductPriceDisplay
                        priceMin={prod.priceMin}
                        priceMax={prod.priceMax}
                        originalPrice={prod.originalPrice}
                        salePrice={prod.salePrice}
                        discountPercent={prod.discountPercent}
                        fallbackText={prod.priceEstimate}
                        variant="compact"
                        english={english}
                      />
                      <span className="solar-brand-frame-more">
                        {ui('Chi tiết', 'Details')}
                        <ArrowRight size={12} aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </DraggableStrip>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-center py-8 text-sm text-slate-500">
          {ui('Đang cập nhật thiết bị cho danh mục này.', 'Updating products for this category.')}
        </p>
      )}
    </section>
  );
}
