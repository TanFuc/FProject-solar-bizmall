import { RichDocument } from '@/components/ui/RichDocument';
import { getPageVisuals } from '@/lib/api/visuals';
import { visualMetadata } from '@/lib/api/visual-metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getWebPageSchema } from '@/lib/seo/structuredData';

export async function generateMetadata() {
  return visualMetadata('about', '/gioi-thieu');
}

export default async function AboutPage() {
  const visuals = await getPageVisuals('about');
  const english = visuals.page.locale === 'en-US';
  const ui = (vi: string, en: string) => (english ? en : vi);

  // Collect Admin-managed Word documents (richText blocks with document + optional brandStoryDocument)
  const docBlocks = visuals.page.blocks.filter(
    (block) => block.enabled && block.type === 'richText' && block.data?.document
  );
  const brandStoryDoc = visuals.copy.brandStoryDocument;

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
    <div className="solar-page solar-page-gioi-thieu solar-about-word-page">
      <JsonLd data={jsonLd} />
      <article className="solar-about-word-shell" aria-label={visuals.page.title || ui('Giới thiệu BM SOLAR', 'About BM SOLAR')}>
        {brandStoryDoc && (
          <div className="solar-about-word-sheet">
            <RichDocument value={brandStoryDoc} className="solar-word-fullwidth" />
          </div>
        )}
        {docBlocks.map((block) => (
          <div key={block.id} className="solar-about-word-sheet">
            <RichDocument value={block.data.document} className="solar-word-fullwidth" />
          </div>
        ))}
        {!brandStoryDoc && docBlocks.length === 0 && (
          <div className="solar-about-word-sheet">
            <h1 className="text-2xl font-extrabold text-[#0d2e63]">
              {visuals.page.title || ui('Giới thiệu BM SOLAR', 'About BM SOLAR')}
            </h1>
            <p className="mt-3 text-slate-600">
              {ui(
                'Nội dung giới thiệu đang được cập nhật từ hệ thống quản trị Admin (/admin/gioi-thieu).',
                'About content is managed via Admin (/admin/gioi-thieu).'
              )}
            </p>
          </div>
        )}
      </article>
    </div>
  );
}
