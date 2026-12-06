import { NextRequest, NextResponse } from 'next/server';
import { API_BASE_URL } from '@/lib/api/client';

export interface SeoCheckItem {
  key: string;
  label: string;
  passed: boolean;
  weight: number;
  detail: string;
}

export interface PageSeoAuditResult {
  path: string;
  checkedAt: string;
  httpStatus: number;
  loadMs: number;
  score: number;
  grade: 'good' | 'warn' | 'error';
  indexable: boolean;
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  robots: string;
  h1Count: number;
  hreflangCount: number;
  jsonLdTypes: string[];
  checks: SeoCheckItem[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAttr(tag: string, attr: string): string {
  const re = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = tag.match(re);
  return decodeHtmlEntities(m?.[1] ?? m?.[2] ?? '');
}

function findMetaContent(html: string, attrName: 'name' | 'property', value: string): string {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  const target = value.toLowerCase();
  for (const tag of tags) {
    if (extractAttr(tag, attrName).toLowerCase() === target) {
      const content = extractAttr(tag, 'content');
      if (content) return content;
    }
  }
  return '';
}

function findCanonical(html: string): string {
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of tags) {
    if (extractAttr(tag, 'rel').toLowerCase() === 'canonical') {
      return extractAttr(tag, 'href');
    }
  }
  return '';
}

function countHreflangs(html: string): number {
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  let count = 0;
  for (const tag of tags) {
    if (extractAttr(tag, 'rel').toLowerCase() === 'alternate' && extractAttr(tag, 'hreflang')) {
      count++;
    }
  }
  return count;
}

function extractJsonLdTypes(html: string): string[] {
  const found = new Set<string>();
  const matches = html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  const collect = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(collect);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (typeof obj['@type'] === 'string') {
      found.add(obj['@type']);
    } else if (Array.isArray(obj['@type'])) {
      obj['@type'].forEach((t) => {
        if (typeof t === 'string') found.add(t);
      });
    }
    if (Array.isArray(obj['@graph'])) {
      obj['@graph'].forEach(collect);
    }
  };
  for (const m of matches) {
    try {
      collect(JSON.parse(m[1] || ''));
    } catch {
      // ignore invalid json-ld blocks
    }
  }
  return [...found];
}

function sanitizePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('..') || /\s/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

