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
  border: string;
  accent: string;
  text: string;
  sub: string;
}

const BRAND_PALETTES: BrandPalette[] = [
  { bg: 'linear-gradient(135deg, #0d4ea6 0%, #092b61 100%)', border: '#c7dcf7', accent: '#ff6b19', text: '#0d2e63', sub: '#0d4ea6' },
  { bg: 'linear-gradient(135deg, #ea580c 0%, #b43308 100%)', border: '#fed7aa', accent: '#0d4ea6', text: '#1e293b', sub: '#c2410c' },
  { bg: 'linear-gradient(135deg, #0f766e 0%, #0b4a46 100%)', border: '#b2e5df', accent: '#f59e0b', text: '#0f2f3c', sub: '#0f766e' },
  { bg: 'linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)', border: '#bfdbfe', accent: '#ff6b19', text: '#0f2557', sub: '#1d4ed8' },
  { bg: 'linear-gradient(135deg, #047857 0%, #064e3b 100%)', border: '#a7f3d0', accent: '#0d4ea6', text: '#0d3328', sub: '#047857' },
  { bg: 'linear-gradient(135deg, #3730a3 0%, #1e1b4b 100%)', border: '#c7d2fe', accent: '#ff6b19', text: '#1e1b4b', sub: '#4338ca' },
];

function hashBrandSeed(input: string): number {
  const s = input.trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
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
    badge: 'h-6 w-6 rounded-md text-[10px]',
    wordmark: 'text-[11px] max-w-[74px]',
    bar: 'h-[2px] w-4',
    img: 'max-h-6 max-w-12',
  },
  sm: {
    wrap: 'gap-2',
    badge: 'h-7 w-7 rounded-lg text-[11px]',
    wordmark: 'text-xs max-w-[100px]',
    bar: 'h-[2px] w-5',
    img: 'max-h-7 max-w-[104px]',
  },
  md: {
    wrap: 'gap-2.5',
    badge: 'h-8 w-8 rounded-lg text-xs',
    wordmark: 'text-[13px] sm:text-sm max-w-[122px]',
    bar: 'h-[2.5px] w-6',
    img: 'max-h-8 max-w-[120px]',
  },
  lg: {
    wrap: 'gap-3',
    badge: 'h-10 w-10 rounded-xl text-sm',
    wordmark: 'text-base max-w-[150px]',
    bar: 'h-[3px] w-7',
    img: 'max-h-11 max-w-[144px]',
  },
} as const;

/**
 * Renders the brand's official logo image when available, or automatically crafts
 * a bespoke deterministic typographic monogram + wordmark emblem from the brand's characters.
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
        className={`inline-grid place-items-center shrink-0 font-black tracking-tight text-white shadow-xs ${sz.badge}`}
        style={{ background: palette.bg }}
        aria-hidden="true"
      >
        {monogram}
      </span>
      {size !== 'xs' && (
        <span className="inline-flex flex-col items-start leading-none min-w-0">
          <span
            className={`font-black uppercase tracking-[-0.02em] truncate ${sz.wordmark}`}
            style={{ color: palette.text }}
          >
            {displayName}
          </span>
          <span
            className={`mt-1 rounded-full ${sz.bar}`}
            style={{ backgroundColor: palette.accent }}
            aria-hidden="true"
          />
        </span>
      )}
    </span>
  );
}
