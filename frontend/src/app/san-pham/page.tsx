import { SearchBrandSuggestions } from '@/components/ui/SearchBrandSuggestions';
import { labelsForLocale } from '@/lib/api/localized-page';
import Link from 'next/link';
import {
  ArrowRight,
  BatteryCharging,
  Box,
  Building2,
  Cpu,
  Factory,
  Home,
  Layers,
  LayoutGrid,
  Lightbulb,
  PackageCheck,
  PlugZap,
  RotateCcw,
  Server,
  Sun,
  Wrench,
} from 'lucide-react';
import { getAllProducts, getProducts, getAudiences, getProductCategories, getBrands, getSiteShell } from '@/lib/api/client';
import { equipmentBrandSuggestions } from '@/lib/utils/equipment-directory';
import { resolveBrandLogo } from '@/lib/utils/brand-logos';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import { getPageVisuals } from '@/lib/api/visuals';
import { visualMetadata } from '@/lib/api/visual-metadata';
import { PageHero } from '@/components/layout/PageHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getWebPageSchema } from '@/lib/seo/structuredData';
import { VisualImage } from '@/components/ui/VisualImage';
import { AutoSubmitSelect } from '@/components/ui/AutoSubmitSelect';
import { Pagination } from '@/components/ui/Pagination';
import { CatalogPendingIndicator } from '@/components/ui/CatalogPendingIndicator';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { ProductCategoryCarousels } from '@/components/blocks/ProductCategoryCarousels';
import { ProductSuggestions } from '@/components/blocks/ProductSuggestions';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import { CORE_CATEGORY_ORDER, LEGACY_CATEGORY_ALIAS } from '@/lib/utils/product-categories';

const CORE_CATEGORY_SLUGS = new Set<string>(CORE_CATEGORY_ORDER);

import type { Metadata } from 'next';

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const resolved = (await searchParams) || {};
  const hasFilter = Boolean(
    resolved.category ||
    resolved.audience ||
    resolved.brand ||
    resolved.sort ||
    resolved.q ||
    (resolved.page && Number(resolved.page) > 1)
  );
  return visualMetadata('products', '/san-pham', { noIndex: hasFilter });
}

interface Props {
  searchParams?: Promise<{
    category?: string;
    audience?: string;
    brand?: string;
    sort?: string;
    q?: string;
    page?: string;
    priceMin?: string;
    priceMax?: string;
  }>;
}

function renderCategoryIcon(slug: string, name: string) {
  const key = `${slug} ${name}`.toLowerCase();
  if (key.includes('tam-pin') || key.includes('tấm pin') || key.includes('panel')) {
    return <Sun size={16} aria-hidden="true" />;
  }
  if (key.includes('inverter') || key.includes('bien-tan') || key.includes('biến tần')) {
    return <Cpu size={16} aria-hidden="true" />;
  }
  if (key.includes('bess') || key.includes('luu-tru-lon') || key.includes('lưu trữ lớn')) {
    return <Server size={16} aria-hidden="true" />;
  }
  if (key.includes('lithium') || key.includes('pin-luu-tru') || key.includes('ess')) {
    return <BatteryCharging size={16} aria-hidden="true" />;
  }
  if (key.includes('all-in-one') || key.includes('dong-bo') || key.includes('đồng bộ')) {
    return <Layers size={16} aria-hidden="true" />;
  }
  if (key.includes('tram-sac') || key.includes('xe-dien') || key.includes('trạm sạc')) {
    return <PlugZap size={16} aria-hidden="true" />;
  }
  if (key.includes('phu-kien') || key.includes('phụ kiện') || key.includes('khung')) {
    return <Wrench size={16} aria-hidden="true" />;
  }
  if (key.includes('den-nang-luong') || key.includes('đèn')) {
    return <Lightbulb size={16} aria-hidden="true" />;
  }
  if (key.includes('goi-lap-dat') || key.includes('gói lắp đặt')) {
    return <PackageCheck size={16} aria-hidden="true" />;
  }
  return <Box size={16} aria-hidden="true" />;
}

function renderAudienceIcon(code: string) {
  switch (code) {
    case 'household':
      return <Home size={14} aria-hidden="true" />;
    case 'business':
      return <Building2 size={14} aria-hidden="true" />;
    case 'industrial':
      return <Factory size={14} aria-hidden="true" />;
    default:
      return <LayoutGrid size={14} aria-hidden="true" />;
  }
}

