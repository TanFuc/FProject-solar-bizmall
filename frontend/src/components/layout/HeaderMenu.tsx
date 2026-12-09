import Link from 'next/link';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { isExternalHref, resolveInternalRoute } from '@/lib/utils/routes';
import type { NavigationItemTree } from '@/types/bmsolar-api';
import { pricingLayout, PricingCatalog } from '@/components/blocks/PricingCatalog';

export function HeaderMenu({ items, equipment, pathname, english }: { items: NavigationItemTree[]; equipment?: NavigationItemTree; pathname: string; english: boolean }) {
  const [open, setOpen] = useState<string>();
  const [selected, setSelected] = useState<string>();
  const nav = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { setOpen(undefined); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !nav.current?.contains(event.target)) setOpen(undefined);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const label = english ? 'Main navigation' : 'Điều hướng chính';
  const href = (item: NavigationItemTree) => resolveInternalRoute(item.targetRef ?? item.externalUrl);

  return <nav ref={nav} aria-label={label} className="solar-header-nav" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(undefined);
  }} onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      setOpen(undefined);
      toggle.current?.focus();
    }
  }}>
    {items.map(item => {
      const panel = open === item.id;
      const children = item.children ?? [];
      const featured = children.find(child => child.id === selected) ?? children[0];
      return <div key={item.id} className="solar-header-item">
        {children.length ? <button type="button" className="solar-header-trigger"
          aria-expanded={panel} aria-controls={panel ? `header-group-${item.id}` : undefined}
          onClick={event => { toggle.current = event.currentTarget; setOpen(panel ? undefined : item.id); setSelected(undefined); }}>
          {item.label}<ChevronDown size={18} aria-hidden="true" />
        </button> : isExternalHref(href(item)) ? (
          <a href={href(item)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(undefined)}>
            {item.label}
          </a>
        ) : (
          <Link href={href(item)} aria-current={pathname === href(item) ? 'page' : undefined} onClick={() => setOpen(undefined)}>{item.label}</Link>
        )}
        {panel && featured && <div id={`header-group-${item.id}`} className="solar-header-panel">
          <div className="solar-header-panel-title">
            {isExternalHref(href(item)) ? (
              <a href={href(item)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(undefined)}>
                {item.label}<ArrowUpRight size={19} aria-hidden="true" />
              </a>
            ) : (
              <Link href={href(item)} onClick={() => setOpen(undefined)}>{item.label}<ArrowUpRight size={19} aria-hidden="true" /></Link>
            )}
            {item.description && <p>{item.description}</p>}
          </div>
          {pricingLayout(item) ? <PricingCatalog group={item} english={english}
            equipment={equipment} onNavigate={() => setOpen(undefined)} /> : <>
            <div className="solar-header-panel-options" role="group" aria-label={item.label}>
              {children.map(child => <button key={child.id} type="button" aria-pressed={featured.id === child.id} onClick={() => setSelected(child.id)}>
                {child.imageUrl && <img src={child.imageUrl} alt="" loading="lazy" width={30} height={30} />}{child.label}
              </button>)}
            </div>
          <section className="solar-header-selection" aria-labelledby={`header-option-${featured.id}`}>
            {featured.imageUrl && <img src={featured.imageUrl} alt="" width={96} height={96} />}
            <div>
            <h2 id={`header-option-${featured.id}`}>{featured.label}</h2>
            {featured.priceText && <strong className="solar-pricing-amount">{featured.priceText}</strong>}
            {featured.description && <p>{featured.description}</p>}
            </div>
            <Link href={href(featured)} onClick={() => setOpen(undefined)}>
              {english ? 'View details' : 'Xem chi tiết'} <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </section>
          {!!featured.children?.length && <ul className="solar-header-detail-list">
            {featured.children.map(detail => <li key={detail.id}>
              <Link href={href(detail)} onClick={() => setOpen(undefined)}>
                {detail.imageUrl && <img src={detail.imageUrl} alt="" loading="lazy" width={60} height={48} />}
                <span><strong>{detail.label}</strong>{detail.description && <small>{detail.description}</small>}</span>
                {detail.priceText && <span className="solar-pricing-amount">{detail.priceText}</span>}
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
              {!!detail.children?.length && <ul className="solar-header-sublinks">{detail.children.map(child => <li key={child.id}>
                <Link href={href(child)} onClick={() => setOpen(undefined)}>{child.label}<ArrowUpRight size={15} aria-hidden="true" /></Link>
              </li>)}</ul>}
            </li>)}
          </ul>}
          </>}
        </div>}
      </div>;
    })}
  </nav>;
}
