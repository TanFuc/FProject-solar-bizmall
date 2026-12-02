import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { getSiteShell } from '@/lib/api/client';
import { localizeSiteShell } from '@/lib/i18n/site-shell';
import { resolveInternalRoute } from '@/lib/utils/routes';
import type { ContentLocale } from '@/types/bmsolar-api';

export async function CmsNavigationFeatures({ locale, routes }: { locale: ContentLocale; routes: string[] }) {
  const shell = await getSiteShell(locale);
  const navigation = locale === 'en-US' ? localizeSiteShell(shell).navigation : shell.navigation;
  const links = routes.flatMap(route => navigation.find(item => resolveInternalRoute(item.targetRef) === route) ?? []);
  if (!links.length) return null;
  return <div className="solar-container solar-discovery">
    {links.map(item => <Link key={item.id} href={resolveInternalRoute(item.targetRef)}>
      {item.imageUrl && <img src={item.imageUrl} loading="lazy" alt="" />}
      <div><h2>{item.label}</h2>{item.description && <p>{item.description}</p>}</div>
      <ArrowUpRight size={24} aria-hidden="true" />
    </Link>)}
  </div>;
}
