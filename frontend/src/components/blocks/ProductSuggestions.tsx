import { Suspense } from 'react';
import { getProducts } from '@/lib/api/client';
import { ProductSuggestionsCarousel } from '@/components/blocks/ProductSuggestionsCarousel';
import type { ContentLocale, ProductCard } from '@/types/bmsolar-api';

async function ProductSuggestionsInner({
  initialProducts,
  locale,
}: {
  initialProducts?: ProductCard[];
  locale: ContentLocale;
}) {
  const english = locale === 'en-US';
  let items = initialProducts && initialProducts.length >= 10 ? initialProducts : [];
  if (items.length < 10) {
    try {
      const res = await getProducts({ pageSize: 12, locale });
      items = res.data;
    } catch {
      if (!items.length) return null;
    }
  }

  const featured = items.slice(0, 10);
  if (!featured.length) return null;

  return <ProductSuggestionsCarousel products={featured} english={english} />;
}

export function ProductSuggestions({
  initialProducts,
  locale,
}: {
  initialProducts?: ProductCard[];
  locale: ContentLocale;
}) {
  return (
    <Suspense fallback={null}>
      <ProductSuggestionsInner initialProducts={initialProducts} locale={locale} />
    </Suspense>
  );
}
