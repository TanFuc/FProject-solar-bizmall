import { Suspense } from 'react';
import { getBrands, getProducts } from '@/lib/api/client';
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
  const [fetchedProducts, brands] = await Promise.all([
    initialProducts && initialProducts.length >= 10
      ? Promise.resolve(initialProducts)
      : getProducts({ pageSize: 12, locale })
          .then((res) => res.data)
          .catch(() => initialProducts ?? []),
    getBrands(undefined, locale).catch(() => []),
  ]);

  const featured = fetchedProducts.slice(0, 10);
  if (!featured.length) return null;

  return <ProductSuggestionsCarousel products={featured} brands={brands} english={english} />;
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