export default async function ProductsPage({ searchParams }: Props) {
  const resolvedSearchParams = (await searchParams) || {};
  const page = Math.max(1, Number(resolvedSearchParams.page) || 1);
  const hasActiveFilters = Boolean(
    resolvedSearchParams.category ||
    resolvedSearchParams.audience ||
    resolvedSearchParams.brand ||
    resolvedSearchParams.sort ||
    resolvedSearchParams.q ||
    resolvedSearchParams.priceMin ||
    resolvedSearchParams.priceMax
  );
  const visuals = await getPageVisuals('products');
  const [listing, allCatalogSample, categoryRows, audienceRows, brands, translate, searchShell] = await Promise.all([
    hasActiveFilters
      ? getProducts({
          locale: visuals.page.locale,
          page,
          pageSize: 15,
          category: resolvedSearchParams.category,
          audience: resolvedSearchParams.audience,
          brand: resolvedSearchParams.brand,
          sort: resolvedSearchParams.sort,
          search: resolvedSearchParams.q,
          priceMin: resolvedSearchParams.priceMin ? Number(resolvedSearchParams.priceMin) : undefined,
          priceMax: resolvedSearchParams.priceMax ? Number(resolvedSearchParams.priceMax) : undefined,
        })
      : Promise.resolve({ data: [], meta: { page: 1, pageSize: 15, total: 0, totalPages: 1 } }),
    getAllProducts({ locale: visuals.page.locale }).catch(() => []),
    getProductCategories(visuals.page.locale).catch(() => []),
    getAudiences().catch(() => []),
    getBrands(resolvedSearchParams.category, visuals.page.locale).catch(() => []),
    labelsForLocale(visuals.page.locale),
    resolvedSearchParams.q?.trim() ? getSiteShell(visuals.page.locale).catch(() => undefined) : undefined,
  ]);

  const categoryCounts = new Map<string, number>();
  for (const item of allCatalogSample) {
    const rawSlug = item.category?.slug;
    if (rawSlug) {
      const normalized = LEGACY_CATEGORY_ALIAS[rawSlug] || rawSlug;
      categoryCounts.set(normalized, (categoryCounts.get(normalized) || 0) + 1);
    }
  }

  const allCategories = categoryRows
    .filter(
      (item) =>
        (!LEGACY_CATEGORY_ALIAS[item.slug] || item.slug === resolvedSearchParams.category) &&
        (CORE_CATEGORY_SLUGS.has(item.slug) ||
          (categoryCounts.get(item.slug) || 0) > 0 ||
          item.slug === resolvedSearchParams.category)
    )
    .map((item) => ({
      ...item,
      name: translate(item.name),
      count: categoryCounts.get(item.slug) || 0,
    }))
    .sort((a, b) => {
      const idxA = (CORE_CATEGORY_ORDER as readonly string[]).indexOf(a.slug);
      const idxB = (CORE_CATEGORY_ORDER as readonly string[]).indexOf(b.slug);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    });

  const audiences = audienceRows.map((item) => ({
    ...item,
    label: translate(item.label),
    description: item.description && translate(item.description),
  }));

  const visibleBrands = (brands || []).map((brand) => {
    const logo = resolveBrandLogo(brand.name, brand.logoUrl);
    return { ...brand, logoUrl: logo || brand.logoUrl };
  });

  const copy = visuals.copy;
  const ui = (vi: string, en: string) => (visuals.page.locale === 'en-US' ? en : vi);

  const href = (key: string, value?: string) => {
    const query = new URLSearchParams();
    for (const [name, text] of Object.entries(resolvedSearchParams)) {
      if (text && name !== 'page') query.set(name, text);
    }
    if (key === 'category') query.delete('brand');
    if (value) query.set(key, value);
    else query.delete(key);
    const qs = query.toString();
    return qs ? `/san-pham?${qs}#danh-sach-san-pham` : '/san-pham#danh-sach-san-pham';
  };

  const jsonLd = [
    getWebPageSchema({
      type: 'CollectionPage',
      name: ui('Thiết bị điện mặt trời chính hãng BM SOLAR', 'BM SOLAR Certified Solar Equipment'),
      description: visuals.page.seo?.metaDescription || visuals.hero?.subtitle,
      path: '/san-pham',
      locale: visuals.page.locale,
    }),
    getBreadcrumbSchema([
      { name: ui('Trang chủ', 'Home'), url: '/' },
      { name: ui('Thiết bị', 'Equipment'), url: '/san-pham' },
    ]),
  ];

  return (
    <div className="solar-page solar-page-san-pham">
      <JsonLd data={jsonLd} />
      <PageHero visuals={visuals} />

      <section className="solar-container solar-page-section">
        <div className="solar-catalog-layout solar-catalog-layout-top">
          {/* Unified Top Filter Bar: Brands (single strip) -> Categories (with icons) -> Applications + Sort */}
          <div className="solar-catalog-top-panel" aria-label={ui('Bộ lọc thiết bị', 'Equipment filters')}>
            {/* Row 1: Brands logo strip (deduplicated) */}
            {visibleBrands.length > 0 && (
              <section id="thuong-hieu" className="solar-category-brands" aria-labelledby="thuong-hieu-heading">
                <div className="solar-top-filter-head">
                  <h2 id="thuong-hieu-heading">{ui('Thương hiệu', 'Brands')}</h2>
                  <Link
                    href={href('brand')}
                    scroll={false}
                    aria-current={!resolvedSearchParams.brand ? 'page' : undefined}
                    className={`solar-top-reset-pill${!resolvedSearchParams.brand ? ' is-active' : ''}`}
                  >
                    {ui('Tất cả thương hiệu', 'All brands')}
                  </Link>
                </div>
                <ul>
                  {visibleBrands.map((brand) => (
                    <li key={brand.id}>
                      <Link
                        href={href('brand', brand.slug)}
                        scroll={false}
                        aria-current={resolvedSearchParams.brand === brand.slug ? 'true' : undefined}
                      >
                        <BrandLogoBadge
                          name={brand.name}
                          slug={brand.slug}
                          logoUrl={brand.logoUrl}
                          size="xs"
                          imgClassName="max-h-[30px]"
                        />
                        <span>{brand.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Row 2: Draggable Categories bar (no product count numbers) */}
            {allCategories.length > 0 && (
              <div className="solar-top-filter-group">
                <div className="solar-top-filter-label">{ui('Danh mục', 'Categories')}</div>
                <DraggableStrip
                  className="solar-top-category-chips"
                  role="navigation"
                  aria-label={ui('Danh mục thiết bị', 'Equipment categories')}
                >
                  <Link
                    href={href('category')}
                    scroll={false}
                    draggable={false}
                    aria-current={!resolvedSearchParams.category ? 'page' : undefined}
                    className={`solar-cat-chip${!resolvedSearchParams.category ? ' is-active' : ''}`}
                  >
                    <LayoutGrid size={16} aria-hidden="true" />
                    <span>{ui('Tất cả', 'All')}</span>
                  </Link>
                  {allCategories.map((category) => {
                    const isActive = resolvedSearchParams.category === category.slug;
                    return (
                      <Link
                        key={category.id}
                        href={href('category', category.slug)}
                        scroll={false}
                        draggable={false}
                        aria-current={isActive ? 'page' : undefined}
                        className={`solar-cat-chip${isActive ? ' is-active' : ''}`}
                      >
                        {renderCategoryIcon(category.slug, category.name)}
                        <span>{category.name}</span>
                      </Link>
                    );
                  })}
                </DraggableStrip>
              </div>
            )}

            {/* Row 3: Draggable Applications + Clear Filters + Sort */}
            <div id="danh-sach-san-pham" className="solar-top-utility-row">
              <div className="solar-top-audience-group">
                <span className="solar-top-filter-label">{ui('Ứng dụng', 'Applications')}</span>
                <DraggableStrip
                  className="solar-top-audience-chips"
                  role="navigation"
                  aria-label={ui('Ứng dụng thiết bị', 'Equipment applications')}
                >
                  <Link
                    href={href('audience')}
                    scroll={false}
                    draggable={false}
                    aria-current={!resolvedSearchParams.audience ? 'page' : undefined}
                    className={`solar-aud-chip${!resolvedSearchParams.audience ? ' is-active' : ''}`}
                  >
                    {ui('Tất cả', 'All')}
                  </Link>
                  {audiences.map((audience) => {
                    const isActive = resolvedSearchParams.audience === audience.code;
                    return (
                      <Link
                        key={audience.id}
                        href={href('audience', audience.code)}
                        scroll={false}
                        draggable={false}
                        aria-current={isActive ? 'page' : undefined}
                        className={`solar-aud-chip${isActive ? ' is-active' : ''}`}
                      >
                        {renderAudienceIcon(audience.code)}
                        <span>{audience.label}</span>
                      </Link>
                    );
                  })}
                </DraggableStrip>
              </div>

              <div className="solar-top-sort-group">
                <CatalogPendingIndicator />
                {hasActiveFilters && (
                  <Link
                    href="/san-pham#danh-sach-san-pham"
                    scroll={false}
                    className="solar-clear-filters-btn"
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>{ui('Xóa bộ lọc', 'Clear filters')}</span>
                  </Link>
                )}
                <form action="/san-pham" className="flex items-center gap-2 shrink-0">
                  {Object.entries(resolvedSearchParams)
                    .filter(([name]) => name !== 'sort' && name !== 'page')
                    .map(([name, value]) => (
                      <input key={name} type="hidden" name={name} value={value} />
                    ))}
                  <AutoSubmitSelect
                    name="sort"
                    value={resolvedSearchParams.sort || ''}
                    label={ui('Sắp xếp', 'Sort by')}
                    options={[
                      { value: '', label: ui('Mới nhất', 'Newest') },
                      { value: 'price_asc', label: ui('Giá thấp đến cao', 'Price: Low to High') },
                      { value: 'price_desc', label: ui('Giá cao đến thấp', 'Price: High to Low') },
                      { value: 'name_asc', label: ui('Tên A–Z', 'Name A–Z') },
                      { value: 'name_desc', label: ui('Tên Z–A', 'Name Z–A') },
                    ]}
                  />
                </form>
              </div>
            </div>
          </div>

          {/* Default view: Each category as a draggable horizontal carousel row (max 10 items + per-category filters + View All) */}
          {!hasActiveFilters ? (
            <ProductCategoryCarousels
              categories={allCategories}
              products={allCatalogSample}
              brands={visibleBrands}
              english={visuals.page.locale === 'en-US'}
            />
          ) : (
            <>
              {/* Filtered 5-Column Products Grid */}
              <div className="solar-listing-products solar-listing-products-5col">
                {listing.data.map((product) => (
                  <Link
                    key={product.id}
                    href={`/san-pham/${product.slug}`}
                    className="solar-listing-product group transition-all duration-200 hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <div className="solar-listing-product-photo">
                      <VisualImage
                        src={product.coverMediaUrl}
                        alt={product.name}
                        fill
                        sizes="(max-width:640px) 50vw, (max-width:980px) 33vw, (max-width:1280px) 25vw, 20vw"
                        className="object-contain transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div>
                      <h3>{product.name}</h3>
                      <ProductPriceDisplay
                        priceMin={product.priceMin}
                        priceMax={product.priceMax}
                        originalPrice={product.originalPrice}
                        salePrice={product.salePrice}
                        discountPercent={product.discountPercent}
                        fallbackText={product.priceEstimate}
                        variant="card"
                        english={visuals.page.locale === 'en-US'}
                      />
                      <p>{product.summary}</p>
                      <span className="transition-transform group-hover:translate-x-1">
                        {copy.detailLink}
                        <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Recoverable empty state */}
              {!listing.data.length && (
                <div className="solar-empty flex flex-col items-center justify-center py-12 px-4 rounded-xl bg-surface border border-slate-200 text-center my-6" role="status">
                  <p className="text-base font-semibold text-ink mb-1">
                    {ui('Chưa có sản phẩm phù hợp với bộ lọc đã chọn.', 'No products match the selected filters.')}
                  </p>
                  <p className="text-xs text-ink-muted mb-4 max-w-sm">
                    {ui('Quý khách vui lòng chọn danh mục hoặc thương hiệu khác để xem thiết bị hiện có.', 'Try selecting another category or brand to browse available equipment.')}
                  </p>
                  <Link
                    href="/san-pham"
                    scroll={false}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-primary hover:bg-brand-dark text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {ui('Xem tất cả sản phẩm', 'View all products')}
                  </Link>
                </div>
              )}

              {searchShell && (
                <SearchBrandSuggestions
                  brands={equipmentBrandSuggestions(searchShell.navigation)}
                  term={resolvedSearchParams.q}
                  products={listing.data}
                  english={visuals.page.locale === 'en-US'}
                  id="catalog-suggested-brands"
                />
              )}

              <Pagination
                path="/san-pham"
                page={page}
                totalPages={listing.meta.totalPages}
                params={resolvedSearchParams}
                hash="danh-sach-san-pham"
              />
            </>
          )}
        </div>
      </section>

      <ProductSuggestions initialProducts={allCatalogSample} locale={visuals.page.locale} />
    </div>
  );
}
