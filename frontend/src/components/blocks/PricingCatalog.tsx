'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { resolveInternalRoute } from '@/lib/utils/routes';
import type { NavigationItemTree } from '@/types/bmsolar-api';

export const navigationHref = (item: NavigationItemTree) => resolveInternalRoute(item.targetRef ?? item.externalUrl);

export function pricingLayout(item: NavigationItemTree): 'equipment' | 'installation' | 'solutions' | undefined {
  const route = navigationHref(item);
  if (route === '/gia-thiet-bi') return 'equipment';
  if (route === '/gia-lap-tron-goi') return 'installation';
  if (route === '/giai-phap') return 'solutions';
}

type Layout = NonNullable<ReturnType<typeof pricingLayout>>;

function entryHref(row: NavigationItemTree, group: NavigationItemTree, layout: Layout) {
  const href = navigationHref(row);
  if (layout !== 'installation' || href !== '/lien-he#tu-van' || !row.priceText) return href;
  const details = [group.label, row.label, row.priceText].join(' · ');
  return '/lien-he?' + new URLSearchParams({ nhuCau: details }).toString() + '#tu-van';
}

export function PricingGroupContent({ item, layout, english, onNavigate }: {
  item: NavigationItemTree; layout: Layout; english: boolean; onNavigate?: () => void;
}) {
  const groups = item.children?.filter(child => child.children?.length) ?? [];
  const links = item.children?.filter(child => !child.children?.length) ?? [];

  return <div className={`solar-catalog-content solar-catalog-${layout}`}>
    <div className="solar-catalog-intro">
      {item.imageUrl && <img className="solar-catalog-category-image" src={item.imageUrl} width={112} height={76} loading="lazy" alt="" />}
      <div><h3>{item.label}</h3>{item.description && <p>{item.description}</p>}</div>
      <Link href={navigationHref(item)} onClick={onNavigate}>{english ? 'View all' : 'Xem tất cả'}<ArrowUpRight size={17} aria-hidden="true" /></Link>
    </div>
    {!!groups.length && <div className="solar-catalog-groups">
      {groups.map(group => <section key={group.id} className="solar-catalog-group">
        <div className="solar-catalog-group-heading">
          {group.imageUrl && group.imageUrl !== item.imageUrl && <img src={group.imageUrl} width={88} height={40} loading="lazy" alt="" />}
          <div><h4>{group.label}</h4>{group.description && <p>{group.description}</p>}
            {layout === 'equipment' && <p>{group.children?.length} {english ? 'listed products' : 'sản phẩm giới thiệu'}</p>}
          </div>
          {layout === 'equipment' && <Link href={navigationHref(group)} onClick={onNavigate}
            aria-label={(english ? 'Browse ' : 'Xem danh mục ') + group.label}><ArrowUpRight size={19} aria-hidden="true" /></Link>}
        </div>
        <ul className="solar-catalog-entries">
          {group.children?.map(row => <li key={row.id}>
            <Link href={entryHref(row, group, layout)} onClick={onNavigate}>
              {layout === 'equipment' && row.imageUrl && <img src={row.imageUrl} width={120} height={100} loading="lazy" alt="" />}
              <strong>{row.label}</strong>
              {(row.description || row.priceText) && <span>{row.description && <small>{row.description}</small>}{row.priceText && <b>{row.priceText}</b>}</span>}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </li>)}
        </ul>
      </section>)}
    </div>}
    {!!links.length && <ul className="solar-catalog-shortcuts">{links.map(link => <li key={link.id}>
      <Link href={navigationHref(link)} onClick={onNavigate}>
        {link.imageUrl && <img src={link.imageUrl} width={56} height={44} loading="lazy" alt="" />}
        <span><strong>{link.label}</strong>{link.description && <small>{link.description}</small>}</span>
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </li>)}</ul>}
  </div>;
}

export function PricingCatalog({ group, english, onNavigate, showAll = false }: { group: NavigationItemTree; english: boolean; onNavigate?: () => void; showAll?: boolean }) {
  const [active, setActive] = useState<string | null>(showAll ? null : '');
  const tabs = group.children ?? [];
  const selected = tabs.find(tab => tab.id === active) ?? tabs[0];
  const layout = pricingLayout(group);
  if (!selected || !layout) return null;

  return <div className="solar-catalog">
    <div className="solar-catalog-tabs" role="group" aria-label={group.label}>
      {showAll && <button type="button" aria-pressed={active === null} onClick={() => setActive(null)}>{english ? 'Show all' : 'Tất cả'}</button>}
      {tabs.map(tab => <button key={tab.id} type="button" aria-pressed={active !== null && selected.id === tab.id} onClick={() => setActive(tab.id)}>
        {tab.imageUrl && <img src={tab.imageUrl} width={36} height={32} loading="lazy" alt="" />}{tab.label}
      </button>)}
    </div>
    {(active === null ? tabs : [selected]).map(tab =>
      <PricingGroupContent key={tab.id} item={tab} layout={layout} english={english} onNavigate={onNavigate} />)}
  </div>;
}
