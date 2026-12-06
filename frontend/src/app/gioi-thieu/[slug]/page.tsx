import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Star,
} from 'lucide-react';
import { RichDocument } from '@/components/ui/RichDocument';
import { BranchAboutDirectory } from '@/components/blocks/BranchAboutDirectory';
import { getPublicBranchBySlug, getPublicBranches, getSiteShell } from '@/lib/api/client';
import { getCurrentContentLocale } from '@/lib/api/localized-page';
import { mediaSource } from '@/lib/api/content-body';
import { channelUrl } from '@/lib/contacts/channelUrl';
import { constructMetadata } from '@/lib/seo/metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  getBreadcrumbSchema,
  getLocalBusinessSchema,
  getWebPageSchema,
} from '@/lib/seo/structuredData';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, locale] = await Promise.all([params, getCurrentContentLocale()]);
  const english = locale === 'en-US';
  const [branch, shell] = await Promise.all([
    getPublicBranchBySlug(slug, locale),
    getSiteShell(locale).catch(() => null),
  ]);

  if (!branch) {
    return constructMetadata({
      title: english ? 'Branch Not Found — BM SOLAR' : 'Không tìm thấy chi nhánh — BM SOLAR',
      canonicalPath: `/gioi-thieu/${slug}`,
      contentLocale: locale,
      noIndex: true,
    });
  }

  const description =
    branch.aboutSummary?.trim() ||
    (english
      ? `${branch.name} — ${branch.streetAddress}. Official BM SOLAR solar EPC consultation, installation, and warranty center.`
      : `${branch.name} — ${branch.streetAddress}. Trung tâm tư vấn, lắp đặt và bảo hành điện mặt trời chính hãng BM SOLAR.`);

  return constructMetadata({
    title: english ? `${branch.name} — About BM SOLAR` : `${branch.name} — Giới thiệu BM SOLAR`,
    description,
    canonicalPath: `/gioi-thieu/${branch.slug}`,
    contentLocale: locale,
    englishAvailable: true,
    ogImage: mediaSource(branch.imageUrl) || undefined,
    brandLogoUrl: shell?.brand?.logo?.url || undefined,
    keywords: [
      branch.name,
      branch.provinceName || '',
      english ? 'BM SOLAR branch' : 'chi nhánh BM SOLAR',
      english ? 'solar EPC Vietnam' : 'điện mặt trời BM SOLAR',
    ].filter(Boolean),
  });
}

