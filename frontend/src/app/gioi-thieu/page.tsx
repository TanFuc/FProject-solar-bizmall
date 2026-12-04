import { aboutImages, aboutImageKey } from '@/lib/api/about-images';
import { getBrands } from '@/lib/api/client';
import { resolveBrandLogo } from '@/lib/utils/brand-logos';
import { RichDocument } from '@/components/ui/RichDocument';
import { CmsLongContent } from '@/components/blocks/CmsLongContent';
import { getPageVisuals } from '@/lib/api/visuals';
import { visualMetadata } from '@/lib/api/visual-metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getWebPageSchema } from '@/lib/seo/structuredData';
import { VisualImage as Image } from '@/components/ui/VisualImage';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Award,
  BatteryCharging,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Factory,
  Home,
  MapPin,
  ShieldCheck,
  Target,
} from 'lucide-react';

export async function generateMetadata() {
  return visualMetadata('about', '/gioi-thieu');
}

export default async function AboutPage() {
  const [visuals, brands] = await Promise.all([getPageVisuals('about'), getBrands()]);
  const copy = visuals.copy;
  const english = visuals.page.locale === 'en-US';
  const ui = (vi: string, en: string) => (english ? en : vi);

  const image = (slot: keyof typeof aboutImages, alt: string = '') => {
    const key = aboutImageKey(slot);
    return {
      src: visuals.media[key] ?? visuals.media[aboutImages[slot].fallback],
      alt: visuals.mediaAlt[key] ?? visuals.mediaAlt[aboutImages[slot].fallback] ?? alt,
    };
  };

  const partnerLogos = (brands || [])
    .flatMap((brand) => {
      const logo = resolveBrandLogo(brand.name, brand.logoUrl) || resolveBrandLogo(brand.slug, brand.logoUrl);
      return logo ? [{ id: brand.id, name: brand.name, slug: brand.slug, logo }] : [];
    })
    .slice(0, 12);

  const kpis = [
    { icon: ShieldCheck, metric: '100% Tier-1', label: ui('Thiết bị chính hãng đầy đủ CO/CQ', 'Certified Tier-1 equipment with CO/CQ') },
    { icon: Clock, metric: '25–30 năm', label: ui('Bảo hành hiệu suất tuyến tính', 'Linear performance warranty') },
    { icon: MapPin, metric: '4 Chi nhánh', label: ui('TP.HCM · Gia Lai · Đà Nẵng · Hà Nội', 'HCMC · Gia Lai · Da Nang · Hanoi') },
    { icon: Activity, metric: '24/7 O&M', label: ui('Giám sát sản lượng & kỹ thuật toàn quốc', '24/7 yield monitoring & support') },
  ];

  const pillars = [
    {
      icon: Target,
      tone: 'is-blue',
      title: copy.content022 || copy.content021 || ui('Tầm nhìn', 'Vision'),
      text:
        copy.content023 ||
        ui(
          'Trở thành tổng thầu EPC và nhà phân phối thiết bị điện mặt trời, lưu trữ năng lượng uy tín hàng đầu Việt Nam, đồng hành cùng lộ trình chuyển đổi xanh của gia đình và doanh nghiệp.',
          'To become Vietnam’s trusted EPC contractor and distributor of Tier-1 solar and energy storage systems.'
        ),
    },
    {
      icon: Compass,
      tone: 'is-orange',
      title: copy.content025 || copy.content024 || ui('Sứ mệnh', 'Mission'),
      text:
        copy.content026 ||
        ui(
          'Cung cấp giải pháp năng lượng sạch minh bạch về công suất, chuẩn mực về an toàn điện và tối ưu thời gian hoàn vốn cho từng mái nhà, nhà xưởng.',
          'Deliver transparent, safe, and high-ROI solar systems engineered for long-term reliability.'
        ),
    },
    {
      icon: Award,
      tone: 'is-green',
      title: copy.content028 || copy.content027 || ui('Giá trị cốt lõi', 'Core Values'),
      text:
        copy.content029 ||
        ui(
          'Chính hãng 100% — Thi công chuẩn kỹ thuật — Minh bạch dự toán — Đồng hành vận hành & bảo trì dài hạn suốt vòng đời dự án.',
          '100% genuine hardware, certified EPC engineering, transparent pricing, and lifecycle O&M support.'
        ),
    },
  ];

  const capabilities = [
    {
      icon: Home,
      title: ui('Điện mặt trời Hộ gia đình', 'Residential Rooftop Solar'),
      desc: ui('Hệ Hòa lưới & Hybrid lưu trữ 3–20 kWp giúp giảm 70–90% hóa đơn điện và dự phòng khi mất điện.', 'On-grid and Hybrid 3–20 kWp systems cutting bills by 70–90% with automatic backup.'),
    },
    {
      icon: Building2,
      title: ui('Doanh nghiệp & Thương mại', 'Commercial & Hospitality'),
      desc: ui('Hệ bám tải cắt giờ cao điểm 20–100 kWp cho văn phòng, khách sạn, showroom, trung tâm dịch vụ.', 'Peak-shaving 20–100 kWp installations for offices, hotels, and commercial venues.'),
    },
    {
      icon: Factory,
      title: ui('Nhà xưởng & Chuẩn xanh ESG', 'Industrial & ESG Compliance'),
      desc: ui('Tổng thầu EPC quy mô 100 kWp – 5 MWp+, mô phỏng PVsyst, đảm bảo tiêu chuẩn PCCC và chứng chỉ xanh.', 'Turnkey EPC from 100 kWp to 5 MWp+ with PVsyst modeling and full safety compliance.'),
    },
    {
      icon: BatteryCharging,
      title: ui('Lưu trữ BESS & Vận hành O&M', 'BESS Storage & 24/7 O&M'),
      desc: ui('Phân phối chính ngạch thiết bị Tier-1, hệ thống lưu trữ công nghiệp BESS và bảo trì định kỳ toàn quốc.', 'Authorized Tier-1 distribution, utility-scale BESS, and nationwide preventive O&M.'),
    },
  ];

  const commitments = [
    copy.content009 || ui('Phân phối thiết bị chính hãng từ các tập đoàn Tier-1 toàn cầu, đầy đủ CO/CQ và hóa đơn VAT.', '100% certified Tier-1 equipment with full CO/CQ documentation.'),
    copy.content010 || ui('Đội ngũ kỹ sư thiết kế 3D, mô phỏng sản lượng thực tế bằng phần mềm PVsyst trước khi thi công.', '3D roof design and PVsyst yield simulation prior to installation.'),
    copy.content011 || ui('Hỗ trợ trọn gói thủ tục thông báo theo Nghị định 58/2025 và bảo hành hiệu suất 25–30 năm.', 'Full regulatory compliance support and 25–30 year performance warranty.'),
  ];

  const jsonLd = [
    getWebPageSchema({
      type: 'AboutPage',
      name: ui('Giới thiệu BM SOLAR — Tổng thầu EPC điện mặt trời', 'About BM SOLAR — Tier-1 Solar EPC'),
      description: visuals.page.seo?.metaDescription || visuals.hero?.subtitle,
      path: '/gioi-thieu',
      locale: visuals.page.locale,
    }),
    getBreadcrumbSchema([
      { name: ui('Trang chủ', 'Home'), url: '/' },
      { name: ui('Giới thiệu', 'About'), url: '/gioi-thieu' },
    ]),
  ];

  return (
    <div className="solar-page solar-page-gioi-thieu solar-about-v2">
      <JsonLd data={jsonLd} />

      {/* 1. Clean Corporate Intro Hero */}
      <section className="solar-about-v2-hero">
        <div className="solar-container">
          <div className="solar-about-v2-hero-inner">
            <h1>{visuals.hero?.title || ui('Giới thiệu BM SOLAR', 'About BM SOLAR')}</h1>
            <p>
              {visuals.hero?.subtitle ||
                ui(
                  'Tổng thầu EPC điện mặt trời và nhà phân phối thiết bị năng lượng tái tạo chuẩn Tier-1 — kiến tạo giải pháp điện sạch bền vững cho hộ gia đình, doanh nghiệp và nhà xưởng tại Việt Nam.',
                  'Certified Tier-1 solar EPC contractor and renewable energy equipment distributor across Vietnam.'
                )}
            </p>
          </div>

          <div className="solar-about-v2-kpis">
            {kpis.map(({ icon: Icon, metric, label }) => (
              <div key={metric} className="solar-about-v2-kpi">
                <span className="solar-about-v2-kpi-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <div>
                  <strong className="tabular-nums">{metric}</strong>
                  <span>{label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Company Story & EPC Profile */}
      <section className="solar-about-v2-section">
        <div className="solar-container">
          <div className="solar-about-v2-story">
            <div className="solar-about-v2-story-copy">
              <h2>
                {copy.content002 ||
                  ui('BM SOLAR — Năng lượng xanh bền vững chuẩn kỹ thuật', 'BM SOLAR — Engineered Clean Energy')}
              </h2>
              {copy.brandStoryDocument ? (
                <RichDocument value={copy.brandStoryDocument} />
              ) : (
                <>
                  <p>
                    {copy.content007 ||
                      ui(
                        'Trực thuộc hệ sinh thái BizMall Group, BM SOLAR tập trung vào thiết kế, cung cấp vật tư chính hãng và thi công trọn gói các hệ thống điện mặt trời áp mái hòa lưới, hybrid có lưu trữ và hệ thống BESS công nghiệp.',
                        'Part of the BizMall Group ecosystem, BM SOLAR engineers, supplies, and builds turnkey rooftop solar, hybrid storage, and industrial BESS projects.'
                      )}
                  </p>
                  {copy.content008 && <p>{copy.content008}</p>}
                </>
              )}

              <ul className="solar-about-v2-checks">
                {commitments.map((item, idx) => (
                  <li key={idx}>
                    <CheckCircle2 size={17} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="solar-about-v2-story-media">
              <Image
                {...image('story', ui('Hệ thống điện mặt trời BM SOLAR', 'BM SOLAR installation'))}
                fill
                sizes="(max-width: 1024px) 100vw, 48vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Vision · Mission · Core Values */}
      <section className="solar-about-v2-section is-tinted">
        <div className="solar-container">
          <div className="solar-about-v2-head">
            <h2>{ui('Tầm nhìn · Sứ mệnh · Giá trị cốt lõi', 'Vision · Mission · Core Values')}</h2>
          </div>

          <div className="solar-about-v2-pillars">
            {pillars.map(({ icon: Icon, tone, title, text }) => (
              <article key={title} className="solar-about-v2-pillar">
                <span className={`solar-about-v2-pillar-icon ${tone}`} aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Core Capabilities & Tier-1 Partners */}
      <section className="solar-about-v2-section">
        <div className="solar-container space-y-10">
          <div className="solar-about-v2-head">
            <h2>{ui('Lĩnh vực hoạt động & Đối tác Tier-1', 'Core Capabilities & Tier-1 Partners')}</h2>
          </div>

          <div className="solar-about-v2-caps">
            {capabilities.map(({ icon: Icon, title, desc }) => (
              <article key={title} className="solar-about-v2-cap">
                <span className="solar-about-v2-cap-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>

          {partnerLogos.length > 0 && (
            <div className="solar-about-v2-partners">
              <p className="solar-about-v2-partners-title">
                {ui('Đối tác thiết bị chiến lược chính hãng', 'Authorized Tier-1 Equipment Partners')}
              </p>
              <div className="solar-about-v2-partners-grid">
                {partnerLogos.map((partner) => (
                  <Link
                    key={partner.id}
                    href={`/san-pham?brand=${encodeURIComponent(partner.slug)}#danh-sach-san-pham`}
                    className="solar-about-v2-partner-tile"
                    title={partner.name}
                  >
                    <img src={partner.logo} alt={partner.name} width={112} height={36} loading="lazy" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. Admin-managed Editorial Profile (renders only if Admin added rich blocks) */}
      <div className="solar-about-editorial">
        <CmsLongContent blocks={visuals.page.blocks} />
      </div>

      {/* 6. Clean Contact CTA Band */}
      <section className="solar-about-v2-cta">
        <div className="solar-container">
          <div className="solar-about-v2-cta-box">
            <div>
              <h2>{ui('Đồng hành cùng BM SOLAR cho công trình năng lượng xanh', 'Partner with BM SOLAR for your solar project')}</h2>
              <p>
                {ui(
                  'Liên hệ đội ngũ kỹ sư để nhận khảo sát mái 3D, mô phỏng sản lượng và dự toán chi tiết miễn phí.',
                  'Contact our engineers for a free 3D roof survey, yield simulation, and detailed quotation.'
                )}
              </p>
            </div>
            <div className="solar-about-v2-cta-actions">
              <Link href="/lien-he#tu-van" className="solar-orange-button">
                <span>{ui('Nhận tư vấn kỹ thuật', 'Request consultation')}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/du-an" className="solar-about-v2-cta-secondary">
                <span>{ui('Xem dự án thực tế', 'View projects')}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
