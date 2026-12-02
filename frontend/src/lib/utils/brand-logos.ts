export interface VerifiedBrandMeta {
  slug: string;
  name: string;
  logo: string;
  origin?: string;
  european?: boolean;
  founded?: string;
  revenue?: string;
  markets?: string;
}

export const VERIFIED_BRANDS: VerifiedBrandMeta[] = [
  { slug: 'panasonic', name: 'Panasonic', logo: '/images/brands/panasonic.webp', origin: 'Nhật Bản', founded: '1918', revenue: '~54 tỷ USD', markets: 'Nhiều quốc gia' },
  { slug: 'aiko', name: 'AIKO Solar', logo: '/images/brands/aiko.webp', founded: '2009', revenue: '~2,2 tỷ USD', markets: '79 quốc gia' },
  { slug: 'trina', name: 'Trina Solar', logo: '/images/brands/trina.webp', founded: '1997', revenue: '~9,4 tỷ USD', markets: '170+ quốc gia' },
  { slug: 'risen', name: 'Risen Solar', logo: '/images/brands/risen.webp', founded: '2002', revenue: '~1,77 tỷ USD', markets: '89 quốc gia' },
  { slug: 'canadian-solar', name: 'Canadian Solar', logo: '/images/brands/canadian-solar.webp', founded: '2001', revenue: '5,6 tỷ USD', markets: '160+ quốc gia' },
  { slug: 'tongwei', name: 'Tongwei Solar', logo: '/images/brands/tongwei.webp', founded: '1982', revenue: '~11,8 tỷ USD', markets: 'Nhiều quốc gia' },
  { slug: 'ja-solar', name: 'JA Solar', logo: '/images/brands/ja-solar.webp', founded: '2005', revenue: '~10 tỷ USD', markets: '165+ quốc gia' },
  { slug: 'longi', name: 'LONGi Solar', logo: '/images/brands/longi.png', founded: '2000', revenue: 'Tier-1 Top 1', markets: '150+ quốc gia' },
  { slug: 'sigenergy', name: 'Sigenergy', logo: '/images/brands/sigenergy.webp', founded: '2022', revenue: '1,25 tỷ USD', markets: '86 quốc gia' },
  { slug: 'huawei', name: 'Huawei', logo: '/images/brands/huawei.webp', founded: '1987', revenue: '126 tỷ USD', markets: '170+ quốc gia' },
  { slug: 'solis', name: 'Solis', logo: '/images/brands/solis.webp', founded: '2005', revenue: '~980 triệu USD', markets: '100+ quốc gia' },
  { slug: 'anker', name: 'Anker SOLIX', logo: '/images/brands/anker.webp', founded: '2011', revenue: '~3,5 tỷ USD', markets: '140+ quốc gia' },
  { slug: 'hoymiles', name: 'Hoymiles', logo: '/images/brands/hoymiles.webp', founded: '2012', revenue: '~272 triệu USD', markets: '190+ quốc gia' },
  { slug: 'sungrow', name: 'Sungrow', logo: '/images/brands/sungrow.webp', founded: '1997', revenue: '~12,6 tỷ USD', markets: '100+ quốc gia' },
  { slug: 'deye', name: 'Deye', logo: '/images/brands/deye.png', founded: '2000', revenue: '~1,5 tỷ USD', markets: '120+ quốc gia' },
  { slug: 'victron', name: 'Victron Energy', logo: '/images/brands/victron.webp', origin: 'Hà Lan', european: true, founded: '1975', markets: 'Châu Âu & Toàn cầu' },
  { slug: 'fimer', name: 'FIMER', logo: '/images/brands/fimer.webp', origin: 'Italia', european: true, founded: '1942', markets: 'Châu Âu & Toàn cầu' },
  { slug: 'byd', name: 'BYD', logo: '/images/brands/byd.webp', founded: '1995', revenue: 'Top 1 LFP', markets: '90+ quốc gia' },
  { slug: 'dyness', name: 'Dyness', logo: '/images/brands/dyness.webp', founded: '2017', markets: '100+ quốc gia' },
  { slug: 'alphaess', name: 'AlphaESS', logo: '/images/brands/alphaess.webp', founded: '2012', markets: '130+ quốc gia' },
  { slug: 'sunkean', name: 'Sunkean', logo: '/images/brands/sunkean.webp', founded: '2012', markets: 'Cáp Solar TÜV' },
];

const BY_KEY = new Map<string, VerifiedBrandMeta>();
for (const brand of VERIFIED_BRANDS) {
  BY_KEY.set(brand.slug.toLowerCase(), brand);
  BY_KEY.set(brand.name.toLowerCase(), brand);
}
// Common aliases
BY_KEY.set('aiko', BY_KEY.get('aiko')!);
BY_KEY.set('trina', BY_KEY.get('trina')!);
BY_KEY.set('trinasolar', BY_KEY.get('trina')!);
BY_KEY.set('risen', BY_KEY.get('risen')!);
BY_KEY.set('tongwei', BY_KEY.get('tongwei')!);
BY_KEY.set('anker solix', BY_KEY.get('anker')!);
BY_KEY.set('anker-solix', BY_KEY.get('anker')!);
BY_KEY.set('victron-energy', BY_KEY.get('victron')!);
BY_KEY.set('alpha-ess', BY_KEY.get('alphaess')!);
BY_KEY.set('alpha ess', BY_KEY.get('alphaess')!);
BY_KEY.set('huawei solar', BY_KEY.get('huawei')!);
BY_KEY.set('longi', BY_KEY.get('longi')!);

export function findVerifiedBrand(nameOrSlug?: string | null): VerifiedBrandMeta | undefined {
  if (!nameOrSlug) return undefined;
  const key = nameOrSlug.trim().toLowerCase();
  return BY_KEY.get(key);
}

export function resolveBrandLogo(nameOrSlug?: string | null, existingUrl?: string | null): string | undefined {
  const verified = findVerifiedBrand(nameOrSlug);
  if (verified) return verified.logo;
  if (existingUrl && existingUrl.startsWith('/images/brands/') && !existingUrl.endsWith('.svg')) {
    return existingUrl;
  }
  return undefined;
}
