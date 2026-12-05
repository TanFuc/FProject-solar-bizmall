import { ContentSuggestions } from '@/components/blocks/ContentSuggestions';
import { ProductSuggestions } from '@/components/blocks/ProductSuggestions';
import { ProductDetailTabs, type ProductTabsData } from '@/components/blocks/ProductDetailTabs';
import { getCurrentContentLocale } from '@/lib/api/localized-page';
import React from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductBySlug, getProducts, getSiteShell } from '@/lib/api/client';
import { constructMetadata } from '@/lib/seo/metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getProductSchema, getBreadcrumbSchema } from '@/lib/seo/structuredData';
import { ProductQuoteButton } from '@/components/blocks/ProductQuoteButton';
import { ProductGallery } from '@/components/blocks/ProductGallery';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { mediaSource } from '@/lib/api/content-body';
import { Award, CheckCircle2, Download, ShieldCheck } from 'lucide-react';

interface ProductDetailPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateStaticParams() {
  const products = await getProducts();
  return products.data.map((p) => ({
    slug: p.slug,
  }));
}

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getCurrentContentLocale();
  const product = await getProductBySlug(slug, locale);
  if (!product) {
    return constructMetadata({ title: 'Không Tìm Thấy Sản Phẩm', noIndex: true, canonicalPath: `/san-pham/${slug}` });
  }

  return constructMetadata({
    title: `${product.name} — BM SOLAR`,
    description: product.summary,
    canonicalPath: `/san-pham/${product.slug}`,
    contentLocale: locale,
    englishAvailable: product.hasEnglish,
    ogImage: product.coverMediaUrl,
    keywords: [
      product.name,
      product.sku,
      product.brandName || 'BM SOLAR',
      product.category?.name || 'Thiết bị điện mặt trời',
    ],
  });
}

