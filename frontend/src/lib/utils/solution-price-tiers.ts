import type { ProductCard } from '@/types/bmsolar-api';

export interface SolutionPriceTier {
  key: string;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
  hintVi: string;
  hintEn: string;
  minVnd: number;
  maxVnd: number | null;
  audiences: ('household' | 'business' | 'industrial')[];
}

export const SOLUTION_PRICE_TIERS: SolutionPriceTier[] = [
  {
    key: 'duoi-20-trieu',
    labelVi: 'Dưới 20 triệu',
    labelEn: 'Under 20M VND',
    shortVi: '< 20 triệu',
    shortEn: '< 20M',
    hintVi: 'Phụ kiện, thiết bị kết nối song song, tấm pin lẻ & nâng cấp nhỏ',
    hintEn: 'Accessories, parallel kits, individual panels & small upgrades',
    minVnd: 0,
    maxVnd: 19_999_999,
    audiences: ['household', 'business'],
  },
  {
    key: '20-35-trieu',
    labelVi: '20 – 35 triệu',
    labelEn: '20M – 35M VND',
    shortVi: '20 – 35 triệu',
    shortEn: '20M – 35M',
    hintVi: 'Biến tần Hybrid 1 pha 5–10kW & Pin lưu trữ 5.12kWh cho hộ gia đình',
    hintEn: '5–10kW 1-phase hybrid inverters & 5.12kWh LFP batteries for homes',
    minVnd: 20_000_000,
    maxVnd: 35_000_000,
    audiences: ['household'],
  },
  {
    key: '35-55-trieu',
    labelVi: '35 – 55 triệu',
    labelEn: '35M – 55M VND',
    shortVi: '35 – 55 triệu',
    shortEn: '35M – 55M',
    hintVi: 'Biến tần Hybrid 10–15kW & Pin 10–16kWh cho biệt thự, gia đình lớn',
    hintEn: '10–15kW hybrid inverters & 10–16kWh batteries for villas & large homes',
    minVnd: 35_000_001,
    maxVnd: 55_000_000,
    audiences: ['household', 'business'],
  },
  {
    key: '55-100-trieu',
    labelVi: '55 – 100 triệu',
    labelEn: '55M – 100M VND',
    shortVi: '55 – 100 triệu',
    shortEn: '55M – 100M',
    hintVi: 'Biến tần 3 pha 15–20kW & Bộ lưu trữ 16kWh+ cho doanh nghiệp, thương mại',
    hintEn: '15–20kW 3-phase inverters & 16kWh+ storage for commercial & business sites',
    minVnd: 55_000_001,
    maxVnd: 100_000_000,
    audiences: ['business', 'household'],
  },
  {
    key: 'tren-100-trieu',
    labelVi: 'Trên 100 triệu',
    labelEn: 'Over 100M VND',
    shortVi: '> 100 triệu',
    shortEn: '> 100M',
    hintVi: 'Biến tần công suất lớn 50–60kW+, tủ lưu trữ BESS công nghiệp & nhà xưởng',
    hintEn: '50–60kW+ industrial inverters, HV BESS cabinets & factory systems',
    minVnd: 100_000_001,
    maxVnd: null,
    audiences: ['industrial', 'business'],
  },
];

export interface PriceInputLike {
  priceMin?: number | null;
  priceMax?: number | null;
  originalPrice?: number | null;
  salePrice?: number | null;
}

/**
 * Extracts the effective [min, max] VND price range of a product.
 * Returns null if the product has no numeric price configured (e.g. "Liên hệ báo giá").
 */
export function getEffectiveProductPriceRange(
  p: PriceInputLike
): { min: number; max: number } | null {
  const pos = (v?: number | null) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null;

  const sale = pos(p.salePrice);
  const pMin = pos(p.priceMin);
  const pMax = pos(p.priceMax);
  const orig = pos(p.originalPrice);

  if (sale !== null) {
    return { min: sale, max: sale };
  }
  if (pMin !== null && pMax !== null) {
    return pMin <= pMax ? { min: pMin, max: pMax } : { min: pMax, max: pMin };
  }
  if (pMin !== null) {
    return { min: pMin, max: pMin };
  }
  if (orig !== null) {
    return { min: orig, max: orig };
  }
  if (pMax !== null) {
    return { min: pMax, max: pMax };
  }
  return null;
}

/**
 * Returns every Solution price tier whose [minVnd, maxVnd] overlaps the product's configured price.
 */
export function matchSolutionPriceTiers(p: PriceInputLike): SolutionPriceTier[] {
  const range = getEffectiveProductPriceRange(p);
  if (!range) return [];
  return SOLUTION_PRICE_TIERS.filter((tier) => {
    const tierMax = tier.maxVnd ?? Number.POSITIVE_INFINITY;
    return range.max >= tier.minVnd && range.min <= tierMax;
  });
}

export function productMatchesPriceTier(p: PriceInputLike, tierKey: string): boolean {
  if (!tierKey || tierKey === 'all') {
    return getEffectiveProductPriceRange(p) !== null;
  }
  if (tierKey === 'unpriced') {
    return getEffectiveProductPriceRange(p) === null;
  }
  return matchSolutionPriceTiers(p).some((t) => t.key === tierKey);
}

export function filterProductsByPriceTier(
  products: ProductCard[],
  tierKey: string
): ProductCard[] {
  return products
    .filter((p) => productMatchesPriceTier(p, tierKey))
    .sort((a, b) => {
      const ra = getEffectiveProductPriceRange(a)?.min ?? Number.MAX_SAFE_INTEGER;
      const rb = getEffectiveProductPriceRange(b)?.min ?? Number.MAX_SAFE_INTEGER;
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name, 'vi');
    });
}

export function defaultTierForSolution(audienceCodeOrSlug?: string): string {
  const raw = (audienceCodeOrSlug || '').toLowerCase();
  if (raw.includes('nha-xuong') || raw.includes('industrial') || raw.includes('cong-nghiep')) {
    return 'tren-100-trieu';
  }
  if (raw.includes('doanh-nghiep') || raw.includes('business') || raw.includes('thuong-mai')) {
    return '55-100-trieu';
  }
  if (raw.includes('ho-gia-dinh') || raw.includes('household') || raw.includes('gia-dinh')) {
    return '20-35-trieu';
  }
  return 'all';
}

/**
 * Maps a monthly electricity bill tier from BillSuggestionCatalog to the matching
 * equipment investment price tier in SOLUTION_PRICE_TIERS.
 */
export function defaultTierForBillTier(billTier?: string): string {
  switch ((billTier || '').toLowerCase()) {
    case 'duoi-1-trieu':
    case '1-2-trieu':
      return '20-35-trieu';
    case '2-3-trieu':
    case '3-5-trieu':
      return '35-55-trieu';
    case '5-8-trieu':
    case '8-10-trieu':
      return '55-100-trieu';
    case '10-20-trieu':
      return 'tren-100-trieu';
    default:
      return 'all';
  }
}
