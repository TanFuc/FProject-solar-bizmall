import { notFound } from 'next/navigation';
import { PricingCatalog, TURNKEY_COMBOS } from './PricingCatalog';
import { PricingProducts } from './PricingProducts';
import { InstallationEstimate } from './InstallationEstimate';
import { CmsLongContent } from './CmsLongContent';
import { ProductSearchForm } from '@/components/ui/ProductSearchForm';
import { getLocalizedPage } from '@/lib/api/localized-page';
import { getProducts, getSiteShell } from '@/lib/api/client';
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

export async function PricingPage({
  pageKey,
  productSearch = false,
  optionId,
  comboId,
}: {
  pageKey: string;
  productSearch?: boolean;
  optionId?: string;
  comboId?: string;
}) {
  const page = await loadPricingPage(pageKey);
  const shell = await getSiteShell(page.locale);
  const group = shell.navigation.find(item => resolveInternalRoute(item.targetRef) === '/' + pageKey);
  const equipment = shell.navigation.find(item => resolveInternalRoute(item.targetRef) === '/gia-thiet-bi');
  const english = page.locale === 'en-US';
  const firstCategory = equipment?.children?.[0]?.targetRef?.split('?')[1];
  const category = productSearch ? new URLSearchParams(firstCategory).get('category') : 'goi-lap-dat';
  const products = category
    ? await getProducts({ locale: page.locale, category, pageSize: productSearch ? 4 : 8 })
    : undefined;

  const selectedOption =
    pageKey === 'gia-lap-tron-goi' && optionId
      ? group?.children?.flatMap(tab =>
          (tab.children ?? []).flatMap(configuration =>
            (configuration.children ?? [])
              .filter(option => option.id === optionId)
              .map(option => ({ tab, configuration, option }))
          )
        )[0]
      : undefined;

  const selectedCombo =
    pageKey === 'gia-lap-tron-goi' && !selectedOption
      ? TURNKEY_COMBOS.find(combo => combo.id === comboId) ?? TURNKEY_COMBOS[0]
      : undefined;

  const equipmentLinks = (equipment?.children ?? []).map(item => ({
    label: item.label,
    href: resolveInternalRoute(item.targetRef ?? item.externalUrl),
  }));

  return (
    <div className="solar-page solar-pricing">
      <section className="solar-pricing-heading">
        {group?.imageUrl && <img className="solar-pricing-cover" src={group.imageUrl} alt="" fetchPriority="high" />}
        <div className="solar-container">
          <h1>{page.title}</h1>
          {group?.description && <p>{group.description}</p>}
          {productSearch && (
            <div className="solar-pricing-search">
              <ProductSearchForm english={english} id="pricing-product-query" />
            </div>
          )}
        </div>
      </section>

      {productSearch && !!products?.data.length && (
        <div className="solar-container">
          <PricingProducts
            products={products.data}
            english={english}
            href={'/san-pham?' + new URLSearchParams({ category: category ?? '' })}
            title={english ? 'Equipment in the catalog' : 'Thiết bị trong danh mục'}
          />
        </div>
      )}

      {group && (
        <div className="solar-container solar-page-section">
          <PricingCatalog
            key={selectedOption?.tab.id ?? group.id}
            group={group}
            english={english}
            showAll={productSearch}
            initialTab={selectedOption?.tab.id ?? (productSearch ? group.children?.[0]?.id : undefined)}
            selectedOptionId={selectedOption?.option.id}
            selectedComboId={selectedCombo?.id}
            equipment={equipment}
          />

          {selectedOption && (
            <InstallationEstimate
              key={selectedOption.option.id}
              english={english}
              service={selectedOption.tab.label}
              configuration={selectedOption.configuration.label}
              option={selectedOption.option.label}
              capacity={selectedOption.option.priceText}
              note={selectedOption.configuration.description}
              quoteVnd={selectedOption.option.quoteVnd}
              equipment={selectedOption.tab.targetRef?.startsWith('/giai-phap/') ? equipmentLinks : []}
            />
          )}

          {selectedCombo && (
            <InstallationEstimate
              key={selectedCombo.id}
              english={english}
              service={selectedCombo.service}
              configuration={selectedCombo.configuration}
              option={`${selectedCombo.title} (${selectedCombo.subtitle})`}
              capacity={selectedCombo.capacity}
              note={selectedCombo.note}
              quoteVnd={selectedCombo.quoteVnd}
              monthlySavingsVnd={selectedCombo.monthlySavingsVnd}
              roofArea={selectedCombo.roofArea}
              equipment={equipmentLinks}
            />
          )}
        </div>
      )}

      {!productSearch && !!products?.data.length && (
        <div className="solar-container solar-page-section">
          <PricingProducts
            products={products.data}
            english={english}
            href="/san-pham?category=goi-lap-dat"
            title={english ? 'Installation and service packages' : 'Gói lắp đặt và dịch vụ'}
          />
        </div>
      )}

      <CmsLongContent blocks={page.blocks} />
    </div>
  );
}
