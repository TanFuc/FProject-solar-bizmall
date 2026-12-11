import { RichDocument } from '@/components/ui/RichDocument';
import { BranchAboutDirectory } from '@/components/blocks/BranchAboutDirectory';
import { hasDocumentContent, readDocument, type RichNode } from '@/lib/api/content-body';
import { getPublicBranches } from '@/lib/api/client';

function docHasH1(node: RichNode): boolean {
  if (node.type === 'heading' && node.attrs?.level === 1) return true;
  return Boolean(node.content?.some(docHasH1));
}
import { getPageVisuals } from '@/lib/api/visuals';
import { visualMetadata } from '@/lib/api/visual-metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getLocalBusinessSchema, getWebPageSchema } from '@/lib/seo/structuredData';

export async function generateMetadata() {
  return visualMetadata('about', '/gioi-thieu');
}

export default async function AboutPage() {
  const visuals = await getPageVisuals('about');
  const english = visuals.page.locale === 'en-US';
  const ui = (vi: string, en: string) => (english ? en : vi);
  const branches = await getPublicBranches(visuals.page.locale);

  // Render strictly the Admin-managed Word editor blocks (/admin/gioi-thieu).
  // Only fall back to legacy `brandStoryDocument` if the page has never been managed by `editor_long_content`,
  // so deleting content in /admin/gioi-thieu never resurrects hidden legacy copy.
  const hasManagedEditorBlock = visuals.page.blocks.some(
    (block) => block.id === 'editor_long_content' || block.id === 'about_service_details'
  );
  const docBlocks = visuals.page.blocks.filter(
    (block) =>
      block.enabled &&
      block.type === 'richText' &&
      Boolean(block.data?.document) &&
      hasDocumentContent(readDocument(block.data.document))
  );
  const brandStoryDoc =
    !hasManagedEditorBlock &&
    visuals.copy.brandStoryDocument &&
    hasDocumentContent(readDocument(visuals.copy.brandStoryDocument))
      ? visuals.copy.brandStoryDocument
      : undefined;
  const hasAnyDoc = Boolean(brandStoryDoc) || docBlocks.length > 0;
  const hasEmbeddedH1 =
    (brandStoryDoc ? docHasH1(readDocument(brandStoryDoc)) : false) ||
    docBlocks.some((block) => docHasH1(readDocument(block.data?.document)));

  const jsonLd: Record<string, unknown>[] = [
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
    ...branches.filter((b) => b.isActive).map((b) => getLocalBusinessSchema(b) as unknown as Record<string, unknown>),
  ];

  return (
    <div className="solar-page solar-page-gioi-thieu solar-about-word-page">
      <JsonLd data={jsonLd} />
      <article
        className="solar-about-word-single"
        aria-label={visuals.page.title || ui('Giới thiệu BM SOLAR', 'About BM SOLAR')}
      >
        {hasAnyDoc && !hasEmbeddedH1 && (
          <h1 className="sr-only">{visuals.page.title || ui('Giới thiệu BM SOLAR', 'About BM SOLAR')}</h1>
        )}
        {brandStoryDoc && (
          <RichDocument value={brandStoryDoc} className="solar-word-fullwidth" prioritizeFirstImage />
        )}
        {docBlocks.map((block, index) => (
          <RichDocument
            key={block.id}
            value={block.data.document}
            className="solar-word-fullwidth"
            prioritizeFirstImage={!brandStoryDoc && index === 0}
          />
        ))}
        {!hasAnyDoc && (
          <div className="solar-word-fullwidth">
            <h1>{visuals.page.title || ui('Giới thiệu BM SOLAR', 'About BM SOLAR')}</h1>
            <p>
              {ui(
                'Nội dung giới thiệu được soạn thảo trực tiếp từ trang quản trị Admin (/admin/gioi-thieu).',
                'About content is edited directly in Admin (/admin/gioi-thieu).'
              )}
            </p>
          </div>
        )}
      </article>

      <BranchAboutDirectory branches={branches} english={english} />
    </div>
  );
}
