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
  return constructMetadata({
    title: `${service.title} — BM SOLAR`,
    description: service.subtitle,
    canonicalPath: `/gia-lap-tron-goi/${service.slug}`,
    keywords: [service.title, service.shortLabel, 'lắp điện mặt trời trọn gói', 'báo giá điện mặt trời BM SOLAR'],
  });
}

export default async function TurnkeyServiceSubPage({ params }: Props) {
  const { slug } = await params;
  const service = findTurnkeyService(slug);
  if (!service) notFound();

  const locale = await getCurrentContentLocale();
  const english = locale === 'en-US';
  const shell = await getSiteShell(locale).catch(() => undefined);
  const equipment = shell?.navigation.find(item => resolveInternalRoute(item.targetRef) === '/gia-thiet-bi');
  const jsonLd = [
    getServiceOfferSchema({
      name: service.title,
      description: service.subtitle,
      path: `/gia-lap-tron-goi/${service.slug}`,
    }),
    getBreadcrumbSchema([
      { name: english ? 'Home' : 'Trang chủ', url: '/' },
      { name: english ? 'Turnkey Pricing' : 'Giá Lắp Trọn Gói', url: '/gia-lap-tron-goi' },
      { name: service.shortLabel, url: `/gia-lap-tron-goi/${service.slug}` },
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
            <span>{service.shortLabel}</span>
          </nav>
          <h1>{service.title}</h1>
          <p>{service.subtitle}</p>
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
              {item.shortLabel}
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
        headline={english ? `Request a quote: ${service.shortLabel}` : `Nhận báo giá chi tiết: ${service.shortLabel}`}
        subheading={
          english
            ? 'Send your monthly electricity bill and roof photos so BM SOLAR engineers can prepare an exact 3D design and ROI estimate.'
            : 'Gửi hóa đơn tiền điện gần nhất và hiện trạng mái để kỹ sư BM SOLAR khảo sát 3D và lập dự toán hoàn vốn chi tiết.'
        }
        source={`Trang dịch vụ: ${service.shortLabel}`}
      />
    </div>
  );
}
