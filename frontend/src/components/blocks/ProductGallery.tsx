'use client';

import { ImageOff, Maximize2, X } from 'lucide-react';
import { useRef, useState } from 'react';

export function ProductGallery({ images, name, english, illustrative }: { images: string[]; name: string; english: boolean; illustrative?: boolean }) {
  const [selected, setSelected] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const current = images[selected] ?? images[0];
  const available = current && !failedImages.includes(current);
  const description = illustrative ? (english ? 'Category illustration' : 'Ảnh minh họa danh mục') : name;
  return <div className="solar-product-detail-gallery">
    <div className="solar-product-detail-photo">
      {available ? <>
        <img src={current} alt={description} fetchPriority={selected === 0 ? 'high' : 'auto'}
          onError={() => setFailedImages(previous => [...previous, current])} />
        <button className="solar-product-zoom" type="button" onClick={() => dialog.current?.showModal()}
          aria-haspopup="dialog" aria-label={english ? 'Enlarge image' : 'Phóng to ảnh'}><Maximize2 size={19} aria-hidden="true" /></button>
      </> :
        <span><ImageOff aria-hidden="true" />{english ? 'No product image available' : 'Chưa có ảnh sản phẩm'}</span>}
    </div>
    {illustrative && <p className="solar-product-image-note">{description}</p>}
    {images.length > 1 && <div className="solar-product-thumbnails">
      {images.map((image, index) => <button type="button" key={image} aria-pressed={selected === index}
        aria-label={english ? `View image ${index + 1}` : `Xem ảnh ${index + 1}`}
        onClick={() => setSelected(index)}><img src={image} alt="" loading="lazy" /></button>)}
    </div>}
    <dialog ref={dialog} className="solar-product-lightbox" aria-label={description}>
      <button type="button" aria-label={english ? 'Close image' : 'Đóng ảnh'} onClick={() => dialog.current?.close()}>
        <X size={22} aria-hidden="true" />
      </button>
      {available && <img src={current} alt={description} loading="lazy" />}
    </dialog>
  </div>;
}
