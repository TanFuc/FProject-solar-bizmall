import { ContentSuggestions } from '@/components/blocks/ContentSuggestions';
import { RichDocument } from '@/components/ui/RichDocument';
import { getCurrentContentLocale } from '@/lib/api/localized-page';
import React from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductBySlug, getProducts, getSiteShell } from '@/lib/api/client';
import { constructMetadata } from '@/lib/seo/metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getProductSchema, getBreadcrumbSchema } from '@/lib/seo/structuredData';
import { Button } from '@/components/ui/Button';
import { ConsultationFormBlock } from '@/components/blocks/ConsultationFormBlock';
import { ProductGallery } from '@/components/blocks/ProductGallery';
import { mediaSource } from '@/lib/api/content-body';
import { Download, ListChecks } from 'lucide-react';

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
    title: `${product.name} | BM SOLAR`,
    description: product.summary,
    canonicalPath: `/san-pham/${product.slug}`,
    contentLocale: locale,
    englishAvailable: product.hasEnglish,
    ogImage: product.coverMediaUrl,
    keywords: [
      product.name,
      product.sku,
      product.brandName || 'BM SOLAR',
      product.category?.name || 'Điện mặt trời',
    ],
  });
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug } = await params;
  const locale = await getCurrentContentLocale();
  const ui = (vi: string, en: string) => locale === "en-US" ? en : vi;
  const product = await getProductBySlug(slug, locale);

  if (!product) {
    notFound();
  }

  const labels: Record<string, string> = {
    capacityAh: ui("Dung lượng (Ah)", "Capacity (Ah)"), capacityKWh: ui("Năng lượng (kWh)", "Energy (kWh)"),
    cycleLife: ui("Chu kỳ sạc/xả", "Cycle life"), dod: ui("Độ sâu xả (DoD)", "Depth of discharge (DoD)"),
    nominalVoltage: ui("Điện áp danh định", "Nominal voltage"),
    powerKW: ui("Công suất (kW)", "Rated power (kW)"), batteryVoltage: ui("Điện áp pin", "Battery voltage"), ipRating: ui("Cấp bảo vệ", "IP rating"),
    maxEfficiency: ui("Hiệu suất tối đa", "Maximum efficiency"), phase: ui("Số pha", "Phases"), warrantyYears: ui("Bảo hành (năm)", "Warranty (years)"),
    cellType: ui('Công nghệ tế bào', 'Cell technology'), dimensions: ui('Kích thước', 'Dimensions'),
    efficiency: ui('Hiệu suất mô-đun', 'Module efficiency'), wattage: ui('Công suất danh định', 'Rated output'),
    warrantyPerformanceYears: ui('Bảo hành hiệu suất', 'Performance warranty'),
    warrantyProductYears: ui('Bảo hành sản phẩm', 'Product warranty'),
  };
  function specValue(key: string, value: string) {
    if (key === 'wattage' && /^\d+(\.\d+)?$/.test(value)) return value + ' Wp';
    if (['warrantyPerformanceYears', 'warrantyProductYears'].includes(key) && /^\d+$/.test(value)) return value + ui(' năm', ' years');
    if (key === 'dimensions') return value.replace(/(\d)\s*[x×]\s*(?=\d)/gi, '$1 × ').replace(/(\d)\s*mm$/i, '$1 mm');
    if (key === 'cellType' && value.toLowerCase() === 'monocrystalline') return ui('Silic đơn tinh thể (Mono)', value);
    return value;
  }
  const specs = [
    { key: 'sku', label: "Model / SKU", value: product.sku },
    ...Object.entries(product.specsParsed || {}).filter(([key]) => !['priceText', 'datasheetUrl', 'manualUrl', 'installationGuideUrl', 'warrantyUrl'].includes(key)).map(([key, value]) => ({
      key, label: labels[key] || key.replace(/([a-z])([A-Z])/g, "$1 $2"), value: specValue(key, value),
    })),
  ];

  const visibleSpecs = specs.filter(spec => spec.value);
  const productSchema = getProductSchema(product);
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: ui("Trang chủ", "Home"), url: '/' },
    { name: ui("Sản phẩm", "Products"), url: '/san-pham' },
    { name: product.name, url: `/san-pham/${product.slug}` },
  ]);

  const images = [...new Set([product.coverMediaUrl, ...product.media.map(item => item.mediaUrl)]
    .filter((url): url is string => Boolean(url)))];
  let illustrative = false;
  if (!images.length && product.category?.slug) {
    const categoryUrl = '/san-pham?category=' + encodeURIComponent(product.category.slug);
    const shell = await getSiteShell(locale).catch(() => undefined);
    const categoryImage = shell?.navigation.flatMap(item => item.children ?? []).find(item => item.targetRef === categoryUrl)?.imageUrl;
    if (categoryImage) {
      images.push(categoryImage);
      illustrative = true;
    }
  }
  const datasheet = mediaSource(product.specsParsed?.datasheetUrl);
  const documents = [
    { label: ui('Bảng thông số (Datasheet)', 'Datasheet'), href: datasheet },
    { label: ui('Hướng dẫn sử dụng', 'User manual'), href: mediaSource(product.specsParsed?.manualUrl) },
    { label: ui('Hướng dẫn lắp đặt', 'Installation guide'), href: mediaSource(product.specsParsed?.installationGuideUrl) },
    { label: ui('Điều khoản bảo hành', 'Warranty terms'), href: mediaSource(product.specsParsed?.warrantyUrl) },
  ].filter(document => document.href);
  const priority = ['wattage', 'powerKW', 'capacityKWh', 'efficiency', 'maxEfficiency', 'warrantyProductYears', 'ipRating'];
  const highlights = [...visibleSpecs.filter(spec => spec.key !== 'sku')].sort((a, b) =>
    (priority.includes(a.key) ? priority.indexOf(a.key) : priority.length) -
    (priority.includes(b.key) ? priority.indexOf(b.key) : priority.length)).slice(0, 3);
  const price = product.specsParsed?.priceText;
  const description = product.documentJson || product.description;

  return (
    <div className="solar-page solar-product-detail">
      <JsonLd data={[productSchema, breadcrumbSchema]} />
      <div className="solar-product-detail-mast">
        <div className="solar-container">
          <nav className="solar-breadcrumb" aria-label={ui("Đường dẫn", "Breadcrumb")}>
            <Link href="/">{ui("Trang chủ", "Home")}</Link><span aria-hidden="true">/</span>
            <Link href="/san-pham">{ui("Sản phẩm", "Products")}</Link>
            {product.category && <><span aria-hidden="true">/</span><Link href={`/san-pham?category=${encodeURIComponent(product.category.slug)}`}>{product.category.name}</Link></>}
          </nav>
          <section className="solar-product-detail-overview" data-has-gallery={images.length > 0}>
            {images.length > 0 && <ProductGallery key={product.id} images={images} name={product.name} english={locale === 'en-US'} illustrative={illustrative} />}
            <div className="solar-product-detail-summary">
              <h1>{product.name}</h1>
              {product.summary && <p>{product.summary}</p>}
              {!!highlights.length && <ul className="solar-product-highlights">
                {highlights.map(spec => <li key={spec.key}><strong>{spec.value}</strong><span>{spec.label}</span></li>)}
              </ul>}
              <dl>
                {product.sku && <div><dt>Model / SKU</dt><dd>{product.sku}</dd></div>}
                {product.brandName && <div><dt>{ui("Thương hiệu", "Brand")}</dt><dd>{product.brandName}</dd></div>}
                {product.specsParsed?.warrantyYears && <div><dt>{labels.warrantyYears}</dt><dd>{product.specsParsed.warrantyYears}</dd></div>}
              </dl>
              {price && <strong className="solar-product-detail-price">{price}</strong>}
              <div className="solar-product-detail-actions">
                <Button variant="orange" size="lg" href="#tu-van">{ui("Yêu cầu báo giá", "Request a quote")}</Button>
                {datasheet && <a href={datasheet} className="solar-product-datasheet"><Download size={18} aria-hidden="true" />{ui("Tải tài liệu kỹ thuật", "Download datasheet")}</a>}
              </div>
            </div>
          </section>
        </div>
      </div>
      <div className="solar-container solar-product-detail-body">
        <nav className="solar-product-section-links" aria-label={ui("Nội dung sản phẩm", "Product information")}>
          {description && <a href="#mo-ta">{ui("Tổng quan", "Overview")}</a>}
          {!!visibleSpecs.length && <a href="#thong-so">{ui("Thông số kỹ thuật", "Specifications")}</a>}
          {!!documents.length && <a href="#tai-lieu">{ui('Tài liệu kỹ thuật', 'Technical documents')}</a>}
          <a href="#tu-van">{ui("Tư vấn", "Consultation")}</a>
        </nav>
        <div className="solar-product-detail-content">
          {description && <section id="mo-ta">
            <h2>{ui("Tổng quan sản phẩm", "Product overview")}</h2>
            <RichDocument value={description} />
          </section>}
          {!!visibleSpecs.length && <section id="thong-so" className="solar-spec-sheet" aria-labelledby="thong-so-heading">
            <div className="solar-spec-sheet-heading"><ListChecks size={23} aria-hidden="true" />
              <h2 id="thong-so-heading">{ui("Thông số kỹ thuật", "Technical specifications")}</h2>
            </div>
            <table aria-labelledby="thong-so-heading"><thead><tr>
              <th scope="col">{ui('Thông số', 'Specification')}</th><th scope="col">{ui('Giá trị', 'Value')}</th>
            </tr></thead><tbody>{visibleSpecs.map(spec => <tr key={spec.key}>
              <th scope="row">{spec.label}</th><td>{spec.value}</td>
            </tr>)}</tbody></table>
          </section>}
        </div>
        {!!documents.length && <section id="tai-lieu" className="solar-product-documents">
          <h2>{ui('Tài liệu kỹ thuật', 'Technical documents')}</h2>
          <ul>{documents.map(document => <li key={document.label}>
            <a href={document.href}><Download size={19} aria-hidden="true" />{document.label}</a>
          </li>)}</ul>
        </section>}
      </div>
      <ConsultationFormBlock
        headline={ui("Nhận báo giá cho", "Request a quote for") + " " + product.name}
        subheading={ui("Để lại thông tin để nhân viên kinh doanh BM SOLAR gửi bảng báo giá chi tiết và hỗ trợ kỹ thuật.", "Leave your details so BM SOLAR can send a quote and provide technical advice.")}
      />
      <ContentSuggestions kind="products" slug={slug} group={product.category?.slug} />
    </div>
  );
}
