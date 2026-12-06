import { MetadataRoute } from 'next';
import {
  getProducts,
  getArticles,
  getProjects,
  getSolutions,
  getPageBySlug,
  getSiteShell,
} from '@/lib/api/client';
import { TURNKEY_SERVICE_PAGES } from '@/lib/data/turnkey-services';
import { equipmentCategories, equipmentLink, isEquipmentDirectoryEntry } from '@/lib/utils/equipment-directory';
import { NavigationItemTree, PaginatedResponse } from '@/types/bmsolar-api';

export const dynamic = 'force-dynamic';

function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/$/, '');
  }
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  return 'https://bmsolar.vn';
}

const SITE_URL = getSiteUrl();

function parseValidDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

async function listForSitemap<T extends { slug: string }>(
  load: (params: { page: number; pageSize: number }) => Promise<PaginatedResponse<T>>
) {
  const records = new Map<string, T>();
  for (let page = 1; page <= 1000; page++) {
    const result = await load({ page, pageSize: 50 });
    for (const row of result.data) records.set(row.slug, row);
    if (page >= result.meta.totalPages || !result.data.length) break;
  }
  return [...records.values()];
}

function collectEquipmentPaths(items: NavigationItemTree[], out: Set<string>) {
  for (const item of items) {
    const href = equipmentLink(item);
    if (href && isEquipmentDirectoryEntry(item)) {
      out.add(href);
    }
    if (item.children?.length) {
      collectEquipmentPaths(item.children, out);
    }
  }
}

