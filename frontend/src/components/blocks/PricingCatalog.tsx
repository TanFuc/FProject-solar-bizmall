'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChevronRight,
  Droplets,
  Factory,
  Home,
  MessageCircle,
  Phone,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { resolveInternalRoute } from '@/lib/utils/routes';
import { equipmentLink, isEquipmentDirectoryEntry } from '@/lib/utils/equipment-directory';
import { findVerifiedBrand, resolveBrandLogo } from '@/lib/utils/brand-logos';
import { serviceSlugForTab } from '@/lib/data/turnkey-services';
import { useBranch } from '@/lib/contacts/branchContext';
import { channelUrl } from '@/lib/contacts/channelUrl';
import type { NavigationItemTree } from '@/types/bmsolar-api';

export const navigationHref = (item: NavigationItemTree) => resolveInternalRoute(item.targetRef ?? item.externalUrl);

export interface TurnkeyCombo {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  capacity: string;
  quoteVnd: number;
  monthlySavingsVnd: number;
  roofArea: string;
  service: string;
  configuration: string;
  note: string;
}

export const TURNKEY_COMBOS: TurnkeyCombo[] = [
  {
    id: 'combo-1',
    index: 1,
    title: 'Biến tần 6–10kW',
    subtitle: 'Lưu trữ 8–10 kWh',
    capacity: '6–10 kWp · 10 kWh LFP',
    quoteVnd: 138000000,
    monthlySavingsVnd: 3200000,
    roofArea: '35–50 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Hybrid 1 Pha Trọn Gói',
    note: 'Tấm pin N-type TOPCon 580–650Wp, Biến tần Hybrid 6–10kW, Pin LFP 10kWh, khung nhôm AL6005-T5 và tủ bảo vệ AC/DC.',
  },
  {
    id: 'combo-2',
    index: 2,
    title: 'Biến tần 8–12kW',
    subtitle: 'Lưu trữ 10–15 kWh',
    capacity: '8–12 kWp · 15 kWh LFP',
    quoteVnd: 176000000,
    monthlySavingsVnd: 4500000,
    roofArea: '48–65 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Hybrid Gia Đình Cao Cấp',
    note: 'Cấp điện liên tục 24/7 cho điều hòa, bếp từ, máy bơm khi mất lưới với chuyển mạch UPS < 10ms.',
  },
  {
    id: 'combo-3',
    index: 3,
    title: 'Biến tần 10–15kW',
    subtitle: 'Lưu trữ 15–20 kWh',
    capacity: '10–15 kWp · 20 kWh LFP',
    quoteVnd: 228000000,
    monthlySavingsVnd: 6200000,
    roofArea: '60–80 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Biệt Thự & Văn Phòng Nhỏ',
    note: 'Tối ưu cho biệt thự, nhà phố lớn dùng điện 5–10 triệu/tháng, tích hợp giám sát năng lượng qua ứng dụng.',
  },
  {
    id: 'combo-4',
    index: 4,
    title: 'Biến tần 12–15kW (3 pha)',
    subtitle: 'Lưu trữ 15–20.48 kWh',
    capacity: '12–15 kWp 3 Pha · 20,48 kWh',
    quoteVnd: 268000000,
    monthlySavingsVnd: 7800000,
    roofArea: '75–95 m²',
    service: 'Doanh nghiệp',
    configuration: 'Combo Hybrid 3 Pha Cân Bằng Tải',
    note: 'Hỗ trợ tải 3 pha không cân bằng 100%, chuẩn bảo vệ IP65/IP66, chống sét lan truyền Type II và tiếp địa < 4Ω.',
  },
  {
    id: 'combo-5',
    index: 5,
    title: 'Dinh thự Siêu cấp',
    subtitle: 'SigenStor / BYD 20–30 kWh',
    capacity: '20–30 kWp 3 Pha · 20–30 kWh',
    quoteVnd: 425000000,
    monthlySavingsVnd: 12500000,
    roofArea: '110–150 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Flagship All-in-One & EV Charger',
    note: 'Hệ lưu trữ mô-đun SigenStor / BYD kết hợp sạc xe điện EV DC, bảo vệ PCCC tích hợp đa tầng và thẩm mỹ kiến trúc.',
  },
];

