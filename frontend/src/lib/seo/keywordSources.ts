import {
  getArticleBySlug, getArticles, getAudiences, getBrands, getPageBySlug,
  getProductBySlug, getProductCategories, getProducts, getProjectBySlug,
  getProjects, getSolutionBySlug, getSolutions,
} from '@/lib/api/client';
import type { ContentLocale } from '@/types/bmsolar-api';

export const sourceLabels = {
  product: 'Sản phẩm', project: 'Dự án', article: 'Bài viết', solution: 'Giải pháp',
  page: 'Trang CMS', category: 'Danh mục sản phẩm', brand: 'Thương hiệu', audience: 'Nhóm khách hàng',
} as const;

export type KeywordSource = keyof typeof sourceLabels;
type Option = { slug: string; title: string; context?: string };

export async function listKeywordSources(type: KeywordSource, locale: ContentLocale, page: number, cmsPages: Option[] = []) {
  const params = { page, pageSize: 30, locale };
  const paginated = async <T extends { slug: string }>(
    request: Promise<{ data: T[]; meta: { totalPages: number } }>, title: (item: T) => string,
  ) => {
    const { data, meta } = await request;
    return { options: data.map(item => ({ slug: item.slug, title: title(item) })), totalPages: meta.totalPages };
  };
  if (type === 'product') return paginated(getProducts(params), item => item.name);
  if (type === 'project') return paginated(getProjects(params), item => item.title);
  if (type === 'article') return paginated(getArticles(params), item => item.title);
  const options: Option[] = type === 'solution' ? await getSolutions(locale, true)
    : type === 'category' ? (await getProductCategories()).map(item => ({ slug: item.slug, title: item.name, context: item.description }))
    : type === 'brand' ? (await getBrands()).map(item => ({ slug: item.slug, title: item.name }))
    : type === 'audience' ? (await getAudiences()).map(item => ({ slug: item.code, title: item.label, context: item.description }))
    : cmsPages;
  return { options, totalPages: 1 };
}

export function contentText(value: unknown): string {
  if (typeof value === 'string') {
    if (/^\s*[[{]/.test(value)) {
      try { return contentText(JSON.parse(value)); } catch { /* plain text */ }
    }
    return /^https?:\/\//i.test(value) ? '' : value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  if (Array.isArray(value)) return value.map(contentText).filter(Boolean).join('\n');
  if (!value || typeof value !== 'object') return '';
  const ignored = /(?:^id$|id$|url$|^type$|^key$|^attrs$|^marks$|^target$|^visibility$|^iconToken$)/i;
  return Object.entries(value).filter(([key]) => !ignored.test(key)).map(([, child]) => contentText(child)).filter(Boolean).join('\n');
}

export async function readKeywordSource(type: KeywordSource, option: Option, locale: ContentLocale) {
  let topic = option.title;
  let content: unknown = option.context;
  let terms: (string | undefined)[] = [];
  const missing = () => new Error('Không tải được nội dung đã chọn.');
  switch (type) {
    case 'product': {
      const item = await getProductBySlug(option.slug, locale);
      if (!item) throw missing();
      topic = item.name;
      content = [item.summary, item.description, item.specificationJson];
      terms = [item.sku, item.category?.name, item.brand?.name || item.brandName];
      break;
    }
    case 'project': {
      const item = await getProjectBySlug(option.slug, locale);
      if (!item) throw missing();
      topic = item.title;
      content = [item.summary, item.bodyJson];
      terms = [item.projectType?.name, item.province?.name];
      break;
    }
    case 'article': {
      const item = await getArticleBySlug(option.slug, locale);
      if (!item) throw missing();
      topic = item.title;
      content = [item.excerpt, item.bodyJson];
      terms = [item.category];
      break;
    }
    case 'solution': {
      const item = await getSolutionBySlug(option.slug, locale);
      if (!item) throw missing();
      topic = item.title;
      content = [item.subtitle, item.overview, item.documentJson, item.benefits, item.equipmentList];
      break;
    }
    case 'page': {
      const item = await getPageBySlug(option.slug, locale);
      topic = item.title;
      content = [item.seo?.metaDescription, item.blocks.filter(block => block.enabled).map(block => block.data)];
      terms = item.seo?.keywords ?? [];
      break;
    }
  }
  return { topic: topic.slice(0, 120), context: contentText(content).slice(0, 2500), seeds: terms.filter(Boolean).join('\n').slice(0, 1000) };
}
