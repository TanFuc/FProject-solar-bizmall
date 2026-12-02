import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ProductCard } from '@/types/bmsolar-api';

export function PricingProducts({ products, title, href, english }: {
  products: ProductCard[];
  title: string;
  href?: string;
  english: boolean;
}) {
  if (!products.length) return null;
  return <section className="solar-pricing-products">
    <div>
      <h2>{title}</h2>
      {href && <Link href={href}>{english ? 'View catalog' : 'Xem danh mục'}<ArrowRight size={16} aria-hidden="true" /></Link>}
    </div>
    <ul>{products.map(product => <li key={product.id}>
      <Link href={`/san-pham/${encodeURIComponent(product.slug)}${english ? '?lang=en' : ''}`}>
        {product.coverMediaUrl && <img src={product.coverMediaUrl} alt="" width={252} height={144} loading="lazy"
          className={product.category?.slug === 'goi-lap-dat' ? 'solar-pricing-package-photo' : undefined} />}
        <span className="solar-pricing-product-copy">
          <strong>{product.name}</strong>
          <small>{product.sku}</small>
          {product.summary && <span>{product.summary}</span>}
          <span className="solar-pricing-product-action">{english ? 'See details' : 'Xem chi tiết'}<ArrowRight size={16} aria-hidden="true" /></span>
        </span>
      </Link>
    </li>)}</ul>
  </section>;
}
