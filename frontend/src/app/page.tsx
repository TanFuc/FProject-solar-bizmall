import { CmsLongContent } from '@/components/blocks/CmsLongContent';
import { getLocalizedPage, labelsForLocale, pageHasPublishedEnglish } from '@/lib/api/localized-page';
import { pageCopy } from '@/lib/api/visuals';
import { BrandStrip } from '@/components/blocks/BrandStrip';
import React from 'react';
import { Metadata } from 'next';
import { getBrands, getProductCategories, getAudiences, getProducts, getSiteShell } from '@/lib/api/client';
import { constructMetadata } from '@/lib/seo/metadata';
import { HeroCarousel } from '@/components/blocks/HeroCarousel';
import { CategoryStrip } from '@/components/blocks/CategoryStrip';
import { SolutionShowcase } from '@/components/blocks/SolutionShowcase';
import { FeatureHighlights } from '@/components/blocks/FeatureHighlights';
import { FeaturedProducts } from '@/components/blocks/FeaturedProducts';
import { BrandProductRows } from '@/components/blocks/BrandProductRows';
import { items, category, audience, product, heroSlides, featureItems } from '@/lib/api/blocks';



export async function generateMetadata(): Promise<Metadata> {
  const page = await getLocalizedPage('home');
  let brandLogoUrl: string | undefined;
  try {
    brandLogoUrl = (await getSiteShell(page.locale))?.brand?.logo?.url || undefined;
  } catch {}
  return constructMetadata({
    title: page.seo?.metaTitle || 'BM SOLAR — Tổng Thầu EPC Điện Mặt Trời & Lưu Trữ Năng Lượng',
    description:
      page.seo?.metaDescription ||
      'BM SOLAR cung cấp giải pháp điện mặt trời mái nhà hòa lưới & lưu trữ pin BESS cho hộ gia đình, doanh nghiệp, nhà xưởng tại Quy Nhơn, TP.HCM.',
    canonicalPath: '/',
    contentLocale: page.locale,
    englishAvailable: page.hasEnglish ?? await pageHasPublishedEnglish('home'),
    ogImage: page.seo?.ogImageUrl,
    brandLogoUrl,
    keywords: page.seo?.keywords,
  });
}

async function allPublished<T>(fetchPage: (page: number) => Promise<{ data: T[]; meta: { totalPages: number } }>) {
  const results: T[] = [];
  for (let page = 1; ; page++) {
    const result = await fetchPage(page);
    results.push(...result.data);
    if (page >= result.meta.totalPages || !result.data.length) return results;
  }
}

function curatedFirst<T extends { id: string }>(curated: T[] | undefined, published: T[]) {
  const byId = new Map(published.map(item => [item.id, item]));
  return [...new Map([...(curated || []).flatMap(item => byId.has(item.id) ? [[item.id, byId.get(item.id)!] as const] : []), ...byId]).values()];
}

export default async function HomePage() {
  const page = await getLocalizedPage("home");
  const [categories, audienceRows, products, brands, translate] = await Promise.all([
    getProductCategories(page.locale),
    getAudiences(),
    allPublished(p => getProducts({ page: p, pageSize: 50, locale: page.locale })),
    getBrands(undefined, page.locale),
    labelsForLocale(page.locale),
  ]);

  // Find blocks or use rich structured fallback blocks
  const heroBlock = page.blocks.find((b) => b.type === 'heroCarousel');
  const catBlock = page.blocks.find((b) => b.type === 'categoryShowcase');
  const audBlock = page.blocks.find((b) => b.type === 'audienceShowcase');
  const prodBlock = page.blocks.find((b) => b.type === 'featuredProducts');

  const copy = pageCopy(page.blocks);
  const highlights = featureItems(page.blocks.find(b=>b.type==='featureHighlights')?.data.items);
  const categoryIds = Array.isArray(catBlock?.data.categoryIds) ? catBlock.data.categoryIds.filter((id): id is string => typeof id === 'string') : [];
  const categoryRows = categoryIds.length ? categoryIds.flatMap(id => categories.filter(c => c.id === id)) : categories;
  const showcaseCategories = items(catBlock?.data.categories, category) || categoryRows;
  const lights = categories.find(category => category.slug === 'den-nang-luong');
  const productGroups = lights && !showcaseCategories.some(category => category.slug === lights.slug)
    ? [...showcaseCategories, lights] : showcaseCategories;
  const audiences = items(audBlock?.data.audiences, audience) || audienceRows;
  const slides = heroSlides(heroBlock?.data.slides);
  return (
    <div className="solar-home">
      <HeroCarousel slides={slides} />
      <CmsLongContent blocks={page.blocks} />
      <CategoryStrip english={page.locale === "en-US"} categories={productGroups.map(item => ({ ...item, name: translate(item.name) }))} />
      <SolutionShowcase audiences={audiences.map(item => ({ ...item, label: translate(item.label), description: item.description && translate(item.description) }))} title={copy.solutions} />
      <FeaturedProducts title={copy.products} products={curatedFirst(items(prodBlock?.data.products, product), products)} />
      <BrandProductRows brands={brands} products={products} english={page.locale === 'en-US'} />
      <FeatureHighlights items={highlights} headline={copy.features} />
      <BrandStrip english={page.locale === "en-US"} brands={brands} headline={typeof page.blocks.find(b=>b.type==='socialGrid')?.data.headline==='string' ? String(page.blocks.find(b=>b.type==='socialGrid')?.data.headline) : undefined} />
    </div>
  );
}
