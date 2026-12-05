import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { getProducts, getSiteShell } from '@/lib/api/client';
import { PricingProducts } from '@/components/blocks/PricingProducts';
import { getLocalizedPage } from '@/lib/api/localized-page';
import { constructMetadata } from '@/lib/seo/metadata';
import { equipmentDirectoryPath, equipmentLink, findEquipmentEntry } from '@/lib/utils/equipment-directory';
import { findVerifiedBrand, resolveBrandLogo } from '@/lib/utils/brand-logos';

type Props = { params: Promise<{ id: string }> };

async function loadEntry({ params }: Props) {
  const [{ id }, page] = await Promise.all([params, getLocalizedPage('gia-thiet-bi')]);
  const shell = await getSiteShell(page.locale);
  const match = findEquipmentEntry(shell.navigation, id);
  if (!match) notFound();
  return { ...match, id, page, brandLogoUrl: shell?.brand?.logo?.url || undefined };
}

export async function generateMetadata(props: Props) {
  const { entry, id, page, brandLogoUrl } = await loadEntry(props);
  return constructMetadata({
    title: entry.label,
    description: entry.description ?? undefined,
    canonicalPath: equipmentDirectoryPath + id,
    contentLocale: page.locale,
    ogImage: entry.imageUrl || page.seo?.ogImageUrl,
    brandLogoUrl,
  });
}

export default async function EquipmentEntryPage(props: Props) {
  const { entry, category, group, page } = await loadEntry(props);
  const english = page.locale === 'en-US';
  const label = (vi: string, en: string) => english ? en : vi;
  const children = (entry.children ?? []).flatMap(item => {
    const href = equipmentLink(item);
    return href ? [{ item, href }] : [];
  });
  const parentHref = group && equipmentLink(group);
  const categoryHref = equipmentLink(category) ?? '/san-pham';
  const categorySlug = new URLSearchParams(categoryHref.split('?')[1]).get('category') ?? undefined;
  const matches = await getProducts({ locale: page.locale, category: categorySlug, search: entry.label, pageSize: 4 });
  const related = matches.data.length || !categorySlug ? undefined : await getProducts({ locale: page.locale, category: categorySlug, pageSize: 4 });
  const brandMeta = findVerifiedBrand(entry.label) ?? (group ? findVerifiedBrand(group.label) : undefined);
  const resolvedLogo = resolveBrandLogo(entry.label, entry.imageUrl);
  const image = resolvedLogo || entry.imageUrl || category.imageUrl;

  return <div className="solar-page solar-equipment-entry">
    <div className="solar-container solar-page-section">
      <nav className="solar-equipment-breadcrumb" aria-label={label('Đường dẫn danh mục', 'Catalog breadcrumb')}>
        <Link href="/gia-thiet-bi">{page.title}</Link>
        <Link href={categoryHref}>{category.label}</Link>
        {group && parentHref && <Link href={parentHref}>{group.label}</Link>}
      </nav>
      <section className="solar-equipment-entry-overview">
        <div>
          <h1>{entry.label}</h1>
          {entry.description && <p>{entry.description}</p>}
          {brandMeta && (
            <dl className="solar-brand-meta-grid">
              {brandMeta.origin && (
                <div>
                  <dt>{label('Xuất xứ', 'Origin')}</dt>
                  <dd>{brandMeta.origin}</dd>
                </div>
              )}
              {brandMeta.founded && (
                <div>
                  <dt>{label('Thành lập', 'Founded')}</dt>
                  <dd>{brandMeta.founded}</dd>
                </div>
              )}
              {brandMeta.revenue && (
                <div>
                  <dt>{label('Quy mô doanh thu', 'Annual revenue')}</dt>
                  <dd>{brandMeta.revenue}</dd>
                </div>
              )}
              {brandMeta.markets && (
                <div>
                  <dt>{label('Phân phối toàn cầu', 'Global presence')}</dt>
                  <dd>{brandMeta.markets}</dd>
                </div>
              )}
            </dl>
          )}
          <div className="solar-equipment-entry-actions">
            <Link href="/lien-he#tu-van">{label('Yêu cầu tư vấn', 'Request advice')}<ArrowRight size={17} aria-hidden="true" /></Link>
            <Link href={categoryHref}>{label('Xem sản phẩm cùng danh mục', 'View products in this category')}</Link>
          </div>
        </div>
        {image && <figure>
          <img src={image} alt={resolvedLogo || entry.imageUrl ? entry.label : ''} width={280} height={190} />
          {!resolvedLogo && !entry.imageUrl && <figcaption>{label('Ảnh minh họa danh mục', 'Category illustration')}</figcaption>}
        </figure>}
      </section>
      {!!children.length && <section className="solar-equipment-entry-series">
        <h2>{label('Dòng thiết bị', 'Equipment series')}</h2>
        <ul>{children.map(({ item, href }) => <li key={item.id}>
          <Link href={href}>
            <span><strong>{item.label}</strong>{item.description && <small>{item.description}</small>}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </li>)}</ul>
      </section>}
      <PricingProducts products={matches.data} english={english}
        title={label('Sản phẩm phù hợp', 'Matching products')} />
      <PricingProducts products={related?.data ?? []} english={english} href={categoryHref}
        title={label('Sản phẩm cùng danh mục', 'Products in the same category')} />
    </div>
  </div>;
}
