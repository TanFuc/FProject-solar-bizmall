'use client';

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface ProductGalleryProps {
  images: string[];
  name: string;
  english: boolean;
  illustrative?: boolean;
}

export function ProductGallery({ images, name, english, illustrative }: ProductGalleryProps) {
  const [selected, setSelected] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [failedImages, setFailedImages] = useState<string[]>([]);

  const safeIndex = Math.min(selected, Math.max(0, images.length - 1));
  const current = images[safeIndex] ?? images[0];
  const available = Boolean(current && !failedImages.includes(current));
  const description = illustrative
    ? english
      ? 'Category illustration'
      : 'Ảnh minh họa danh mục'
    : name;

  const ui = (vi: string, en: string) => (english ? en : vi);

  useEffect(() => {
    setZoom(1);
    setLightboxZoom(1);
  }, [safeIndex]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight' && images.length > 1) {
        setSelected((prev) => (prev + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setSelected((prev) => (prev - 1 + images.length) % images.length);
      }
      if (e.key === '+' || e.key === '=') setLightboxZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))));
      if (e.key === '-') setLightboxZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, images.length]);

  const zoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(2))));
  const zoomOut = () => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))));
  const resetZoom = () => setZoom(1);

  return (
    <div className="solar-product-detail-gallery">
      <div className="solar-product-detail-photo">
        {available && current ? (
          <>
            <div
              className="solar-product-stage-viewport"
              onClick={() => setZoom((z) => (z > 1 ? 1 : 1.75))}
              title={ui('Nhấp để phóng to / thu nhỏ', 'Click to zoom in / out')}
            >
              <img
                src={current}
                alt={description}
                fetchPriority={safeIndex === 0 ? 'high' : 'auto'}
                style={{ transform: `scale(${zoom})` }}
                className={`solar-product-stage-img${zoom > 1 ? ' is-zoomed' : ''}`}
                onError={() => setFailedImages((prev) => [...prev, current])}
              />
            </div>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setSelected((prev) => (prev - 1 + images.length) % images.length)}
                  className="solar-gallery-nav is-prev"
                  aria-label={ui('Ảnh trước', 'Previous image')}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelected((prev) => (prev + 1) % images.length)}
                  className="solar-gallery-nav is-next"
                  aria-label={ui('Ảnh tiếp theo', 'Next image')}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </>
            )}

            {/* Inline Zoom & Lightbox Controls */}
            <div className="solar-gallery-controls" role="toolbar" aria-label={ui('Điều khiển phóng to ảnh', 'Image zoom controls')}>
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= 1}
                aria-label={ui('Thu nhỏ', 'Zoom out')}
                title={ui('Thu nhỏ', 'Zoom out')}
              >
                <ZoomOut size={15} aria-hidden="true" />
              </button>
              <span className="solar-gallery-zoom-pct tabular-nums">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= 2.5}
                aria-label={ui('Phóng to', 'Zoom in')}
                title={ui('Phóng to', 'Zoom in')}
              >
                <ZoomIn size={15} aria-hidden="true" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={resetZoom}
                  aria-label={ui('Đặt lại kích thước gốc', 'Reset zoom')}
                  title={ui('Kích thước gốc', 'Reset zoom')}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLightboxZoom(1);
                  setLightboxOpen(true);
                }}
                aria-haspopup="dialog"
                aria-label={ui('Xem toàn màn hình', 'Fullscreen view')}
                title={ui('Xem toàn màn hình', 'Fullscreen view')}
              >
                <Maximize2 size={15} aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <span className="solar-gallery-empty">
            <ImageOff size={28} aria-hidden="true" />
            {ui('Chưa có ảnh sản phẩm', 'No product image available')}
          </span>
        )}
      </div>

      {illustrative && <p className="solar-product-image-note">{description}</p>}

      {/* Thumbnail Strip below main image */}
      {images.length > 0 && (
        <div className="solar-product-thumbnails" role="list" aria-label={ui('Danh sách hình ảnh', 'Image thumbnails')}>
          {images.map((image, index) => (
            <button
              type="button"
              key={`${image}-${index}`}
              aria-pressed={safeIndex === index}
              aria-label={ui(`Xem ảnh ${index + 1}`, `View image ${index + 1}`)}
              onClick={() => setSelected(index)}
              className={safeIndex === index ? 'is-active' : ''}
            >
              <img src={image} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {/* Interactive Lightbox with Zoom + Navigation */}
      {lightboxOpen && available && current && (
        <div
          className="solar-product-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={description}
          onClick={() => setLightboxOpen(false)}
        >
          <div className="solar-product-lightbox-shell" onClick={(e) => e.stopPropagation()}>
            <div className="solar-product-lightbox-bar">
              <span className="solar-product-lightbox-title">
                {description} ({safeIndex + 1}/{images.length})
              </span>
              <div className="solar-product-lightbox-tools">
                <button
                  type="button"
                  onClick={() => setLightboxZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
                  disabled={lightboxZoom <= 1}
                  aria-label={ui('Thu nhỏ', 'Zoom out')}
                >
                  <ZoomOut size={16} />
                </button>
                <span className="tabular-nums">{Math.round(lightboxZoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setLightboxZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
                  disabled={lightboxZoom >= 3}
                  aria-label={ui('Phóng to', 'Zoom in')}
                >
                  <ZoomIn size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxZoom(1)}
                  aria-label={ui('Đặt lại 100%', 'Reset 100%')}
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label={ui('Đóng ảnh', 'Close image')}
                  className="is-close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="solar-product-lightbox-stage">
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelected((prev) => (prev - 1 + images.length) % images.length)}
                  className="solar-gallery-nav is-prev"
                  aria-label={ui('Ảnh trước', 'Previous image')}
                >
                  <ChevronLeft size={20} />
                </button>
              )}
              <img
                src={current}
                alt={description}
                style={{ transform: `scale(${lightboxZoom})` }}
                className="solar-product-lightbox-img"
              />
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelected((prev) => (prev + 1) % images.length)}
                  className="solar-gallery-nav is-next"
                  aria-label={ui('Ảnh tiếp theo', 'Next image')}
                >
                  <ChevronRight size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
