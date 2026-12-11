import Link from 'next/link';
import { Suspense } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, Building2, Package, Sun } from 'lucide-react';
import { getArticles, getProducts, getProjects, getSolutions } from '@/lib/api/client';
import { getCurrentContentLocale } from '@/lib/api/localized-page';
import { mediaSource } from '@/lib/api/content-body';
import { normalizePublicHref } from '@/lib/utils/routes';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import type { ProductCard } from '@/types/bmsolar-api';

type Kind = 'products' | 'projects' | 'news' | 'solutions';
type Card = {
  kind: Kind;
  href: string;
  title: string;
  image?: string;
  group?: string;
  brandName?: string;
  categoryName?: string;
  sku?: string;
  summary?: string;
  metaLabel?: string;
  priceMin?: number | null;
  priceMax?: number | null;
  originalPrice?: number | null;
  salePrice?: number | null;
  discountPercent?: number | null;
  priceEstimate?: string | null;
};

const kinds: Kind[] = ['products', 'news', 'solutions'];
const details = {
  products: { path: '/san-pham', vi: 'Sản phẩm', en: 'Products', Icon: Package },
  projects: { path: '/du-an', vi: 'Dự án', en: 'Projects', Icon: Building2 },
  news: { path: '/tin-tuc', vi: 'Tin tức', en: 'News', Icon: BookOpen },
  solutions: { path: '/gia-lap-tron-goi', vi: 'Giải pháp', en: 'Solutions', Icon: Sun },
};

interface Props {
  kind?: Kind;
  slug?: string;
  group?: string;
  preferredSlugs?: string[];
  limit?: number;
  layout?: 'grid' | 'sidebar';
}

function mapProductCard(row: ProductCard): Card {
  return {
    kind: 'products',
    href: details.products.path + '/' + row.slug,
    title: row.name,
    image: row.coverMediaUrl,
    group: row.category?.slug,
    brandName: row.brand?.name || row.brandName,
    categoryName: row.category?.name,
    sku: row.sku,
    summary: row.summary,
    priceMin: row.priceMin,
    priceMax: row.priceMax,
    originalPrice: row.originalPrice,
    salePrice: row.salePrice,
    discountPercent: row.discountPercent,
    priceEstimate: row.priceEstimate,
  };
}

