import Link from 'next/link';
import { Suspense } from 'react';
import { ArrowRight, Package, Sparkles } from 'lucide-react';
import { getProducts } from '@/lib/api/client';
import { mediaSource } from '@/lib/api/content-body';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import type { ContentLocale, ProductCard } from '@/types/bmsolar-api';

async function ProductSuggestionsInner({
  initialProducts,
  locale,
}: {
  initialProducts?: ProductCard[];
  locale: ContentLocale;
}) {
  const english = locale === 'en-US';
  let items = initialProducts && initialProducts.length >= 5 ? initialProducts : [];
  if (items.length < 5) {
    try {
      const res = await getProducts({ pageSize: 10, locale });
      items = res.data;
    } catch {
      if (!items.length) return null;
    }
  }

  const featured = items.slice(0, 5);
  if (!featured.length) return null;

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

          <Link
            href={english ? '/san-pham?lang=en' : '/san-pham'}
            className="solar-gps-all"
          >
            <span>{english ? 'View all products' : 'Xem tất cả sản phẩm'}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="solar-gps-grid">
          {featured.map(product => {
            const cover = mediaSource(product.coverMediaUrl);
            const href = `/san-pham/${encodeURIComponent(product.slug)}${english ? '?lang=en' : ''}`;
            return (
              <Link key={product.id} href={href} className="solar-gps-card group">
                <div className="solar-gps-photo">
                  {cover ? (
                    <img
                      src={cover}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="solar-gps-placeholder" aria-hidden="true">
                      <Package size={28} />
                    </span>
                  )}
                  {product.brandName && (
                    <span className="solar-gps-brand-pill">{product.brandName}</span>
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

export function ProductSuggestions({
  initialProducts,
  locale,
}: {
  initialProducts?: ProductCard[];
  locale: ContentLocale;
}) {
  return (
    <Suspense fallback={null}>
      <ProductSuggestionsInner initialProducts={initialProducts} locale={locale} />
    </Suspense>
  );
}
