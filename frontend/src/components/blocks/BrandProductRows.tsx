import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { findVerifiedBrand, resolveBrandLogo } from '@/lib/utils/brand-logos';
import type { ProductCard } from '@/types/bmsolar-api';

interface BrandOption {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string;
}

interface Props {
  brands: BrandOption[];
  products: ProductCard[];
  english?: boolean;
  maxRows?: number;
}

export function BrandProductRows({ brands, products, english = false, maxRows = 3 }: Props) {
  if (!brands.length || !products.length) return null;

  const ui = (vi: string, en: string) => (english ? en : vi);

  // Match products to each verified brand that has a real logo
  const brandRows = brands
    .flatMap((brand) => {
      const logo = resolveBrandLogo(brand.name, brand.logoUrl) || resolveBrandLogo(brand.slug, brand.logoUrl);
      if (!logo) return [];

      const lowerName = brand.name.trim().toLowerCase();
      const firstToken = lowerName.split(/\s+/)[0] || lowerName;

      const matched = products.filter((p) => {
        const bName = (p.brandName || '').toLowerCase();
        const pName = p.name.toLowerCase();
        return (
          bName === lowerName ||
          bName.includes(firstToken) ||
          pName.includes(firstToken)
        );
      });

      if (!matched.length) return [];
      const meta = findVerifiedBrand(brand.name) ?? findVerifiedBrand(brand.slug);
      return [{ brand, logo, meta, products: matched.slice(0, 4), total: matched.length }];
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, maxRows);

  if (!brandRows.length) return null;

  return (
    <section className="solar-brand-rows" aria-label={ui('Thiết bị theo thương hiệu hàng đầu', 'Equipment by leading brands')}>
      <div className="solar-container">
        {brandRows.map(({ brand, logo, meta, products: items, total }) => {
          const brandHref = `/san-pham?brand=${encodeURIComponent(brand.slug)}#danh-sach-san-pham`;
          return (
            <div key={brand.id} className="solar-brand-row">
              <div className="solar-brand-row-head">
                <Link href={brandHref} className="solar-brand-row-identity" title={brand.name}>
                  <span className="solar-brand-row-logo">
                    <img src={logo} alt={brand.name} width={118} height={36} loading="lazy" />
                  </span>
                  <div className="solar-brand-row-title">
                    <h3>{brand.name}</h3>
                    <p>
                      {meta?.origin ? `${meta.origin} · ` : ''}
                      {total} {ui('thiết bị chính hãng', 'certified products')}
                    </p>
                  </div>
                </Link>
                <Link href={brandHref} className="solar-brand-row-more">
                  <span>{ui(`Xem tất cả ${brand.name}`, `All ${brand.name}`)}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className="solar-brand-row-grid">
                {items.map((product) => (
                  <Link
                    key={product.id}
                    href={`/san-pham/${product.slug}`}
                    className="solar-brand-row-card group"
                  >
                    <div className="solar-brand-row-photo">
                      {product.coverMediaUrl && (
                        <Image
                          src={product.coverMediaUrl}
                          alt={product.name}
                          fill
                          sizes="(max-width:767px) 50vw, 24vw"
                          className="object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <div className="solar-brand-row-body">
                      <h4>{product.name}</h4>
                      {product.summary && <p>{product.summary}</p>}
                      <span className="solar-brand-row-cta">
                        {ui('Xem chi tiết', 'View details')}
                        <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
