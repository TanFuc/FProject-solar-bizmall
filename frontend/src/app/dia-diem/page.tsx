import Link from 'next/link';
import { ArrowRight, ArrowUpRight, MapPin, Phone } from 'lucide-react';
import { getSiteShell } from '@/lib/api/client';
import { getCurrentContentLocale } from '@/lib/api/localized-page';
import { mediaSource, videoEmbedUrl } from '@/lib/api/content-body';
import { constructMetadata } from '@/lib/seo/metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getLocalBusinessSchema, getWebPageSchema } from '@/lib/seo/structuredData';
import { removeVietnameseDiacritics } from '@/lib/seo/hashtagPipeline';
import { channelUrl } from '@/lib/contacts/channelUrl';

function regionKey(value: string) {
  return removeVietnameseDiacritics(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export async function generateMetadata() {
  const locale = await getCurrentContentLocale();
  const english = locale === 'en-US';
  let brandLogoUrl: string | undefined;
  try {
    brandLogoUrl = (await getSiteShell(locale))?.brand?.logo?.url || undefined;
  } catch {}
  return constructMetadata({
    title: english
      ? 'BM SOLAR Branch Network & Nationwide Service Centers'
      : 'Hệ Thống Chi Nhánh & Trung Tâm Bảo Hành BM SOLAR Toàn Quốc',
    description: english
      ? 'Locate BM SOLAR engineering offices and showrooms in Ho Chi Minh City, Gia Lai, Da Nang, and Hanoi for direct consultation and warranty support.'
      : 'Tra cứu địa chỉ hệ thống chi nhánh, showroom và trung tâm bảo hành BM SOLAR tại TP.HCM, Gia Lai, Đà Nẵng, Hà Nội kèm hotline và chỉ đường Google Maps.',
    canonicalPath: '/dia-diem',
    contentLocale: locale,
    brandLogoUrl,
    keywords: english
      ? ['BM SOLAR network', 'solar showroom Vietnam', 'BM SOLAR branches']
      : ['hệ thống BM SOLAR', 'chi nhánh BM SOLAR', 'địa chỉ BM SOLAR', 'trung tâm bảo hành điện mặt trời'],
  });
}

export default async function LocationsPage({ searchParams }: { searchParams: Promise<{ tinh?: string }> }) {
  const locale = await getCurrentContentLocale();
  const english = locale === 'en-US';
  const ui = (vi: string, en: string) => english ? en : vi;
  const [shell, { tinh }] = await Promise.all([getSiteShell(locale), searchParams]);
  const branches = shell.utilityBar.branches.filter(branch => branch.isActive);
  const regions = [...new Map(branches.flatMap(branch => branch.provinceName
    ? [[regionKey(branch.provinceName), branch.provinceName] as const] : [])).entries()];
  const region = regions.find(([key]) => key === tinh);
  const shown = region ? branches.filter(branch => regionKey(branch.provinceName ?? '') === region[0]) : branches;
  function locationHref(key?: string) {
    const query = new URLSearchParams();
    if (key) query.set('tinh', key);
    if (english) query.set('lang', 'en');
    return '/dia-diem' + (query.size ? '?' + query.toString() : '');
  }

  const jsonLd: Record<string, unknown>[] = [
    getWebPageSchema({
      type: 'CollectionPage',
      name: ui('Hệ thống chi nhánh BM SOLAR', 'BM SOLAR branch network'),
      path: '/dia-diem',
      locale,
    }),
    getBreadcrumbSchema([
      { name: ui('Trang chủ', 'Home'), url: '/' },
      { name: ui('Hệ thống', 'Network'), url: '/dia-diem' },
    ]),
    ...branches.map((branch) => getLocalBusinessSchema(branch) as unknown as Record<string, unknown>),
  ];

  return <div className="solar-page solar-location-page">
    <JsonLd data={jsonLd} />
    <div className="solar-location-hero">
      <div className="solar-container">
        <h1>{ui('Hệ thống BM SOLAR', 'BM SOLAR network')}</h1>
        <p>{ui('Tìm trung tâm hoặc cửa hàng theo tỉnh thành để liên hệ và xem chỉ đường.', 'Find a centre or store by province or city for contact details and directions.')}</p>
      </div>
    </div>
    <section className="solar-container solar-page-section">
      <nav className="solar-location-filters" aria-label={ui('Tỉnh thành', 'Province or city')}>
        <Link href={locationHref()} scroll={false} aria-current={!region ? 'page' : undefined}>{ui('Tất cả địa điểm', 'All locations')}</Link>
        {regions.map(([key, name]) => <Link key={key} href={locationHref(key)} scroll={false}
          aria-current={region?.[0] === key ? 'page' : undefined}>{name}</Link>)}
      </nav>
      <div className="solar-location-grid">
        {shown.map(branch => {
          const image = mediaSource(branch.imageUrl);
          const video = mediaSource(branch.videoUrl);
          const videoEmbed = video ? videoEmbedUrl(video) : undefined;
          const phone = branch.channels.find(channel => channel.type === 'phone' && channel.enabled);
          const maps = branch.streetAddress ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(branch.streetAddress) : undefined;
          const aboutHref = `/gioi-thieu/${encodeURIComponent(branch.slug)}${english ? '?lang=en' : ''}`;
          return <article key={branch.id} className="solar-location-card">
            {video ? (
              videoEmbed ? (
                <iframe
                  src={videoEmbed}
                  title={branch.name}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                />
              ) : (
                <video controls playsInline preload="none" src={video} poster={image} aria-label={branch.name} />
              )
            ) : image && <a href={aboutHref} target="_blank" rel="noopener noreferrer"><img src={image} alt={branch.name} width={620} height={330} loading="lazy" /></a>}
            <div>
              <span><MapPin size={17} aria-hidden="true" />{branch.provinceName}</span>
              <h2><a href={aboutHref} target="_blank" rel="noopener noreferrer" className="hover:text-[#0d4ea6] transition-colors">{branch.name}</a></h2>
              <p>{branch.streetAddress}</p>
              <div className="solar-location-actions">
                <a href={aboutHref} target="_blank" rel="noopener noreferrer">{ui('Giới thiệu chi nhánh', 'Branch profile')}<ArrowUpRight size={15} aria-hidden="true" /></a>
                {phone && <a href={channelUrl(phone)}><Phone size={15} aria-hidden="true" />{phone.formatted || phone.target}</a>}
                {maps && <a href={maps} target="_blank" rel="noopener noreferrer">{ui('Chỉ đường', 'Directions')}<ArrowRight size={16} aria-hidden="true" /></a>}
              </div>
            </div>
          </article>;
        })}
      </div>
      {!shown.length && <p>{ui('Chưa có địa điểm đang hiển thị.', 'No locations are currently listed.')}</p>}
    </section>
  </div>;
}
