import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { findVerifiedBrand, resolveBrandLogo } from '@/lib/utils/brand-logos';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import type { ProductCard } from '@/types/bmsolar-api';

interface BrandOption {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string;
  origin?: string;
  showOnHome?: boolean;
  homePriority?: number;
  homeProductLimit?: number;
}

interface Props {
  brands: BrandOption[];
  products: ProductCard[];
  english?: boolean;
  maxRows?: number;
}

export function BrandProductRows({ brands, products, english = false, maxRows }: Props) {
  if (!brands.length || !products.length) return null;

  const ui = (vi: string, en: string) => (english ? en : vi);
  const hasCuratedHomeBrands = brands.some((b) => b.showOnHome);

  // Match products to each prioritized (or fallback) brand
  const candidateRows = brands
    .filter((b) => !hasCuratedHomeBrands || b.showOnHome)
    .flatMap((brand) => {
      const logo = resolveBrandLogo(brand.name, brand.logoUrl) || resolveBrandLogo(brand.slug, brand.logoUrl);

      const lowerName = brand.name.trim().toLowerCase();
      const firstToken = lowerName.split(/\s+/)[0] || lowerName;

      const matched = products.filter((p) => {
        if (p.brands && p.brands.length > 0) {
          return p.brands.some(
            (b) => b.id === brand.id || b.slug.toLowerCase() === brand.slug.toLowerCase()
          );
        }
        if (p.brandIds && p.brandIds.length > 0) {
          return p.brandIds.includes(brand.id);
        }
        if (p.brand?.id) return p.brand.id === brand.id;
        if (p.brand?.slug) return p.brand.slug.toLowerCase() === brand.slug.toLowerCase();
        const bName = (p.brandName || '').trim().toLowerCase();
        if (bName) return bName === lowerName;
        const pName = p.name.toLowerCase();
        return firstToken.length >= 3 && pName.includes(firstToken);
      });

      if (!matched.length) return [];
      const meta = findVerifiedBrand(brand.name) ?? findVerifiedBrand(brand.slug);
      const limit = brand.homeProductLimit && brand.homeProductLimit > 0 ? brand.homeProductLimit : 4;
      const priority = typeof brand.homePriority === 'number' && brand.homePriority > 0 ? brand.homePriority : 100;
      return [{ brand, logo: logo || '', meta, priority, products: matched.slice(0, limit), total: matched.length }];
    })
    .sort((a, b) => (hasCuratedHomeBrands ? a.priority - b.priority || a.brand.name.localeCompare(b.brand.name) : b.total - a.total));

  const brandRows = maxRows ? candidateRows.slice(0, maxRows) : candidateRows;

  if (!brandRows.length) return null;

  return (
    <section className="solar-brand-rows" aria-label={ui('Thiết bị theo thương hiệu hàng đầu', 'Equipment by leading brands')}>
      {brandRows.map(({ brand, logo, meta, products: items, total }) => {
          const brandHref = `/san-pham?brand=${encodeURIComponent(brand.slug)}#danh-sach-san-pham`;
          return (
            <div key={brand.id} className="solar-brand-row">
              <div className="solar-brand-row-head">
                <Link href={brandHref} className="solar-brand-row-identity" title={brand.name}>
                  <span className="solar-brand-row-logo">
                    <BrandLogoBadge
                      name={brand.name}
                      slug={brand.slug}
                      logoUrl={logo || brand.logoUrl}
                      size="sm"
                      imgClassName="max-h-[30px]"
                    />
                  </span>
                  <div className="solar-brand-row-title">
                    <h3>{brand.name}</h3>
                    <p>
                      {(brand.origin || meta?.origin) ? `${brand.origin || meta?.origin} · ` : ''}
                      {total} {ui('thiết bị chính hãng', 'certified products')}
                    </p>
                  </div>
                </Link>
                <Link href={brandHref} className="solar-brand-row-more">
                  <span>{ui(`Xem tất cả ${brand.name}`, `All ${brand.name}`)}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <DraggableStrip
                className="solar-brand-row-grid"
                aria-label={ui(`Thiết bị ${brand.name}`, `${brand.name} equipment`)}
              >
                {items.map((product) => (
                  <Link
                    key={product.id}
                    href={`/san-pham/${product.slug}`}
                    draggable={false}
                    className="solar-brand-row-card group"
                  >
                    <div className="solar-brand-row-photo">
                      {product.coverMediaUrl && (
                        <Image
                          src={product.coverMediaUrl}
                          alt={product.name}
                          fill
                          draggable={false}
                          sizes="(max-width:639px) 74vw, (max-width:1023px) 44vw, 25vw"
                          className="object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <div className="solar-brand-row-body">
                      <h4>{product.name}</h4>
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
                      <span className="solar-brand-row-cta">
                        {ui('Xem chi tiết', 'View details')}
                        <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </DraggableStrip>
            </div>
          );
        })}
    </section>
  );
}