function withBilingualAlternates(url: string, isHome = false) {
  const enUrl = isHome ? `${SITE_URL}/en` : `${url}?lang=en`;
  return {
    alternates: {
      languages: {
        'vi-VN': url,
        'en-US': enUrl,
      },
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Core public static routes (VI + EN)
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}`, changeFrequency: 'daily', priority: 1.0, ...withBilingualAlternates(`${SITE_URL}`, true) },
    { url: `${SITE_URL}/en`, changeFrequency: 'daily', priority: 0.9, ...withBilingualAlternates(`${SITE_URL}`, true) },
    { url: `${SITE_URL}/gioi-thieu`, changeFrequency: 'monthly', priority: 0.8, ...withBilingualAlternates(`${SITE_URL}/gioi-thieu`) },
    { url: `${SITE_URL}/giai-phap`, changeFrequency: 'weekly', priority: 0.9, ...withBilingualAlternates(`${SITE_URL}/giai-phap`) },
    { url: `${SITE_URL}/gia-lap-tron-goi`, changeFrequency: 'weekly', priority: 0.9, ...withBilingualAlternates(`${SITE_URL}/gia-lap-tron-goi`) },
    { url: `${SITE_URL}/gia-thiet-bi`, changeFrequency: 'weekly', priority: 0.8, ...withBilingualAlternates(`${SITE_URL}/gia-thiet-bi`) },
    { url: `${SITE_URL}/san-pham`, changeFrequency: 'daily', priority: 0.9, ...withBilingualAlternates(`${SITE_URL}/san-pham`) },
    { url: `${SITE_URL}/dia-diem`, changeFrequency: 'weekly', priority: 0.8, ...withBilingualAlternates(`${SITE_URL}/dia-diem`) },
    { url: `${SITE_URL}/du-an`, changeFrequency: 'weekly', priority: 0.8, ...withBilingualAlternates(`${SITE_URL}/du-an`) },
    { url: `${SITE_URL}/tin-tuc`, changeFrequency: 'daily', priority: 0.8, ...withBilingualAlternates(`${SITE_URL}/tin-tuc`) },
    { url: `${SITE_URL}/lien-he`, changeFrequency: 'monthly', priority: 0.7, ...withBilingualAlternates(`${SITE_URL}/lien-he`) },
  ];

  const [productsList, articlesList, projectsList, solutions, siteShell] = await Promise.all([
    listForSitemap(getProducts).catch(() => []),
    listForSitemap(getArticles).catch(() => []),
    listForSitemap(getProjects).catch(() => []),
    getSolutions('vi-VN', true).catch(() => []),
    getSiteShell('vi-VN').catch(() => null),
  ]);

  const equipmentPaths = new Set<string>();
  if (siteShell?.navigation) {
    collectEquipmentPaths(equipmentCategories(siteShell.navigation), equipmentPaths);
  }
  const equipmentDirectoryRoutes: MetadataRoute.Sitemap = [...equipmentPaths].map((href) => {
    const url = `${SITE_URL}${href}`;
    return {
      url,
      changeFrequency: 'weekly',
      priority: 0.75,
      ...withBilingualAlternates(url),
    };
  });

  const productRoutes: MetadataRoute.Sitemap = productsList.map((p) => {
    const url = `${SITE_URL}/san-pham/${p.slug}`;
    return {
      url,
      changeFrequency: 'weekly',
      priority: 0.8,
      ...withBilingualAlternates(url),
    };
  });

  const articleRoutes: MetadataRoute.Sitemap = articlesList.map((a) => {
    const lastModified = parseValidDate(a.publishedAt);
    const url = `${SITE_URL}/tin-tuc/${a.slug}`;
    return {
      url,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: 'weekly',
      priority: 0.7,
      ...withBilingualAlternates(url),
    };
  });

  const projectRoutes: MetadataRoute.Sitemap = projectsList.map((p) => {
    const lastModified = parseValidDate(p.completedAt);
    const url = `${SITE_URL}/du-an/${p.slug}`;
    return {
      url,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: 'monthly',
      priority: 0.7,
      ...withBilingualAlternates(url),
    };
  });

  const solutionRoutes: MetadataRoute.Sitemap = solutions.map((solution) => {
    const url = `${SITE_URL}/giai-phap/${solution.slug}`;
    return {
      url,
      changeFrequency: 'monthly',
      priority: 0.8,
      ...withBilingualAlternates(url),
    };
  });

  const pricingRoutes = await Promise.all(
    ['gia-lap-tron-goi', 'gia-thiet-bi'].map(async (key) => {
      try {
        const page = await getPageBySlug(key);
        const lastModified = parseValidDate(page.publishedAt);
        const url = `${SITE_URL}/${key}`;
        return [
          {
            url,
            ...(lastModified ? { lastModified } : {}),
            changeFrequency: 'weekly' as const,
            priority: 0.9,
            ...withBilingualAlternates(url),
          },
        ];
      } catch {
        return [];
      }
    })
  );

  const turnkeyServiceRoutes: MetadataRoute.Sitemap = TURNKEY_SERVICE_PAGES.map((service) => {
    const url = `${SITE_URL}/gia-lap-tron-goi/${service.slug}`;
    return {
      url,
      changeFrequency: 'monthly',
      priority: 0.8,
      ...withBilingualAlternates(url),
    };
  });

  const branchAboutRoutes: MetadataRoute.Sitemap = (siteShell?.utilityBar?.branches ?? [])
    .filter((branch) => branch.isActive && branch.slug)
    .map((branch) => {
      const url = `${SITE_URL}/gioi-thieu/${branch.slug}`;
      return {
        url,
        changeFrequency: 'monthly',
        priority: 0.8,
        ...withBilingualAlternates(url),
      };
    });

  // Deduplicate by URL, preferring richer entries (with lastModified) when present
  const byUrl = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of [
    ...staticRoutes,
    ...branchAboutRoutes,
    ...pricingRoutes.flat(),
    ...turnkeyServiceRoutes,
    ...equipmentDirectoryRoutes,
    ...solutionRoutes,
    ...productRoutes,
    ...projectRoutes,
    ...articleRoutes,
  ]) {
    const existing = byUrl.get(entry.url);
    if (!existing || (!existing.lastModified && entry.lastModified)) {
      byUrl.set(entry.url, entry);
    }
  }

  return [...byUrl.values()];
}
