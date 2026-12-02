import { aboutImages, aboutImageKey } from '@/lib/api/about-images';
import { safeLink } from '@/lib/api/content-body';
import { RichDocument } from '@/components/ui/RichDocument';
import { CmsLongContent } from '@/components/blocks/CmsLongContent';
import { CmsJourney, CmsProcess } from '@/components/blocks/CmsSections';
import { getPageVisuals } from '@/lib/api/visuals';
import { visualMetadata } from '@/lib/api/visual-metadata';
import { PageHero } from '@/components/layout/PageHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getWebPageSchema } from '@/lib/seo/structuredData';
import { VisualImage as Image } from '@/components/ui/VisualImage';
import Link from 'next/link';
import { Target, Compass, Award, Check, ArrowRight, ShieldCheck, MapPin, Activity, Clock } from 'lucide-react';

export async function generateMetadata() {
  return visualMetadata('about', '/gioi-thieu');
}

export default async function AboutPage() {
  const visuals = await getPageVisuals('about');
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
  const target = (key: string, fallback: string) => safeLink(copy[key]) || fallback;

  const sections = [
    { id: 'cau-chuyen-thuong-hieu', label: copy.content002 || ui('Câu chuyện thương hiệu', 'Brand story') },
    { id: 'tam-nhin', label: copy.content018 || ui('Tầm nhìn & Giá trị', 'Vision & Values') },
    { id: 'ung-dung', label: copy.content031 || ui('Giải pháp ứng dụng', 'Applications') },
    { id: 'hinh-anh', label: copy.content038 || ui('Hình ảnh dự án', 'Project gallery') },
  ].filter((section) => section.label);

  const highlights = [
    { icon: ShieldCheck, metric: '100% Tier-1', label: ui('Thiết bị chính hãng đầy đủ CO/CQ', 'Certified Tier-1 equipment with CO/CQ') },
    { icon: Clock, metric: '25–30 năm', label: ui('Bảo hành hiệu suất tấm pin tuyến tính', 'Linear solar performance warranty') },
    { icon: MapPin, metric: '4 Chi nhánh', label: ui('TP.HCM · Gia Lai · Đà Nẵng · Hà Nội', 'HCMC · Gia Lai · Da Nang · Hanoi') },
    { icon: Activity, metric: '24/7 O&M', label: ui('Giám sát sản lượng & hỗ trợ kỹ thuật', '24/7 yield monitoring & engineering support') },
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
    <div className="solar-page solar-page-gioi-thieu w-full flex flex-col bg-white">
      <JsonLd data={jsonLd} />
      {/* 1. Hero (hideLongContent prevents duplicating Admin rich-text body) */}
      <PageHero visuals={visuals} hideLongContent />

      {/* 2. Quick Section Anchor Bar + Executive KPI Strip */}
      <section className="solar-about-metrics-band">
        <div className="solar-container">
          {sections.length > 0 && (
            <nav className="solar-about-nav" aria-label={visuals.page.title}>
              {sections.map((section) => (
                <a key={section.id} href={`#${section.id}`}>
                  {section.label}
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
              ))}
            </nav>
          )}
          <div className="solar-about-kpis">
            {highlights.map(({ icon: Icon, metric, label }) => (
              <div key={metric} className="solar-about-kpi-card">
                <span className="solar-about-kpi-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <div>
                  <strong>{metric}</strong>
                  <span>{label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Brand Story (renders Admin RichDocument if authored) */}
      <section id="cau-chuyen-thuong-hieu" className="py-12 lg:py-16">
        <div className="solar-container space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0d2e63] tracking-tight">
              {copy.content002 || ui('BM SOLAR — Nơi công nghệ gặp nhu cầu thực tế', 'BM SOLAR — Where technology meets real needs')}
            </h2>
            <Link
              href={target('storyTopLink', '/dia-diem')}
              className="text-xs sm:text-sm font-bold text-[#0d4ea6] hover:text-[#ff6b19] inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span>{copy.content003 || ui('Xem các dự án thực tế', 'Explore projects')}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="solar-about-story grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            <div className="space-y-4">
              {copy.content006 && (
                <h3 className="text-xl font-bold text-[#0d2e63] leading-snug">{copy.content006}</h3>
              )}
              {copy.brandStoryDocument ? (
                <RichDocument value={copy.brandStoryDocument} />
              ) : (
                <>
                  {copy.content007 && <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600">{copy.content007}</p>}
                  {copy.content008 && <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600">{copy.content008}</p>}
                </>
              )}

              <ul className="space-y-2.5 pt-2 text-sm text-slate-700 font-medium">
                {[copy.content009, copy.content010, copy.content011].filter(Boolean).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 mt-0.5 rounded-full bg-blue-50 text-[#0d4ea6] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-3 flex flex-wrap items-center gap-3">
                <Link
                  href={target('storyBottomLink', '/lien-he#tu-van')}
                  className="solar-orange-button"
                >
                  <span>{copy.content012 || ui('Nhận tư vấn kỹ thuật', 'Request consultation')}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <a
                  href="https://bizmallgroup.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-slate-300 text-xs font-bold text-[#0d2e63] hover:border-[#0d4ea6] hover:text-[#0d4ea6] transition-colors"
                >
                  <span>{ui('Hệ sinh thái BizMall Group', 'BizMall Group Ecosystem')}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="relative rounded-3xl overflow-hidden aspect-[600/420] bg-slate-100 shadow-md group">
              <Image
                {...image('story', copy.content014)}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              {(copy.content014 || copy.content015) && (
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-lg border border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#0d2e63]">{copy.content014}</p>
                    <p className="text-xs text-slate-500">{copy.content015}</p>
                  </div>
                  {copy.content016 && (
                    <div className="w-9 h-9 rounded-full bg-[#ff6b19] text-white flex items-center justify-center font-bold shrink-0">
                      {copy.content016}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Vision · Mission · Core Values */}
      <section id="tam-nhin" className="py-12 lg:py-16 bg-[#f4f8fd] border-y border-slate-200/70">
        <div className="solar-container space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0d2e63] tracking-tight">
              {copy.content018 || ui('Tầm nhìn · Sứ mệnh · Giá trị cốt lõi', 'Vision · Mission · Core Values')}
            </h2>
            <Link
              href="/gia-lap-tron-goi"
              className="text-xs sm:text-sm font-bold text-[#0d4ea6] hover:text-[#ff6b19] inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span>{ui('Xem bảng giá lắp trọn gói', 'View turnkey pricing')}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
            <div className="solar-about-value-card">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0d4ea6] flex items-center justify-center">
                <Target className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-[#0d2e63]">{copy.content022 || copy.content021}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{copy.content023}</p>
            </div>

            <div className="solar-about-value-card">
              <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#ff6b19] flex items-center justify-center">
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-[#0d2e63]">{copy.content025 || copy.content024}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{copy.content026}</p>
            </div>

            <div className="solar-about-value-card">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Award className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-[#0d2e63]">{copy.content028 || copy.content027}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{copy.content029}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. One System — Multiple Values */}
      <section id="ung-dung" className="py-12 lg:py-16 bg-white">
        <div className="solar-container space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0d2e63] tracking-tight">
              {copy.content031 || ui('Một hệ thống — Nhiều giá trị', 'One system — Multiple values')}
            </h2>
            <Link
              href={target('benefitsLink', '/giai-phap')}
              className="text-xs sm:text-sm font-bold text-[#0d4ea6] hover:text-[#ff6b19] inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span>{copy.content032 || ui('Khám phá giải pháp', 'Explore solutions')}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
            {[
              { href: target('benefitHomeLink', '/gia-lap-tron-goi/ho-gia-dinh'), slot: 'benefitHome' as const, caption: copy.content034 },
              { href: target('benefitFactoryLink', '/gia-lap-tron-goi/nha-xuong'), slot: 'benefitFactory' as const, caption: copy.content035 },
              { href: target('benefitEvLink', '/gia-lap-tron-goi/doanh-nghiep'), slot: 'benefitEv' as const, caption: copy.content036 },
            ].map((card) => (
              <Link
                key={card.slot}
                href={card.href}
                className="group relative rounded-2xl overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 block bg-slate-900 aspect-[408/260]"
              >
                <Image
                  {...image(card.slot, card.caption)}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="solar-photo-caption">{card.caption}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Transparent 4-Step EPC Process */}
      <CmsProcess copy={copy} count={4} link={target('processTarget', '/giai-phap')} />

      {/* 7. Project Photography Gallery */}
      <section id="hinh-anh" className="py-12 lg:py-16 bg-white">
        <div className="solar-container space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0d2e63] tracking-tight">
              {copy.content038 || ui('Khám phá BM SOLAR qua hình ảnh', 'BM SOLAR in action')}
            </h2>
            <Link
              href={target('galleryLink', '/dia-diem')}
              className="text-xs sm:text-sm font-bold text-[#0d4ea6] hover:text-[#ff6b19] inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span>{copy.content039 || ui('Xem tất cả dự án', 'View all projects')}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="solar-about-gallery">
            <div><Image {...image('galleryEv', '')} fill sizes="(max-width:767px) 100vw,40vw" className="object-cover" /></div>
            <div><Image {...image('galleryHome', '')} fill sizes="(max-width:767px) 50vw,30vw" className="object-cover" /></div>
            <div><Image {...image('galleryFactory', '')} fill sizes="(max-width:767px) 50vw,30vw" className="object-cover" /></div>
          </div>
        </div>
      </section>

      {/* 8. Single Editorial Rich-Text Document Section (managed via Admin Word-like CRUD) */}
      <div id="ho-so-chi-tiet" className="solar-about-editorial">
        <CmsLongContent blocks={visuals.page.blocks} />
      </div>

      {/* 9. Bottom CTA Banner */}
      <CmsJourney
        copy={copy}
        mediaUrl={image('journey').src}
        primaryHref={target('journeyPrimaryTarget', '/lien-he#tu-van')}
        secondaryHref={target('journeySecondaryTarget', '/dia-diem')}
      />
    </div>
  );
}
