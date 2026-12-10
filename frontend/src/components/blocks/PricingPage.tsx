import { PricingCatalog } from './PricingCatalog';
import { TURNKEY_COMBOS } from '@/lib/data/turnkey-combos';
import { PricingProducts } from './PricingProducts';
import { InstallationEstimate } from './InstallationEstimate';
import { BillSuggestionCatalog } from './BillSuggestionCatalog';
import { BrandEquipmentShowcase } from './BrandEquipmentShowcase';
import { SolutionPriceTierProducts } from './SolutionPriceTierProducts';
import { ProductSearchForm } from '@/components/ui/ProductSearchForm';
import { getCurrentContentLocale, getLocalizedPage } from '@/lib/api/localized-page';
import { getAllProducts, getBrands, getProductCategories, getProducts, getSiteShell, getTurnkeyPackages } from '@/lib/api/client';
import { constructMetadata } from '@/lib/seo/metadata';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getServiceOfferSchema } from '@/lib/seo/structuredData';
import { resolveInternalRoute } from '@/lib/utils/routes';

type LocalizedPricingPage = Awaited<ReturnType<typeof getLocalizedPage>>;

async function loadPricingPage(pageKey: string): Promise<LocalizedPricingPage> {
  try {
    return await getLocalizedPage(pageKey);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('API error 404:')) {
      // Production DB may not have a manual CMS page row for gia-lap-tron-goi / gia-thiet-bi yet;
      // fall back cleanly instead of returning a 404 so turnkey combos, calculator, and catalog always render.
      const locale = await getCurrentContentLocale();
      const english = locale === 'en-US';
      const title =
        pageKey === 'gia-lap-tron-goi'
          ? english
            ? 'Turnkey Rooftop Solar Installation Pricing'
            : 'Bảng Giá Lắp Điện Mặt Trời Trọn Gói'
          : english
            ? 'Certified Solar Equipment Price List'
            : 'Bảng Giá Thiết Bị Điện Mặt Trời Chính Hãng';
      return {
        id: `fallback-${pageKey}`,
        slug: pageKey,
        title,
        publishedAt: new Date().toISOString(),
        revision: 1,
        locale,
        hasEnglish: true,
        seo: {
          metaTitle: title,
          metaDescription: '',
        },
        blocks: [],
      };
    }
    throw error;
  }
}

export async function pricingMetadata(pageKey: string) {
  const page = await loadPricingPage(pageKey);
  const english = page.locale === 'en-US';
  const defaultTitle =
    pageKey === 'gia-lap-tron-goi'
      ? english
        ? 'Turnkey Rooftop Solar Pricing & ROI Calculator — BM SOLAR'
        : 'Bảng Giá Lắp Điện Mặt Trời Trọn Gói 2026 & Dự Toán ROI — BM SOLAR'
      : english
        ? 'Certified Solar Equipment Price List — BM SOLAR'
        : 'Bảng Giá Thiết Bị Điện Mặt Trời Chính Hãng CO/CQ — BM SOLAR';
  const defaultDesc =
    pageKey === 'gia-lap-tron-goi'
      ? english
        ? 'Compare turnkey solar installation packages for homes, businesses, factories, solar pumps, and O&M services with interactive ROI simulation.'
        : 'Xem bảng giá lắp đặt điện mặt trời trọn gói cho hộ gia đình, doanh nghiệp, nhà xưởng, bơm nước NLMT, O&M kèm công cụ dự toán hoàn vốn ROI trực quan.'
      : english
        ? 'Reference pricing for Tier-1 solar panels, hybrid inverters, and lithium BESS batteries distributed by BM SOLAR.'
        : 'Tra cứu danh mục và báo giá thiết bị điện mặt trời chính hãng Tier-1: tấm pin, biến tần inverter, pin lưu trữ Lithium BESS tại BM SOLAR.';

  const rawTitle = (page.seo?.metaTitle || '').trim();
  return constructMetadata({
    title: rawTitle.length >= 20 ? rawTitle : defaultTitle,
    description: page.seo?.metaDescription?.trim() || defaultDesc,
    canonicalPath: '/' + pageKey,
    contentLocale: page.locale,
    englishAvailable: page.hasEnglish,
    keywords: page.seo?.keywords,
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
  const [shell, turnkeyPackages, allCategories, allBrands, allCatalogProducts] = await Promise.all([
    getSiteShell(page.locale),
    pageKey === 'gia-lap-tron-goi' ? getTurnkeyPackages(page.locale) : Promise.resolve([]),
    getProductCategories(page.locale).catch(() => []),
    getBrands(undefined, page.locale).catch(() => []),
    getAllProducts({ locale: page.locale }).catch(() => []),
  ]);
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

  const jsonLd = [
    getServiceOfferSchema({
      name: page.title,
      description: group?.description || page.seo?.metaDescription || page.title,
      path: '/' + pageKey,
    }),
    getBreadcrumbSchema([
      { name: english ? 'Home' : 'Trang chủ', url: '/' },
      { name: page.title, url: '/' + pageKey },
    ]),
  ];

  return (
    <div className="solar-page solar-pricing">
      <JsonLd data={jsonLd} />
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

      <div className="solar-container solar-page-section">
        {/* On /gia-lap-tron-goi: place Bill Advisor + Synced Product Recommendations FIRST (mobile-first),
            and move Configuration & Reference Estimate below */}
        {pageKey === 'gia-lap-tron-goi' && (
          <>
            {turnkeyPackages.length > 0 ? (
              <BillSuggestionCatalog
                packages={turnkeyPackages}
                products={allCatalogProducts}
                brands={allBrands}
                english={english}
              />
            ) : (
              allCatalogProducts.length > 0 && (
                <div className="mb-8 rounded-3xl overflow-hidden border border-[#DCE7F5]">
                  <SolutionPriceTierProducts
                    products={allCatalogProducts}
                    brands={allBrands}
                    english={english}
                  />
                </div>
              )
            )}
          </>
        )}

        {/* Configuration & Reference Estimate (placed below Bill Advisor on /gia-lap-tron-goi) */}
        {group && (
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
        )}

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

        {allBrands.length > 0 && allCatalogProducts.length > 0 && (
          <BrandEquipmentShowcase
            categories={allCategories}
            brands={allBrands}
            products={allCatalogProducts}
            english={english}
          />
        )}
      </div>
    </div>
  );
}
