'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, Package, Sparkles } from 'lucide-react';
import { mediaSource } from '@/lib/api/content-body';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import type { ProductCard } from '@/types/bmsolar-api';

export function ProductSuggestionsCarousel({
  products,
  english,
}: {
  products: ProductCard[];
  english: boolean;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const [isDragging, setIsDragging] = useState(false);

  const scrollByCards = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragState.current.active || !railRef.current) return;
      const delta = e.clientX - dragState.current.startX;
      if (Math.abs(delta) > 5) {
        dragState.current.moved = true;
      }
      railRef.current.scrollLeft = dragState.current.startScrollLeft - delta;
    };

    const onMouseUp = () => {
      if (!dragState.current.active) return;
      dragState.current.active = false;
      setIsDragging(false);
      window.setTimeout(() => {
        dragState.current.moved = false;
      }, 40);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !railRef.current) return;
    e.preventDefault();
    dragState.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: railRef.current.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <section
      aria-labelledby="global-product-suggestions-heading"
      className="solar-global-product-suggestions"
    >
      <div className="solar-container">
        <div className="solar-gps-head">
          <div className="solar-gps-title-wrap">
            <span className="solar-gps-icon" aria-hidden="true">
              <Sparkles size={18} />
            </span>
            <div>
              <h2 id="global-product-suggestions-heading">
                {english ? 'Recommended solar equipment' : 'Gợi ý sản phẩm dành cho bạn'}
              </h2>
              <p>
                {english
                  ? 'Genuine Tier-1 panels, hybrid inverters, and LFP storage systems curated by BM SOLAR engineers.'
                  : 'Tấm pin Tier-1, biến tần Hybrid và pin lưu trữ LFP chính hãng được kỹ sư BM SOLAR chọn lọc.'}
              </p>
            </div>
          </div>

          <div className="solar-gps-actions">
            {products.length > 1 && (
              <div className="solar-rail-nav-group">
                <button
                  type="button"
                  onClick={() => scrollByCards(-1)}
                  aria-label={english ? 'Scroll recommendations left' : 'Trượt trái gợi ý sản phẩm'}
                  className="solar-rail-arrow"
                >
                  <ChevronLeft size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByCards(1)}
                  aria-label={english ? 'Scroll recommendations right' : 'Trượt phải gợi ý sản phẩm'}
                  className="solar-rail-arrow"
                >
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </div>
            )}
            <Link
              href={english ? '/san-pham?lang=en' : '/san-pham'}
              className="solar-gps-all"
            >
              <span>{english ? 'View all products' : 'Xem tất cả sản phẩm'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div
          ref={railRef}
          onMouseDown={handleMouseDown}
          onDragStart={(e) => e.preventDefault()}
          onClickCapture={handleClickCapture}
          className={`solar-gps-rail${isDragging ? ' is-dragging' : ''}`}
        >
          {products.map((product) => {
            const cover = mediaSource(product.coverMediaUrl);
            const href = `/san-pham/${encodeURIComponent(product.slug)}${english ? '?lang=en' : ''}`;
            return (
              <Link
                key={product.id}
                href={href}
                draggable={false}
                onClick={(e) => {
                  if (dragState.current.moved) {
                    e.preventDefault();
                  }
                }}
                className="solar-gps-card group"
              >
                <div className="solar-gps-photo">
                  {cover ? (
                    <img
                      src={cover}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  ) : (
                    <span className="solar-gps-placeholder" aria-hidden="true">
                      <Package size={28} />
                    </span>
                  )}
                  {product.brandName && (
                    <span className="solar-gps-brand-pill">{product.brandName}</span>
                  )}
                </div>

                <div className="solar-gps-body">
                  {product.category?.name && (
                    <span className="solar-gps-cat">{product.category.name}</span>
                  )}
                  <h3>{product.name}</h3>
                  {product.sku && <small className="solar-gps-sku">{product.sku}</small>}
                  <ProductPriceDisplay
                    priceMin={product.priceMin}
                    priceMax={product.priceMax}
                    originalPrice={product.originalPrice}
                    salePrice={product.salePrice}
                    discountPercent={product.discountPercent}
                    fallbackText={product.priceEstimate}
                    variant="card"
                    english={english}
                  />
                  {product.summary && <p>{product.summary}</p>}
                  <span className="solar-gps-cta">
                    {english ? 'View details' : 'Xem chi tiết'}
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