async function SuggestedContent({ kind, slug, group, preferredSlugs, limit = 3, layout = 'grid' }: Props) {
  const maxItems = Math.max(1, limit);
  const locale = await getCurrentContentLocale();
  const english = locale === 'en-US';
  const current = kind ? details[kind].path + (slug ? '/' + slug : '') : undefined;
  const path = (type: Kind, itemSlug: string) => details[type].path + '/' + itemSlug;
  const priority = kind ? [kind, ...kinds.filter(type => type !== kind)] : ['solutions', 'news', 'products'] as Kind[];
  const load: Record<Kind, () => Promise<Card[]>> = {
    products: async () =>
      (await getProducts({ pageSize: Math.max(8, maxItems + 3), locale, category: kind === 'products' ? group : undefined }))
        .data.map(mapProductCard),
    projects: async () => (await getProjects({ pageSize: Math.max(6, maxItems + 2), locale, type: kind === 'projects' ? group : undefined })).data.map(row => ({
      kind: 'projects',
      href: (row.externalUrl || '').trim() || path('projects', row.slug),
      title: row.title,
      image: row.coverMediaUrl,
      group: row.projectType?.slug,
      summary: row.summary,
      metaLabel: row.projectType?.name || row.province?.name,
    })),
    news: async () => (await getArticles({ pageSize: Math.max(6, maxItems + 2), locale })).data.map(row => ({
      kind: 'news',
      href: path('news', row.slug),
      title: row.title,
      image: row.coverMediaUrl,
      group: row.category,
      summary: row.excerpt,
      metaLabel: row.category,
    })),
    solutions: async () => (await getSolutions(locale, true)).map(row => ({
      kind: 'solutions',
      href: normalizePublicHref('/giai-phap/' + row.slug),
      title: row.title,
      image: row.heroImage,
      summary: row.subtitle || row.overview,
      metaLabel: row.capacityRange,
    })),
  };
  const cards = new Map<string, Card>();
  const add = (items: Card[], max: number) => {
    for (const item of items) {
      if (cards.size >= max) break;
      if (item.href !== current && item.title.trim()) cards.set(item.href, item);
    }
  };
  if (kind) {
    const related = await load[kind]();
    related.sort((a, b) => Number(b.group === group) - Number(a.group === group));
    add(related, preferredSlugs?.length ? Math.max(2, maxItems - 1) : maxItems);
    if (kind === 'products' && cards.size < maxItems) {
      const moreProducts = (await getProducts({ pageSize: maxItems + 4, locale })).data.map(mapProductCard);
      add(moreProducts, maxItems);
    }
  }
  if (cards.size < maxItems) {
    const otherKinds = priority.filter(type => type !== kind).slice(0, 3);
    const other = await Promise.all(otherKinds.map(type => load[type]()));
    for (const items of other) {
      items.sort((a, b) => Number(preferredSlugs?.some(s => b.href.endsWith('/' + s))) -
        Number(preferredSlugs?.some(s => a.href.endsWith('/' + s))));
    }
    for (let i = 0; i < maxItems && cards.size < maxItems; i++) {
      for (const items of other) add(items.slice(i, i + 1), maxItems);
    }
  }
  add(priority.map(type => ({
    kind: type, href: details[type].path, title: english ? details[type].en : details[type].vi,
  })), maxItems);

  const hasSimilar = !!kind && !!slug && [...cards.values()].some(card => card.kind === kind && card.href !== details[kind].path);
  const heading = hasSimilar
    ? english ? 'Related content' : 'Nội dung tương tự'
    : english ? 'Explore more' : 'Khám phá thêm';

  if (layout === 'sidebar') {
    return (
      <aside aria-labelledby="suggested-content-sidebar-title" className="solar-similar-sidebar">
        <h2 id="suggested-content-sidebar-title">{heading}</h2>
        <div className="solar-similar-sidebar-list">
          {[...cards.values()].slice(0, maxItems).map(card => {
            const { Icon, en, vi } = details[card.kind];
            const image = mediaSource(card.image);
            const isProduct = card.kind === 'products' && card.href !== details.products.path;
            const badgeText = isProduct
              ? (card.brandName || card.categoryName || (english ? en : vi))
              : (card.metaLabel || (english ? en : vi));
            return (
              <Link
                key={card.href}
                href={card.href + (english ? '?lang=en' : '')}
                className="solar-similar-sidebar-card group"
              >
                <div className="solar-similar-sidebar-thumb">
                  {image ? (
                    <img src={image} alt={card.title} loading="lazy" decoding="async" />
                  ) : (
                    <Icon size={22} aria-hidden="true" />
                  )}
                </div>
                <div className="solar-similar-sidebar-body">
                  <div className="solar-similar-meta-row">
                    <span className="solar-similar-meta">{badgeText}</span>
                    {isProduct && card.sku && <span className="solar-similar-sku">{card.sku}</span>}
                  </div>
                  <h3>{card.title}</h3>
                  {isProduct && (
                    <ProductPriceDisplay
                      priceMin={card.priceMin}
                      priceMax={card.priceMax}
                      originalPrice={card.originalPrice}
                      salePrice={card.salePrice}
                      discountPercent={card.discountPercent}
                      fallbackText={card.priceEstimate}
                      variant="compact"
                      english={english}
                      className="mt-1"
                    />
                  )}
                  {card.summary && <p className="solar-similar-summary">{card.summary}</p>}
                  <span className="solar-similar-cta">
                    {english ? 'View details' : 'Xem chi tiết'}
                    <ArrowRight size={12} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </aside>
    );
  }

  return <section aria-labelledby="suggested-content-title" className="solar-suggestions bg-slate-50 py-9 sm:py-12">
    <div className="solar-container">
      <h2 id="suggested-content-title" className="mb-5 text-2xl font-bold text-brand-navy">{heading}</h2>
      <div className={`grid gap-4 ${maxItems >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {[...cards.values()].map(card => {
          const { Icon, en, vi } = details[card.kind];
          const image = mediaSource(card.image);
          const isProduct = card.kind === 'products' && card.href !== details.products.path;
          const badgeText = isProduct
            ? (card.brandName || card.categoryName || (english ? en : vi))
            : (card.metaLabel || (english ? en : vi));
          const isExtCard = /^https?:\/\//i.test(card.href);
          const resolvedHref = isExtCard ? card.href : card.href + (english ? '?lang=en' : '');
          const cardClass =
            'solar-suggestion-card group flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all hover:-translate-y-0.5 hover:border-brand-primary hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary';
          const cardBody = (
            <>
              {image ? (
                <div className={isProduct ? 'aspect-[4/3] w-full bg-[#f7faff] border-b border-slate-100 p-3 flex items-center justify-center overflow-hidden' : 'aspect-[16/9] w-full bg-slate-100 overflow-hidden'}>
                  <img
                    src={image}
                    alt={card.title}
                    loading="lazy"
                    decoding="async"
                    className={isProduct ? 'h-full w-full object-contain transition-transform duration-300 group-hover:scale-105' : 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-105'}
                  />
                </div>
              ) : (
                <div className="grid aspect-[4/3] place-items-center bg-blue-50 text-brand-primary"><Icon size={32} aria-hidden="true" /></div>
              )}
              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#ff6b19]">{badgeText}</span>
                  {isProduct && card.sku && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{card.sku}</span>
                  )}
                </div>
                <h3 className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-[#0d2e63] group-hover:text-[#0d4ea6]">{card.title}</h3>
                {isProduct && (
                  <ProductPriceDisplay
                    priceMin={card.priceMin}
                    priceMax={card.priceMax}
                    originalPrice={card.originalPrice}
                    salePrice={card.salePrice}
                    discountPercent={card.discountPercent}
                    fallbackText={card.priceEstimate}
                    variant="card"
                    english={english}
                    className="mt-0.5"
                  />
                )}
                {card.summary && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">{card.summary}</p>
                )}
                <div className="mt-auto flex items-center justify-between pt-2 text-xs font-bold text-[#0d4ea6] group-hover:text-[#ff6b19]">
                  <span>{english ? 'View details' : 'Xem chi tiết'}</span>
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                </div>
              </div>
            </>
          );
          if (isExtCard) {
            return (
              <a key={card.href} href={resolvedHref} target="_blank" rel="noopener noreferrer" className={cardClass}>
                {cardBody}
              </a>
            );
          }
          return <Link key={card.href} href={resolvedHref} className={cardClass}>{cardBody}</Link>;
        })}
      </div>
    </div>
  </section>;
}

export function ContentSuggestions(props: Props) {
  return <Suspense fallback={null}><SuggestedContent {...props} /></Suspense>;
}
