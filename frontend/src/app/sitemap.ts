import { MetadataRoute } from 'next';
import {
  getProducts,
  getArticles,
  getProjects,
  getSolutions,
  getPageBySlug,
} from '@/lib/api/client';
import { TURNKEY_SERVICE_PAGES } from '@/lib/data/turnkey-services';
import { PaginatedResponse } from '@/types/bmsolar-api';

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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Core public static routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/gioi-thieu`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/giai-phap`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/gia-lap-tron-goi`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/gia-thiet-bi`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/san-pham`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/dia-diem`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/du-an`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/tin-tuc`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/lien-he`, changeFrequency: 'monthly', priority: 0.7 },
  ];

  const [productsList, articlesList, projectsList, solutions] = await Promise.all([
    listForSitemap(getProducts).catch(() => []),
    listForSitemap(getArticles).catch(() => []),
    listForSitemap(getProjects).catch(() => []),
    getSolutions('vi-VN', true).catch(() => []),
  ]);

  const productRoutes: MetadataRoute.Sitemap = productsList.map((p) => ({
    url: `${SITE_URL}/san-pham/${p.slug}`,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const articleRoutes: MetadataRoute.Sitemap = articlesList.map((a) => {
    const lastModified = parseValidDate(a.publishedAt);
    return {
      url: `${SITE_URL}/tin-tuc/${a.slug}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: 'weekly',
      priority: 0.7,
    };
  });

  const projectRoutes: MetadataRoute.Sitemap = projectsList.map((p) => {
    const lastModified = parseValidDate(p.completedAt);
    return {
      url: `${SITE_URL}/du-an/${p.slug}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: 'monthly',
      priority: 0.7,
    };
  });

  const solutionRoutes: MetadataRoute.Sitemap = solutions.map((solution) => ({
    url: `${SITE_URL}/giai-phap/${solution.slug}`,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const pricingRoutes = await Promise.all(
    ['gia-lap-tron-goi', 'gia-thiet-bi'].map(async (key) => {
      try {
        const page = await getPageBySlug(key);
        const lastModified = parseValidDate(page.publishedAt);
        return [
          {
            url: `${SITE_URL}/${key}`,
            ...(lastModified ? { lastModified } : {}),
            changeFrequency: 'weekly' as const,
            priority: 0.9,
          },
        ];
      } catch {
        return [];
      }
    })
  );

  const turnkeyServiceRoutes: MetadataRoute.Sitemap = TURNKEY_SERVICE_PAGES.map((service) => ({
    url: `${SITE_URL}/gia-lap-tron-goi/${service.slug}`,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  // Deduplicate by URL, preferring richer entries (with lastModified) when present
  const byUrl = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of [
    ...staticRoutes,
    ...pricingRoutes.flat(),
    ...turnkeyServiceRoutes,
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
