import React from 'react';
import { resolveBrandLogo } from '@/lib/utils/brand-logos';

export interface BrandLogoBadgeProps {
  name: string;
  slug?: string;
  logoUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  imgClassName?: string;
}

interface BrandPalette {
  bg: string;
  tint: string;
  border: string;
  accent: string;
  text: string;
}

const BRAND_PALETTES: BrandPalette[] = [
  { bg: 'linear-gradient(135deg, #0d4ea6 0%, #092c63 100%)', tint: '#eef5ff', border: '#c7dcf7', accent: '#ff6b19', text: '#0b2a5b' },
  { bg: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)', tint: '#fff5ed', border: '#fed7aa', accent: '#0d4ea6', text: '#1c2434' },
  { bg: 'linear-gradient(135deg, #0f766e 0%, #0a4f4a 100%)', tint: '#eefbf9', border: '#b2e5df', accent: '#f59e0b', text: '#0c2f36' },
  { bg: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)', tint: '#eff6ff', border: '#bfdbfe', accent: '#ff6b19', text: '#102657' },
  { bg: 'linear-gradient(135deg, #be123c 0%, #881337 100%)', tint: '#fff1f4', border: '#fecdd3', accent: '#f97316', text: '#261421' },
  { bg: 'linear-gradient(135deg, #4338ca 0%, #312e81 100%)', tint: '#eef2ff', border: '#c7d2fe', accent: '#ff6b19', text: '#1e1b4b' },
  { bg: 'linear-gradient(135deg, #0284c7 0%, #075985 100%)', tint: '#f0f9ff', border: '#bae6fd', accent: '#f59e0b', text: '#0c2d48' },
  { bg: 'linear-gradient(135deg, #059669 0%, #065f46 100%)', tint: '#ecfdf5', border: '#a7f3d0', accent: '#0d4ea6', text: '#0c3326' },
  { bg: 'linear-gradient(135deg, #d97706 0%, #92400e 100%)', tint: '#fffbeb', border: '#fde68a', accent: '#0d4ea6', text: '#292014' },
  { bg: 'linear-gradient(135deg, #334155 0%, #0f172a 100%)', tint: '#f8fafc', border: '#cbd5e1', accent: '#ff6b19', text: '#0f172a' },
];

function hashBrandSeed(input: string): number {
  const s = input.trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Final avalanche mix for better spread across short brand names
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return Math.abs(h);
}

/**
 * Extracts a crisp 2-character typographic monogram from any brand name.
 * Examples: "GoodWe" -> "GW", "Lithium Valley" -> "LV", "SolaX" -> "SX", "Pylontech" -> "PY".
 */
export function extractBrandMonogram(rawName: string): string {
  const clean = rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^A-Za-z0-9\s-]/g, ' ')
    .trim();
  if (!clean) return 'BM';

  const words = clean.split(/[\s-]+/).filter(Boolean);
  if (words.length >= 2) {
    return ((words[0]![0] || '') + (words[1]![0] || '')).toUpperCase();
  }

  const single = words[0]!;
  // Detect CamelCase or internal uppercase transition (e.g., GoodWe -> GW, SolaX -> SX, AlphaESS -> AE)
  const internalUpper = single.slice(1).match(/[A-Z]/);
  if (internalUpper && internalUpper[0]) {
    return (single[0]! + internalUpper[0]).toUpperCase();
  }
  return single.slice(0, 2).toUpperCase();
}

export function getBrandTypographicTheme(name: string, slug?: string): BrandPalette {
  const seed = hashBrandSeed(slug || name || 'bmsolar');
  return BRAND_PALETTES[seed % BRAND_PALETTES.length]!;
}

const SIZE_STYLES = {
  xs: {
    wrap: 'gap-1.5',
    badge: 'h-5 w-5 rounded-[5px] text-[9px]',
    wordmark: 'text-[11px] max-w-[74px]',
    dot: 'h-1 w-1',
    img: 'max-h-6 max-w-12',
  },
  sm: {
    wrap: 'gap-2',
    badge: 'h-7 w-7 rounded-lg text-[11px]',
    wordmark: 'text-xs max-w-[104px]',
    dot: 'h-1.5 w-1.5',
    img: 'max-h-7 max-w-[104px]',
  },
  md: {
    wrap: 'gap-2.5',
    badge: 'h-8 w-8 rounded-lg text-xs',
    wordmark: 'text-[13px] sm:text-sm max-w-[126px]',
    dot: 'h-1.5 w-1.5',
    img: 'max-h-8 max-w-[120px]',
  },
  lg: {
    wrap: 'gap-2.5',
    badge: 'h-8 w-8 rounded-[9px] text-xs',
    wordmark: 'text-[15px] max-w-[165px]',
    dot: 'h-1.5 w-1.5',
    img: 'max-h-11 max-w-[144px]',
  },
} as const;

/**
 * Renders the brand's official logo image when available, or automatically crafts
 * a bespoke deterministic typographic monogram + geometric wordmark emblem from the brand's characters.
 */
export function BrandLogoBadge({
  name,
  slug,
  logoUrl,
  size = 'md',
  className = '',
  imgClassName = '',
}: BrandLogoBadgeProps) {
  const displayName = (name || slug || 'BM SOLAR').trim();
  const resolvedLogo =
    resolveBrandLogo(displayName, logoUrl) || (slug ? resolveBrandLogo(slug, logoUrl) : null);
  const sz = SIZE_STYLES[size];

  if (resolvedLogo) {
    return (
      <img
        src={resolvedLogo}
        alt={displayName}
        loading="lazy"
        draggable={false}
        className={`w-auto object-contain select-none ${sz.img} ${imgClassName}`.trim()}
      />
    );
  }

  const monogram = extractBrandMonogram(displayName);
  const palette = getBrandTypographicTheme(displayName, slug);

  return (
    <span
      className={`solar-brand-wordmark inline-flex items-center select-none ${sz.wrap} ${className}`.trim()}
      aria-label={displayName}
    >
      <span
        className={`inline-grid place-items-center shrink-0 font-black tracking-[0.02em] text-white ring-1 ring-inset ring-white/25 shadow-xs ${sz.badge}`}
        style={{ background: palette.bg }}
        aria-hidden="true"
      >
        {monogram}
      </span>
      {size !== 'xs' && (
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className={`font-black uppercase tracking-[0.03em] leading-none truncate ${sz.wordmark}`}
            style={{ color: palette.text }}
          >
            {displayName}
          </span>
          <span
            className={`rounded-full shrink-0 ${sz.dot}`}
            style={{ backgroundColor: palette.accent }}
            aria-hidden="true"
          />
        </span>
      )}
    </span>
  );
}