export default async function BranchAboutPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, locale] = await Promise.all([params, getCurrentContentLocale()]);
  const english = locale === 'en-US';
  const ui = (vi: string, en: string) => (english ? en : vi);

  const [branch, allBranches] = await Promise.all([
    getPublicBranchBySlug(slug, locale),
    getPublicBranches(locale),
  ]);

  if (!branch) {
    notFound();
  }

  const phone = branch.channels?.find((c) => c.type === 'phone' && c.enabled);
  const zalo = branch.channels?.find((c) => c.type === 'zalo' && c.enabled);
  const email = branch.channels?.find((c) => c.type === 'email' && c.enabled);
  const image = mediaSource(branch.imageUrl);
  const video = mediaSource(branch.videoUrl);
  const mapsUrl = branch.streetAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.streetAddress)}`
    : undefined;
  const hoursEntries = branch.hours ? Object.entries(branch.hours) : [];
  const mainAboutHref = english ? '/gioi-thieu?lang=en' : '/gioi-thieu';

  const jsonLd: Record<string, unknown>[] = [
    getWebPageSchema({
      type: 'AboutPage',
      name: branch.name,
      description: branch.aboutSummary || branch.streetAddress,
      path: `/gioi-thieu/${branch.slug}`,
      locale,
    }),
    getBreadcrumbSchema([
      { name: ui('Trang chủ', 'Home'), url: english ? '/en' : '/' },
      { name: ui('Giới thiệu', 'About'), url: mainAboutHref },
      { name: branch.name, url: `/gioi-thieu/${branch.slug}${english ? '?lang=en' : ''}` },
    ]),
    getLocalBusinessSchema(branch) as unknown as Record<string, unknown>,
  ];

  return (
    <div className="solar-page solar-page-gioi-thieu solar-branch-detail-page">
      <JsonLd data={jsonLd} />

      <div className="solar-branch-detail-shell">
        {/* Breadcrumb & Back Link */}
        <nav
          className="solar-branch-breadcrumb"
          aria-label={ui('Điều hướng trang', 'Breadcrumb')}
        >
          <Link href={mainAboutHref} className="solar-branch-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{ui('Quay lại Giới thiệu BM SOLAR', 'Back to About BM SOLAR')}</span>
          </Link>
        </nav>

        {/* Branch Header Card */}
        <header className="solar-branch-detail-header">
          <div className="solar-branch-detail-info">
            <div className="solar-branch-about-badges">
              {branch.provinceName && (
                <span className="solar-branch-province-tag">
                  <MapPin size={13} aria-hidden="true" />
                  {branch.provinceName}
                </span>
              )}
              {branch.isHeadquarters && (
                <span className="solar-branch-hq-tag">
                  <Star size={12} aria-hidden="true" />
                  {ui('Trụ sở chính', 'Headquarters')}
                </span>
              )}
            </div>

            <h1 className="solar-branch-detail-title">{branch.name}</h1>

            <p className="solar-branch-detail-address">
              <MapPin size={16} aria-hidden="true" className="shrink-0 text-[#ff6b19]" />
              <span>{branch.streetAddress}</span>
            </p>

            {branch.aboutSummary && (
              <p className="solar-branch-detail-summary">{branch.aboutSummary}</p>
            )}

            <div className="solar-branch-detail-pills">
              {phone && (
                <a href={channelUrl(phone)} className="solar-branch-pill-cta">
                  <Phone size={14} aria-hidden="true" />
                  <span>{phone.formatted || phone.target}</span>
                </a>
              )}
              {zalo && (
                <a
                  href={channelUrl(zalo)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="solar-branch-pill-outline"
                >
                  <MessageCircle size={14} aria-hidden="true" />
                  <span>Zalo</span>
                </a>
              )}
              {email && (
                <a href={channelUrl(email)} className="solar-branch-pill-outline">
                  <Mail size={14} aria-hidden="true" />
                  <span>{email.target}</span>
                </a>
              )}
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="solar-branch-pill-outline"
                >
                  <Navigation size={14} aria-hidden="true" />
                  <span>{ui('Chỉ đường Google Maps', 'Google Maps Directions')}</span>
                </a>
              )}
            </div>

            {hoursEntries.length > 0 && (
              <div className="solar-branch-detail-hours">
                <Clock size={14} aria-hidden="true" className="shrink-0 text-[#0d4ea6]" />
                <div className="solar-branch-hours-list">
                  {hoursEntries.map(([day, time]) => (
                    <span key={day}>
                      <strong>{day}:</strong> {time}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {(video || image) && (
            <div className="solar-branch-detail-media">
              {video ? (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={video}
                  poster={image}
                  aria-label={branch.name}
                />
              ) : (
                image && <img src={image} alt={branch.name} width={720} height={440} />
              )}
            </div>
          )}
        </header>

        {/* Dedicated Branch About Article */}
        <article className="solar-about-word-single solar-branch-detail-article" aria-label={branch.name}>
          {branch.aboutContent?.trim() ? (
            <RichDocument value={branch.aboutContent} className="solar-word-fullwidth" />
          ) : (
            <div className="solar-word-fullwidth">
              <h2>{ui('Giới thiệu chi nhánh', 'About this branch')}</h2>
              <p>
                {ui(
                  `${branch.name} tại ${branch.streetAddress} là đơn vị trực thuộc hệ thống BM SOLAR, cung cấp tư vấn giải pháp điện mặt trời, khảo sát thực địa, lắp đặt trọn gói và hỗ trợ bảo hành chính hãng cho khách hàng khu vực.`,
                  `${branch.name} at ${branch.streetAddress} is an official BM SOLAR office providing rooftop solar consultation, site surveys, turnkey EPC installation, and direct manufacturer warranty support.`
                )}
              </p>
            </div>
          )}
        </article>

        {/* Other Branches */}
        <BranchAboutDirectory
          branches={allBranches}
          english={english}
          excludeSlug={branch.slug}
          heading={ui('Các chi nhánh khác của BM SOLAR', 'Other BM SOLAR Branches')}
          subtitle={ui(
            'Mở tab mới để xem bài giới thiệu và thông tin liên hệ của các chi nhánh khác trên toàn quốc.',
            'Open a new tab to explore other BM SOLAR offices nationwide.'
          )}
        />
      </div>
    </div>
  );
}
