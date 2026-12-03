import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { getSiteShell } from '@/lib/api/client';
import { localizeSiteShell } from '@/lib/i18n/site-shell';
import { resolveInternalRoute } from '@/lib/utils/routes';
import type { ContentLocale } from '@/types/bmsolar-api';

function normalizeNavLabel(route: string, label: string, english: boolean): string {
  if (english) return label;
  if (route === '/san-pham' && (label === 'Nhóm sản phẩm' || label === 'Sản phẩm')) return 'Thiết bị';
  if (route === '/dia-diem' && label === 'Địa điểm') return 'Hệ thống';
  if (route === '/tin-tuc' && label === 'Tin tức') return 'Tin tức sự kiện';
  return label;
}

export async function CmsNavigationFeatures({ locale, routes }: { locale: ContentLocale; routes: string[] }) {
  const shell = await getSiteShell(locale);
  const english = locale === 'en-US';
  const navigation = english ? localizeSiteShell(shell).navigation : shell.navigation;
  const links = routes.flatMap(route => navigation.find(item => resolveInternalRoute(item.targetRef) === route) ?? []);
  if (!links.length) return null;
  return <div className="solar-container solar-discovery">
    {links.map(item => {
      const href = resolveInternalRoute(item.targetRef);
      const label = normalizeNavLabel(href, item.label, english);
      return <Link key={item.id} href={href}>
        {item.imageUrl && <img src={item.imageUrl} loading="lazy" alt="" />}
        <div><h2>{label}</h2>{item.description && <p>{item.description}</p>}</div>
        <ArrowUpRight size={24} aria-hidden="true" />
      </Link>;
    })}
  </div>;
}