async function auditSinglePage(origin: string, path: string): Promise<PageSeoAuditResult> {
  const started = Date.now();
  let httpStatus = 0;
  let html = '';

  try {
    const res = await fetch(`${origin}${path}`, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'manual',
      headers: {
        'User-Agent': 'BMSOLAR-SEO-Audit/1.0',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(12000),
    });
    httpStatus = res.status;
    if (res.status >= 200 && res.status < 400) {
      html = await res.text();
    }
  } catch {
    httpStatus = 0;
  }

  const loadMs = Date.now() - started;
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1] || '') : '';
  const description = findMetaContent(html, 'name', 'description');
  const robots = findMetaContent(html, 'name', 'robots') || 'index, follow';
  const canonical = findCanonical(html);
  const ogTitle = findMetaContent(html, 'property', 'og:title');
  const ogDesc = findMetaContent(html, 'property', 'og:description');
  const ogImage = findMetaContent(html, 'property', 'og:image');
  const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
  const h1Count = h1Matches.length;
  const hreflangCount = countHreflangs(html);
  const jsonLdTypes = extractJsonLdTypes(html);

  const is200 = httpStatus === 200;
  const isRedirect = httpStatus === 301 || httpStatus === 302 || httpStatus === 307 || httpStatus === 308;
  const indexable = is200 && !/noindex/i.test(robots);
  const titleLen = title.length;
  const descLen = description.length;
  const titleOk = titleLen >= 20 && titleLen <= 75;
  const descOk = descLen >= 60 && descLen <= 175;
  const isTunnelCanonical = /ngrok-free\.(dev|app)|ngrok\.io|trycloudflare\.com|loca\.lt|serveo\.net/i.test(canonical);
  const canonicalOk = Boolean(canonical) && !isTunnelCanonical;
  const ogMetaOk = Boolean(ogTitle && ogDesc);
  const ogImageOk = Boolean(ogImage) && !ogImage.endsWith('/images/logo.png');
  const h1Ok = h1Count === 1;
  const jsonLdOk = jsonLdTypes.length > 0;
  const hreflangOk = hreflangCount >= 2;

  const checks: SeoCheckItem[] = [
    {
      key: 'http',
      label: 'Trạng thái HTTP',
      passed: is200,
      weight: 15,
      detail: is200
        ? `HTTP 200 OK (${loadMs} ms)`
        : isRedirect
          ? `Chuyển hướng HTTP ${httpStatus}`
          : httpStatus
            ? `Lỗi HTTP ${httpStatus}`
            : 'Không kết nối được trang',
    },
    {
      key: 'robots',
      label: 'Cho phép Google Index',
      passed: indexable,
      weight: 15,
      detail: indexable ? `robots="${robots}"` : `Bị chặn index (${robots})`,
    },
    {
      key: 'title',
      label: 'Thẻ tiêu đề (<title>)',
      passed: titleOk,
      weight: 15,
      detail: title
        ? `${titleLen} ký tự${titleLen < 20 ? ' (hơi ngắn)' : titleLen > 75 ? ' (hơi dài)' : ' (tối ưu)'}`
        : 'Thiếu thẻ <title>',
    },
    {
      key: 'description',
      label: 'Mô tả SEO (meta description)',
      passed: descOk,
      weight: 15,
      detail: description
        ? `${descLen} ký tự${descLen < 60 ? ' (hơi ngắn)' : descLen > 175 ? ' (hơi dài)' : ' (tối ưu)'}`
        : 'Thiếu meta description',
    },
    {
      key: 'canonical',
      label: 'URL chuẩn (Canonical)',
      passed: canonicalOk,
      weight: 10,
      detail: isTunnelCanonical
        ? `Đang dùng link tunnel tạm (${canonical}) — cần đổi sang domain chính thức`
        : canonical || 'Thiếu link rel="canonical"',
    },
    {
      key: 'ogMeta',
      label: 'OpenGraph Title & Description',
      passed: ogMetaOk,
      weight: 8,
      detail: ogMetaOk ? 'Đầy đủ og:title & og:description' : 'Thiếu og:title hoặc og:description',
    },
    {
      key: 'ogImage',
      label: 'Ảnh chia sẻ (og:image)',
      passed: ogImageOk,
      weight: 7,
      detail: ogImageOk ? ogImage : ogImage ? 'Đang dùng ảnh logo cũ' : 'Thiếu og:image',
    },
    {
      key: 'h1',
      label: 'Thẻ tiêu đề chính (H1)',
      passed: h1Ok,
      weight: 5,
      detail: h1Count === 1 ? 'Đúng chuẩn 1 thẻ H1' : h1Count === 0 ? 'Thiếu thẻ H1' : `Có ${h1Count} thẻ H1 (nên có đúng 1)`,
    },
    {
      key: 'jsonLd',
      label: 'Dữ liệu có cấu trúc (JSON-LD)',
      passed: jsonLdOk,
      weight: 5,
      detail: jsonLdOk ? jsonLdTypes.join(', ') : 'Chưa có JSON-LD Schema',
    },
    {
      key: 'hreflang',
      label: 'Song ngữ VI/EN (hreflang)',
      passed: hreflangOk,
      weight: 5,
      detail: hreflangOk ? `${hreflangCount} thẻ alternate hreflang` : `Chỉ có ${hreflangCount} thẻ hreflang`,
    },
  ];

  const score = is200
    ? checks.reduce((sum, item) => sum + (item.passed ? item.weight : 0), 0)
    : 0;
  const grade: 'good' | 'warn' | 'error' = score >= 85 ? 'good' : score >= 60 ? 'warn' : 'error';

  return {
    path,
    checkedAt: new Date().toISOString(),
    httpStatus,
    loadMs,
    score,
    grade,
    indexable,
    title,
    description,
    canonical,
    ogImage,
    robots,
    h1Count,
    hreflangCount,
    jsonLdTypes,
    checks,
  };
}

export async function POST(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return NextResponse.json({ error: { message: 'Yêu cầu đăng nhập quản trị.' } }, { status: 401 });
  }

  // Verify admin token against backend
  try {
    const authCheck = await fetch(`${API_BASE_URL}/admin/seo/indexing-status`, {
      headers: { Authorization: authorization },
      cache: 'no-store',
    });
    if (!authCheck.ok) {
      return NextResponse.json({ error: { message: 'Phiên đăng nhập quản trị không hợp lệ.' } }, { status: authCheck.status });
    }
  } catch {
    return NextResponse.json({ error: { message: 'Không thể xác thực quyền quản trị.' } }, { status: 502 });
  }

  let body: { path?: unknown; paths?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { message: 'Dữ liệu yêu cầu không hợp lệ.' } }, { status: 400 });
  }

  const rawList = Array.isArray(body.paths) ? body.paths : body.path ? [body.path] : [];
  const validPaths = [...new Set(rawList.map(sanitizePath).filter((p): p is string => Boolean(p)))].slice(0, 15);
  if (!validPaths.length) {
    return NextResponse.json({ error: { message: 'Cần cung cấp ít nhất 1 đường dẫn hợp lệ (bắt đầu bằng /).' } }, { status: 400 });
  }

  // Prefer local loopback Next.js server so auditing works reliably behind reverse proxies & ngrok
  const localPort = process.env.PORT || '3000';
  const origin =
    request.nextUrl.hostname === 'localhost' || request.nextUrl.hostname === '127.0.0.1'
      ? request.nextUrl.origin
      : `http://127.0.0.1:${localPort}`;

  const results = await Promise.all(validPaths.map((p) => auditSinglePage(origin, p)));
  return NextResponse.json({ data: results });
}
