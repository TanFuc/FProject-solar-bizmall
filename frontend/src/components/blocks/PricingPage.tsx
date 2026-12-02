import { notFound } from 'next/navigation';
import { PricingCatalog } from './PricingCatalog';
import { CmsLongContent } from './CmsLongContent';
import { ProductSearchForm } from '@/components/ui/ProductSearchForm';
import { getLocalizedPage } from '@/lib/api/localized-page';
import { getSiteShell } from '@/lib/api/client';
import { constructMetadata } from '@/lib/seo/metadata';
import { resolveInternalRoute } from '@/lib/utils/routes';

async function loadPricingPage(pageKey: string) {
  try {
    return await getLocalizedPage(pageKey);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('API error 404:')) notFound();
    throw error;
  }
}

export async function pricingMetadata(pageKey: string) {
  const page = await loadPricingPage(pageKey);
  return constructMetadata({
    title: page.seo?.metaTitle || page.title,
    description: page.seo?.metaDescription,
    canonicalPath: '/' + pageKey,
    contentLocale: page.locale,
    englishAvailable: page.hasEnglish,
  });
}

export async function PricingPage({ pageKey, productSearch = false }: { pageKey: string; productSearch?: boolean }) {
  const page = await loadPricingPage(pageKey);
  const shell = await getSiteShell(page.locale);
  const group = shell.navigation.find(item => resolveInternalRoute(item.targetRef) === '/' + pageKey);
  return <div className="solar-page solar-pricing">
    <section className="solar-pricing-heading">
      {group?.imageUrl && <img className="solar-pricing-cover" src={group.imageUrl} alt="" fetchPriority="high" />}
      <div className="solar-container">
        <h1>{page.title}</h1>
        {group?.description && <p>{group.description}</p>}
        {productSearch && <div className="solar-pricing-search">
          <ProductSearchForm english={page.locale === 'en-US'} id="pricing-product-query" />
        </div>}
      </div>
    </section>
    {group && <div className="solar-container solar-page-section">
      <PricingCatalog group={group} english={page.locale === 'en-US'} showAll />
    </div>}
    <CmsLongContent blocks={page.blocks} />
  </div>;
}
