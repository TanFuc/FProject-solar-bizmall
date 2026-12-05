export interface ProductPricingInput {
  priceMin?: number | null;
  priceMax?: number | null;
  originalPrice?: number | null;
  salePrice?: number | null;
  discountPercent?: number | null;
  fallbackText?: string | null;
}

export interface ResolvedProductPricing {
  hasStructuredPrice: boolean;
  hasRange: boolean;
  primaryText: string;
  saleHighlightText?: string;
  originalText?: string;
  discountPercent: number;
  isContactPrice: boolean;
  lowPrice?: number;
  highPrice?: number;
}

function positiveAmount(value?: number | null): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.round(value);
}

export function formatVnd(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  return `${safe.toLocaleString('vi-VN')}đ`;
}

export function parsePriceInput(raw: string): number | undefined {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return undefined;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return parsed;
}

export function computeDiscountPercent(input: {
  priceMin?: number | null;
  priceMax?: number | null;
  originalPrice?: number | null;
  salePrice?: number | null;
}): number {
  const orig = positiveAmount(input.originalPrice);
  if (!orig) return 0;

  const sale = positiveAmount(input.salePrice);
  const min = positiveAmount(input.priceMin);
  const max = positiveAmount(input.priceMax);

  let ref: number | undefined;
  if (sale && sale < orig) {
    ref = sale;
  } else if (min && min < orig) {
    ref = min;
  } else if (max && max < orig) {
    ref = max;
  }

  if (!ref) return 0;
  const pct = Math.round(((orig - ref) / orig) * 100);
  return Math.min(99, Math.max(1, pct));
}

export function resolveProductPricing(input: ProductPricingInput): ResolvedProductPricing {
  const rawMin = positiveAmount(input.priceMin);
  const rawMax = positiveAmount(input.priceMax);
  const min = rawMin && rawMax && rawMin > rawMax ? rawMax : rawMin;
  const max = rawMin && rawMax && rawMin > rawMax ? rawMin : rawMax;
  const orig = positiveAmount(input.originalPrice);
  const sale = positiveAmount(input.salePrice);

  const computedDiscount = computeDiscountPercent({
    priceMin: min,
    priceMax: max,
    originalPrice: orig,
    salePrice: sale,
  });
  const discountPercent =
    computedDiscount > 0
      ? computedDiscount
      : typeof input.discountPercent === 'number' && input.discountPercent > 0
        ? Math.min(99, Math.round(input.discountPercent))
        : 0;

  const hasRange = Boolean(min && max && max > min);

  if (hasRange && min && max) {
    return {
      hasStructuredPrice: true,
      hasRange: true,
      primaryText: `${formatVnd(min)} - ${formatVnd(max)}`,
      saleHighlightText: sale ? formatVnd(sale) : undefined,
      originalText: orig && discountPercent > 0 ? formatVnd(orig) : undefined,
      discountPercent,
      isContactPrice: false,
      lowPrice: sale && sale < min ? sale : min,
      highPrice: max,
    };
  }

  if (sale) {
    return {
      hasStructuredPrice: true,
      hasRange: false,
      primaryText: formatVnd(sale),
      originalText: orig && discountPercent > 0 ? formatVnd(orig) : undefined,
      discountPercent,
      isContactPrice: false,
      lowPrice: sale,
      highPrice: sale,
    };
  }

  const single = min ?? max;
  if (single) {
    return {
      hasStructuredPrice: true,
      hasRange: false,
      primaryText: formatVnd(single),
      originalText: orig && discountPercent > 0 ? formatVnd(orig) : undefined,
      discountPercent,
      isContactPrice: false,
      lowPrice: single,
      highPrice: single,
    };
  }

  if (orig) {
    return {
      hasStructuredPrice: true,
      hasRange: false,
      primaryText: formatVnd(orig),
      discountPercent: 0,
      isContactPrice: false,
      lowPrice: orig,
      highPrice: orig,
    };
  }

  const fallback = input.fallbackText?.trim();
  if (fallback) {
    return {
      hasStructuredPrice: false,
      hasRange: false,
      primaryText: fallback,
      discountPercent: 0,
      isContactPrice: false,
    };
  }

  return {
    hasStructuredPrice: false,
    hasRange: false,
    primaryText: '',
    discountPercent: 0,
    isContactPrice: true,
  };
}

export function validateProductPricing(input: {
  priceMin?: number | null;
  priceMax?: number | null;
  originalPrice?: number | null;
  salePrice?: number | null;
}): string | null {
  const min = positiveAmount(input.priceMin);
  const max = positiveAmount(input.priceMax);
  const orig = positiveAmount(input.originalPrice);
  const sale = positiveAmount(input.salePrice);

  if (min && max && min > max) {
    return 'Giá thấp nhất không được lớn hơn giá cao nhất.';
  }
  if (orig && sale && sale > orig) {
    return 'Giá giảm phải nhỏ hơn hoặc bằng giá gốc.';
  }
  return null;
}

export function safeExternalConsultUrl(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function validateConsultUrl(raw?: string | null): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (!safeExternalConsultUrl(raw)) {
    return 'Đường link tư vấn phải bắt đầu bằng https:// hoặc http://';
  }
  return null;
}
