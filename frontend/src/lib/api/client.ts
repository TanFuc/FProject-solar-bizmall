import * as React from 'react';
import { articleFromApi, listFromApi, productFromApi, projectFromApi } from './public-adapters';

function perRequestCache<T extends (...args: any[]) => any>(fn: T): T {
  const reactCache =
    typeof window === 'undefined'
      ? (React as unknown as { cache?: <F extends (...a: any[]) => any>(f: F) => F }).cache
      : undefined;
  return typeof reactCache === 'function' ? reactCache(fn) : fn;
}
import { items, category, audience, object } from './blocks';
import {
  ApiResponse,
  PaginatedResponse,
  SiteShellData,
  CMSPageData,
  ContentLocale,
  ProductCard,
  ProductDetail,
  ProjectItem,
  ArticleItem,
  CreateLeadPayload,
  ProductCategoryItem,
  AudienceItem,
  DetailedSolution,
  ContactChannelItem,
  BranchItem,
} from '@/types/bmsolar-api';

export interface BrandSummary {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string;
}

const API_PATH = "/api/v1";
const backendOrigin = process.env.BMSOLAR_BACKEND_URL || "http://127.0.0.1:3001";
export const API_BASE_URL =
  typeof window === "undefined" ? new URL(API_PATH, backendOrigin).toString() : API_PATH;

// Bounded in-memory cache for truly shared stable public catalog metadata (TTL: 30 seconds)
// CMS pages and SiteShell rely strictly on in-flight de-duplication per render and are not cached here.
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}
const stableCache = new Map<string, CacheEntry<unknown>>();
let cacheGeneration=0;
const CACHE_TTL_MS = 30_000;

function getCached<T>(key: string): T | undefined {
  const entry = stableCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    stableCache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs = CACHE_TTL_MS, generation=cacheGeneration): void {
  if(generation!==cacheGeneration)return;
  if (stableCache.size > 200) {
    const oldestKey = stableCache.keys().next().value;
    if (oldestKey) stableCache.delete(oldestKey);
  }
  stableCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

/**
 * Invalidate in-memory cached responses and pending in-flight requests.
 * Route integration guidance: Call this when CMS publishes new products/categories
 * or updates site settings so clients immediately see fresh data.
 */
export function invalidatePublicCache(pattern?: string): void {
  cacheGeneration++;
  if (!pattern) {
    stableCache.clear();
    inFlightRequests.clear();
  } else {
    for (const key of stableCache.keys()) {
      if (key.includes(pattern)) {
        stableCache.delete(key);
      }
    }
    for (const key of inFlightRequests.keys()) {
      if (key.includes(pattern)) {
        inFlightRequests.delete(key);
      }
    }
  }
}

// In-flight request de-duplication: avoid dispatching duplicate GET requests concurrently
const inFlightRequests = new Map<string, Promise<Response>>();

async function publicFetch(url: string, options?: RequestInit): Promise<Response> {
  const isGet = !options?.method || options.method.toUpperCase() === 'GET';

  if (isGet && inFlightRequests.has(url)) {
    const pending = inFlightRequests.get(url)!;
    return pending.then((res) => res.clone());
  }

  const fetchPromise = (async () => {
    for (let attempt = 0; ; attempt++) {
      const { next, ...rest } = options || {};
      const response = await fetch(url, attempt ? { ...rest, cache: 'no-store' } : options);

      if (response.status !== 429 || attempt >= 2) {
        return response;
      }

      // Retry-After header with exponential backoff and randomized jitter to prevent retry storms
      const retryHeader = response.headers.get('Retry-After');
      const baseSeconds = retryHeader ? Math.min(3, Math.max(1, Number(retryHeader) || 1)) : 1;
      const backoffMs = baseSeconds * 1000 * Math.pow(1.5, attempt) + Math.random() * 200;
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  })();

  if (isGet) {
    inFlightRequests.set(url, fetchPromise);
    fetchPromise
      .catch(() => {})
      .finally(() => {
        if(inFlightRequests.get(url)===fetchPromise)inFlightRequests.delete(url);
      });
  }

  return fetchPromise;
}

async function safeFetch<T>(endpoint: string, options?: RequestInit, fallback?: T): Promise<T> {
  try {
    const url = `${API_BASE_URL}${endpoint}`;
    const res = await publicFetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      ...(options?.cache === 'no-store' ? {} : { next: { revalidate: process.env.NODE_ENV === 'development' ? 0 : 60 } }),
    });

    if (!res.ok) {
      if (fallback !== undefined) return fallback;
      throw new Error(`API error ${res.status}: ${res.statusText}`);
    }

    const json = (await res.json()) as ApiResponse<T>;
    return json.data;
  } catch (err) {
    if (fallback !== undefined) {
      return fallback;
    }
    throw err;
  }
}

