import { notFound } from 'next/navigation';
import { BranchAboutDirectory } from '@/components/blocks/BranchAboutDirectory';
import { BranchAboutView } from '@/components/blocks/BranchAboutView';
import { getPublicBranchBySlug, getPublicBranches, getSiteShell } from '@/lib/api/client';
import { getCurrentContentLocale } from '@/lib/api/localized-page';
import { mediaSource } from '@/lib/api/content-body';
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
        <BranchAboutView branch={branch} english={english} />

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
