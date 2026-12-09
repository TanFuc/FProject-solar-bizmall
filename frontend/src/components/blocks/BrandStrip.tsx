import React from 'react';
import Link from 'next/link';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { VisualImage } from '@/components/ui/VisualImage';
import { resolveBrandLogo } from '@/lib/utils/brand-logos';

export interface PublicBrand {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string;
  showOnHome?: boolean;
  homePriority?: number;
}

export function BrandStrip({ brands, headline, english = false }: { brands: PublicBrand[]; headline?: string; english?: boolean }) {
  const ui = (vi: string, en: string) => english ? en : vi;
  const hasPrioritized = brands.some((b) => b.showOnHome);
  const sourceBrands = hasPrioritized
    ? [...brands]
        .filter((b) => b.showOnHome)
        .sort((a, b) => (a.homePriority || 999) - (b.homePriority || 999) || a.name.localeCompare(b.name))
    : brands;

  const visibleBrands = sourceBrands
    .map((brand) => ({ ...brand, logoUrl: resolveBrandLogo(brand.name, brand.logoUrl) || resolveBrandLogo(brand.slug, brand.logoUrl) }))
    .filter((brand) => hasPrioritized || Boolean(brand.logoUrl));
  if (!visibleBrands.length) return null;

  return (
    <section className="solar-brand-strip w-full my-6 sm:my-8" aria-label={ui("Thương hiệu đối tác", "Equipment brands")}>
      {/* Section Header */}
      <div className="solar-brand-header flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 mb-4 sm:mb-6">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-[#0D4EA6]/10 text-[#0D4EA6]" aria-hidden="true">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-lg sm:text-2xl font-black text-[#0B1E36] tracking-tight">
              {headline || ui("Thương Hiệu Thiết Bị Tier-1 Đồng Hành", "Tier-1 Equipment Partners")}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {ui("100% nhập khẩu chính ngạch đầy đủ CO/CQ, VAT và bảo hành chính hãng toàn quốc.", "100% genuine imports with full CO/CQ, VAT invoices, and nationwide warranty.")}
            </p>
          </div>
        </div>
        <Link
          href="/san-pham"
          className="group inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#0D4EA6] hover:text-[#FF6B19] transition-colors self-start sm:self-auto"
        >
          <span>{ui("Xem tất cả thiết bị", "Browse all equipment")}</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* Strict single-row kinetic drag-to-scroll rail across mobile, tablet & desktop */}
      <DraggableStrip className="solar-brand-track" aria-label={headline || ui('Thương hiệu thiết bị', 'Equipment brands')}>
        {visibleBrands.map((brand) => (
          <Link
            key={brand.id}
            href={`/san-pham?brand=${brand.slug}#danh-sach-san-pham`}
            draggable={false}
            className="solar-brand-card group relative flex flex-col items-center justify-center p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-white border border-slate-200/90 hover:border-[#0D4EA6]/60 shadow-xs hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 text-center min-h-[54px] sm:min-h-[64px]"
            title={ui(`Xem các sản phẩm của ${brand.name}`, `View ${brand.name} products`)}
          >
            {brand.logoUrl ? (
              <VisualImage
                src={brand.logoUrl}
                alt={brand.name}
                width={120}
                height={40}
                className="max-h-7 sm:max-h-8 w-auto object-contain transition-transform group-hover:scale-105 pointer-events-none select-none"
              />
            ) : (
              <span className="font-extrabold text-xs sm:text-[13px] md:text-sm text-[#0D2E63] group-hover:text-[#0D4EA6] transition-colors leading-tight line-clamp-1">
                {brand.name}
              </span>
            )}
            <span className="text-[10px] font-semibold text-slate-400 group-hover:text-[#FF6B19] uppercase tracking-wider mt-0.5 transition-colors">
              {ui("Chính Hãng", "Genuine")}
            </span>
          </Link>
        ))}
      </DraggableStrip>
    </section>
  );
}