const BRAND_ORIGIN_BADGES: Record<string, string> = {
  panasonic: 'NHẬT BẢN',
  'victron energy': 'HÀ LAN',
  fimer: 'ITALIA',
};

const EUROPEAN_BRANDS = new Set(['victron energy', 'fimer']);

function brandOrigin(label: string): string | undefined {
  return BRAND_ORIGIN_BADGES[label.trim().toLowerCase()];
}

function groupBadge(label: string, english: boolean): { text: string; tone: 'amber' | 'emerald' | 'blue' } | undefined {
  const lower = label.toLowerCase();
  if (lower.includes('ban ngày') || lower.includes('không có lưu trữ')) {
    return { text: english ? '80% DAYTIME USAGE' : '80% DÙNG BAN NGÀY', tone: 'amber' };
  }
  if (lower.includes('pin lưu trữ')) {
    return { text: english ? '30% DAY · 70% NIGHT' : '30% BAN NGÀY · 70% BAN ĐÊM', tone: 'emerald' };
  }
  if (lower.includes('bám tải doanh nghiệp')) {
    return { text: english ? 'DAYTIME PEAK SHAVING' : 'TỰ DÙNG BAN NGÀY (CẮT CAO ĐIỂM)', tone: 'amber' };
  }
  if (lower.includes('c&i ess') || lower.includes('lưu trữ công nghiệp')) {
    return { text: english ? '24/7 BACKUP & PEAK SHAVING' : 'DỰ PHÒNG SỰ CỐ & MẤT ĐIỆN 24/7', tone: 'emerald' };
  }
  if (lower.includes('tự đầu tư')) {
    return { text: english ? '100 kWp – MULTI-MWp SCALE' : 'QUY MÔ 100 kWp – VÀI MWp', tone: 'amber' };
  }
  if (lower.includes('esco') || lower.includes('thuê mái')) {
    return { text: english ? 'ZERO CAPEX · SAVE 15–25%' : 'ĐẦU TƯ 0 ĐỒNG · TIẾT KIỆM 15–25%', tone: 'emerald' };
  }
  if (lower.includes('1 pha') || lower.includes('một pha')) {
    return { text: english ? 'SINGLE-PHASE SOLAR PUMP' : 'BƠM TƯỚI 1 PHA', tone: 'blue' };
  }
  if (lower.includes('3 pha') || lower.includes('ba pha')) {
    return { text: english ? 'THREE-PHASE HIGH FLOW' : 'BƠM TƯỚI 3 PHA CÔNG SUẤT LỚN', tone: 'amber' };
  }
  if (lower.includes('o&m') || lower.includes('bảo trì')) {
    return { text: english ? '24/7 SCADA & IEC O&M' : 'GIÁM SÁT 24/7 · CHUẨN IEC', tone: 'blue' };
  }
  if (lower.includes('vệ sinh')) {
    return { text: english ? 'ROBOT CLEANING & THERMAL SCAN' : 'VỆ SINH & ẢNH NHIỆT DRONE', tone: 'emerald' };
  }
  return undefined;
}

function tabIcon(item: NavigationItemTree) {
  const ref = item.targetRef ?? '';
  const lower = item.label.toLowerCase();
  if (ref.includes('ho-gia-dinh') || lower.includes('gia đình')) return Home;
  if (ref.includes('doanh-nghiep') || lower.includes('doanh nghiệp')) return Building2;
  if (ref.includes('nha-xuong') || lower.includes('nhà xưởng')) return Factory;
  if (lower.includes('bơm')) return Droplets;
  if (lower.includes('vận hành') || lower.includes('o&m')) return Wrench;
  if (lower.includes('vệ sinh')) return Sparkles;
  return Zap;
}

