import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getCurrentContentLocale } from '@/lib/api/localized-page';
import { getSiteShell } from '@/lib/api/client';
import { constructMetadata } from '@/lib/seo/metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getServiceOfferSchema } from '@/lib/seo/structuredData';
import { resolveInternalRoute } from '@/lib/utils/routes';
import { TURNKEY_SERVICE_PAGES, findTurnkeyService } from '@/lib/data/turnkey-services';
import { ServicePricingDetail } from '@/components/blocks/ServicePricingDetail';
import { InstallationBrands } from '@/components/blocks/PricingCatalog';
import { ConsultationFormBlock } from '@/components/blocks/ConsultationFormBlock';

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return TURNKEY_SERVICE_PAGES.map(item => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const service = findTurnkeyService(slug);
  if (!service) {
    return constructMetadata({ title: 'Không tìm thấy dịch vụ', noIndex: true });
  }
  const locale = await getCurrentContentLocale();
  let brandLogoUrl: string | undefined;
  try {
    brandLogoUrl = (await getSiteShell(locale))?.brand?.logo?.url || undefined;
  } catch {}
  return constructMetadata({
    title: `${service.title} — BM SOLAR`,
    description: service.subtitle,
    canonicalPath: `/gia-lap-tron-goi/${service.slug}`,
    contentLocale: locale,
    brandLogoUrl,
    keywords: [service.title, service.shortLabel, 'lắp điện mặt trời trọn gói', 'báo giá điện mặt trời BM SOLAR'],
  });
}

export default async function TurnkeyServiceSubPage({ params }: Props) {
  const { slug } = await params;
  const service = findTurnkeyService(slug);
  if (!service) notFound();

  const locale = await getCurrentContentLocale();
  const english = locale === 'en-US';
  const SERVICE_EN: Record<string, { shortLabel: string; title: string; subtitle: string }> = {
    'ho-gia-dinh': {
      shortLabel: 'Residential',
      title: 'Residential Rooftop Solar Turnkey Packages',
      subtitle: 'On-grid and Hybrid energy storage systems tailored to your monthly electricity bill with 25-year Tier-1 warranty.',
    },
    'doanh-nghiep': {
      shortLabel: 'Commercial',
      title: 'Commercial & Office Solar Turnkey Packages',
      subtitle: 'Cut peak daytime electricity costs by 40–70% for offices, hotels, showrooms, and commercial buildings.',
    },
    'nha-xuong': {
      shortLabel: 'Industrial',
      title: 'Industrial Factory & Warehouse Solar EPC',
      subtitle: 'High-capacity C&I rooftop solar and BESS storage engineered for 3-phase industrial loads and ESG compliance.',
    },
    'bom-nuoc-nang-luong-mat-troi': {
      shortLabel: 'Solar Pumping',
      title: 'Solar Water Pumping Systems for Agriculture',
      subtitle: 'Zero-fuel solar irrigation pumping solutions for farms, orchards, and off-grid agricultural projects.',
    },
    'van-hanh-bao-tri': {
      shortLabel: 'O&M Services',
      title: 'Solar Operations & Maintenance (O&M)',
      subtitle: '24/7 yield monitoring, thermal imaging inspection, and preventive maintenance nationwide.',
    },
    've-sinh-kiem-tra': {
      shortLabel: 'Cleaning & Audit',
      title: 'Solar Panel Cleaning & Technical Inspection',
      subtitle: 'Specialized deionized cleaning and IV-curve testing to restore up to 15–25% lost generation.',
    },
  };
  const localizedShort = english && SERVICE_EN[service.slug] ? SERVICE_EN[service.slug]!.shortLabel : service.shortLabel;
  const localizedTitle = english && SERVICE_EN[service.slug] ? SERVICE_EN[service.slug]!.title : service.title;
  const localizedSubtitle = english && SERVICE_EN[service.slug] ? SERVICE_EN[service.slug]!.subtitle : service.subtitle;
  const shell = await getSiteShell(locale).catch(() => undefined);
  const equipment = shell?.navigation.find(item => resolveInternalRoute(item.targetRef) === '/gia-thiet-bi');
  const jsonLd = [
    getServiceOfferSchema({
      name: localizedTitle,
      description: localizedSubtitle,
      path: `/gia-lap-tron-goi/${service.slug}`,
    }),
    getBreadcrumbSchema([
      { name: english ? 'Home' : 'Trang chủ', url: '/' },
      { name: english ? 'Turnkey Pricing' : 'Giá Lắp Trọn Gói', url: '/gia-lap-tron-goi' },
      { name: localizedShort, url: `/gia-lap-tron-goi/${service.slug}` },
    ]),
  ];

  return (
    <div className="solar-page solar-pricing solar-service-subpage">
      <JsonLd data={jsonLd} />
      <section className="solar-pricing-heading">
        <img className="solar-pricing-cover" src={service.coverImage} alt="" fetchPriority="high" />
        <div className="solar-container">
          <nav className="solar-service-crumb" aria-label="Breadcrumb">
            <Link href="/">{english ? 'Home' : 'Trang chủ'}</Link>
            <span aria-hidden="true">/</span>
            <Link href="/gia-lap-tron-goi">{english ? 'Turnkey Pricing' : 'Giá Lắp Trọn Gói'}</Link>
            <span aria-hidden="true">/</span>
            <span>{localizedShort}</span>
          </nav>
          <h1>{localizedTitle}</h1>
          <p>{localizedSubtitle}</p>
        </div>
      </section>

      <div className="solar-container solar-service-switcher-wrap">
        <nav className="solar-service-switcher" aria-label={english ? 'Service categories' : 'Các nhóm dịch vụ lắp đặt'}>
          {TURNKEY_SERVICE_PAGES.map(item => (
            <Link
              key={item.slug}
              href={`/gia-lap-tron-goi/${item.slug}`}
              aria-current={item.slug === service.slug ? 'page' : undefined}
              className={item.slug === service.slug ? 'is-current' : undefined}
            >
              {english && SERVICE_EN[item.slug] ? SERVICE_EN[item.slug]!.shortLabel : item.shortLabel}
            </Link>
          ))}
        </nav>
      </div>

      <div className="solar-container solar-page-section">
        <ServicePricingDetail service={service} english={english} />
        {equipment && (
          <div className="solar-service-brands-wrap">
            <InstallationBrands equipment={equipment} english={english} />
          </div>
        )}
      </div>

      <ConsultationFormBlock
        headline={english ? `Request a quote: ${localizedShort}` : `Nhận báo giá chi tiết: ${localizedShort}`}
        subheading={
          english
            ? 'Send your monthly electricity bill and roof photos so BM SOLAR engineers can prepare an exact 3D design and ROI estimate.'
            : 'Gửi hóa đơn tiền điện gần nhất và hiện trạng mái để kỹ sư BM SOLAR khảo sát 3D và lập dự toán hoàn vốn chi tiết.'
        }
        source={`Trang dịch vụ: ${localizedShort}`}
      />
    </div>
  );
}