export const getSiteShell = perRequestCache(async function getSiteShell(
  locale: ContentLocale = "vi-VN"
): Promise<SiteShellData> {
  return safeFetch<SiteShellData>(locale === "en-US" ? "/public/site-shell?locale=en-US" : "/public/site-shell", { cache: "no-store" });
});

export const getPageBySlug = perRequestCache(async function getPageBySlug(
  slug: string,
  locale: "vi-VN" | "en-US" = "vi-VN"
): Promise<CMSPageData> {
  return safeFetch<CMSPageData>("/public/pages/" + encodeURIComponent(slug) + "?locale=" + locale, { cache: "no-store" });
});

export async function getProducts(params?: {
  locale?: ContentLocale;
  page?: number;
  pageSize?: number;
  category?: string;
  brand?: string;
  audience?: string;
  sort?: string;
  search?: string;
  priceMin?: number;
  priceMax?: number;
}): Promise<PaginatedResponse<ProductCard>> {
  const query = new URLSearchParams();
  if (params?.locale === "en-US") query.set("locale", params.locale);
  if (params?.page) query.set('page', params.page.toString());
  if (params?.pageSize) query.set('pageSize', params.pageSize.toString());
  if (params?.category) query.set('category', params.category);
  if (params?.brand) query.set('brand', params.brand);
  if (params?.audience) query.set('audience', params.audience);
  if (params?.sort) query.set('sort', params.sort);
  if (params?.search) query.set('search',params.search);
  if (typeof params?.priceMin === 'number' && Number.isFinite(params.priceMin) && params.priceMin >= 0) {
    query.set('priceMin', Math.round(params.priceMin).toString());
  }
  if (typeof params?.priceMax === 'number' && Number.isFinite(params.priceMax) && params.priceMax > 0) {
    query.set('priceMax', Math.round(params.priceMax).toString());
  }

  const fallback: PaginatedResponse<ProductCard> = {
    data: [],
    meta: {
      page: params?.page || 1,
      pageSize: params?.pageSize || 12,
      total: 0,
      totalPages: 1,
    },
  };

  try {
    const res = await publicFetch(`${API_BASE_URL}/public/products?${query.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return fallback;
    return listFromApi(await res.json(), productFromApi);
  } catch {
    return fallback;
  }
}

const getAllProductsCached = perRequestCache(async function getAllProductsCached(
  locale: string,
  category: string,
  brand: string,
  audience: string,
  sort: string,
  search: string
): Promise<ProductCard[]> {
  const all: ProductCard[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await getProducts({
      locale: (locale || undefined) as ContentLocale | undefined,
      category: category || undefined,
      brand: brand || undefined,
      audience: audience || undefined,
      sort: sort || undefined,
      search: search || undefined,
      page,
      pageSize: 200,
    });
    all.push(...res.data);
    if (page >= res.meta.totalPages || res.data.length === 0) break;
  }
  return all;
});

export async function getAllProducts(params?: {
  locale?: ContentLocale;
  category?: string;
  brand?: string;
  audience?: string;
  sort?: string;
  search?: string;
}): Promise<ProductCard[]> {
  return getAllProductsCached(
    params?.locale || '',
    params?.category || '',
    params?.brand || '',
    params?.audience || '',
    params?.sort || '',
    params?.search || ''
  );
}

export async function getProductBySlug(slug: string, locale: ContentLocale = "vi-VN"): Promise<ProductDetail | null> {
  const fallback: ProductDetail | null = null;

  try {
    const res = await publicFetch(`${API_BASE_URL}/public/products/${encodeURIComponent(slug)}?locale=${locale}`, {
      cache: 'no-store',
    });
    if (!res.ok) return fallback;
    const json:unknown=await res.json();if(!object(json)||!object(json.data))return null;
    const raw=json.data;const card=productFromApi(raw);if(!card)return null;
    const gallery=Array.isArray(raw.gallery)?raw.gallery.filter((url):url is string=>typeof url==='string'):[];
    const specifications:Record<string,string>={};if(object(raw.specifications))for(const [key,value]of Object.entries(raw.specifications)){if(typeof value==='string'||typeof value==='number')specifications[key]=String(value);}
    return {...card,documentJson:typeof raw.documentJson==='string'?raw.documentJson:undefined,tabsJson:typeof raw.tabsJson==='string'?raw.tabsJson:undefined,description:typeof raw.description==='string'?raw.description:'',media:gallery.map((url,index)=>({id:url,mediaUrl:url,sortOrder:index})),audiences:[],specsParsed:specifications};
  } catch {
    return fallback;
  }
}

export async function getProjects(params?: {
  locale?: ContentLocale;
  page?: number;
  pageSize?: number;
  type?: string;
  province?: string;
  search?:string;
}): Promise<PaginatedResponse<ProjectItem>> {
  const query = new URLSearchParams();
  if (params?.locale === "en-US") query.set("locale", params.locale);
  if (params?.page) query.set('page', params.page.toString());
  if (params?.pageSize) query.set('pageSize', params.pageSize.toString());
  if (params?.type) query.set('projectType', params.type);
  if (params?.province) query.set('province', params.province);
  if (params?.search) query.set('search',params.search);

  const fallback: PaginatedResponse<ProjectItem> = {
    data: [],
    meta: {
      page: params?.page || 1,
      pageSize: params?.pageSize || 12,
      total: 0,
      totalPages: 1,
    },
  };

  try {
    const res = await publicFetch(`${API_BASE_URL}/public/projects?${query.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return fallback;
    return listFromApi(await res.json(), projectFromApi);
  } catch {
    return fallback;
  }
}

export async function getProjectBySlug(slug: string, locale: ContentLocale = "vi-VN"): Promise<ProjectItem | null> {
  const found = null;
  try {
    const res = await publicFetch(`${API_BASE_URL}/public/projects/${encodeURIComponent(slug)}?locale=${locale}`, {
      cache: 'no-store',
    });
    if (!res.ok) return found;
    const json:unknown=await res.json();if(!object(json)||!object(json.data))return null;
    const raw=json.data;const item=projectFromApi(raw);if(!item)return null;
    if(object(raw.projectType)&&typeof raw.projectType.name==='string'&&typeof raw.projectType.slug==='string')item.projectType={name:raw.projectType.name,slug:raw.projectType.slug};
    if(object(raw.province)&&typeof raw.province.name==='string'&&typeof raw.province.code==='string')item.province={name:raw.province.name,code:raw.province.code};
    return {...item,bodyJson:typeof raw.bodyJson==="string"?raw.bodyJson:undefined};
  } catch {
    return found;
  }
}

export async function getArticles(params?: {
  locale?: ContentLocale;
  page?: number;
  pageSize?: number;
  tag?: string;
}): Promise<PaginatedResponse<ArticleItem>> {
  const query = new URLSearchParams();
  if (params?.locale === "en-US") query.set("locale", params.locale);
  if (params?.page) query.set('page', params.page.toString());
  if (params?.pageSize) query.set('pageSize', params.pageSize.toString());
  if (params?.tag) query.set('tag', params.tag);

  const fallback: PaginatedResponse<ArticleItem> = {
    data: [],
    meta: {
      page: params?.page || 1,
      pageSize: params?.pageSize || 12,
      total: 0,
      totalPages: 1,
    },
  };

  try {
    const res = await publicFetch(`${API_BASE_URL}/public/articles?${query.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return fallback;
    return listFromApi(await res.json(), articleFromApi);
  } catch {
    return fallback;
  }
}

export async function getArticleBySlug(slug: string, locale: ContentLocale = "vi-VN"): Promise<ArticleItem | null> {
  const found = null;
  try {
    const res = await publicFetch(`${API_BASE_URL}/public/articles/${encodeURIComponent(slug)}?locale=${locale}`, {
      cache: 'no-store',
    });
    if (!res.ok) return found;
    const json:unknown=await res.json();if(!object(json)||!object(json.data))return null;
    const item=articleFromApi(json.data);return item?{...item,bodyJson:typeof json.data.bodyJson==='string'?json.data.bodyJson:undefined}:null;
  } catch {
    return found;
  }
}

export async function submitLeadRequest(payload: CreateLeadPayload): Promise<{ success: boolean; message: string }> {
  const idempotencyKey = `lead_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

  try {
    const res = await fetch(`${API_BASE_URL}/public/leads`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errJson = await res.json();
      return {
        success: false,
        message: errJson.error?.message || 'Không thể gửi yêu cầu tư vấn lúc này. Vui lòng gọi trực tiếp hotline.',
      };
    }

    const received:unknown=await res.json();
    if(!object(received)||!object(received.data)||typeof received.data.referenceCode!=='string'||!received.data.referenceCode){return {success:false,message:'Chưa nhận được xác nhận lưu yêu cầu. Vui lòng thử lại.'};}
    return {success:true,message:'Yêu cầu của bạn đã được ghi nhận.'};
  } catch {
    // A network failure must never be presented as a saved lead.
    return {
      success: false,
      message: 'Chưa gửi được yêu cầu. Vui lòng thử lại hoặc liên hệ trực tiếp.',
    };
  }
}

export const getSolutions = perRequestCache(async function getSolutions(
  locale: ContentLocale = "vi-VN",
  strict = false
): Promise<DetailedSolution[]> {
  try {
    const res = await publicFetch(`${API_BASE_URL}/public/solutions?locale=${locale}`, {
      next: { revalidate: process.env.NODE_ENV === 'development' ? 0 : 60 },
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.data && Array.isArray(json.data) && json.data.length > 0) {
        return json.data;
      }
    }
  } catch (err) {
    console.warn('Backend solutions unavailable, using fallback:', err);
  }
  if (strict || process.env.NODE_ENV === 'production') return [];
  const { fallbackSolutions } = await import('./mockData');
  return fallbackSolutions;
});

export const getSolutionBySlug = perRequestCache(async function getSolutionBySlug(
  slug: string,
  locale: ContentLocale = "vi-VN"
): Promise<DetailedSolution | null> {
  try {
    const res = await publicFetch(`${API_BASE_URL}/public/solutions/${encodeURIComponent(slug)}?locale=${locale}`, {
      cache: 'no-store',
    });
    if (res.status === 404) return null;
    if (res.ok) {
      const json = await res.json();
      if (json && json.data) {
        return json.data;
      }
    }
  } catch (err) {
    console.warn('Backend solution by slug unavailable, using fallback:', err);
  }
  if (process.env.NODE_ENV === 'production') return null;
  const { fallbackSolutions } = await import('./mockData');
  return (
    fallbackSolutions.find(
      (s) =>
        s.slug === slug ||
        (slug === 'household' && s.slug === 'ho-gia-dinh') ||
        (slug === 'business' && s.slug === 'doanh-nghiep') ||
        (slug === 'industrial' && s.slug === 'nha-xuong-cong-nghiep')
    ) || null
  );
});

export async function getPublicContactChannels(): Promise<ContactChannelItem[]> {
  try {
    const res = await publicFetch(`${API_BASE_URL}/public/contact-channels`, {
      next: { revalidate: process.env.NODE_ENV === 'development' ? 0 : 30 },
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.data && Array.isArray(json.data)) {
        return json.data;
      }
    }
  } catch (err) {
    console.warn('Backend contact channels unavailable:', err);
  }
  return [];
}

export async function fetchAdminContactChannels(token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/contact-channels`, { headers, cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to fetch contact channels: ${res.status}`);
  return res.json();
}

export async function createAdminContactChannel(data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/contact-channels`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to create contact channel: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function updateAdminContactChannel(id: string, data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/contact-channels/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to update contact channel: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function deleteAdminContactChannel(id: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/contact-channels/${id}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to delete contact channel: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function fetchAdminSolutions(token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/solutions`, { headers, cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to fetch solutions: ${res.status}`);
  return res.json();
}

export async function createAdminSolution(data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/solutions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to create solution: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function updateAdminSolution(id: string, data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/solutions/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to update solution: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function deleteAdminSolution(id: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/solutions/${id}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to delete solution: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

async function fetchAllAdminPaginated<T = any>(
  path: string,
  headers: Record<string, string>,
  label: string
): Promise<{ data: T[]; [key: string]: any }> {
  const all: T[] = [];
  let lastJson: Record<string, any> = { data: [] };
  for (let page = 1; page <= 25; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`${API_BASE_URL}${path}${sep}page=${page}&pageSize=200`, {
      headers,
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Failed to fetch ${label}: ${res.status}`);
    const json = (await res.json()) as { data?: T[]; meta?: { totalPages?: number; total?: number } };
    const rows = Array.isArray(json?.data) ? json.data : [];
    all.push(...rows);
    lastJson = json as Record<string, any>;
    const totalPages = typeof json?.meta?.totalPages === 'number' ? json.meta.totalPages : 1;
    if (page >= totalPages || rows.length === 0) break;
  }
  return { ...lastJson, data: all };
}

// ---------------- Products Admin API ----------------
export async function fetchAdminProducts(token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetchAllAdminPaginated('/admin/products', headers, 'products');
}

export async function createAdminProduct(data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const normalizePriceField = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null;
  const normalizeUrlField = (v: unknown) =>
    typeof v === 'string' && v.trim() ? v.trim() : null;
  const payload = {
    ...data,
    categoryId: data.categoryId || data.category?.id || '01M6RVG7W2G5C8TNNWWAEKY0BV',
    brandId: data.brandId || data.brand?.id || (Array.isArray(data.brandIds) ? data.brandIds[0] : undefined),
    brandIds: Array.isArray(data.brandIds)
      ? data.brandIds
      : data.brandId || data.brand?.id
        ? [data.brandId || data.brand?.id]
        : [],
    priceMin: normalizePriceField(data.priceMin),
    priceMax: normalizePriceField(data.priceMax),
    originalPrice: normalizePriceField(data.originalPrice),
    salePrice: normalizePriceField(data.salePrice),
    consultUrl: normalizeUrlField(data.consultUrl),
    summary: data.summary || data.description || '',
    description: data.description || data.summary || '',
  };
  const res = await fetch(`${API_BASE_URL}/admin/products`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(errBody?.error?.message || `Failed to create product: ${res.status}`);
  }
  invalidatePublicCache();
  return res.json();
}

export async function updateAdminProduct(id: string, data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const normalizePriceField = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null;
  const normalizeUrlField = (v: unknown) =>
    typeof v === 'string' && v.trim() ? v.trim() : null;
  const payload = {
    ...data,
    categoryId: data.categoryId || data.category?.id || '01M6RVG7W2G5C8TNNWWAEKY0BV',
    brandId: data.brandId || data.brand?.id || (Array.isArray(data.brandIds) ? data.brandIds[0] : undefined),
    brandIds: Array.isArray(data.brandIds)
      ? data.brandIds
      : data.brandId || data.brand?.id
        ? [data.brandId || data.brand?.id]
        : [],
    priceMin: normalizePriceField(data.priceMin),
    priceMax: normalizePriceField(data.priceMax),
    originalPrice: normalizePriceField(data.originalPrice),
    salePrice: normalizePriceField(data.salePrice),
    consultUrl: normalizeUrlField(data.consultUrl),
    summary: data.summary || data.description || '',
    description: data.description || data.summary || '',
  };
  const res = await fetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(errBody?.error?.message || `Failed to update product: ${res.status}`);
  }
  invalidatePublicCache();
  return res.json();
}

export async function deleteAdminProduct(id: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to delete product: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function togglePublishAdminProduct(id: string, publish: boolean, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const action = publish ? 'publish' : 'unpublish';
  const res = await fetch(`${API_BASE_URL}/admin/products/${id}/${action}`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to ${action} product: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

// ---------------- Projects Admin API ----------------
export async function fetchAdminProjects(token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetchAllAdminPaginated('/admin/projects', headers, 'projects');
}

export async function createAdminProject(data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const externalUrl =
    typeof data.externalUrl === 'string' && data.externalUrl.trim() ? data.externalUrl.trim() : null;
  const payload = {
    ...data,
    projectTypeId: data.projectTypeId || data.projectType?.id || '01M6RVG7Y1QMXE5M0V1T14Y1PQ',
    provinceId: data.provinceId || data.province?.id || '01M6RVG7XNEKEJDN02EKKC8255',
    summary: data.summary || data.title || '',
    externalUrl,
    bodyJson: externalUrl ? null : data.bodyJson,
  };
  const res = await fetch(`${API_BASE_URL}/admin/projects`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to create project: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function updateAdminProject(id: string, data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const externalUrl =
    typeof data.externalUrl === 'string' && data.externalUrl.trim() ? data.externalUrl.trim() : null;
  const payload = {
    ...data,
    projectTypeId: data.projectTypeId || data.projectType?.id || '01M6RVG7Y1QMXE5M0V1T14Y1PQ',
    provinceId: data.provinceId || data.province?.id || '01M6RVG7XNEKEJDN02EKKC8255',
    summary: data.summary || data.title || '',
    externalUrl,
    bodyJson: externalUrl ? null : data.bodyJson,
  };
  const res = await fetch(`${API_BASE_URL}/admin/projects/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to update project: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function deleteAdminProject(id: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/projects/${id}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to delete project: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function togglePublishAdminProject(id: string, publish: boolean, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const action = publish ? 'publish' : 'unpublish';
  const res = await fetch(`${API_BASE_URL}/admin/projects/${id}/${action}`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to ${action} project: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

// ---------------- Articles Admin API ----------------
export async function fetchAdminArticles(token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetchAllAdminPaginated('/admin/articles', headers, 'articles');
}

export async function createAdminArticle(data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const payload = {
    ...data,
    excerpt: data.excerpt || data.title || '',
    bodyJson: data.bodyJson || JSON.stringify({ content: data.excerpt || data.title }),
  };
  const res = await fetch(`${API_BASE_URL}/admin/articles`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to create article: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function updateAdminArticle(id: string, data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const payload = {
    ...data,
    excerpt: data.excerpt || data.title || '',
    bodyJson: data.bodyJson || JSON.stringify({ content: data.excerpt || data.title }),
  };
  const res = await fetch(`${API_BASE_URL}/admin/articles/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to update article: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function deleteAdminArticle(id: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/articles/${id}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to delete article: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function togglePublishAdminArticle(id: string, publish: boolean, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const action = publish ? 'publish' : 'unpublish';
  const res = await fetch(`${API_BASE_URL}/admin/articles/${id}/${action}`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to ${action} article: ${res.status}`);
  return res.json();
}

// ---------------- Branches Public & Admin API ----------------
export const getPublicBranches = perRequestCache(async function getPublicBranches(
  locale?: ContentLocale
): Promise<BranchItem[]> {
  try {
    const query = locale ? `?locale=${encodeURIComponent(locale)}` : '';
    const res = await publicFetch(`${API_BASE_URL}/public/branches${query}`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = (await res.json()) as ApiResponse<BranchItem[]>;
    return Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
});

export const getPublicBranchBySlug = perRequestCache(async function getPublicBranchBySlug(
  slug: string,
  locale?: ContentLocale
): Promise<BranchItem | null> {
  try {
    const query = locale ? `?locale=${encodeURIComponent(locale)}` : '';
    const res = await publicFetch(
      `${API_BASE_URL}/public/branches/${encodeURIComponent(slug)}${query}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as ApiResponse<BranchItem>;
    return json.data || null;
  } catch {
    return null;
  }
});

export async function fetchAdminBranches(token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/branches`, { headers, cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to fetch branches: ${res.status}`);
  return res.json();
}

export async function createAdminBranch(data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/branches`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to create branch: ${res.status}`);
  return res.json();
}

export async function updateAdminBranch(id: string, data: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/branches/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to update branch: ${res.status}`);
  return res.json();
}

export async function deleteAdminBranch(id: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/branches/${id}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error(`Failed to delete branch: ${res.status}`);
  return res.json();
}

export async function bulkAdminBranches(
  data: { action: string; ids?: string[]; isActive?: boolean },
  token?: string
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/branches/bulk`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to execute bulk action on branches: ${res.status}`);
  return res.json();
}

// ---------------- Bulk Contact Channels API ----------------
export async function bulkAdminContactChannels(
  data: { action: string; ids?: string[]; enabled?: boolean },
  token?: string
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE_URL}/admin/contact-channels/bulk`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Failed to execute bulk action on contact channels: ${res.status}`);
  invalidatePublicCache();
  return res.json();
}

export async function getFaqs() {
  const { fallbackFaqs } = await import('./mockData');
  return fallbackFaqs;
}


export const getProductCategories = perRequestCache(async function getProductCategories(
  locale?: ContentLocale
): Promise<ProductCategoryItem[]> {
  const qs = locale === 'en-US' ? '?locale=en-US' : '';
  const res = await publicFetch(`${API_BASE_URL}/public/product-categories${qs}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Product categories unavailable: ${res.status}`);
  const json: unknown = await res.json();
  return object(json) ? items(json.data, category) || [] : [];
});

export const getAudiences = perRequestCache(async function getAudiences(): Promise<AudienceItem[]> {
  const res = await publicFetch(`${API_BASE_URL}/public/audiences`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Audiences unavailable: ${res.status}`);
  const json: unknown = await res.json();
  return object(json) ? items(json.data, audience) || [] : [];
});

export interface RichBrandSummary extends BrandSummary {
  origin?: string;
  foundedYear?: string;
  revenue?: string;
  markets?: string;
  isEuropean?: boolean;
  showOnHome?: boolean;
  homePriority?: number;
  homeProductLimit?: number;
  description?: string;
  productCount?: number;
}

export const getBrands = perRequestCache(async function getBrands(
  category?: string,
  locale?: ContentLocale
): Promise<RichBrandSummary[]> {
  const sp = new URLSearchParams();
  if (category) sp.set('category', category);
  if (locale === 'en-US') sp.set('locale', 'en-US');
  const query = sp.toString() ? '?' + sp.toString() : '';

  const res = await publicFetch(`${API_BASE_URL}/public/brands${query}`, { cache: 'no-store' });
  if (!res.ok) return [];
  const json: unknown = await res.json();
  if (!object(json) || !Array.isArray(json.data)) return [];
  const brands = json.data.flatMap((row) =>
    object(row) && typeof row.id === 'string' && typeof row.slug === 'string' && typeof row.name === 'string'
      ? [{
          id: row.id,
          slug: row.slug,
          name: row.name,
          logoUrl: typeof row.logoUrl === 'string' ? row.logoUrl : undefined,
          origin: typeof row.origin === 'string' ? row.origin : undefined,
          foundedYear: typeof row.foundedYear === 'string' ? row.foundedYear : undefined,
          revenue: typeof row.revenue === 'string' ? row.revenue : undefined,
          markets: typeof row.markets === 'string' ? row.markets : undefined,
          isEuropean: typeof row.isEuropean === 'boolean' ? row.isEuropean : undefined,
          showOnHome: typeof row.showOnHome === 'boolean' ? row.showOnHome : undefined,
          homePriority: typeof row.homePriority === 'number' ? row.homePriority : undefined,
          homeProductLimit: typeof row.homeProductLimit === 'number' ? row.homeProductLimit : undefined,
          description: typeof row.description === 'string' ? row.description : undefined,
          productCount: typeof row.productCount === 'number' ? row.productCount : undefined,
        }]
      : []
  );
  return Array.from(new Map(brands.map((brand) => [brand.name.toLowerCase(), brand])).values());
});

export const getTurnkeyPackages = perRequestCache(async function getTurnkeyPackages(
  locale?: ContentLocale
): Promise<import('@/components/blocks/BillSuggestionCatalog').TurnkeyPackageItem[]> {
  try {
    const qs = locale === 'en-US' ? '?locale=en-US' : '';
    const res = await publicFetch(`${API_BASE_URL}/public/turnkey-packages${qs}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json: unknown = await res.json();
    if (!object(json) || !Array.isArray(json.data)) return [];
    return json.data as import('@/components/blocks/BillSuggestionCatalog').TurnkeyPackageItem[];
  } catch {
    return [];
  }
});

async function filterOptions(path: string, valueKey: string, labelKey: string): Promise<{ value: string; label: string }[]> {
  const cacheKey = `filter:${path}:${valueKey}:${labelKey}`;
  const generation=cacheGeneration;
  const cached = getCached<{ value: string; label: string }[]>(cacheKey);
  if (cached) return cached;

  const res = await publicFetch(`${API_BASE_URL}/public/${path}`, {
    next: { revalidate: process.env.NODE_ENV === 'development' ? 0 : 60 },
  });
  if (!res.ok) return [];
  const json: unknown = await res.json();
  if (!object(json) || !Array.isArray(json.data)) return [];
  const result = json.data.flatMap((row) => {
    if (!object(row)) return [];
    const value = row[valueKey],
      label = row[labelKey];
    return typeof value === 'string' && typeof label === 'string' ? [{ value, label }] : [];
  });
  if (result.length > 0) setCached(cacheKey, result, CACHE_TTL_MS, generation);
  return result;
}

export function getProjectTypes(): Promise<{ value: string; label: string }[]> {
  return filterOptions('project-types', 'slug', 'name');
}

export function getProvinces(): Promise<{ value: string; label: string }[]> {
  return filterOptions('provinces', 'code', 'name');
}

export function getArticleTags(): Promise<{ value: string; label: string }[]> {
  return filterOptions('tags', 'slug', 'displayName');
}
