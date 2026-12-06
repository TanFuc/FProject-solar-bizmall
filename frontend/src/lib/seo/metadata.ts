import { Metadata } from 'next';
import { resolvePublicSiteUrl } from './siteUrl';

const SITE_URL = resolvePublicSiteUrl();

interface SEOProps {
  title?: string;
  description?: string;
  canonicalPath?: string;
  contentLocale?: "vi-VN" | "en-US";
  englishAvailable?: boolean;
  ogImage?: string;
  brandLogoUrl?: string;
  keywords?: string[];
  noIndex?: boolean;
  ogType?: 'website' | 'article';
  publishedTime?: string;
}

const DEFAULT_DESCRIPTION_VI =
  'BM SOLAR chuyên tư vấn, thiết kế và thi công trọn gói điện mặt trời mái nhà hòa lưới, pin lưu trữ BESS và trạm sạc EV tại TP.HCM, Gia Lai, Đà Nẵng, Hà Nội.';
const DEFAULT_DESCRIPTION_EN =
  'BM SOLAR provides Tier-1 EPC rooftop solar, hybrid BESS energy storage, and solar water pumping solutions nationwide in Vietnam.';
const DEFAULT_KEYWORDS_VI = [
  'BM SOLAR',
  'điện mặt trời',
  'điện mặt trời mái nhà',
  'pin lưu trữ BESS',
  'lắp đặt điện mặt trời trọn gói',
  'tấm pin năng lượng mặt trời',
  'biến tần inverter hybrid',
];
const DEFAULT_KEYWORDS_EN = [
  'BM SOLAR',
  'rooftop solar Vietnam',
  'solar EPC contractor',
  'hybrid inverter',
  'BESS energy storage',
];

function clampOnWordBoundary(text: string, maxLen: number, suffix = ''): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const budget = Math.max(12, maxLen - suffix.length);
  const cut = trimmed.slice(0, budget);
  const lastSpace = cut.lastIndexOf(' ');
  const base = (lastSpace > Math.floor(budget * 0.55) ? cut.slice(0, lastSpace) : cut).replace(/[\s\-–—|,;:]+$/, '').trim();
  return suffix ? `${base}${suffix}` : base;
}

function sanitizeTitle(raw: string, canonicalPath: string): string {
  // Strip trailing BM SOLAR brand suffixes to prevent double-branding with '%s | BM SOLAR Việt Nam'
  const stripped = raw
    .replace(/\s*(?:\||—|–|-)\s*BM\s+SOLAR(?:\s+Việt\s+Nam)?$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const base = stripped.length > 0 ? stripped : raw.trim();
  // Root layout renders default title directly; child pages get ' | BM SOLAR Việt Nam' (+21 chars) appended
  const isRoot = canonicalPath === '/' || canonicalPath === '/en';
  const maxChars = isRoot ? 66 : 47;
  return clampOnWordBoundary(base, maxChars);
}

function sanitizeDescription(raw: string | undefined, locale: 'vi-VN' | 'en-US'): string {
  const cleaned = (raw || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return locale === 'en-US' ? DEFAULT_DESCRIPTION_EN : DEFAULT_DESCRIPTION_VI;
  }
  if (cleaned.length < 65) {
    const tail =
      locale === 'en-US'
        ? ' — Genuine Tier-1 solar equipment with full CO/CQ, manufacturer warranty, and turnkey EPC consultation by BM SOLAR Vietnam.'
        : ' — Thiết bị điện mặt trời chính hãng đầy đủ CO/CQ, bảo hành tiêu chuẩn hãng và tư vấn báo giá trọn gói tại BM SOLAR.';
    const enriched = `${cleaned.replace(/[.。]+$/, '')}${tail}`;
    return clampOnWordBoundary(enriched, 162, '…');
  }
  if (cleaned.length <= 165) return cleaned;
  return clampOnWordBoundary(cleaned, 162, '…');
}

/**
 * Constructs standard Next.js metadata with verified canonicals,
 * OpenGraph, Twitter, keywords, icons, and language alternates.
 * Strips duplicate brand suffixes to prevent double branding with template.
 */
export function constructMetadata({
  title = 'BM SOLAR — Tổng Thầu EPC Điện Mặt Trời & Lưu Trữ Năng Lượng',
  description,
  canonicalPath = '/',
  contentLocale = 'vi-VN',
  englishAvailable = false,
  ogImage,
  brandLogoUrl,
  keywords,
  noIndex = false,
  ogType = 'website',
  publishedTime,
}: SEOProps = {}): Metadata {
  const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  const vietnameseUrl = `${SITE_URL}${cleanPath === '/' ? '' : cleanPath.replace(/\/$/, '')}`;
  const englishUrl = cleanPath === "/" ? vietnameseUrl + "/en" : vietnameseUrl + "?lang=en";
  const canonicalUrl = contentLocale === "en-US" && englishAvailable ? englishUrl : vietnameseUrl;
  const fallbackImage = '/images/social-bm-solar.png';
  const isLegacyLogo = (src?: string) => {
    const trimmed = (src || '').trim();
    return !trimmed || trimmed === '/images/logo.png' || trimmed === `${SITE_URL}/images/logo.png`;
  };
  const resolvedOg = !isLegacyLogo(ogImage)
    ? ogImage!.trim()
    : !isLegacyLogo(brandLogoUrl)
      ? brandLogoUrl!.trim()
      : fallbackImage;
  const imageUrl = new URL(resolvedOg, SITE_URL).toString();
  const isDefaultSocialCard = resolvedOg === fallbackImage;

  // Prevent title/template duplication and clamp cleanly so final <title> stays within Google's optimal <= 68 chars
  const effectiveTitle = sanitizeTitle(title, cleanPath);
  const effectiveDescription = sanitizeDescription(description, contentLocale);
  const baseKeywords = contentLocale === 'en-US' ? DEFAULT_KEYWORDS_EN : DEFAULT_KEYWORDS_VI;
  const mergedKeywords = Array.from(
    new Set(
      [...(keywords ?? []), ...baseKeywords]
        .map((k) => k.trim())
        .filter((k) => k.length > 0)
    )
  ).slice(0, 16);

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: effectiveTitle,
      template: '%s | BM SOLAR Việt Nam',
    },
    description: effectiveDescription,
    keywords: mergedKeywords,
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/images/favicon-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/images/favicon-64.png', sizes: '64x64', type: 'image/png' },
      ],
      shortcut: '/favicon.ico',
      apple: [
        { url: '/images/favicon-180.png', sizes: '180x180', type: 'image/png' },
      ],
    },
    alternates: {
      canonical: canonicalUrl,
      languages: {
        'vi-VN': vietnameseUrl,
        ...(englishAvailable ? { 'en-US': englishUrl } : {}),
        'x-default': vietnameseUrl,
      },
    },
    openGraph: {
      title: effectiveTitle,
      description: effectiveDescription,
      url: canonicalUrl,
      siteName: 'BM SOLAR Việt Nam',
      images: [
        {
          url: imageUrl,
          ...(isDefaultSocialCard ? { width: 1200, height: 630 } : {}),
          alt: effectiveTitle,
        },
      ],
      locale: contentLocale === 'en-US' ? 'en_US' : 'vi_VN',
      type: ogType,
      ...(ogType === 'article' && publishedTime ? { publishedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: effectiveTitle,
      description: effectiveDescription,
      images: [imageUrl],
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-video-preview': -1,
            'max-image-preview': 'large',
            'max-snippet': -1,
          },
        },
  };
}
