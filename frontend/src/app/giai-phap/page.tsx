import { permanentRedirect } from 'next/navigation';

interface Props {
  searchParams?: Promise<{ lang?: string }>;
}

/**
 * Legacy `/giai-phap` route permanently redirects to canonical `/gia-lap-tron-goi`
 * so all internal links, bookmarks, and search results land on the unified Turnkey Solutions page.
 */
export default async function LegacySolutionsRedirectPage({ searchParams }: Props) {
  const params = (await searchParams) || {};
  const suffix = params.lang === 'en' ? '?lang=en' : '';
  permanentRedirect(`/gia-lap-tron-goi${suffix}`);
}
