import React from 'react';
import { resolveProductPricing, type ProductPricingInput } from '@/lib/utils/product-pricing';

interface ProductPriceDisplayProps extends ProductPricingInput {
  variant?: 'card' | 'compact' | 'detail';
  english?: boolean;
  showContactLabel?: boolean;
  className?: string;
}

export function ProductPriceDisplay({
  priceMin,
  priceMax,
  originalPrice,
  salePrice,
  discountPercent,
  fallbackText,
  variant = 'card',
  english = false,
  showContactLabel = true,
  className = '',
}: ProductPriceDisplayProps) {
  const pricing = resolveProductPricing({
    priceMin,
    priceMax,
    originalPrice,
    salePrice,
    discountPercent,
    fallbackText,
  });

  if (pricing.isContactPrice) {
    if (!showContactLabel) return null;
    return (
      <div className={`solar-price-box solar-price-box--${variant} is-contact ${className}`.trim()}>
        <span className="solar-price-contact">
          {english ? 'Contact for quote' : 'Liên hệ báo giá'}
        </span>
      </div>
    );
  }

  if (variant === 'detail') {
    return (
      <div className={`solar-price-box solar-price-box--detail ${className}`.trim()}>
        <div className="solar-price-detail-label">
          {pricing.hasRange
            ? english
              ? 'Reference price range'
              : 'Khoảng giá tham khảo'
            : english
              ? 'Reference price'
              : 'Giá bán tham khảo'}
        </div>

        <div className="solar-price-detail-main-row">
          <strong className="solar-price-primary tabular-nums">{pricing.primaryText}</strong>
          {pricing.discountPercent > 0 && (
            <span
              className="solar-price-discount-pill tabular-nums"
              aria-label={english ? `Save ${pricing.discountPercent}%` : `Giảm ${pricing.discountPercent}%`}
            >
              -{pricing.discountPercent}%
            </span>
          )}
        </div>

        {(pricing.originalText || pricing.saleHighlightText) && (
          <div className="solar-price-detail-meta-row">
            {pricing.saleHighlightText && (
              <span className="solar-price-sale-highlight tabular-nums">
                {english ? 'Promo price:' : 'Giá giảm ưu đãi:'}{' '}
                <strong>{pricing.saleHighlightText}</strong>
              </span>
            )}
            {pricing.originalText && (
              <span className="solar-price-original tabular-nums">
                {english ? 'Original:' : 'Giá gốc:'}{' '}
                <del>{pricing.originalText}</del>
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`solar-price-box solar-price-box--${variant} ${className}`.trim()}>
      <div className="solar-price-card-row">
        <strong className="solar-price-primary tabular-nums">{pricing.primaryText}</strong>
        {pricing.discountPercent > 0 && (
          <span className="solar-price-discount-pill tabular-nums">-{pricing.discountPercent}%</span>
        )}
      </div>
      {(pricing.originalText || pricing.saleHighlightText) && (
        <div className="solar-price-card-sub">
          {pricing.saleHighlightText && (
            <span className="solar-price-sale-inline tabular-nums">
              {english ? 'Sale' : 'Ưu đãi'} {pricing.saleHighlightText}
            </span>
          )}
          {pricing.originalText && (
            <del className="solar-price-original tabular-nums">{pricing.originalText}</del>
          )}
        </div>
      )}
    </div>
  );
}