function EquipmentMark({ label, image }: { label: string; image?: string | null }) {
  const [failed, setFailed] = useState<string>();
  const initials = label.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase();
  return (
    <span className="solar-equipment-mark" aria-hidden="true">
      {image && image !== failed ? (
        <img
          src={image}
          alt=""
          width={110}
          height={38}
          loading="lazy"
          onError={() => setFailed(image)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function pricingLayout(item: NavigationItemTree): 'equipment' | 'installation' | 'solutions' | undefined {
  const route = navigationHref(item);
  if (route === '/gia-thiet-bi') return 'equipment';
  if (route === '/gia-lap-tron-goi') return 'installation';
  if (route === '/giai-phap') return 'solutions';
}

type Layout = NonNullable<ReturnType<typeof pricingLayout>>;

function entryHref(row: NavigationItemTree, layout: Layout) {
  const href = navigationHref(row);
  if (layout !== 'installation' || href !== '/lien-he#tu-van') return href;
  return '/gia-lap-tron-goi?' + new URLSearchParams({ phuongAn: row.id }).toString() + '#cau-hinh';
}

export function InstallationBrands({
  equipment,
  english,
  onNavigate,
}: {
  equipment?: NavigationItemTree;
  english: boolean;
  onNavigate?: () => void;
}) {
  const categories = (equipment?.children ?? [])
    .filter(cat => {
      const slug = cat.targetRef ?? '';
      return (
        slug.includes('tam-pin') ||
        slug.includes('bien-tan') ||
        slug.includes('pin-luu-tru') ||
        slug.includes('bess')
      );
    })
    .slice(0, 3)
    .flatMap(category => {
      const brands = (category.children ?? []).flatMap(brand => {
        const href = equipmentLink(brand);
        const logo = resolveBrandLogo(
          brand.label,
          brand.imageUrl !== category.imageUrl ? brand.imageUrl : undefined
        );
        if (!logo || !href || href === equipmentLink(category)) return [];
        if (!(isEquipmentDirectoryEntry(brand) || brand.children?.length)) return [];
        const meta = findVerifiedBrand(brand.label);
        return [{ brand, href, logo, origin: meta?.origin || brandOrigin(brand.label), european: meta?.european || EUROPEAN_BRANDS.has(brand.label.trim().toLowerCase()) }];
      });
      return brands.length ? [{ category, brands }] : [];
    });

  if (!categories.length) return null;

  return (
    <section className="solar-installation-brands" aria-label={english ? 'Equipment manufacturers' : 'Khung thương hiệu thiết bị chính hãng'}>
      <div className="solar-brand-matrix-columns">
        {categories.map(({ category, brands }) => {
          const standard = brands.filter(item => !item.european);
          const european = brands.filter(item => item.european);

          return (
            <section key={category.id} className="solar-brand-matrix-col">
              <h4>{category.label}</h4>
              <ul className="solar-brand-matrix-grid">
                {standard.slice(0, 6).map(({ brand, href, logo, origin }) => (
                  <li key={brand.id}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      className={origin ? 'has-origin' : undefined}
                      title={brand.label}
                    >
                      <span className="solar-brand-matrix-logo">
                        <img src={logo} alt={brand.label} width={116} height={38} loading="lazy" />
                      </span>
                      {origin && <span className="solar-brand-origin-ribbon">{origin.toLocaleUpperCase()}</span>}
                    </Link>
                  </li>
                ))}
              </ul>

              {european.length > 0 && (
                <div className="solar-brand-europe-group">
                  <h5>{english ? 'EUROPEAN BRANDS' : 'THƯƠNG HIỆU CHÂU ÂU'}</h5>
                  <ul className="solar-brand-matrix-grid">
                    {european.map(({ brand, href, logo, origin }) => (
                      <li key={brand.id}>
                        <Link href={href} onClick={onNavigate} className="has-origin" title={brand.label}>
                          <span className="solar-brand-matrix-logo">
                            <img src={logo} alt={brand.label} width={116} height={38} loading="lazy" />
                          </span>
                          <span className="solar-brand-origin-ribbon">{(origin || brand.label).toLocaleUpperCase()}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}

function EquipmentDirectory({
  items,
  english,
  onNavigate,
}: {
  items: NavigationItemTree[];
  english: boolean;
  onNavigate?: () => void;
}) {
  const verifiedItems = items.flatMap(brand => {
    const logo = resolveBrandLogo(brand.label, brand.imageUrl);
    return logo ? [{ brand, logo }] : [];
  });
  if (!verifiedItems.length) return null;
  return (
    <section className="solar-reference-directory">
      <div className="solar-reference-heading">
        <h4>{english ? 'Brands and equipment series' : 'Thương hiệu và dòng thiết bị'}</h4>
      </div>
      <ul className="solar-reference-grid">
        {verifiedItems.map(({ brand, logo }) => (
          <li key={brand.id}>
            <Link className="solar-reference-brand" href={navigationHref(brand)} onClick={onNavigate}>
              <EquipmentMark label={brand.label} image={logo} />
              <span>
                <strong>{brand.label}</strong>
                {brand.description && <small>{brand.description}</small>}
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            {!!brand.children?.length && (
              <ul>
                {brand.children.filter(equipmentLink).map(series => (
                  <li key={series.id}>
                    <Link className="solar-reference-series" href={navigationHref(series)} onClick={onNavigate}>
                      {series.imageUrl && <img src={series.imageUrl} width={76} height={62} loading="lazy" alt="" />}
                      <span>
                        {series.label}
                        {series.description && <small>{series.description}</small>}
                      </span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function TurnkeyContactFooter({
  group,
  english,
  onNavigate,
}: {
  group: NavigationItemTree;
  english: boolean;
  onNavigate?: () => void;
}) {
  const { activeHotline, activeZalo, activeBranch } = useBranch();
  const hotlineText = activeHotline?.formatted || activeHotline?.target || '1900 888 666';
  const hotlineHref = activeHotline ? channelUrl(activeHotline) : 'tel:1900888666';
  const zaloHref = activeZalo ? channelUrl(activeZalo) : '/lien-he#tu-van';

  return (
    <div className="solar-turnkey-navy-footer">
      <div className="solar-turnkey-navy-brand">
        <Image src="/images/logo-footer.png" alt="BM SOLAR" width={120} height={36} className="h-8 w-auto object-contain" />
        {activeBranch && <span className="solar-turnkey-navy-branch">{activeBranch.provinceName || activeBranch.name}</span>}
      </div>

      <div className="solar-turnkey-navy-actions">
        <a href={hotlineHref} className="solar-turnkey-navy-hotline">
          <Phone size={16} aria-hidden="true" />
          <span>
            <small>{english ? 'Consultation hotline' : 'Hotline tư vấn'}</small>
            <strong>{hotlineText}</strong>
          </span>
        </a>

        <div className="solar-turnkey-navy-social">
          <span>{english ? 'Connect' : 'Kết nối'}</span>
          <a href={zaloHref} target={activeZalo ? '_blank' : undefined} rel={activeZalo ? 'noopener noreferrer' : undefined} onClick={onNavigate}>
            <MessageCircle size={15} aria-hidden="true" />
            Zalo
          </a>
          <Link href={navigationHref(group)} onClick={onNavigate} className="solar-turnkey-navy-compare">
            {english ? 'Compare all plans' : 'Bảng giá chi tiết'}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function smoothScrollToEstimate() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.setTimeout(() => {
    const target = document.getElementById('cau-hinh');
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.classList.remove('is-estimate-pulse');
    void target.offsetWidth;
    target.classList.add('is-estimate-pulse');
  }, 60);
}

function PricingGroupContent({
  item,
  layout,
  english,
  selectedOptionId,
  onNavigate,
}: {
  item: NavigationItemTree;
  layout: Layout;
  english: boolean;
  selectedOptionId?: string;
  onNavigate?: () => void;
}) {
  const children = (item.children ?? []).filter(child => layout !== 'equipment' || equipmentLink(child));
  const references = layout === 'equipment' ? children.filter(isEquipmentDirectoryEntry) : [];
  const localItems = layout === 'equipment' ? children.filter(child => !isEquipmentDirectoryEntry(child)) : children;
  const groups = localItems.filter(child => child.children?.length);
  const links = localItems.filter(child => !child.children?.length);

  return (
    <div className={`solar-catalog-content solar-catalog-${layout}`}>
      {layout !== 'installation' && (
        <div className="solar-catalog-intro">
          {item.imageUrl && (
            <img className="solar-catalog-category-image" src={item.imageUrl} width={112} height={76} loading="lazy" alt="" />
          )}
          <div>
            <h3>{item.label}</h3>
            {item.description && <p>{item.description}</p>}
          </div>
          <Link href={navigationHref(item)} onClick={onNavigate}>
            {english ? 'View all' : 'Xem tất cả'}
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      )}

      {!!groups.length && (
        <div className="solar-catalog-groups">
          {groups.map(group => {
            const badge = layout === 'installation' ? groupBadge(group.label, english) : undefined;
            const rows = (group.children ?? []).filter(row => layout !== 'equipment' || equipmentLink(row));
            const isPumpOrService =
              layout === 'installation' &&
              (group.label.toLowerCase().includes('bơm') ||
                group.label.toLowerCase().includes('o&m') ||
                group.label.toLowerCase().includes('vệ sinh'));

            return (
              <section key={group.id} className="solar-catalog-group">
                {layout === 'installation' ? (
                  <div className="solar-turnkey-group-head">
                    {badge && <span className={`solar-turnkey-badge solar-turnkey-badge-${badge.tone}`}>{badge.text}</span>}
                    <h4>{group.label}</h4>
                    <span className="solar-turnkey-rule" aria-hidden="true" />
                  </div>
                ) : (
                  <div className="solar-catalog-group-heading">
                    {group.imageUrl && group.imageUrl !== item.imageUrl && (
                      <img src={group.imageUrl} width={88} height={40} loading="lazy" alt="" />
                    )}
                    <div>
                      <h4>{group.label}</h4>
                      {group.description && <p>{group.description}</p>}
                      {layout === 'equipment' && (
                        <p>
                          {group.children?.length} {english ? 'listed products' : 'sản phẩm giới thiệu'}
                        </p>
                      )}
                    </div>
                    {layout === 'equipment' && (
                      <Link
                        href={navigationHref(group)}
                        onClick={onNavigate}
                        aria-label={(english ? 'Browse ' : 'Xem danh mục ') + group.label}
                      >
                        <ArrowUpRight size={19} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                )}

                <ul
                  className={
                    layout === 'installation'
                      ? `solar-turnkey-pills${isPumpOrService ? ' solar-turnkey-pills-wide' : ''}`
                      : 'solar-catalog-entries'
                  }
                >
                  {rows.map((row, idx) => {
                    const isActive = selectedOptionId === row.id;
                    const rowHref = entryHref(row, layout);
                    const jumpsToEstimate = layout === 'installation' && rowHref.includes('#cau-hinh');
                    return (
                      <li key={row.id} style={{ animationDelay: `${Math.min(idx, 7) * 35}ms` }}>
                        <Link
                          href={rowHref}
                          scroll={jumpsToEstimate && !onNavigate ? false : undefined}
                          onClick={() => {
                            onNavigate?.();
                            if (jumpsToEstimate && !onNavigate) smoothScrollToEstimate();
                          }}
                          aria-current={isActive ? 'true' : undefined}
                          className={isActive ? 'is-selected' : undefined}
                        >
                          {layout === 'equipment' && row.imageUrl && (
                            <img src={row.imageUrl} width={120} height={100} loading="lazy" alt="" />
                          )}
                          <strong>{row.label}</strong>
                          {layout === 'installation' && row.priceText && <small>{row.priceText}</small>}
                          {layout !== 'installation' && (row.description || row.priceText) && (
                            <span>
                              {row.description && <small>{row.description}</small>}
                              {row.priceText && <b>{row.priceText}</b>}
                            </span>
                          )}
                          {layout !== 'installation' && <ArrowUpRight size={16} aria-hidden="true" />}
                        </Link>
                      </li>
                    );
                  })}

                  {layout === 'installation' && (
                    <li className="solar-turnkey-pill-cta">
                      <Link
                        href={`/gia-lap-tron-goi/${serviceSlugForTab(item.label, item.targetRef)}`}
                        onClick={onNavigate}
                      >
                        <strong>{isPumpOrService ? (english ? 'View & consult' : 'Xem & Tư vấn') : english ? 'View all' : 'Xem tất cả'}</strong>
                      </Link>
                    </li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {!!links.length && layout !== 'installation' && (
        <ul className="solar-catalog-shortcuts">
          {links.map(link => (
            <li key={link.id}>
              <Link href={navigationHref(link)} onClick={onNavigate}>
                {link.imageUrl && <img src={link.imageUrl} width={56} height={44} loading="lazy" alt="" />}
                <span>
                  <strong>{link.label}</strong>
                  {link.description && <small>{link.description}</small>}
                </span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <EquipmentDirectory items={references} english={english} onNavigate={onNavigate} />
    </div>
  );
}

export function PricingCatalog({
  group,
  english,
  onNavigate,
  showAll = false,
  initialTab,
  selectedOptionId,
  selectedComboId,
  equipment,
}: {
  group: NavigationItemTree;
  english: boolean;
  onNavigate?: () => void;
  showAll?: boolean;
  initialTab?: string;
  selectedOptionId?: string;
  selectedComboId?: string;
  equipment?: NavigationItemTree;
}) {
  const [active, setActive] = useState<string | null>(initialTab ?? (showAll ? null : ''));
  const selectionRef = useRef<HTMLDivElement>(null);
  const tabs = group.children ?? [];
  const selected = tabs.find(tab => tab.id === active) ?? tabs[0];
  const layout = pricingLayout(group);
  if (!selected || !layout) return null;

  const isInstallation = layout === 'installation';

  const handleSelectTab = (tabId: string | null) => {
    setActive(tabId);
    if (!onNavigate && selectionRef.current) {
      const rect = selectionRef.current.getBoundingClientRect();
      if (rect.top < 72 || rect.top > window.innerHeight * 0.65) {
        selectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  return (
    <div className={`solar-catalog solar-catalog-layout-${layout}`}>
      <div className="solar-catalog-sidebar-wrap">
        {isInstallation && (
          <div className="solar-catalog-sidebar-title">
            {english ? 'SERVICE PRICING' : 'BẢNG GIÁ DỊCH VỤ'}
          </div>
        )}
        <div className="solar-catalog-tabs" role="group" aria-label={group.label}>
          {showAll && (
            <button type="button" aria-pressed={active === null} onClick={() => handleSelectTab(null)}>
              {english ? 'Show all' : 'Tất cả'}
            </button>
          )}
          {tabs.map(tab => {
            const Icon = tabIcon(tab);
            const isPressed = active !== null && selected.id === tab.id;
            return (
              <button key={tab.id} type="button" aria-pressed={isPressed} onClick={() => handleSelectTab(tab.id)}>
                {isInstallation ? (
                  <>
                    <span className="solar-tab-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className="solar-tab-label">{tab.label}</span>
                    <ChevronRight size={16} className="solar-tab-chevron" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    {tab.imageUrl && <img src={tab.imageUrl} width={120} height={64} loading="lazy" alt="" />}
                    <span>{tab.label}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={selectionRef} className="solar-catalog-selection">
        <div key={active ?? 'all'} className="solar-catalog-panel-animate">
          {(active === null ? tabs : [selected]).map(tab => (
            <PricingGroupContent
              key={tab.id}
              item={tab}
              layout={layout}
              english={english}
              selectedOptionId={selectedOptionId}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </div>

      {isInstallation && (
        <div className="solar-combo-strip" aria-label={english ? '5 Turnkey Combos' : '5 Combo Trọn Gói'}>
          <div className="solar-combo-strip-label">
            <span className="solar-combo-strip-icon" aria-hidden="true">
              <Zap size={16} />
            </span>
            <div>
              <strong>5 COMBO</strong>
              <span>{english ? 'Turnkey' : 'Trọn Gói'}</span>
            </div>
          </div>
          <ul className="solar-combo-strip-list">
            {TURNKEY_COMBOS.map(combo => {
              const isSelected = selectedComboId === combo.id;
              return (
                <li key={combo.id}>
                  <Link
                    href={`/gia-lap-tron-goi?combo=${combo.id}#cau-hinh`}
                    scroll={!onNavigate ? false : undefined}
                    onClick={() => {
                      onNavigate?.();
                      if (!onNavigate) smoothScrollToEstimate();
                    }}
                    className={isSelected ? 'is-selected' : undefined}
                    aria-current={isSelected ? 'true' : undefined}
                  >
                    <span className="solar-combo-index">{combo.index}</span>
                    <span className="solar-combo-copy">
                      <strong>{combo.title}</strong>
                      <small>{combo.subtitle}</small>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {isInstallation && <InstallationBrands equipment={equipment} english={english} onNavigate={onNavigate} />}

      {isInstallation && <TurnkeyContactFooter group={group} english={english} onNavigate={onNavigate} />}
    </div>
  );
}