function parseTabsData(raw?: string): ProductTabsData {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as ProductTabsData;
    }
  } catch {
    // Ignore invalid JSON and use defaults
  }
  return {};
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug } = await params;
  const locale = await getCurrentContentLocale();
  const english = locale === 'en-US';
  const ui = (vi: string, en: string) => (english ? en : vi);
  const product = await getProductBySlug(slug, locale);

  if (!product) {
    notFound();
  }

  // Comprehensive pure-Vietnamese / pure-English technical specification dictionary
  const labelsByKey: Record<string, string> = {
    sku: ui('Mã sản phẩm (SKU)', 'Model / SKU'),
    power: ui('Công suất', 'Rated power'),
    powerkw: ui('Công suất (kW)', 'Rated power (kW)'),
    wattage: ui('Công suất danh định', 'Rated output'),
    outputpower: ui('Công suất đầu ra', 'Output power'),
    capacity: ui('Dung lượng', 'Capacity'),
    capacitykwp: ui('Công suất dàn pin (kWp)', 'PV array capacity (kWp)'),
    capacityah: ui('Dung lượng (Ah)', 'Capacity (Ah)'),
    capacitykwh: ui('Dung lượng lưu trữ (kWh)', 'Energy capacity (kWh)'),
    usableenergy: ui('Dung lượng khả dụng', 'Usable energy'),
    storage: ui('Khả năng lưu trữ', 'Energy storage'),
    efficiency: ui('Hiệu suất chuyển đổi', 'Conversion efficiency'),
    maxefficiency: ui('Hiệu suất tối đa', 'Maximum efficiency'),
    technology: ui('Công nghệ', 'Technology'),
    celltype: ui('Công nghệ tế bào quang điện', 'Cell technology'),
    cycles: ui('Chu kỳ sạc / xả', 'Cycle life'),
    cyclelife: ui('Chu kỳ sạc / xả', 'Cycle life'),
    dod: ui('Độ sâu xả (DoD)', 'Depth of discharge (DoD)'),
    voltage: ui('Điện áp làm việc', 'Operating voltage'),
    nominalvoltage: ui('Điện áp danh định', 'Nominal voltage'),
    batteryvoltage: ui('Điện áp pin lưu trữ', 'Battery voltage'),
    inputvoltage: ui('Điện áp đầu vào', 'Input voltage'),
    phase: ui('Số pha', 'Phases'),
    phases: ui('Số pha', 'Phases'),
    mppt: ui('Bộ theo dõi MPPT', 'MPPT trackers'),
    inverter: ui('Biến tần tích hợp', 'Integrated inverter'),
    invertermodel: ui('Biến tần tích hợp', 'Integrated inverter'),
    battery: ui('Pin lưu trữ tương thích', 'Compatible battery'),
    switchtime: ui('Thời gian chuyển mạch UPS', 'UPS transfer time'),
    protection: ui('Cấp bảo vệ & An toàn', 'Protection & Safety'),
    iprating: ui('Cấp bảo vệ IP', 'Ingress protection (IP)'),
    fireprotection: ui('Hệ thống PCCC tích hợp', 'Fire suppression system'),
    cooling: ui('Hệ thống tản nhiệt', 'Cooling method'),
    communication: ui('Cổng giao tiếp & Giám sát', 'Communication & Monitoring'),
    monitoring: ui('Giám sát thông minh', 'Smart monitoring'),
    noise: ui('Độ ồn vận hành', 'Acoustic noise'),
    dimensions: ui('Kích thước', 'Dimensions'),
    weight: ui('Trọng lượng', 'Weight'),
    operatingtemperature: ui('Dải nhiệt độ vận hành', 'Operating temperature'),
    certifications: ui('Tiêu chuẩn chứng nhận', 'Certifications'),
    origin: ui('Xuất xứ thương hiệu', 'Origin'),
    warranty: ui('Chế độ bảo hành', 'Warranty'),
    warrantyyears: ui('Thời gian bảo hành (năm)', 'Warranty period (years)'),
    warrantyperformanceyears: ui('Bảo hành hiệu suất', 'Performance warranty'),
    warrantyproductyears: ui('Bảo hành sản phẩm', 'Product warranty'),
    application: ui('Ứng dụng khuyến nghị', 'Recommended application'),
    type: ui('Phân loại thiết bị', 'Equipment type'),
    material: ui('Vật liệu chế tạo', 'Material'),
    standard: ui('Tiêu chuẩn kỹ thuật', 'Technical standard'),
    parallel: ui('Khả năng ghép song song', 'Parallel expansion'),
    chemistry: ui('Công nghệ lõi pin', 'Battery chemistry'),
  };

  function resolveSpecLabel(rawKey: string): string {
    const normalized = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (labelsByKey[normalized]) return labelsByKey[normalized];
    return rawKey.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  function specValue(key: string, value: string) {
    const k = key.toLowerCase();
    if (k === 'wattage' && /^\d+(\.\d+)?$/.test(value)) return value + ' Wp';
    if (k === 'capacitykwp' && /^\d+(\.\d+)?$/.test(value)) return value + ' kWp';
    if (['warrantyperformanceyears', 'warrantyproductyears', 'warrantyyears'].includes(k) && /^\d+$/.test(value)) {
      return value + ui(' năm', ' years');
    }
    if (k === 'dimensions') return value.replace(/(\d)\s*[x×]\s*(?=\d)/gi, '$1 × ').replace(/(\d)\s*mm$/i, '$1 mm');
    if (k === 'celltype' && value.toLowerCase() === 'monocrystalline') return ui('Silic đơn tinh thể (Mono)', value);
    return value;
  }

  const excludedKeys = new Set(['priceText', 'datasheetUrl', 'manualUrl', 'installationGuideUrl', 'warrantyUrl']);
  const specs = [
    { key: 'sku', norm: 'sku', label: ui('Mã sản phẩm (SKU)', 'Model / SKU'), value: product.sku },
    ...Object.entries(product.specsParsed || {})
      .filter(([key]) => !excludedKeys.has(key))
      .map(([key, value]) => ({
        key,
        norm: key.toLowerCase().replace(/[^a-z0-9]/g, ''),
        label: resolveSpecLabel(key),
        value: specValue(key, value),
      })),
  ];

  const visibleSpecs = specs.filter((spec) => spec.value);
  const specificationGroups = [
    {
      label: ui('Nhận dạng & Công nghệ', 'Identification & Technology'),
      keys: ['sku', 'type', 'technology', 'celltype', 'chemistry', 'inverter', 'invertermodel', 'battery', 'origin', 'material'],
    },
    {
      label: ui('Công suất, Điện & Hiệu suất', 'Power, Electrical & Efficiency'),
      keys: [
        'power', 'wattage', 'powerkw', 'outputpower', 'capacity', 'capacitykwp', 'capacityah', 'capacitykwh',
        'usableenergy', 'storage', 'cycles', 'cyclelife', 'dod', 'voltage', 'nominalvoltage', 'batteryvoltage',
        'inputvoltage', 'phase', 'phases', 'mppt', 'efficiency', 'maxefficiency', 'switchtime', 'parallel',
      ],
    },
    {
      label: ui('An toàn, Kích thước & Môi trường', 'Safety, Dimensions & Environment'),
      keys: [
        'protection', 'iprating', 'fireprotection', 'dimensions', 'weight', 'operatingtemperature',
        'cooling', 'communication', 'monitoring', 'noise', 'certifications', 'standard', 'application',
      ],
    },
    {
      label: ui('Bảo hành chính hãng', 'Official Warranty'),
      keys: ['warranty', 'warrantyyears', 'warrantyperformanceyears', 'warrantyproductyears'],
    },
  ];

  const technicalGroups = [
    ...specificationGroups.map((group) => ({
      label: group.label,
      rows: visibleSpecs.filter((spec) => group.keys.includes(spec.norm)),
    })),
    {
      label: ui('Thông số kỹ thuật khác', 'Other specifications'),
      rows: visibleSpecs.filter((spec) => !specificationGroups.some((group) => group.keys.includes(spec.norm))),
    },
  ].filter((group) => group.rows.length > 0);

  const productSchema = getProductSchema(product);
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: ui('Trang chủ', 'Home'), url: '/' },
    { name: ui('Thiết bị', 'Equipment'), url: '/san-pham' },
    { name: product.name, url: `/san-pham/${product.slug}` },
  ]);

  const images = [
    ...new Set(
      [product.coverMediaUrl, ...product.media.map((item) => item.mediaUrl)].filter((url): url is string =>
        Boolean(url)
      )
    ),
  ];
  let illustrative = product.sku.startsWith('DEMO-');
  if (!images.length && product.category?.slug) {
    const categoryUrl = '/san-pham?category=' + encodeURIComponent(product.category.slug);
    const shell = await getSiteShell(locale).catch(() => undefined);
    const categoryImage = shell?.navigation
      .flatMap((item) => item.children ?? [])
      .find((item) => item.targetRef === categoryUrl)?.imageUrl;
    if (categoryImage) {
      images.push(categoryImage);
      illustrative = true;
    }
  }

  const datasheet = mediaSource(product.specsParsed?.datasheetUrl);
  const documentGroups = [
    {
      label: ui('Thông số và lắp đặt', 'Specifications and installation'),
      entries: [
        { label: ui('Bảng thông số (Datasheet)', 'Datasheet'), href: datasheet },
        { label: ui('Hướng dẫn lắp đặt', 'Installation guide'), href: mediaSource(product.specsParsed?.installationGuideUrl) },
      ],
    },
    {
      label: ui('Sử dụng và bảo hành', 'Operation and warranty'),
      entries: [
        { label: ui('Hướng dẫn sử dụng', 'User manual'), href: mediaSource(product.specsParsed?.manualUrl) },
        { label: ui('Điều khoản bảo hành', 'Warranty terms'), href: mediaSource(product.specsParsed?.warrantyUrl) },
      ],
    },
  ]
    .map((group) => ({
      ...group,
      entries: group.entries.filter((doc): doc is { label: string; href: string } => Boolean(doc.href)),
    }))
    .filter((group) => group.entries.length > 0);

  const priority = ['power', 'wattage', 'powerkw', 'capacitykwp', 'capacitykwh', 'efficiency', 'maxefficiency', 'warranty', 'warrantyproductyears', 'protection', 'iprating'];
  const highlights = [...visibleSpecs.filter((spec) => spec.key !== 'sku')]
    .sort(
      (a, b) =>
        (priority.includes(a.norm) ? priority.indexOf(a.norm) : priority.length) -
        (priority.includes(b.norm) ? priority.indexOf(b.norm) : priority.length)
    )
    .slice(0, 3);

  const price = product.specsParsed?.priceText;
  const description = product.documentJson || product.description;
  const tabsData = parseTabsData(product.tabsJson);

  return (
    <div className="solar-page solar-product-detail">
      <JsonLd data={[productSchema, breadcrumbSchema]} />
      <div className="solar-product-detail-mast">
        <div className="solar-container">
          <nav className="solar-breadcrumb" aria-label={ui('Đường dẫn', 'Breadcrumb')}>
            <Link href="/">{ui('Trang chủ', 'Home')}</Link>
            <span aria-hidden="true">/</span>
            <Link href="/san-pham">{ui('Thiết bị', 'Equipment')}</Link>
            {product.category && (
              <>
                <span aria-hidden="true">/</span>
                <Link href={`/san-pham?category=${encodeURIComponent(product.category.slug)}`}>
                  {product.category.name}
                </Link>
              </>
            )}
          </nav>

          <section className="solar-product-detail-overview" data-has-gallery={images.length > 0}>
            {images.length > 0 && (
              <ProductGallery
                key={product.id}
                images={images}
                name={product.name}
                english={english}
                illustrative={illustrative}
              />
            )}

            <div className="solar-product-detail-summary">
              <h1>{product.name}</h1>
              {product.summary && <p>{product.summary}</p>}
              {!!highlights.length && (
                <ul className="solar-product-highlights">
                  {highlights.map((spec) => (
                    <li key={spec.key}>
                      <strong>{spec.value}</strong>
                      <span>{spec.label}</span>
                    </li>
                  ))}
                </ul>
              )}
              <dl>
                {product.sku && (
                  <div>
                    <dt>{ui('Mã sản phẩm', 'Model / SKU')}</dt>
                    <dd>{product.sku}</dd>
                  </div>
                )}
                {product.brandName && (
                  <div>
                    <dt>{ui('Thương hiệu', 'Brand')}</dt>
                    <dd>{product.brandName}</dd>
                  </div>
                )}
                {product.specsParsed?.warranty && (
                  <div>
                    <dt>{ui('Bảo hành', 'Warranty')}</dt>
                    <dd>{product.specsParsed.warranty}</dd>
                  </div>
                )}
              </dl>
              <ProductPriceDisplay
                priceMin={product.priceMin}
                priceMax={product.priceMax}
                originalPrice={product.originalPrice}
                salePrice={product.salePrice}
                discountPercent={product.discountPercent}
                fallbackText={price || product.priceEstimate}
                variant="detail"
                english={english}
              />

              {/* Prominent Quote Request CTA Box */}
              <div className="solar-product-detail-actions">
                <ProductQuoteButton
                  productName={product.name}
                  label={ui('Yêu cầu báo giá', 'Request a quote')}
                  consultUrl={product.consultUrl}
                />
                {datasheet && (
                  <a href={datasheet} className="solar-product-datasheet" target="_blank" rel="noopener noreferrer">
                    <Download size={18} aria-hidden="true" />
                    {ui('Tải tài liệu kỹ thuật', 'Download datasheet')}
                  </a>
                )}
              </div>

              <aside className="solar-product-brand-card" aria-label={ui('Cam kết chính hãng', 'Manufacturer assurance')}>
                <div className="solar-product-brand-card-head">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <strong>
                    {product.brandName
                      ? ui(`Phân phối chính hãng ${product.brandName}`, `Authorized ${product.brandName} distributor`)
                      : ui('Cam kết thiết bị chính hãng BM SOLAR', 'BM SOLAR Genuine Equipment Guarantee')}
                  </strong>
                </div>
                <ul>
                  <li>
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>
                      {ui(
                        'Đầy đủ chứng nhận xuất xứ CO, chất lượng CQ & hóa đơn VAT',
                        'Full CO/CQ origin certificates & official VAT invoice'
                      )}
                    </span>
                  </li>
                  <li>
                    <Award size={14} aria-hidden="true" />
                    <span>
                      {ui(
                        'Bảo hành tiêu chuẩn nhà sản xuất & hỗ trợ kỹ thuật 24/7 trên toàn quốc',
                        'Manufacturer warranty & 24/7 engineering support nationwide'
                      )}
                    </span>
                  </li>
                </ul>
              </aside>
            </div>
          </section>
        </div>
      </div>

      {/* Main 2-Column Area: 4 Admin-CRUDable Tabs (left) + 4 Similar Products (right sidebar) */}
      <div className="solar-container solar-product-detail-body">
        <div className="solar-product-detail-split">
          <div className="solar-product-detail-main">
            <ProductDetailTabs
              description={description}
              tabsData={tabsData}
              technicalGroups={technicalGroups}
              documentGroups={documentGroups}
              brandName={product.brandName}
              sku={product.sku}
              english={english}
            />
          </div>

          <ContentSuggestions
            kind="products"
            slug={slug}
            group={product.category?.slug}
            limit={4}
            layout="sidebar"
          />
        </div>
      </div>

      <ProductSuggestions locale={locale} />
    </div>
  );
}
